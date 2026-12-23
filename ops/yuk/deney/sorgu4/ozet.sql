-- sira15.sh: değişen fonksiyonların tanım özeti ve yeni nesnelerin yokluğu
-- (geri konduğunu doğrulamak için).
select p.proname || ' ' || md5(pg_get_functiondef(p.oid))
from pg_proc as p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('report_attendance_weeks', 'report_attention_students', 'student_attendance_counts')
union all
select 'sayac_tablosu ' || coalesce(to_regclass('public.attendance_weekly_counts')::text, 'yok')
union all
select 'sayac_fonksiyonlari ' || count(*)
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('internal_apply_attendance_weekly_delta', 'internal_attendance_records_count_weekly',
                  'internal_attendance_sessions_count_weekly', 'internal_rebuild_attendance_weekly_counts')
order by 1;
