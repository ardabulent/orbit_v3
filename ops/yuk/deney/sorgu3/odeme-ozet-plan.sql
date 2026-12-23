-- student_payment_summaries, yönetici gözüyle 500 öğrenci (ön yüzün parça boyu).
select pg_get_functiondef('public.current_user_visible_payment_plan_ids()'::regprocedure);
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true) \g /dev/null
set local role authenticated;
explain (analyze, buffers, costs off)
select * from public.student_payment_summaries((select array_agg(id) from (select id from public.students order by id limit 500) s));
rollback;
