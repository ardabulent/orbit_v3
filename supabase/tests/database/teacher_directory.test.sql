-- Öğretmenler sekmesi (2026-12-26): yönetici bütün öğretmenleri tek listede
-- görür; öğretmen, öğrenci ve başka kurumun yöneticisi göremez.
--
-- Kurum K (7926): 01 yönetici, 02 öğretmen (12-A, Matematik, 2 ders,
-- uygunluk kısıtı, oda, görev, bugün izinli), 03 öğretmen (bugün 02'nin
-- vekili), 04 öğrenci, 05 askıdaki öğretmen. Kurum B (7927): 06 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f6c1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ogretmen-dizini-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'f6c1%';
update public.profiles set display_name = 'Ayşe Hoca', phone = '05550000000' where id = 'f6c10002-0000-0000-0000-000000000000';
update public.profiles set display_name = 'Bora Hoca', must_change_password = true where id = 'f6c10003-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('f6c20001-0000-0000-0000-000000000000', 'Dizin Dershanesi', 'dizin-dershanesi', 7926),
  ('f6c20002-0000-0000-0000-000000000000', 'Başka Dizin', 'dizin-b', 7927);
insert into public.organization_memberships (id, organization_id, user_id, role, status, person_code) values
  ('f6c30001-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'f6c10001-0000-0000-0000-000000000000', 'admin', 'active', 1000),
  ('f6c30002-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'f6c10002-0000-0000-0000-000000000000', 'teacher', 'active', 1001),
  ('f6c30003-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'f6c10003-0000-0000-0000-000000000000', 'teacher', 'invited', 1002),
  ('f6c30004-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'f6c10004-0000-0000-0000-000000000000', 'student', 'active', 1003),
  ('f6c30005-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'f6c10005-0000-0000-0000-000000000000', 'teacher', 'suspended', 1004),
  ('f6c30006-0000-0000-0000-000000000000', 'f6c20002-0000-0000-0000-000000000000', 'f6c10006-0000-0000-0000-000000000000', 'admin', 'active', 1000);
insert into public.subjects (id, organization_id, name) values
  ('f6c40001-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', 'Matematik');
insert into public.classes (id, organization_id, name) values
  ('f6c50001-0000-0000-0000-000000000000', 'f6c20001-0000-0000-0000-000000000000', '12-A');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c50001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 'f6c40001-0000-0000-0000-000000000000');
insert into public.teacher_subjects (organization_id, membership_id, subject_id)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 'f6c40001-0000-0000-0000-000000000000');
insert into public.schedule_entries (organization_id, class_id, subject_id, title, membership_id, day_of_week, starts_at, ends_at) values
  ('f6c20001-0000-0000-0000-000000000000', 'f6c50001-0000-0000-0000-000000000000', 'f6c40001-0000-0000-0000-000000000000', 'Matematik', 'f6c30002-0000-0000-0000-000000000000', 1, '09:00', '09:40'),
  ('f6c20001-0000-0000-0000-000000000000', 'f6c50001-0000-0000-0000-000000000000', 'f6c40001-0000-0000-0000-000000000000', 'Matematik', 'f6c30002-0000-0000-0000-000000000000', 2, '09:00', '09:45');
insert into public.teacher_unavailability (organization_id, membership_id, day_of_week, starts_at, ends_at)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 5, '13:00', '17:00');
insert into public.online_teacher_rooms (organization_id, membership_id, url)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 'https://zoom.us/j/1234567890');
insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 'schedule_edit', 'f6c30001-0000-0000-0000-000000000000');
insert into public.substitute_assignments (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on)
values ('f6c20001-0000-0000-0000-000000000000', 'f6c30002-0000-0000-0000-000000000000', 'f6c30003-0000-0000-0000-000000000000',
        (now() at time zone 'Europe/Istanbul')::date, (now() at time zone 'Europe/Istanbul')::date);

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', 'f6c1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'f6c1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.olarak(int) to authenticated;

set local role authenticated;

select pg_temp.olarak(1);
-- 1
select results_eq(
  $$select display_name, person_code, status from public.teacher_directory('f6c20001-0000-0000-0000-000000000000')$$,
  $$values ('Ayşe Hoca'::text, 1001, 'active'::text), ('Bora Hoca'::text, 1002, 'invited'::text)$$,
  'the administrator sees active and invited teachers, not suspended ones or other roles');
-- 2
select results_eq(
  $$select subject_names, class_names, weekly_lessons, weekly_minutes, unavailable_slots, has_online_room, duties, phone
    from public.teacher_directory('f6c20001-0000-0000-0000-000000000000') where person_code = 1001$$,
  $$values ('{Matematik}'::text[], '{12-A}'::text[], 2, 85, 1, true, '{schedule_edit}'::text[], '+90 555 000 00 00'::text)$$,
  'one row carries subjects, classes, weekly load, availability, room, duties and phone');
-- 3
select results_eq(
  $$select person_code, on_leave_today, substituting_today, first_login_pending
    from public.teacher_directory('f6c20001-0000-0000-0000-000000000000') order by person_code$$,
  $$values (1001, true, false, false), (1002, false, true, true)$$,
  'today''s leave, today''s substitution and a pending first login are shown');
-- 4 · oda bağlantısı dönmez
select is(
  (select count(*)::int from information_schema.routines as r
   join information_schema.parameters as p on p.specific_name = r.specific_name
   where r.routine_schema = 'public' and r.routine_name = 'teacher_directory'
     and p.parameter_mode = 'OUT' and p.parameter_name in ('url', 'room_url')),
  0, 'the directory carries no room link');
-- 5 ⛔ öğretmen
select pg_temp.olarak(2);
select throws_ok($$select * from public.teacher_directory('f6c20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the directory');
-- 6 ⛔ öğrenci
select pg_temp.olarak(4);
select throws_ok($$select * from public.teacher_directory('f6c20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot read the directory');
-- 7 ⛔ başka kurumun yöneticisi
select pg_temp.olarak(6);
select throws_ok($$select * from public.teacher_directory('f6c20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'another institution cannot read the directory');
-- 8 ⛔ ilk girişi bekleyen yönetici
reset role;
update public.profiles set must_change_password = true where id = 'f6c10001-0000-0000-0000-000000000000';
set local role authenticated;
select pg_temp.olarak(1);
select throws_ok($$select * from public.teacher_directory('f6c20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'an administrator who must change their password is locked out');
-- 9 · anon çalıştıramaz
reset role;
select ok(not has_function_privilege('anon', 'public.teacher_directory(uuid)', 'execute'),
  'anon cannot call the directory');

select * from finish();
rollback;
