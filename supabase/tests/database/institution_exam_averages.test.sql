-- Öğretmen kurum ortalamasını isimsiz görür (4.8 R2, 2026-12-12).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1, S3 öğrenci · V1 S1'in velisi
--   12-A'da S1–S3, 12-B'de S4–S6 (hesapsız).
--
-- 1    T1 kurum geneli denemenin BÜTÜN sonuçlarının ortalamasını alır
--      (6 sonuç, kendi sınıfı değil).
-- 2    5'ten az sonuçlu kurum denemesinde sayı var, ortalama yok.
-- 3    Sınıfa özel deneme hiç dönmez.
-- 4    Şube geneli deneme "branch" diye döner.
-- 5    Öğrenci kurum denemesini görse de satır almaz.
-- 6    Veli satır almaz.
-- 7    service_role ve authenticated çalıştırabilir, anon çalıştıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e9100000-0000-0000-0000-0000000e91' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'kurum-ortalamasi-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('e9200000-0000-0000-0000-0000000e9201', 'Kurum Ortalaması', 'kurum-ortalamasi', 7995);
insert into public.branches (id, organization_id, name, is_default)
values ('e9300000-0000-0000-0000-0000000e9301', 'e9200000-0000-0000-0000-0000000e9201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('e9400000-0000-0000-0000-0000000e9401', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9100000-0000-0000-0000-0000000e9101', 'teacher', 'active'),
  ('e9400000-0000-0000-0000-0000000e9402', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9100000-0000-0000-0000-0000000e9102', 'teacher', 'active'),
  ('e9400000-0000-0000-0000-0000000e9403', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9100000-0000-0000-0000-0000000e9103', 'student', 'active'),
  ('e9400000-0000-0000-0000-0000000e9404', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9100000-0000-0000-0000-0000000e9104', 'student', 'active'),
  ('e9400000-0000-0000-0000-0000000e9405', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9100000-0000-0000-0000-0000000e9105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('e9500000-0000-0000-0000-0000000e9501', 'e9200000-0000-0000-0000-0000000e9201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('e9600000-0000-0000-0000-0000000e9601', 'e9200000-0000-0000-0000-0000000e9201', 'e9300000-0000-0000-0000-0000000e9301', '12-A'),
  ('e9600000-0000-0000-0000-0000000e9602', 'e9200000-0000-0000-0000-0000000e9201', 'e9300000-0000-0000-0000-0000000e9301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('e9200000-0000-0000-0000-0000000e9201', 'e9600000-0000-0000-0000-0000000e9601', 'e9400000-0000-0000-0000-0000000e9401', 'e9500000-0000-0000-0000-0000000e9501'),
  ('e9200000-0000-0000-0000-0000000e9201', 'e9600000-0000-0000-0000-0000000e9602', 'e9400000-0000-0000-0000-0000000e9402', 'e9500000-0000-0000-0000-0000000e9501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('e9700000-0000-0000-0000-0000000e9701', 'e9200000-0000-0000-0000-0000000e9201', 'e9300000-0000-0000-0000-0000000e9301', 'e9100000-0000-0000-0000-0000000e9103', 'S1', '701'),
  ('e9700000-0000-0000-0000-0000000e9702', 'e9200000-0000-0000-0000-0000000e9201', 'e9300000-0000-0000-0000-0000000e9301', null, 'S2', '702'),
  ('e9700000-0000-0000-0000-0000000e9703', 'e9200000-0000-0000-0000-0000000e9201', 'e9300000-0000-0000-0000-0000000e9301', 'e9100000-0000-0000-0000-0000000e9104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9600000-0000-0000-0000-0000000e9601',
       ('e9700000-0000-0000-0000-0000000e970' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('e9800000-0000-0000-0000-0000000e9801', 'e9200000-0000-0000-0000-0000000e9201', 'Veli', 'e9100000-0000-0000-0000-0000000e9105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('e9200000-0000-0000-0000-0000000e9201', 'e9700000-0000-0000-0000-0000000e9701', 'e9800000-0000-0000-0000-0000000e9801');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;


-- 12-B'ye üç hesapsız öğrenci daha.
insert into public.students (id, organization_id, branch_id, full_name, student_number)
select ('e9700000-0000-0000-0000-0000000e970' || n)::uuid, 'e9200000-0000-0000-0000-0000000e9201',
       'e9300000-0000-0000-0000-0000000e9301', 'S' || n, '70' || n
from generate_series(4, 6) as n;
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9600000-0000-0000-0000-0000000e9602',
       ('e9700000-0000-0000-0000-0000000e970' || n)::uuid
from generate_series(4, 6) as n;

-- K1 kurum geneli (6 sonuç), K2 kurum geneli (4 sonuç), SN sınıfa özel,
-- SB şube geneli (5 sonuç).
insert into public.exams (id, organization_id, class_id, branch_id, name, exam_date, net_penalty)
values
  ('e9900000-0000-0000-0000-0000000e9901', 'e9200000-0000-0000-0000-0000000e9201', null, null, 'K1', public.orbit_today() - 9, 4),
  ('e9900000-0000-0000-0000-0000000e9902', 'e9200000-0000-0000-0000-0000000e9201', null, null, 'K2', public.orbit_today() - 8, 4),
  ('e9900000-0000-0000-0000-0000000e9903', 'e9200000-0000-0000-0000-0000000e9201', 'e9600000-0000-0000-0000-0000000e9601', null, 'SN', public.orbit_today() - 7, 4),
  ('e9900000-0000-0000-0000-0000000e9904', 'e9200000-0000-0000-0000-0000000e9201', null, 'e9300000-0000-0000-0000-0000000e9301', 'SB', public.orbit_today() - 6, 4);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
select ('e9d00000-0000-0000-0000-0000000e9d0' || n)::uuid, 'e9200000-0000-0000-0000-0000000e9201',
       ('e9900000-0000-0000-0000-0000000e990' || n)::uuid, 'Matematik', 60
from generate_series(1, 4) as n;
-- K1: S1..S6 = 10,20,30,40,50,60 (ortalama 35; 12-A'nın kendi ortalaması 20).
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9900000-0000-0000-0000-0000000e9901',
       'e9d00000-0000-0000-0000-0000000e9d01', ('e9700000-0000-0000-0000-0000000e970' || n)::uuid, n * 10, 0
from generate_series(1, 6) as n;
-- K2: dört sonuç.
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9900000-0000-0000-0000-0000000e9902',
       'e9d00000-0000-0000-0000-0000000e9d02', ('e9700000-0000-0000-0000-0000000e970' || n)::uuid, 20, 0
from generate_series(1, 4) as n;
-- SN: 12-A'nın üç öğrencisi.
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9900000-0000-0000-0000-0000000e9903',
       'e9d00000-0000-0000-0000-0000000e9d03', ('e9700000-0000-0000-0000-0000000e970' || n)::uuid, 20, 0
from generate_series(1, 3) as n;
-- SB: beş sonuç, hepsi 30.
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
select 'e9200000-0000-0000-0000-0000000e9201', 'e9900000-0000-0000-0000-0000000e9904',
       'e9d00000-0000-0000-0000-0000000e9d04', ('e9700000-0000-0000-0000-0000000e970' || n)::uuid, 30, 0
from generate_series(1, 5) as n;

create function pg_temp.ortalamalar() returns jsonb language sql as $$
  select coalesce(jsonb_object_agg(r.exam_id, jsonb_build_object(
           'scope', r.scope, 'count', r.result_count, 'net', r.average_net)), '{}'::jsonb)
  from public.report_institution_exam_averages(array[
    'e9900000-0000-0000-0000-0000000e9901', 'e9900000-0000-0000-0000-0000000e9902',
    'e9900000-0000-0000-0000-0000000e9903', 'e9900000-0000-0000-0000-0000000e9904']::uuid[]) as r;
$$;
grant execute on function pg_temp.ortalamalar() to authenticated;

select pg_temp.olarak('e9100000-0000-0000-0000-0000000e9101');
-- 1
select is(pg_temp.ortalamalar() -> 'e9900000-0000-0000-0000-0000000e9901',
  '{"scope": "organization", "count": 6, "net": 35.00}'::jsonb,
  'the teacher gets the average of every result of an institution exam');
-- 2
select is(pg_temp.ortalamalar() -> 'e9900000-0000-0000-0000-0000000e9902',
  '{"scope": "organization", "count": 4, "net": null}'::jsonb,
  'fewer than five results: no average');
-- 3
select ok(not pg_temp.ortalamalar() ? 'e9900000-0000-0000-0000-0000000e9903',
  'a class exam is not listed');
-- 4
select is(pg_temp.ortalamalar() -> 'e9900000-0000-0000-0000-0000000e9904',
  '{"scope": "branch", "count": 5, "net": 30.00}'::jsonb,
  'a branch exam is labelled branch');

select pg_temp.olarak('e9100000-0000-0000-0000-0000000e9103');
-- 5
select is(pg_temp.ortalamalar(), '{}'::jsonb, 'a student gets nothing');

select pg_temp.olarak('e9100000-0000-0000-0000-0000000e9105');
-- 6
select is(pg_temp.ortalamalar(), '{}'::jsonb, 'a guardian gets nothing');

reset role;
-- 7
select ok(
  has_function_privilege('authenticated', 'public.report_institution_exam_averages(uuid[])', 'execute')
  and has_function_privilege('service_role', 'public.report_institution_exam_averages(uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.report_institution_exam_averages(uuid[])', 'execute'),
  'authenticated and service_role may call it, anon may not');

select * from finish();
rollback;
