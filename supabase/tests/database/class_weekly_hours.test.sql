-- U3a ders programı oluşturucunun hazırlığı (2026-12-06): ders saatleri
-- çizelgesi, sınıfın haftalık ders saatleri ve varsayılan dersliği.
--
-- A kurum yöneticisi, T öğretmen, B başka kurumun yöneticisi. Sınıf C1,
-- dersler Matematik (T atanmış) ve Fizik (atanmamış). Derslik R1; başka
-- kurumun dersliği R2.

begin;

create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('fb1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'saat-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;
-- 1 A · 2 T · 3 B
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fb1%';
update public.profiles set display_name = 'Saat Kişi ' || right(split_part(id::text, '-', 1), 1)
where id::text like 'fb1%';

insert into public.organizations (id, name, slug, code) values
  ('fb200000-0000-0000-0000-000000000000', 'Saat Dershanesi', 'saat-dershanesi', 7986),
  ('fb200002-0000-0000-0000-000000000000', 'Öbür Dershane', 'obur-dershane', 7987);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('fb400001-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('fb400002-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fb400003-0000-0000-0000-000000000000', 'fb200002-0000-0000-0000-000000000000', null, 'fb100003-0000-0000-0000-000000000000', 'admin', 'active');

insert into public.classes (id, organization_id, name) values
  ('fb500001-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'S 12-A');
insert into public.subjects (id, organization_id, name) values
  ('fb600001-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'S Matematik'),
  ('fb600002-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'S Fizik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('fb200000-0000-0000-0000-000000000000', 'fb500001-0000-0000-0000-000000000000',
   'fb400002-0000-0000-0000-000000000000', 'fb600001-0000-0000-0000-000000000000');
insert into public.rooms (id, organization_id, name) values
  ('fb700001-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'S Derslik 1'),
  ('fb700002-0000-0000-0000-000000000000', 'fb200002-0000-0000-0000-000000000000', 'Öbür Derslik');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Ders saatleri çizelgesi -----------------------------------------------------

select pg_temp.olarak('fb100001-0000-0000-0000-000000000000');

-- 1
select is((select is_saved from public.lesson_timetable('fb200000-0000-0000-0000-000000000000')),
  false, 'an organization without a timetable gets the default, marked unsaved');

-- 2
select lives_ok($$select public.set_lesson_timetable('fb200000-0000-0000-0000-000000000000',
    '{6,1,2,3,4,5,1}'::smallint[], '08:30', 40::smallint, 10::smallint, 8::smallint, 4::smallint, 50::smallint)$$,
  'the admin saves the timetable');

-- 3
select is((select row(days, first_starts_at, lunch_after, lunch_minutes, is_saved)::text
             from public.lesson_timetable('fb200000-0000-0000-0000-000000000000')),
  row('{1,2,3,4,5,6}'::smallint[], '08:30'::time, 4::smallint, 50::smallint, true)::text,
  'days are sorted without duplicates and the lunch break is kept');

-- 4 ⛔
select throws_ok($$select public.set_lesson_timetable('fb200000-0000-0000-0000-000000000000',
    '{1}'::smallint[], '20:00', 60::smallint, 10::smallint, 8::smallint)$$,
  'P0001', null, 'the last lesson cannot pass midnight');

-- 5 ⛔
select throws_ok($$select public.set_lesson_timetable('fb200000-0000-0000-0000-000000000000',
    '{1}'::smallint[], '09:00', 40::smallint, 10::smallint, 8::smallint, 8::smallint, 50::smallint)$$,
  'P0001', null, 'the lunch break must fall between two lessons');

-- 6 ⛔
select throws_ok($$select public.set_lesson_timetable('fb200000-0000-0000-0000-000000000000',
    '{}'::smallint[], '09:00', 40::smallint, 10::smallint, 8::smallint)$$,
  'P0001', null, 'at least one day is required');

-- Sınıfın haftalık saatleri ve dersliği ---------------------------------------

-- 7
select lives_ok($$select public.set_class_weekly_hours('fb500001-0000-0000-0000-000000000000',
    'fb600001-0000-0000-0000-000000000000', 6::smallint)$$,
  'the admin sets weekly hours for a subject');

-- 8
select lives_ok($$select public.set_class_weekly_hours('fb500001-0000-0000-0000-000000000000',
    'fb600002-0000-0000-0000-000000000000', 4::smallint)$$,
  'weekly hours can be set for a subject without a teacher');

-- 9
select set_eq($$select subject_name, teacher_name, weekly_hours::int
                from public.schedule_generator_lessons('fb200000-0000-0000-0000-000000000000')$$,
  $$values ('S Matematik', 'Saat Kişi 2', 6), ('S Fizik', null, 4)$$,
  'the generator input lists each subject with its teacher and weekly hours');

-- 10
select lives_ok($$select public.set_class_weekly_hours('fb500001-0000-0000-0000-000000000000',
    'fb600002-0000-0000-0000-000000000000', 0::smallint)$$,
  'setting zero removes the weekly hours');

-- 11
select is((select count(*)::int from public.schedule_generator_lessons('fb200000-0000-0000-0000-000000000000')),
  1, 'a subject with neither a teacher nor hours leaves the list');

-- 12 ⛔
select throws_ok($$select public.set_class_weekly_hours('fb500001-0000-0000-0000-000000000000',
    'fb600001-0000-0000-0000-000000000000', 21::smallint)$$,
  'P0001', null, 'weekly hours are capped at 20');

-- 13
select lives_ok($$select public.set_class_default_room('fb500001-0000-0000-0000-000000000000',
    'fb700001-0000-0000-0000-000000000000')$$,
  'the admin gives the class a default room');

-- 14
select is((select default_room_id from public.schedule_generator_lessons('fb200000-0000-0000-0000-000000000000') limit 1),
  'fb700001-0000-0000-0000-000000000000'::uuid, 'the generator input carries the default room');

-- 15 ⛔
select throws_ok($$select public.set_class_default_room('fb500001-0000-0000-0000-000000000000',
    'fb700002-0000-0000-0000-000000000000')$$,
  'P0001', null, 'a room of another organization cannot be the default');
reset role;

-- U3b: oluşturucu bütün öğretmenlerin uygunluğunu okur (not hariç) ------------

reset role;
insert into public.teacher_unavailability (organization_id, membership_id, day_of_week, starts_at, ends_at, note)
values ('fb200000-0000-0000-0000-000000000000', 'fb400002-0000-0000-0000-000000000000', 2, '10:00', '12:00', 'gizli not');
select pg_temp.olarak('fb100001-0000-0000-0000-000000000000');

-- 21
select results_eq($$select membership_id::text, day_of_week::int, starts_at::text, ends_at::text
                    from public.generator_unavailability('fb200000-0000-0000-0000-000000000000')$$,
  $$values ('fb400002-0000-0000-0000-000000000000', 2, '10:00:00', '12:00:00')$$,
  'the admin reads every teacher''s unavailable ranges for the generator');
reset role;

-- Yetki --------------------------------------------------------------------

select pg_temp.olarak('fb100002-0000-0000-0000-000000000000');

-- 16 ⛔
select throws_ok($$select * from public.lesson_timetable('fb200000-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the timetable');

-- 23 ⛔
select throws_ok($$select * from public.generator_unavailability('fb200000-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read everyone''s availability');

-- 17 ⛔
select throws_ok($$select public.set_class_weekly_hours('fb500001-0000-0000-0000-000000000000',
    'fb600001-0000-0000-0000-000000000000', 2::smallint)$$,
  '42501', null, 'a teacher cannot change weekly hours');
reset role;

select pg_temp.olarak('fb100003-0000-0000-0000-000000000000');

-- 22 ⛔
select throws_ok($$select * from public.generator_unavailability('fb200000-0000-0000-0000-000000000000')$$,
  '42501', null, 'another organization''s admin cannot read the availability');

-- 18 ⛔
select throws_ok($$select * from public.schedule_generator_lessons('fb200000-0000-0000-0000-000000000000')$$,
  '42501', null, 'another organization''s admin cannot read the generator input');

-- 19 ⛔
select throws_ok($$select public.set_class_default_room('fb500001-0000-0000-0000-000000000000', null)$$,
  '42501', null, 'another organization''s admin cannot change the default room');

-- 20 ⛔
select throws_ok($$select * from public.class_weekly_hours$$,
  '42501', null, 'the weekly hours table is closed to direct reads');
reset role;

select * from finish();
rollback;
