create function pg_temp.yeni_konu(target_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select not public.current_user_must_change_password() as acik,
           public.current_user_admin_org_ids() as yonetici,
           public.current_user_member_org_ids() as uye,
           (
             target_student_id = any (public.current_user_guarded_student_ids())
             or target_student_id = any (public.current_user_own_student_ids())
             or target_student_id = any (public.current_user_taught_student_ids())
             or target_student_id = any (
               public.current_user_duty_class_student_ids(array['all_classes']))
           ) as kisi
  ),
  kagit as (
    select kagit.exam_id,
           kagit.section_id,
           kagit.answers,
           anahtar.answers as anahtar,
           coalesce(
             (select harita.ranges
              from public.exam_topic_maps as harita
              where harita.section_id = kagit.section_id
                and harita.booklet = kagit.booklet
                and jsonb_array_length(harita.ranges) > 0),
             (select harita.ranges
              from public.exam_topic_maps as harita
              where harita.section_id = kagit.section_id
                and harita.booklet = ''
                and jsonb_array_length(harita.ranges) > 0
                and (select count(distinct diger.booklet)
                     from public.exam_answer_keys as diger
                     where diger.section_id = kagit.section_id) <= 1)
           ) as ranges
    from yetki
    join public.exam_answer_sheets as kagit
      on kagit.student_id = target_student_id
     and (kagit.organization_id = any (yetki.yonetici) or yetki.kisi)
    join public.exam_answer_keys as anahtar
      on anahtar.section_id = kagit.section_id
     and anahtar.booklet = kagit.booklet
    join public.exams as sinav
      on sinav.id = kagit.exam_id
     and sinav.archived_at is null
     and sinav.organization_id = any (yetki.uye)
    join public.exam_sections as bolum
      on bolum.id = kagit.section_id
     and bolum.archived_at is null
     and bolum.organization_id = any (yetki.uye)
    where yetki.acik
  ),
  soru as (
    select kagit.exam_id,
           kagit.section_id,
           btrim(aralik ->> 'topic') as topic,
           substr(kagit.anahtar, numara, 1) as dogru,
           substr(kagit.answers, numara, 1) as verilen
    from kagit
    cross join lateral jsonb_array_elements(kagit.ranges) as aralik
    cross join lateral generate_series(
      (aralik ->> 'first')::integer,
      (aralik ->> 'last')::integer
    ) as numara
    where kagit.ranges is not null
  ),
  konu as (
    select coalesce(ders.name, bolum.name) as subject,
           min(soru.topic) as topic,
           count(*)::integer as questions,
           count(*) filter (
             where soru.dogru = '?'
                or (soru.verilen = soru.dogru and soru.verilen not in (' ', '?'))
           )::integer as correct,
           count(*) filter (where soru.dogru <> '?' and soru.verilen = ' ')::integer as blank,
           count(distinct soru.exam_id)::integer as exams
    from soru
    cross join yetki
    join public.exam_sections as bolum on bolum.id = soru.section_id
    left join public.subjects as ders
      on ders.id = bolum.subject_id
     and ders.organization_id = any (yetki.uye)
    group by coalesce(ders.name, bolum.name), lower(soru.topic)
  )
  select jsonb_build_object(
    'topics',
    coalesce(
      (select jsonb_agg(
                jsonb_build_object(
                  'subject', konu.subject,
                  'topic', konu.topic,
                  'questions', konu.questions,
                  'correct', konu.correct,
                  'wrong', konu.questions - konu.correct - konu.blank,
                  'blank', konu.blank,
                  'exams', konu.exams
                )
                order by konu.subject, konu.topic
              )
       from konu),
      '[]'::jsonb
    ),
    'exams_counted',
    (select count(distinct kagit.exam_id) from kagit where kagit.ranges is not null),
    'exams_without_map',
    (select count(distinct kagit.exam_id) from kagit where kagit.ranges is null)
  );
$$;
-- Boşta profil (T3b-5 adayları) — büyük kurum, her şey geri alınan işlemde.
-- Kullanım: psql -v ON_ERROR_STOP=0 -f profil.sql  (yeni_konu.sql önce \i ile)
\timing on
\pset pager off
begin;
set local statement_timeout = '120s';

