-- sira15.sh: deneyde değişen fonksiyonlar (satır başına bir imza).
select p.oid::regprocedure
from pg_proc as p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('report_attendance_weeks', 'report_attention_students', 'student_attendance_counts')
order by 1::text;
