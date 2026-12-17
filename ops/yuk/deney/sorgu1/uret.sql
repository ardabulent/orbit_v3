-- Göç metnini üretir (salt okur): hedef fonksiyonların plpgsql tanımları.
select string_agg(
  format(E'create or replace function public.%I(%s)\nreturns %s\nlanguage plpgsql\n%s\n%sset search_path = %s\nas $fn$\n#variable_conflict use_column\nbegin\n%s\nend;\n$fn$;\n',
    p.proname, pg_get_function_arguments(p.oid), pg_get_function_result(p.oid),
    case p.provolatile when 'i' then 'immutable' when 's' then 'stable' else 'volatile' end,
    case when p.prosecdef then E'security definer\n' else '' end,
    quote_literal(coalesce(nullif((select split_part(c, '=', 2) from unnest(p.proconfig) c where c like 'search_path=%'), '""'), '')),
    case when p.proretset
      then 'return query' || E'\n' || rtrim(regexp_replace(p.prosrc, ';\s*$', '')) || E'\n;'
      else E'return (select q.* from (' || rtrim(regexp_replace(p.prosrc, ';\s*$', '')) || E'\n) as q limit 1);'
    end),
  E'\n' order by p.proname, pg_get_function_arguments(p.oid))
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prolang = (select oid from pg_language where lanname = 'sql')
  and (p.proname ~ '^current_user_'
       or p.proname = any (array['internal_user_in_closed_organization','internal_session_lacks_second_factor',
                                 'internal_user_has_second_factor','orbit_today','orbit_local_date']));
-- Diğer ayarlar (search_path dışı proconfig) var mı?
select string_agg(p.proname || ':' || array_to_string(p.proconfig, ','), ' ')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proconfig is not null
  and exists (select 1 from unnest(p.proconfig) c where c not like 'search_path=%')
  and (p.proname ~ '^current_user_' or p.proname in ('orbit_today','orbit_local_date'));
