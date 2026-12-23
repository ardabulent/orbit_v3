-- student_progress_facts: saklı genel plan mı, her çağrıda özel plan mı (öğrenci gözüyle).
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true) \g /dev/null
select set_config('orbit.ogrenci', :'ogrenci', true) \g /dev/null
set local role authenticated;
do $$
declare o uuid := current_setting('orbit.ogrenci')::uuid; t0 timestamptz; i int; kip text;
begin
  foreach kip in array array['auto', 'force_custom_plan', 'force_generic_plan'] loop
    perform set_config('plan_cache_mode', kip, true);
    perform public.student_progress_facts(o);
    t0 := clock_timestamp();
    for i in 1..20 loop perform public.student_progress_facts(o); end loop;
    raise notice '% : % ms', rpad(kip, 20), round((extract(epoch from clock_timestamp() - t0) * 50)::numeric, 2);
  end loop;
end $$;
rollback;