select organization_id as org from public.organization_memberships
group by 1 order by count(*) desc limit 1 \gset
select user_id as adm from public.organization_memberships
where organization_id = :'org' and role = 'admin' and status = 'active' and branch_id is null limit 1 \gset
-- En çok sınıfa giren öğretmen
select m.user_id as ogrt from public.organization_memberships m
join public.class_teachers ct on ct.membership_id = m.id and ct.archived_at is null
where m.organization_id = :'org' and m.status = 'active'
group by m.user_id order by count(distinct ct.class_id) desc limit 1 \gset
-- En çok sonucu olan öğrenci (hesaplı)
select s.id as ogr, s.auth_user_id as ogr_kul from public.students s
join public.exam_results r on r.student_id = s.id
where s.organization_id = :'org' and s.auth_user_id is not null and s.archived_at is null
group by s.id, s.auth_user_id order by count(*) desc limit 1 \gset
select array_agg(id)::text as ogrenciler from public.students
where organization_id = :'org' and archived_at is null \gset
select array_agg(id)::text as siniflar from public.classes
where organization_id = :'org' and archived_at is null \gset

-- Konu dağılımı yoksa: geçici olarak her bölüme, her kitapçığa 5'er soruluk konular.
insert into public.exam_topic_maps (organization_id, exam_id, section_id, booklet, ranges)
select b.organization_id, b.exam_id, b.id, a.booklet,
       (select jsonb_agg(jsonb_build_object('first', g, 'last', least(g + 4, b.question_count),
                                            'topic', 'Konu ' || ((g - 1) / 5 + 1)))
        from generate_series(1, b.question_count, 5) as g)
from public.exam_sections b
join public.exam_answer_keys a on a.section_id = b.id
where b.organization_id = :'org' and b.question_count > 0
on conflict do nothing;
select count(*) as dagilim from public.exam_topic_maps where organization_id = :'org';

\echo ==== YONETICI
select set_config('request.jwt.claim.sub', :'adm', true) \g /dev/null
set local role authenticated;
\echo ---- yardımcılar (yönetici): ad | ms (100 çağrı)
select 'current_user_active_membership_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_active_membership_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_administered_user_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_administered_user_ids() as v where g > 0 offset 0) w) c;
select 'current_user_attended_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_attended_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_full_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_full_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guarded_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guarded_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_linked_profile_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_linked_profile_ids() as v where g > 0 offset 0) w) c;
select 'current_user_managed_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_managed_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_org_wide_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_org_wide_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_own_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_own_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_scope_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_scope_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_teaching_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_teaching_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'duty_class_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_duty_class_student_ids(array['all_classes']) as v where g > 0 offset 0) w) c;
select count(*) as report_attendance_weeks from public.report_attendance_weeks(4, null);
select count(*) as report_attendance_weeks from public.report_attendance_weeks(4, null);
select count(*) as report_homework_weeks from public.report_homework_weeks(4, null);
select count(*) as report_class_comparison from public.report_class_comparison(4);
select count(*) as report_attention_students from public.report_attention_students(4);
select count(*) as tracking from public.tracking_student_metrics(4, null, null);
select count(*) as latest_exam_scores from public.student_latest_exam_scores(:'ogrenciler'::uuid[]);
select count(*) as latest_exam_scores_500 from public.student_latest_exam_scores((:'ogrenciler'::uuid[])[1:500]);
select count(*) as class_staff_names from public.class_staff_names(:'siniflar'::uuid[]);
select length(public.student_progress_facts(:'ogr')::text) as progress_facts;
select length(public.student_topic_success(:'ogr')::text) as konu_eski;
select length(pg_temp.yeni_konu(:'ogr')::text) as konu_yeni;
select count(*) as attendance_records_okuma from (select id from public.attendance_records limit 1000) x;
select count(*) as homework_assignments_okuma from (select id from public.homework_assignments limit 1000) x;
reset role;

