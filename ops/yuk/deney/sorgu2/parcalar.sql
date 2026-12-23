-- Genel Bakış'ın parçaları, tek tek (10 çağrı ortalaması, ms).
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true) \g /dev/null
select set_config('orbit.ogrenci', :'ogrenci', true) \g /dev/null
set local role authenticated;
do $$
declare o uuid := current_setting('orbit.ogrenci')::uuid; t0 timestamptz; i int; q text;
begin
  foreach q in array array[
    'select count(*) from public.student_overview_counts($1)',
    'select count(*) from public.student_attendance_counts(array[$1])',
    'select count(*) from public.student_homework_ratios(array[$1])',
    'select count(*) from public.student_latest_exam_scores(array[$1])',
    'select public.current_user_read_student_ids()',
    'select public.current_user_read_class_ids()',
    'select public.current_user_attended_class_ids()',
    'select public.current_user_own_student_ids()',
    'select public.current_user_guarded_student_ids()',
    'select count(*) from public.student_lessons_today($1)',
    'select public.exam_goal_of($1)',
    'select count(*) from public.student_progress_facts($1)',
    'select count(*) from public.student_topic_success($1)']
  loop
    execute q using o;
    t0 := clock_timestamp();
    for i in 1..10 loop execute q using o; end loop;
    raise notice '% ms  %', lpad(round((extract(epoch from clock_timestamp() - t0) * 100)::numeric, 2)::text, 8), q;
  end loop;
end $$;
rollback;
