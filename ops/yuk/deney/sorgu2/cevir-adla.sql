-- Adı verilen düz SQL fonksiyonlarını plpgsql'e çevirir (gövde aynen; sorgu1/cevir.sql ile aynı kural).
-- Kullanım: psql -v adlar="{payment_overview_counts,student_topic_success}" -f cevir-adla.sql
select set_config('orbit.cevir_adlar', :'adlar', true);
do $d$
declare r record; govde text; ayar text; tamam int := 0;
begin
  for r in
    select p.oid, p.proname, pg_get_function_arguments(p.oid) as args,
           pg_get_function_result(p.oid) as res, p.prosrc, p.proretset,
           p.prosecdef, p.provolatile, p.proconfig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prolang = (select oid from pg_language where lanname = 'sql')
      and p.proname = any (current_setting('orbit.cevir_adlar')::text[])
  loop
    govde := regexp_replace(r.prosrc, ';\s*$', '');
    if r.proretset then
      govde := E'#variable_conflict use_column\nbegin\nreturn query ' || govde || E'\n;\nend';
    else
      govde := E'#variable_conflict use_column\nbegin\nreturn (select q.* from (\n' || govde || E'\n) as q limit 1);\nend';
    end if;
    select coalesce(string_agg(' set ' || split_part(c, '=', 1) || ' = '
             || coalesce(quote_literal(nullif(split_part(c, '=', 2), '""')), ''''''), ''), '')
      into ayar from unnest(r.proconfig) c;
    execute format('create or replace function public.%I(%s) returns %s language plpgsql %s %s %s as %L',
      r.proname, r.args, r.res,
      case r.provolatile when 'i' then 'immutable' when 's' then 'stable' else 'volatile' end,
      case when r.prosecdef then 'security definer' else '' end, ayar, govde);
    tamam := tamam + 1;
  end loop;
  raise notice 'CEVRILDI %', tamam;
end $d$;
