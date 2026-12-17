select pg_get_functiondef('public.current_user_guards_student(uuid)'::regprocedure);
select proname, prosrc from pg_proc where proname in ('orbit_today', 'orbit_local_date');
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true);
set local role authenticated;
explain (analyze, buffers, costs off) select * from public.payment_overview_counts();
rollback;
