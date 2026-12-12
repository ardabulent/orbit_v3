-- Gelişim özetinin ham sayıları (4.8 R1, 2026-12-12).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci · S2 hesapsız öğrenci
--   S3 öğrenci (aynı sınıf) · V1 S1'in velisi
--
-- 1    Öğretmen S1'in son denemelerini tarih sırasıyla alır; üç sonuçlu
--      denemede ortalama var, iki sonuçluda yok (≥3 kuralı).
-- 2    Pencere içindeki devam sayılır, pencere dışındaki sayılmaz.
-- 3    Teslimi işlenmiş ödev sayılır; işlenmemiş sayılmaz.
-- 4    Toplam hedef net gelir.
-- 5    S1 kendisininkini, 6 velisi çocuğununkini görür.
-- 7    S3 sınıf arkadaşınınkini göremez (null).
-- 8    Başka sınıfın öğretmeni göremez (null).

begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ea100000-0000-0000-0000-0000000ea1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'gelisim-ozeti-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('ea200000-0000-0000-0000-0000000ea201', 'Gelişim Özeti', 'gelisim-ozeti', 7994);
insert into public.branches (id, organization_id, name, is_default)
values ('ea300000-0000-0000-0000-0000000ea301', 'ea200000-0000-0000-0000-0000000ea201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ea400000-0000-0000-0000-0000000ea401', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea101', 'teacher', 'active'),
  ('ea400000-0000-0000-0000-0000000ea402', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea102', 'teacher', 'active'),
  ('ea400000-0000-0000-0000-0000000ea403', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea103', 'student', 'active'),
  ('ea400000-0000-0000-0000-0000000ea404', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea104', 'student', 'active'),
  ('ea400000-0000-0000-0000-0000000ea405', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('ea500000-0000-0000-0000-0000000ea501', 'ea200000-0000-0000-0000-0000000ea201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('ea600000-0000-0000-0000-0000000ea601', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', '12-A'),
  ('ea600000-0000-0000-0000-0000000ea602', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', 'ea400000-0000-0000-0000-0000000ea401', 'ea500000-0000-0000-0000-0000000ea501'),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea602', 'ea400000-0000-0000-0000-0000000ea402', 'ea500000-0000-0000-0000-0000000ea501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('ea700000-0000-0000-0000-0000000ea701', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', 'ea100000-0000-0000-0000-0000000ea103', 'S1', '701'),
  ('ea700000-0000-0000-0000-0000000ea702', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', null, 'S2', '702'),
  ('ea700000-0000-0000-0000-0000000ea703', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', 'ea100000-0000-0000-0000-0000000ea104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601',
       ('ea700000-0000-0000-0000-0000000ea70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ea800000-0000-0000-0000-0000000ea801', 'ea200000-0000-0000-0000-0000000ea201', 'Veli', 'ea100000-0000-0000-0000-0000000ea105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ea200000-0000-0000-0000-0000000ea201', 'ea700000-0000-0000-0000-0000000ea701', 'ea800000-0000-0000-0000-0000000ea801');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;


reset role;
-- İki deneme: D1 üç sonuçlu (ortalama var), D2 iki sonuçlu (ortalama yok).
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values
  ('ea900000-0000-0000-0000-0000000ea901', 'ea200000-0000-0000-0000-0000000ea201',
   'ea600000-0000-0000-0000-0000000ea601', 'D1', public.orbit_today() - 10, 4),
  ('ea900000-0000-0000-0000-0000000ea902', 'ea200000-0000-0000-0000-0000000ea201',
   'ea600000-0000-0000-0000-0000000ea601', 'D2', public.orbit_today() - 3, 4);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values
  ('ead00000-0000-0000-0000-0000000ead01', 'ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea901', 'Matematik', 60),
  ('ead00000-0000-0000-0000-0000000ead02', 'ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea902', 'Matematik', 60);
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
values
  ('ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea901', 'ead00000-0000-0000-0000-0000000ead01', 'ea700000-0000-0000-0000-0000000ea701', 50, 0),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea901', 'ead00000-0000-0000-0000-0000000ead01', 'ea700000-0000-0000-0000-0000000ea702', 40, 0),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea901', 'ead00000-0000-0000-0000-0000000ead01', 'ea700000-0000-0000-0000-0000000ea703', 30, 0),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea902', 'ead00000-0000-0000-0000-0000000ead02', 'ea700000-0000-0000-0000-0000000ea701', 44, 0),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea900000-0000-0000-0000-0000000ea902', 'ead00000-0000-0000-0000-0000000ead02', 'ea700000-0000-0000-0000-0000000ea702', 41, 0);

-- Devam: pencere içinde bir geldi, bir gelmedi; pencere dışında bir gelmedi.
insert into public.attendance_sessions (id, organization_id, class_id, session_date)
values
  ('eab00000-0000-0000-0000-0000000eab01', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', public.orbit_today()),
  ('eab00000-0000-0000-0000-0000000eab02', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', date_trunc('week', public.orbit_today())::date - 21),
  ('eab00000-0000-0000-0000-0000000eab03', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', date_trunc('week', public.orbit_today())::date - 22);
insert into public.attendance_records (organization_id, session_id, student_id, status)
values
  ('ea200000-0000-0000-0000-0000000ea201', 'eab00000-0000-0000-0000-0000000eab01', 'ea700000-0000-0000-0000-0000000ea701', 'present'),
  ('ea200000-0000-0000-0000-0000000ea201', 'eab00000-0000-0000-0000-0000000eab02', 'ea700000-0000-0000-0000-0000000ea701', 'absent'),
  ('ea200000-0000-0000-0000-0000000ea201', 'eab00000-0000-0000-0000-0000000eab03', 'ea700000-0000-0000-0000-0000000ea701', 'absent');

-- Ödev: işlenmiş iki ödev (biri teslim), işlenmemiş bir ödev.
insert into public.homework_assignments (id, organization_id, class_id, title, assigned_on, due_date, submissions_recorded_at)
values
  ('eac00000-0000-0000-0000-0000000eac01', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', 'Ö1', public.orbit_today() - 5, public.orbit_today() - 2, now()),
  ('eac00000-0000-0000-0000-0000000eac02', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', 'Ö2', public.orbit_today() - 5, public.orbit_today() - 1, now()),
  ('eac00000-0000-0000-0000-0000000eac03', 'ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', 'Ö3', public.orbit_today() - 5, public.orbit_today() - 1, null);
-- Teslimi kaydeden üyeyi tetikleyici çağırandan yazar: öğretmen olarak eklenir.
select set_config('request.jwt.claims', '{"sub": "ea100000-0000-0000-0000-0000000ea101", "role": "authenticated"}', true);
insert into public.homework_submissions (organization_id, homework_id, student_id)
values ('ea200000-0000-0000-0000-0000000ea201', 'eac00000-0000-0000-0000-0000000eac01', 'ea700000-0000-0000-0000-0000000ea701');
select set_config('request.jwt.claims', '', true);

insert into public.student_targets (organization_id, student_id, subject_id, target_net, set_by_membership_id)
values ('ea200000-0000-0000-0000-0000000ea201', 'ea700000-0000-0000-0000-0000000ea701', null, 60, 'ea400000-0000-0000-0000-0000000ea401');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea101');
-- 1
select is(
  (select jsonb_agg(jsonb_build_object('name', n ->> 'name', 'net', n -> 'net', 'average', n -> 'average', 'scope', n ->> 'scope'))
   from jsonb_array_elements(public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701') -> 'nets') as n),
  '[{"name": "D1", "net": 50, "average": 40, "scope": "class"}, {"name": "D2", "net": 44, "average": null, "scope": "class"}]'::jsonb,
  'last exams in date order; an average needs three results');
-- 2
select is(
  public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701') -> 'attendance',
  '{"lessons": 2, "present": 1, "late": 0, "absent": 1}'::jsonb,
  'attendance inside the four-week window only');
-- 3
select is(
  public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701') -> 'homework',
  '{"expected": 2, "submitted": 1}'::jsonb,
  'only homework whose submissions were recorded');
-- 4
select is(
  (public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701') ->> 'target_net')::numeric,
  60::numeric, 'the total target net');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea103');
-- 5
select isnt(public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701'), null,
  'the student sees their own');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea105');
-- 6
select isnt(public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701'), null,
  'the guardian sees their child');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea104');
-- 7
select is(public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701'), null,
  'a classmate sees nothing');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea102');
-- 8
select is(public.student_progress_facts('ea700000-0000-0000-0000-0000000ea701'), null,
  'a teacher of another class sees nothing');

select * from finish();
rollback;
