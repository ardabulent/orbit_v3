-- sira14.sh: deneyde değişen fonksiyonlar (satır başına bir imza). Sorgu 2'nin
-- dördü de dahil: "önce" ölçümü onları kurarak alınır (#730 kurulu hâl).
select p.oid::regprocedure
from pg_proc as p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('payment_overview_counts', 'student_attendance_counts',
                    'current_user_taught_student_ids', 'current_user_attended_class_ids',
                    'student_progress_facts')
order by 1::text;
