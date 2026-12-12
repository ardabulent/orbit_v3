-- Bir denemede sınıfın konu konu başarısı (konu bazlı başarı KB3, 2026-12-12).
--
-- Kurulum KB2 testiyle aynı (`student_topic_success.test.sql`): Quiz,
-- Matematik 5 soru; S1 (A) "AB? E" anahtar "ABC?E"; S2 (B) "EDC  "
-- anahtar "EDCBA". A dağılımı: 1–2 Sayılar, 3–5 Fonksiyonlar.
--
-- 1    B dağılımı yokken S2'nin kâğıdı "dağılımsız" sayılır, yalnız S1 toplanır.
-- 2    B dağılımı girilince iki öğrenci toplanır: Sayılar 4 cevap (2 doğru,
--      2 boş), Fonksiyonlar 6 cevap (5 doğru, 1 yanlış).
-- 3    Öğrenci süzgeci verilirse yalnız o öğrenci toplanır.
-- 4    Başka sınıfın öğretmeni hiçbir şey toplamaz.
-- 5    Öğrenci çağırırsa yalnız kendi kâğıdı toplanır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('eb100000-0000-0000-0000-0000000eb1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sinif-konu-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('eb200000-0000-0000-0000-0000000eb201', 'Sınıf Konu', 'sinif-konu', 7993);
insert into public.branches (id, organization_id, name, is_default)
values ('eb300000-0000-0000-0000-0000000eb301', 'eb200000-0000-0000-0000-0000000eb201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('eb400000-0000-0000-0000-0000000eb401', 'eb200000-0000-0000-0000-0000000eb201', null, 'eb100000-0000-0000-0000-0000000eb101', 'teacher', 'active'),
  ('eb400000-0000-0000-0000-0000000eb402', 'eb200000-0000-0000-0000-0000000eb201', null, 'eb100000-0000-0000-0000-0000000eb102', 'teacher', 'active'),
  ('eb400000-0000-0000-0000-0000000eb403', 'eb200000-0000-0000-0000-0000000eb201', null, 'eb100000-0000-0000-0000-0000000eb103', 'student', 'active'),
  ('eb400000-0000-0000-0000-0000000eb404', 'eb200000-0000-0000-0000-0000000eb201', null, 'eb100000-0000-0000-0000-0000000eb104', 'student', 'active'),
  ('eb400000-0000-0000-0000-0000000eb405', 'eb200000-0000-0000-0000-0000000eb201', null, 'eb100000-0000-0000-0000-0000000eb105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('eb500000-0000-0000-0000-0000000eb501', 'eb200000-0000-0000-0000-0000000eb201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('eb600000-0000-0000-0000-0000000eb601', 'eb200000-0000-0000-0000-0000000eb201', 'eb300000-0000-0000-0000-0000000eb301', '12-A'),
  ('eb600000-0000-0000-0000-0000000eb602', 'eb200000-0000-0000-0000-0000000eb201', 'eb300000-0000-0000-0000-0000000eb301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('eb200000-0000-0000-0000-0000000eb201', 'eb600000-0000-0000-0000-0000000eb601', 'eb400000-0000-0000-0000-0000000eb401', 'eb500000-0000-0000-0000-0000000eb501'),
  ('eb200000-0000-0000-0000-0000000eb201', 'eb600000-0000-0000-0000-0000000eb602', 'eb400000-0000-0000-0000-0000000eb402', 'eb500000-0000-0000-0000-0000000eb501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('eb700000-0000-0000-0000-0000000eb701', 'eb200000-0000-0000-0000-0000000eb201', 'eb300000-0000-0000-0000-0000000eb301', 'eb100000-0000-0000-0000-0000000eb103', 'S1', '701'),
  ('eb700000-0000-0000-0000-0000000eb702', 'eb200000-0000-0000-0000-0000000eb201', 'eb300000-0000-0000-0000-0000000eb301', null, 'S2', '702'),
  ('eb700000-0000-0000-0000-0000000eb703', 'eb200000-0000-0000-0000-0000000eb201', 'eb300000-0000-0000-0000-0000000eb301', 'eb100000-0000-0000-0000-0000000eb104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'eb200000-0000-0000-0000-0000000eb201', 'eb600000-0000-0000-0000-0000000eb601',
       ('eb700000-0000-0000-0000-0000000eb70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('eb800000-0000-0000-0000-0000000eb801', 'eb200000-0000-0000-0000-0000000eb201', 'Veli', 'eb100000-0000-0000-0000-0000000eb105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('eb200000-0000-0000-0000-0000000eb201', 'eb700000-0000-0000-0000-0000000eb701', 'eb800000-0000-0000-0000-0000000eb801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('eb900000-0000-0000-0000-0000000eb901', 'eb200000-0000-0000-0000-0000000eb201',
        'eb600000-0000-0000-0000-0000000eb601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eba00000-0000-0000-0000-0000000eba01', 'eb200000-0000-0000-0000-0000000eb201',
        'eb900000-0000-0000-0000-0000000eb901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

update public.exam_sections set subject_id = 'eb500000-0000-0000-0000-0000000eb501'
where id = 'eba00000-0000-0000-0000-0000000eba01';

-- İkinci deneme: tek kitapçık (A), dağılım "tek kitapçık" olarak girilmiş.
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('eb900000-0000-0000-0000-0000000eb902', 'eb200000-0000-0000-0000-0000000eb201',
        'eb600000-0000-0000-0000-0000000eb601', 'Deneme 2', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eba00000-0000-0000-0000-0000000eba02', 'eb200000-0000-0000-0000-0000000eb201',
        'eb900000-0000-0000-0000-0000000eb902', 'Geometri', 2);

select pg_temp.olarak('eb100000-0000-0000-0000-0000000eb101');
select public.record_exam_answer_sheets('eb900000-0000-0000-0000-0000000eb901',
  '[{"section_id": "eba00000-0000-0000-0000-0000000eba01", "booklet": "A", "answers": "ABC?E"},
    {"section_id": "eba00000-0000-0000-0000-0000000eba01", "booklet": "B", "answers": "EDCBA"}]'::jsonb,
  '[{"section_id": "eba00000-0000-0000-0000-0000000eba01", "student_id": "eb700000-0000-0000-0000-0000000eb701", "booklet": "A", "answers": "AB? E"},
    {"section_id": "eba00000-0000-0000-0000-0000000eba01", "student_id": "eb700000-0000-0000-0000-0000000eb702", "booklet": "B", "answers": "EDC  "}]'::jsonb);
select public.save_exam_topic_map('eba00000-0000-0000-0000-0000000eba01', 'A',
  '[{"first": 1, "last": 2, "topic": "Sayılar"}, {"first": 3, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb);

-- 1
select is(
  public.exam_topic_success('eb900000-0000-0000-0000-0000000eb901') - 'topics',
  '{"students_counted": 1, "sheets_without_map": 1}'::jsonb,
  'a booklet without a distribution is left out and counted as such');

select public.save_exam_topic_map('eba00000-0000-0000-0000-0000000eba01', 'B',
  '[{"first": 1, "last": 3, "topic": "Fonksiyonlar"}, {"first": 4, "last": 5, "topic": "Sayılar"}]'::jsonb);
-- 2
select is(
  public.exam_topic_success('eb900000-0000-0000-0000-0000000eb901'),
  '{"topics": [{"subject": "Matematik", "topic": "Fonksiyonlar", "answers": 6, "correct": 5, "wrong": 1, "blank": 0, "students": 2},
               {"subject": "Matematik", "topic": "Sayılar", "answers": 4, "correct": 2, "wrong": 0, "blank": 2, "students": 2}],
    "students_counted": 2, "sheets_without_map": 0}'::jsonb,
  'both booklets are summed, each in its own order');

-- 3
select is(
  public.exam_topic_success('eb900000-0000-0000-0000-0000000eb901',
    array['eb700000-0000-0000-0000-0000000eb701']::uuid[]) -> 'topics' -> 1,
  '{"subject": "Matematik", "topic": "Sayılar", "answers": 2, "correct": 2, "wrong": 0, "blank": 0, "students": 1}'::jsonb,
  'the student filter narrows the sum');

select pg_temp.olarak('eb100000-0000-0000-0000-0000000eb102');
-- 4
select is(
  public.exam_topic_success('eb900000-0000-0000-0000-0000000eb901'),
  '{"topics": [], "students_counted": 0, "sheets_without_map": 0}'::jsonb,
  'a teacher of another class sums nothing');

select pg_temp.olarak('eb100000-0000-0000-0000-0000000eb103');
-- 5
select is(
  (public.exam_topic_success('eb900000-0000-0000-0000-0000000eb901') ->> 'students_counted')::integer,
  1, 'a student only ever sums their own sheet');

select * from finish();
rollback;
