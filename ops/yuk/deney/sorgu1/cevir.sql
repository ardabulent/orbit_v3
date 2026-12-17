-- Düz SQL → plpgsql: gövde aynen; skaler dönüş ilk satır (SQL fonksiyonunun davranışı).
do $d$
declare r record; govde text; ayar text; tamam int := 0; atla int := 0;
begin
  for r in
    select p.oid, p.proname, pg_get_function_arguments(p.oid) as args,
           pg_get_function_result(p.oid) as res, p.prosrc, p.proretset,
           p.prosecdef, p.provolatile, p.proconfig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prolang = (select oid from pg_language where lanname = 'sql')
      and (p.proname ~ '^current_user_'
           or p.proname = any (array['internal_user_in_closed_organization','internal_session_lacks_second_factor',
                                     'internal_user_has_second_factor','orbit_today','orbit_local_date']))
  loop
    begin
      govde := regexp_replace(r.prosrc, ';\s*$', '');
      if r.proretset then
        govde := E'#variable_conflict use_column\nbegin\nreturn query ' || govde || E'\n;\nend';
      else
        govde := E'#variable_conflict use_column\nbegin\nreturn (select q.* from (\n' || govde || E'\n) as q limit 1);\nend';
      end if;
      -- proconfig boş yolu `search_path=""` diye saklar; göçte ve deneyde '' yazılır.
    select coalesce(string_agg(' set ' || split_part(c, '=', 1) || ' = '
             || coalesce(quote_literal(nullif(split_part(c, '=', 2), '""')), ''''''), ''), '')
        into ayar from unnest(r.proconfig) c;
      execute format('create or replace function public.%I(%s) returns %s language plpgsql %s %s %s as %L',
        r.proname, r.args, r.res,
        case r.provolatile when 'i' then 'immutable' when 's' then 'stable' else 'volatile' end,
        case when r.prosecdef then 'security definer' else '' end, ayar, govde);
      tamam := tamam + 1;
    exception when others then
      atla := atla + 1;
      raise notice 'ATLANDI % : %', r.proname, sqlerrm;
    end;
  end loop;
  raise notice 'CEVRILDI % ATLANDI %', tamam, atla;
end $d$;
