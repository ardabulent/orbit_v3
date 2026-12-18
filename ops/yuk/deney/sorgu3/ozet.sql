-- sira14.sh: değişen fonksiyonların ve taksit okuma kuralının tanım özeti
-- (geri konduğunu doğrulamak için).
select p.proname || ' ' || md5(pg_get_functiondef(p.oid))
from pg_proc as p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('payment_overview_counts', 'student_attendance_counts',
                    'current_user_taught_student_ids', 'current_user_attended_class_ids',
                    'student_progress_facts')
union all
select 'installments_select_authorized ' || md5(pg_get_expr(polqual, polrelid))
from pg_policy
where polrelid = 'public.installments'::regclass and polname = 'installments_select_authorized'
order by 1;
