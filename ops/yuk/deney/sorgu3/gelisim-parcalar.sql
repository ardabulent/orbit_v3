-- student_progress_facts'ın parçaları (süper kullanıcı, öğrenci :'ogrenci', 10 çağrı ortalaması).
select set_config('orbit.ogrenci', :'ogrenci', false) \g /dev/null
do $$
declare o uuid := current_setting('orbit.ogrenci')::uuid; bugun date := public.orbit_today();
  pb date := date_trunc('week', public.orbit_today())::date - 21; hs date := date_trunc('week', public.orbit_today())::date + 7;
  t0 timestamptz; i int; q text;
begin
  foreach q in array array[
   'select count(*) from (select sinav.id from public.exam_results as sonuc join public.exams as sinav on sinav.id = sonuc.exam_id and sinav.archived_at is null and sinav.net_penalty is not null and sinav.exam_date <= $2 where sonuc.student_id = $1 and sonuc.score is not null order by sinav.exam_date desc, sinav.id desc limit 6) d',
   'select count(*) from (select sonuc.exam_id, avg(sonuc.score) from public.exam_results as sonuc where sonuc.exam_id in (select sinav.id from public.exam_results as s2 join public.exams as sinav on sinav.id = s2.exam_id and sinav.archived_at is null and sinav.net_penalty is not null and sinav.exam_date <= $2 where s2.student_id = $1 and s2.score is not null order by sinav.exam_date desc, sinav.id desc limit 6) and sonuc.score is not null group by 1) o',
   'select count(*) from public.attendance_records as kayit join public.attendance_sessions as oturum on oturum.id = kayit.session_id and oturum.archived_at is null and oturum.session_date >= $3 and oturum.session_date <= $2 where kayit.student_id = $1',
   'select count(*) from public.homework_assignments as gorev join public.class_enrollments as kayit on kayit.class_id = gorev.class_id and kayit.student_id = $1 and kayit.archived_at is null left join public.homework_submissions as teslim on teslim.homework_id = gorev.id and teslim.student_id = $1 and teslim.archived_at is null where gorev.archived_at is null and gorev.submissions_recorded_at is not null and gorev.due_date >= $3 and gorev.due_date < $4']
  loop
    execute q using o, bugun, pb, hs;
    t0 := clock_timestamp();
    for i in 1..10 loop execute q using o, bugun, pb, hs; end loop;
    raise notice '% ms  %', lpad(round((extract(epoch from clock_timestamp() - t0) * 100)::numeric, 2)::text, 7), left(q, 70);
  end loop;
end $$;
