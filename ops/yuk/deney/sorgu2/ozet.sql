-- sira13.sh: değişen fonksiyonların tanım özeti (geri konduğunu doğrulamak için).
select p.proname || ' ' || md5(pg_get_functiondef(p.oid))
from pg_proc as p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('payment_overview_counts', 'student_attendance_counts',
                    'current_user_taught_student_ids', 'current_user_attended_class_ids')
order by 1;
