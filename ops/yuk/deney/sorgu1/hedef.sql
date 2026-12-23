-- Deneyin dokunduğu fonksiyonlar (düz SQL olanlar).
select p.oid::regprocedure::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prolang = (select oid from pg_language where lanname = 'sql')
  and (p.proname ~ '^current_user_'
       or p.proname = any (array['internal_user_in_closed_organization','internal_session_lacks_second_factor',
                                 'internal_user_has_second_factor','orbit_today','orbit_local_date','class_staff_names']))
order by 1;
