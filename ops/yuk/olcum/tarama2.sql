\pset pager off
set statement_timeout = '20s';
select organization_id as org from public.organization_memberships group by 1 order by count(*) desc limit 1 \gset
select user_id as adm from public.organization_memberships where organization_id = :'org' and role = 'admin' and status = 'active' and branch_id is null limit 1 \gset
select m.user_id as ogrt from public.organization_memberships m join public.class_teachers ct on ct.membership_id = m.id and ct.archived_at is null where m.organization_id = :'org' and m.status = 'active' group by m.user_id order by count(distinct ct.class_id) desc limit 1 \gset
select s.id as ogr, s.auth_user_id as ogr_kul from public.students s join public.exam_results r on r.student_id = s.id where s.organization_id = :'org' and s.auth_user_id is not null and s.archived_at is null group by s.id, s.auth_user_id order by count(*) desc limit 1 \gset
select m.user_id as veli from public.student_guardians sg join public.guardians g on g.id = sg.guardian_id join public.organization_memberships m on m.user_id = g.auth_user_id and m.status = 'active' where sg.student_id = :'ogr' limit 1 \gset
select id as sinav from public.exams where organization_id = :'org' and archived_at is null order by exam_date desc limit 1 \gset
select array_agg(id)::text as sinavlar from (select id from public.exams where organization_id = :'org' and archived_at is null order by exam_date desc limit 4) x \gset
select coalesce(array_agg(id), '{}')::text as gonderiler from public.daily_feed_posts where organization_id = :'org' \gset
\timing on
\echo ==== adm
reset role;
select set_config('request.jwt.claim.sub', :'adm', false) \g /dev/null
set role authenticated;
\echo -- exam_participant_count
select count(*) from public.exam_participant_count(:'sinav');
select count(*) from public.exam_participant_count(:'sinav');
\echo -- feed_post_authors
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
\echo -- my_lessons_today
select count(*) from public.my_lessons_today(:'org');
select count(*) from public.my_lessons_today(:'org');
\echo -- teacher_overview_counts
select count(*) from public.teacher_overview_counts(:'org');
select count(*) from public.teacher_overview_counts(:'org');
\echo -- payment_overview_counts
select count(*) from public.payment_overview_counts();
select count(*) from public.payment_overview_counts();
\echo -- report_attention_students
select count(*) from public.report_attention_students(4);
select count(*) from public.report_attention_students(4);
\echo -- report_class_comparison
select count(*) from public.report_class_comparison(4);
select count(*) from public.report_class_comparison(4);
\echo -- report_exam_averages
select count(*) from public.report_exam_averages(4, null);
select count(*) from public.report_exam_averages(4, null);
\echo -- report_institution_exam_averages
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
\echo -- report_attendance_weeks
select count(*) from public.report_attendance_weeks(4, null);
select count(*) from public.report_attendance_weeks(4, null);
\echo -- report_homework_weeks
select count(*) from public.report_homework_weeks(4, null);
select count(*) from public.report_homework_weeks(4, null);
\echo ==== ogrt
reset role;
select set_config('request.jwt.claim.sub', :'ogrt', false) \g /dev/null
set role authenticated;
\echo -- exam_participant_count
select count(*) from public.exam_participant_count(:'sinav');
select count(*) from public.exam_participant_count(:'sinav');
\echo -- feed_post_authors
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
\echo -- my_lessons_today
select count(*) from public.my_lessons_today(:'org');
select count(*) from public.my_lessons_today(:'org');
\echo -- teacher_overview_counts
select count(*) from public.teacher_overview_counts(:'org');
select count(*) from public.teacher_overview_counts(:'org');
\echo -- payment_overview_counts
select count(*) from public.payment_overview_counts();
select count(*) from public.payment_overview_counts();
\echo -- report_attention_students
select count(*) from public.report_attention_students(4);
select count(*) from public.report_attention_students(4);
\echo -- report_class_comparison
select count(*) from public.report_class_comparison(4);
select count(*) from public.report_class_comparison(4);
\echo -- report_exam_averages
select count(*) from public.report_exam_averages(4, null);
select count(*) from public.report_exam_averages(4, null);
\echo -- report_institution_exam_averages
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
\echo -- report_attendance_weeks
select count(*) from public.report_attendance_weeks(4, null);
select count(*) from public.report_attendance_weeks(4, null);
\echo -- report_homework_weeks
select count(*) from public.report_homework_weeks(4, null);
select count(*) from public.report_homework_weeks(4, null);
\echo ==== ogr_kul
reset role;
select set_config('request.jwt.claim.sub', :'ogr_kul', false) \g /dev/null
set role authenticated;
\echo -- exam_participant_count
select count(*) from public.exam_participant_count(:'sinav');
select count(*) from public.exam_participant_count(:'sinav');
\echo -- feed_post_authors
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
\echo -- my_lessons_today
select count(*) from public.my_lessons_today(:'org');
select count(*) from public.my_lessons_today(:'org');
\echo -- teacher_overview_counts
select count(*) from public.teacher_overview_counts(:'org');
select count(*) from public.teacher_overview_counts(:'org');
\echo -- payment_overview_counts
select count(*) from public.payment_overview_counts();
select count(*) from public.payment_overview_counts();
\echo -- report_attention_students
select count(*) from public.report_attention_students(4);
select count(*) from public.report_attention_students(4);
\echo -- report_class_comparison
select count(*) from public.report_class_comparison(4);
select count(*) from public.report_class_comparison(4);
\echo -- report_exam_averages
select count(*) from public.report_exam_averages(4, null);
select count(*) from public.report_exam_averages(4, null);
\echo -- report_institution_exam_averages
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
\echo -- report_attendance_weeks
select count(*) from public.report_attendance_weeks(4, null);
select count(*) from public.report_attendance_weeks(4, null);
\echo -- report_homework_weeks
select count(*) from public.report_homework_weeks(4, null);
select count(*) from public.report_homework_weeks(4, null);
\echo ==== veli
reset role;
select set_config('request.jwt.claim.sub', :'veli', false) \g /dev/null
set role authenticated;
\echo -- exam_participant_count
select count(*) from public.exam_participant_count(:'sinav');
select count(*) from public.exam_participant_count(:'sinav');
\echo -- feed_post_authors
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
select count(*) from public.feed_post_authors(:'gonderiler'::uuid[]);
\echo -- my_lessons_today
select count(*) from public.my_lessons_today(:'org');
select count(*) from public.my_lessons_today(:'org');
\echo -- teacher_overview_counts
select count(*) from public.teacher_overview_counts(:'org');
select count(*) from public.teacher_overview_counts(:'org');
\echo -- payment_overview_counts
select count(*) from public.payment_overview_counts();
select count(*) from public.payment_overview_counts();
\echo -- report_attention_students
select count(*) from public.report_attention_students(4);
select count(*) from public.report_attention_students(4);
\echo -- report_class_comparison
select count(*) from public.report_class_comparison(4);
select count(*) from public.report_class_comparison(4);
\echo -- report_exam_averages
select count(*) from public.report_exam_averages(4, null);
select count(*) from public.report_exam_averages(4, null);
\echo -- report_institution_exam_averages
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
select count(*) from public.report_institution_exam_averages(:'sinavlar'::uuid[]);
\echo -- report_attendance_weeks
select count(*) from public.report_attendance_weeks(4, null);
select count(*) from public.report_attendance_weeks(4, null);
\echo -- report_homework_weeks
select count(*) from public.report_homework_weeks(4, null);
select count(*) from public.report_homework_weeks(4, null);
