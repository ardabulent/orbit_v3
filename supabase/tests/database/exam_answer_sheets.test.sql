-- Optik cevap kâğıdı ve anahtarı (ana plan 4.20 C, 2026-12-02).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci (kâğıdı var)
--   S3 öğrenci (aynı sınıf, kâğıdı yok) · V1 S1'in velisi
--
-- 1–2  Öğretmen anahtar + iki kâğıt kaydeder; tek iz düşer (yalnız sayılar).
-- 3    Dizi uzunluğu bölümün soru sayısıyla tutmazsa reddedilir.
-- 4    Başka sınıfın öğretmeni kaydedemez.
-- 5    Tabloya doğrudan yazılamaz.
-- 6–7  S1 yalnız kendi kâğıdını ve anahtarı görür.
-- 8    S3'ün kâğıdı yok: anahtarı göremez (sonuçtan önce anahtar açılmaz).
-- 9    Veli çocuğunun kâğıdını görür.
-- 10   Başka sınıfın öğretmeni kâğıdı görmez.
-- 11   "Sınava girmedi" işaretli öğrenciye kâğıt yazılmaz.
-- 12   Yeniden kayıt üzerine yazar (satır sayısı artmaz).

begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ee100000-0000-0000-0000-0000000ee1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'cevap-kagidi-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('ee200000-0000-0000-0000-0000000ee201', 'Cevap Kâğıdı', 'cevap-kagidi', 7990);
insert into public.branches (id, organization_id, name, is_default)
values ('ee300000-0000-0000-0000-0000000ee301', 'ee200000-0000-0000-0000-0000000ee201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ee400000-0000-0000-0000-0000000ee401', 'ee200000-0000-0000-0000-0000000ee201', null, 'ee100000-0000-0000-0000-0000000ee101', 'teacher', 'active'),
  ('ee400000-0000-0000-0000-0000000ee402', 'ee200000-0000-0000-0000-0000000ee201', null, 'ee100000-0000-0000-0000-0000000ee102', 'teacher', 'active'),
  ('ee400000-0000-0000-0000-0000000ee403', 'ee200000-0000-0000-0000-0000000ee201', null, 'ee100000-0000-0000-0000-0000000ee103', 'student', 'active'),
  ('ee400000-0000-0000-0000-0000000ee404', 'ee200000-0000-0000-0000-0000000ee201', null, 'ee100000-0000-0000-0000-0000000ee104', 'student', 'active'),
  ('ee400000-0000-0000-0000-0000000ee405', 'ee200000-0000-0000-0000-0000000ee201', null, 'ee100000-0000-0000-0000-0000000ee105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('ee500000-0000-0000-0000-0000000ee501', 'ee200000-0000-0000-0000-0000000ee201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('ee600000-0000-0000-0000-0000000ee601', 'ee200000-0000-0000-0000-0000000ee201', 'ee300000-0000-0000-0000-0000000ee301', '12-A'),
  ('ee600000-0000-0000-0000-0000000ee602', 'ee200000-0000-0000-0000-0000000ee201', 'ee300000-0000-0000-0000-0000000ee301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('ee200000-0000-0000-0000-0000000ee201', 'ee600000-0000-0000-0000-0000000ee601', 'ee400000-0000-0000-0000-0000000ee401', 'ee500000-0000-0000-0000-0000000ee501'),
  ('ee200000-0000-0000-0000-0000000ee201', 'ee600000-0000-0000-0000-0000000ee602', 'ee400000-0000-0000-0000-0000000ee402', 'ee500000-0000-0000-0000-0000000ee501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('ee700000-0000-0000-0000-0000000ee701', 'ee200000-0000-0000-0000-0000000ee201', 'ee300000-0000-0000-0000-0000000ee301', 'ee100000-0000-0000-0000-0000000ee103', 'S1', '701'),
  ('ee700000-0000-0000-0000-0000000ee702', 'ee200000-0000-0000-0000-0000000ee201', 'ee300000-0000-0000-0000-0000000ee301', null, 'S2', '702'),
  ('ee700000-0000-0000-0000-0000000ee703', 'ee200000-0000-0000-0000-0000000ee201', 'ee300000-0000-0000-0000-0000000ee301', 'ee100000-0000-0000-0000-0000000ee104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ee200000-0000-0000-0000-0000000ee201', 'ee600000-0000-0000-0000-0000000ee601',
       ('ee700000-0000-0000-0000-0000000ee70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ee800000-0000-0000-0000-0000000ee801', 'ee200000-0000-0000-0000-0000000ee201', 'Veli', 'ee100000-0000-0000-0000-0000000ee105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ee200000-0000-0000-0000-0000000ee201', 'ee700000-0000-0000-0000-0000000ee701', 'ee800000-0000-0000-0000-0000000ee801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ee900000-0000-0000-0000-0000000ee901', 'ee200000-0000-0000-0000-0000000ee201',
        'ee600000-0000-0000-0000-0000000ee601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eea00000-0000-0000-0000-0000000eea01', 'ee200000-0000-0000-0000-0000000ee201',
        'ee900000-0000-0000-0000-0000000ee901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee101');

-- 1
select is(
  public.record_exam_answer_sheets('ee900000-0000-0000-0000-0000000ee901',
    '[{"section_id": "eea00000-0000-0000-0000-0000000eea01", "booklet": "A", "answers": "ABC?E"}]'::jsonb,
    '[{"section_id": "eea00000-0000-0000-0000-0000000eea01", "student_id": "ee700000-0000-0000-0000-0000000ee701", "booklet": "A", "answers": "AB? E"},
      {"section_id": "eea00000-0000-0000-0000-0000000eea01", "student_id": "ee700000-0000-0000-0000-0000000ee702", "booklet": "A", "answers": "EDCBA"}]'::jsonb),
  2, 'the class teacher records the key and two sheets');

reset role;
-- 2
select is(
  (select metadata from public.audit_events
   where organization_id = 'ee200000-0000-0000-0000-0000000ee201'
     and action = 'exam.answer_sheets_recorded'),
  '{"keys": 1, "sheets": 2}'::jsonb, 'one trace per save, only counts');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee101');
-- 3
select throws_ok(
  $$select public.record_exam_answer_sheets('ee900000-0000-0000-0000-0000000ee901', '[]'::jsonb,
      '[{"section_id": "eea00000-0000-0000-0000-0000000eea01", "student_id": "ee700000-0000-0000-0000-0000000ee702", "answers": "ABC"}]'::jsonb)$$,
  '22023', null, 'a sheet must be as long as the section');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee102');
-- 4
select throws_ok(
  $$select public.record_exam_answer_sheets('ee900000-0000-0000-0000-0000000ee901', '[]'::jsonb, '[]'::jsonb)$$,
  '42501', null, 'a teacher of another class cannot record sheets');

-- 5
select throws_ok(
  $$insert into public.exam_answer_sheets (organization_id, exam_id, section_id, student_id, answers)
    values ('ee200000-0000-0000-0000-0000000ee201', 'ee900000-0000-0000-0000-0000000ee901',
            'eea00000-0000-0000-0000-0000000eea01', 'ee700000-0000-0000-0000-0000000ee702', 'AAAAA')$$,
  '42501', null, 'nobody writes the table directly');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee103');
-- 6
select results_eq(
  $$select answers from public.exam_answer_sheets$$,
  $$values ('AB? E'::text)$$,
  'a student sees only their own sheet');
-- 7
select is((select count(*)::int from public.exam_answer_keys), 1, 'a student with a sheet sees the key');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee104');
-- 8
select is((select count(*)::int from public.exam_answer_keys), 0,
  'a student without a sheet does not see the key (no key before results)');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee105');
-- 9
select is((select count(*)::int from public.exam_answer_sheets), 1, 'a guardian sees their child''s sheet');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee102');
-- 10
select is((select count(*)::int from public.exam_answer_sheets), 0, 'a teacher of another class sees no sheet');

reset role;
insert into public.exam_absences (organization_id, exam_id, student_id)
values ('ee200000-0000-0000-0000-0000000ee201', 'ee900000-0000-0000-0000-0000000ee901', 'ee700000-0000-0000-0000-0000000ee703');

select pg_temp.olarak('ee100000-0000-0000-0000-0000000ee101');
-- 11
select throws_ok(
  $$select public.record_exam_answer_sheets('ee900000-0000-0000-0000-0000000ee901', '[]'::jsonb,
      '[{"section_id": "eea00000-0000-0000-0000-0000000eea01", "student_id": "ee700000-0000-0000-0000-0000000ee703", "answers": "AAAAA"}]'::jsonb)$$,
  '22023', null, 'no sheet for a student marked absent');

-- 12
select public.record_exam_answer_sheets('ee900000-0000-0000-0000-0000000ee901', '[]'::jsonb,
  '[{"section_id": "eea00000-0000-0000-0000-0000000eea01", "student_id": "ee700000-0000-0000-0000-0000000ee702", "booklet": "B", "answers": "AAAAA"}]'::jsonb);
reset role;
select is(
  (select count(*)::int || ':' || max(answers) from public.exam_answer_sheets
   where exam_id = 'ee900000-0000-0000-0000-0000000ee901'),
  '2:AB? E', 'saving again overwrites; rows do not multiply');

select * from finish();
rollback;
