-- Kurum içi sınavda "yanlış doğruyu götürmez" (net_penalty = 0, 2026-12-02).
--
-- 1  Ceza 0 kabul edilir; 1 ve 11 reddedilir.
-- 2  Ceza 0 sınavda net = doğru (yanlış düşmez); sıfıra bölme yok.
-- 3  Aynı kurumda ceza 4 sınav eskisi gibi: doğru − yanlış/4.
-- 4  Ders ortalaması (exam_averages; 3 sonuçtan azsa gizli) ceza 0'da yanlış düşmeden.
-- 5  net_value: ceza 0 → doğru; ceza 3 → doğru − yanlış/3.
-- 6  Ceza 0 sınav "netli" sayılır: tek puan yazılamaz (enforce_section_result_fits ile aynı ayrım).

begin;

create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('ed100000-0000-0000-0000-0000000ed101', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'net-sifir@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code)
values ('ed200000-0000-0000-0000-0000000ed201', 'Net Sıfır', 'net-sifir', 7989);
insert into public.branches (id, organization_id, name, is_default)
values ('ed300000-0000-0000-0000-0000000ed301', 'ed200000-0000-0000-0000-0000000ed201', 'Merkez', true);
insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
values ('ed200000-0000-0000-0000-0000000ed201', null, 'ed100000-0000-0000-0000-0000000ed101', 'admin', 'active');
insert into public.classes (id, organization_id, branch_id, name)
values ('ed500000-0000-0000-0000-0000000ed501', 'ed200000-0000-0000-0000-0000000ed201', 'ed300000-0000-0000-0000-0000000ed301', '9-A');
insert into public.students (id, organization_id, branch_id, full_name)
select ('ed600000-0000-0000-0000-0000000ed60' || n)::uuid, 'ed200000-0000-0000-0000-0000000ed201',
       'ed300000-0000-0000-0000-0000000ed301', 'Deneme Öğrenci ' || n
from generate_series(1, 3) as n;
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ed200000-0000-0000-0000-0000000ed201', 'ed500000-0000-0000-0000-0000000ed501',
       ('ed600000-0000-0000-0000-0000000ed60' || n)::uuid
from generate_series(1, 3) as n;

-- 1
select throws_ok(
  $$insert into public.exams (organization_id, class_id, name, exam_date, net_penalty)
    values ('ed200000-0000-0000-0000-0000000ed201', 'ed500000-0000-0000-0000-0000000ed501', 'Bir', public.orbit_today(), 1)$$,
  '23514', null, 'a penalty of 1 is still refused');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values
  ('ed700000-0000-0000-0000-0000000ed701', 'ed200000-0000-0000-0000-0000000ed201', 'ed500000-0000-0000-0000-0000000ed501', 'Quiz', public.orbit_today(), 0),
  ('ed700000-0000-0000-0000-0000000ed702', 'ed200000-0000-0000-0000-0000000ed201', 'ed500000-0000-0000-0000-0000000ed501', 'Deneme', public.orbit_today(), 4);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values
  ('ed800000-0000-0000-0000-0000000ed801', 'ed200000-0000-0000-0000-0000000ed201', 'ed700000-0000-0000-0000-0000000ed701', 'Matematik', 20),
  ('ed800000-0000-0000-0000-0000000ed802', 'ed200000-0000-0000-0000-0000000ed201', 'ed700000-0000-0000-0000-0000000ed702', 'Matematik', 20);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'ed100000-0000-0000-0000-0000000ed101', true);

select public.record_exam_section_results('ed700000-0000-0000-0000-0000000ed701',
  '[{"section_id": "ed800000-0000-0000-0000-0000000ed801", "student_id": "ed600000-0000-0000-0000-0000000ed601", "correct": 12, "wrong": 6},
    {"section_id": "ed800000-0000-0000-0000-0000000ed801", "student_id": "ed600000-0000-0000-0000-0000000ed602", "correct": 10, "wrong": 10},
    {"section_id": "ed800000-0000-0000-0000-0000000ed801", "student_id": "ed600000-0000-0000-0000-0000000ed603", "correct": 14, "wrong": 2}]'::jsonb);
select public.record_exam_section_results('ed700000-0000-0000-0000-0000000ed702',
  '[{"section_id": "ed800000-0000-0000-0000-0000000ed802", "student_id": "ed600000-0000-0000-0000-0000000ed601", "correct": 12, "wrong": 6}]'::jsonb);

-- 2
select is(
  (select score from public.exam_results
   where exam_id = 'ed700000-0000-0000-0000-0000000ed701' and student_id = 'ed600000-0000-0000-0000-0000000ed601'),
  12.00::numeric, 'penalty 0: net equals correct, wrong answers cost nothing');

-- 3
select is(
  (select score from public.exam_results
   where exam_id = 'ed700000-0000-0000-0000-0000000ed702' and student_id = 'ed600000-0000-0000-0000-0000000ed601'),
  10.50::numeric, 'penalty 4 is unchanged: 12 − 6/4');

-- 4
select is(
  (select average from public.exam_averages(array['ed700000-0000-0000-0000-0000000ed701']::uuid[])
   where section_id = 'ed800000-0000-0000-0000-0000000ed801'),
  12.00::numeric, 'the subject average does not deduct wrong answers either (no division by zero)');

reset role;

-- 5
select is(public.net_value(12, 6, 0::smallint), 12::numeric, 'net_value: penalty 0 keeps the correct count');
select is(round(public.net_value(12, 6, 3::smallint), 2), 10.00::numeric, 'net_value: penalty 3 deducts a third');

-- 6
select throws_ok(
  $$select public.record_exam_results('ed700000-0000-0000-0000-0000000ed701',
      '[{"student_id": "ed600000-0000-0000-0000-0000000ed601", "score": 50}]'::jsonb)$$,
  null, null, 'a penalty-0 exam is a net exam: a single score cannot be written');

select * from finish();
rollback;