\echo ==== OGRETMEN
select set_config('request.jwt.claim.sub', :'ogrt', true) \g /dev/null
set local role authenticated;
\echo ---- yardımcılar (öğretmen): ad | ms (100 çağrı)
select 'current_user_active_membership_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_active_membership_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_administered_user_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_administered_user_ids() as v where g > 0 offset 0) w) c;
select 'current_user_attended_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_attended_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_full_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_full_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guarded_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guarded_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_linked_profile_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_linked_profile_ids() as v where g > 0 offset 0) w) c;
select 'current_user_managed_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_managed_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_org_wide_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_org_wide_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_own_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_own_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_scope_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_scope_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_teaching_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_teaching_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'duty_class_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_duty_class_student_ids(array['all_classes']) as v where g > 0 offset 0) w) c;
select count(*) as report_attendance_weeks from public.report_attendance_weeks(4, null);
select count(*) as report_homework_weeks from public.report_homework_weeks(4, null);
select count(*) as report_class_comparison from public.report_class_comparison(4);
select count(*) as report_attention_students from public.report_attention_students(4);
select count(*) as latest_exam_scores from public.student_latest_exam_scores(:'ogrenciler'::uuid[]);
select length(public.student_topic_success(:'ogr')::text) as konu_eski;
select length(pg_temp.yeni_konu(:'ogr')::text) as konu_yeni;
select count(*) as attendance_records_okuma from (select id from public.attendance_records limit 1000) x;
reset role;

\echo ==== OGRENCI
select set_config('request.jwt.claim.sub', :'ogr_kul', true) \g /dev/null
set local role authenticated;
select length(public.student_progress_facts(:'ogr')::text) as progress_facts;
select length(public.student_progress_facts(:'ogr')::text) as progress_facts;
select length(public.student_topic_success(:'ogr')::text) as konu_eski;
select length(public.student_topic_success(:'ogr')::text) as konu_eski;
select length(pg_temp.yeni_konu(:'ogr')::text) as konu_yeni;
select length(pg_temp.yeni_konu(:'ogr')::text) as konu_yeni;
select public.student_topic_success(:'ogr') = pg_temp.yeni_konu(:'ogr') as konu_ayni;
select count(*) as latest_exam_scores from public.student_latest_exam_scores(array[:'ogr']::uuid[]);
select count(*) as attendance_records_okuma from (select id from public.attendance_records limit 1000) x;
select count(*) as homework_assignments_okuma from (select id from public.homework_assignments limit 1000) x;
\echo ---- öğrencinin devam okuması (PostgREST'in sorgusuna yakın)
explain (analyze, costs off, timing on, summary on)
select ar.id, ar.status, s.session_date, s.starts_at
from public.attendance_records ar
join public.attendance_sessions s on s.id = ar.session_id
where ar.student_id = :'ogr' and ar.organization_id = :'org'
  and s.archived_at is null and s.session_date >= current_date - 32
limit 500;
\echo ---- yardımcılar (öğrenci): ad | ms (100 çağrı)
select 'current_user_active_membership_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_active_membership_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_administered_user_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_administered_user_ids() as v where g > 0 offset 0) w) c;
select 'current_user_attended_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_attended_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_full_admin_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_full_admin_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guarded_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guarded_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_linked_profile_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_linked_profile_ids() as v where g > 0 offset 0) w) c;
select 'current_user_managed_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_managed_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_branch_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_branch_ids() as v where g > 0 offset 0) w) c;
select 'current_user_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_org_wide_member_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_org_wide_member_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_own_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_own_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_read_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_read_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_scope_org_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_scope_org_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_guardian_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_guardian_ids() as v where g > 0 offset 0) w) c;
select 'current_user_taught_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_taught_student_ids() as v where g > 0 offset 0) w) c;
select 'current_user_teaching_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_teaching_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_class_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_class_ids() as v where g > 0 offset 0) w) c;
select 'current_user_visible_payment_plan_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_visible_payment_plan_ids() as v where g > 0 offset 0) w) c;
select 'duty_class_student_ids' as ad, round(extract(epoch from clock_timestamp() - t0) * 1000) as ms_100 from (select clock_timestamp() as t0) z, lateral (select count(*) from generate_series(1,100) g, lateral (select public.current_user_duty_class_student_ids(array['all_classes']) as v where g > 0 offset 0) w) c;
reset role;
rollback;
