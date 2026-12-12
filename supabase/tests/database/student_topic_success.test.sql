-- Öğrencinin konu konu başarısı (konu bazlı başarı KB2, 2026-12-12).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci · S2 hesapsız öğrenci
--   S3 öğrenci (kâğıdı yok) · V1 S1'in velisi
--
-- Quiz, Matematik 5 soru. A anahtarı "ABC?E", S1 (A) "AB? E";
-- B anahtarı "EDCBA", S2 (B) "EDC  ". A dağılımı: 1–2 Sayılar, 3–5 Fonksiyonlar.
--
-- 1    S1: Sayılar 2/2 doğru; Fonksiyonlar 3 soru, 2 doğru (iptal herkese
--      doğru), 1 yanlış (çift işaret), 0 boş.
-- 2    S2'nin B kitapçığının dağılımı yok: sayılmaz, "dağılımsız" 1 deneme.
-- 3    B dağılımı girilince S2 kendi sırasıyla sayılır (boşlar boş).
-- 4    Tek kitapçıklı bölümde "tek kitapçık" dağılımı kullanılır.
-- 5    S1 kendi sonucunu görür; 6 velisi de görür.
-- 7    S3 başkasının sonucunu göremez (boş gelir).
-- 8    Başka sınıfın öğretmeni göremez (boş gelir).

begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ec100000-0000-0000-0000-0000000ec1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'konu-basarisi-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('ec200000-0000-0000-0000-0000000ec201', 'Konu Başarısı', 'konu-basarisi', 7992);
insert into public.branches (id, organization_id, name, is_default)
values ('ec300000-0000-0000-0000-0000000ec301', 'ec200000-0000-0000-0000-0000000ec201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ec400000-0000-0000-0000-0000000ec401', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec101', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec402', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec102', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec403', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec103', 'student', 'active'),
  ('ec400000-0000-0000-0000-0000000ec404', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec104', 'student', 'active'),
  ('ec400000-0000-0000-0000-0000000ec405', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('ec500000-0000-0000-0000-0000000ec501', 'ec200000-0000-0000-0000-0000000ec201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('ec600000-0000-0000-0000-0000000ec601', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', '12-A'),
  ('ec600000-0000-0000-0000-0000000ec602', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'ec400000-0000-0000-0000-0000000ec401', 'ec500000-0000-0000-0000-0000000ec501'),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec602', 'ec400000-0000-0000-0000-0000000ec402', 'ec500000-0000-0000-0000-0000000ec501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('ec700000-0000-0000-0000-0000000ec701', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', 'ec100000-0000-0000-0000-0000000ec103', 'S1', '701'),
  ('ec700000-0000-0000-0000-0000000ec702', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', null, 'S2', '702'),
  ('ec700000-0000-0000-0000-0000000ec703', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', 'ec100000-0000-0000-0000-0000000ec104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601',
       ('ec700000-0000-0000-0000-0000000ec70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ec800000-0000-0000-0000-0000000ec801', 'ec200000-0000-0000-0000-0000000ec201', 'Veli', 'ec100000-0000-0000-0000-0000000ec105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ec200000-0000-0000-0000-0000000ec201', 'ec700000-0000-0000-0000-0000000ec701', 'ec800000-0000-0000-0000-0000000ec801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec901', 'ec200000-0000-0000-0000-0000000ec201',
        'ec600000-0000-0000-0000-0000000ec601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eca00000-0000-0000-0000-0000000eca01', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

update public.exam_sections set subject_id = 'ec500000-0000-0000-0000-0000000ec501'
where id = 'eca00000-0000-0000-0000-0000000eca01';

-- İkinci deneme: tek kitapçık (A), dağılım "tek kitapçık" olarak girilmiş.
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec902', 'ec200000-0000-0000-0000-0000000ec201',
        'ec600000-0000-0000-0000-0000000ec601', 'Deneme 2', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eca00000-0000-0000-0000-0000000eca02', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec902', 'Geometri', 2);

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec901',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca01", "booklet": "A", "answers": "ABC?E"},
    {"section_id": "eca00000-0000-0000-0000-0000000eca01", "booklet": "B", "answers": "EDCBA"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca01", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "AB? E"},
    {"section_id": "eca00000-0000-0000-0000-0000000eca01", "student_id": "ec700000-0000-0000-0000-0000000ec702", "booklet": "B", "answers": "EDC  "}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca01', 'A',
  '[{"first": 1, "last": 2, "topic": "Sayılar"}, {"first": 3, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb);

-- 1
select is(
  public.student_topic_success('ec700000-0000-0000-0000-0000000ec701') -> 'topics',
  '[{"subject": "Matematik", "topic": "Fonksiyonlar", "questions": 3, "correct": 2, "wrong": 1, "blank": 0, "exams": 1},
    {"subject": "Matematik", "topic": "Sayılar", "questions": 2, "correct": 2, "wrong": 0, "blank": 0, "exams": 1}]'::jsonb,
  'cancelled questions count as correct, a double mark as wrong');

-- 2
select is(
  public.student_topic_success('ec700000-0000-0000-0000-0000000ec702'),
  '{"topics": [], "exams_counted": 0, "exams_without_map": 1}'::jsonb,
  'a booklet without a distribution is not counted, and says so');

select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca01', 'B',
  '[{"first": 1, "last": 3, "topic": "Fonksiyonlar"}, {"first": 4, "last": 5, "topic": "Sayılar"}]'::jsonb);
-- 3
select is(
  public.student_topic_success('ec700000-0000-0000-0000-0000000ec702') -> 'topics',
  '[{"subject": "Matematik", "topic": "Fonksiyonlar", "questions": 3, "correct": 3, "wrong": 0, "blank": 0, "exams": 1},
    {"subject": "Matematik", "topic": "Sayılar", "questions": 2, "correct": 0, "wrong": 0, "blank": 2, "exams": 1}]'::jsonb,
  'booklet B is read in its own order');

select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec902',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca02", "booklet": "A", "answers": "AB"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca02", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "AC"}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca02', '',
  '[{"first": 1, "last": 2, "topic": "Üçgenler"}]'::jsonb);
-- 4
select is(
  (select konu from jsonb_array_elements(
     public.student_topic_success('ec700000-0000-0000-0000-0000000ec701') -> 'topics') as konu
   where konu ->> 'topic' = 'Üçgenler'),
  '{"subject": "Geometri", "topic": "Üçgenler", "questions": 2, "correct": 1, "wrong": 1, "blank": 0, "exams": 1}'::jsonb,
  'a single-booklet section uses the single-booklet distribution');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec103');
-- 5
select is(
  (public.student_topic_success('ec700000-0000-0000-0000-0000000ec701') ->> 'exams_counted')::integer,
  2, 'the student sees their own success');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec105');
-- 6
select is(
  jsonb_array_length(public.student_topic_success('ec700000-0000-0000-0000-0000000ec701') -> 'topics'),
  3, 'the guardian sees it too');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec104');
-- 7
select is(
  public.student_topic_success('ec700000-0000-0000-0000-0000000ec701'),
  '{"topics": [], "exams_counted": 0, "exams_without_map": 0}'::jsonb,
  'another student sees nothing');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec102');
-- 8
select is(
  public.student_topic_success('ec700000-0000-0000-0000-0000000ec701'),
  '{"topics": [], "exams_counted": 0, "exams_without_map": 0}'::jsonb,
  'a teacher of another class sees nothing');

select * from finish();
rollback;
