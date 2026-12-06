-- K2a: kurulum sihirbazının gerçek durumu (2026-12-07).
--
-- Kurum K (7920): 01 yönetici, 02 öğretmen (branşlı), 03 öğretmen
-- (branşsız, ilk girişini yapmadı), 04 öğrenci hesabı. İki sınıf; birinin
-- ataması, haftalık saati ve programı var.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('d2e1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'kurulum-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'd2e1%';
update public.profiles set must_change_password = true where id = 'd2e10003-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code)
values ('d2e20001-0000-0000-0000-000000000000', 'Kurulum Dershanesi', 'kurulum-dershanesi', 7920);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('d2e20001-0000-0000-0000-000000000000', 'd2e10001-0000-0000-0000-000000000000', 'admin', 'active');

-- 1 · Boş kurum
set local role authenticated;
select pg_temp.olarak('d2e10001-0000-0000-0000-000000000000');
select is(
  (select public.organization_setup_status('d2e20001-0000-0000-0000-000000000000')
          - 'organization_named' - 'first_login_code' - 'branches'),
  '{"subjects": 0, "teachers": 0, "classes": 0, "students": 0, "timetable": false,
    "teachers_with_subjects": 0, "students_with_guardian": 0, "classes_with_teachers": 0,
    "classes_with_weekly_hours": 0, "classes_with_schedule": 0, "students_with_payment_plan": 0,
    "people_with_account": 0, "people_logged_in": 0}'::jsonb,
  'a new institution starts with every count at zero');
reset role;

-- Kurulum
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('d2e30002-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'd2e10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('d2e30003-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'd2e10003-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('d2e30004-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'd2e10004-0000-0000-0000-000000000000', 'student', 'active');
insert into public.subjects (id, organization_id, name) values
  ('d2e40001-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'Matematik');
insert into public.teacher_subjects (organization_id, membership_id, subject_id)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e30002-0000-0000-0000-000000000000', 'd2e40001-0000-0000-0000-000000000000');
insert into public.classes (id, organization_id, name) values
  ('d2e50001-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', '12-A'),
  ('d2e50002-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', '12-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e50001-0000-0000-0000-000000000000', 'd2e30002-0000-0000-0000-000000000000', 'd2e40001-0000-0000-0000-000000000000');
insert into public.class_weekly_hours (organization_id, class_id, subject_id, hours)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e50001-0000-0000-0000-000000000000', 'd2e40001-0000-0000-0000-000000000000', 4);
insert into public.schedule_entries (organization_id, class_id, subject_id, day_of_week, starts_at, ends_at)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e50001-0000-0000-0000-000000000000', 'd2e40001-0000-0000-0000-000000000000', 1, '09:00', '09:40');
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('d2e60001-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'Ada Bir', 'd2e10004-0000-0000-0000-000000000000'),
  ('d2e60002-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'Can İki', null);
insert into public.guardians (id, organization_id, full_name)
values ('d2e70001-0000-0000-0000-000000000000', 'd2e20001-0000-0000-0000-000000000000', 'Veli Bir');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e60001-0000-0000-0000-000000000000', 'd2e70001-0000-0000-0000-000000000000');
insert into public.payment_plans (organization_id, student_id, name, total_amount)
values ('d2e20001-0000-0000-0000-000000000000', 'd2e60002-0000-0000-0000-000000000000', 'Yıllık', 1000);

set local role authenticated;
select pg_temp.olarak('d2e10001-0000-0000-0000-000000000000');
create temp table durum as
select public.organization_setup_status('d2e20001-0000-0000-0000-000000000000') as s;

-- 2
select is((select (s ->> 'teachers')::int || '/' || (s ->> 'teachers_with_subjects') from durum), '2/1',
  'teachers are counted with how many have a subject');
-- 3
select is((select (s ->> 'students')::int || '/' || (s ->> 'students_with_guardian') from durum), '2/1',
  'students are counted with how many have a guardian');
-- 4
select is((select (s ->> 'classes')::int || '/' || (s ->> 'classes_with_teachers') || '/'
                  || (s ->> 'classes_with_weekly_hours') || '/' || (s ->> 'classes_with_schedule') from durum),
  '2/1/1/1', 'classes are counted with assignments, weekly hours and a timetable');
-- 5
select is((select (s ->> 'students_with_payment_plan')::int from durum), 1, 'payment plans are counted per student');
-- 6 · Hesaplar: iki öğretmen + hesaplı bir öğrenci; ilk girişi yapan öğretmen + öğrenci
select is((select (s ->> 'people_with_account')::int || '/' || (s ->> 'people_logged_in') from durum), '3/2',
  'accounts and first logins are counted');
-- 7 · Kurum kodu tetikleyiciyle oluşur
select ok((select (s ->> 'first_login_code')::boolean from durum), 'the institution has a first-login code');
-- 8 · Ad ya da kayıt dönmez, yalnız sayılar
select is((select count(*)::int from durum, jsonb_each(s) as alan where jsonb_typeof(alan.value) not in ('number', 'boolean')),
  0, 'only counts and flags are returned');

-- 9 ⛔ Öğretmen göremez
select pg_temp.olarak('d2e10002-0000-0000-0000-000000000000');
select throws_ok($$select public.organization_setup_status('d2e20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the setup status');

reset role;
select * from finish();
rollback;
