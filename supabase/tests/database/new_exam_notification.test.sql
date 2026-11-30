-- Yeni sınav bildirimi (ana plan 4.11, 2026-11-30).
--
-- Kurum: Merkez (12-A) ve Kadıköy (12-B) şubeleri.
--   yönetici (kurum geneli) · Kadıköy yöneticisi · 12-A rehberi · 12-B rehberi
--   12-A öğrencisi ve velisi · 12-B öğrencisi
-- Sınıf sınavı yalnız sınıfın ailesine ve öğretmenine (1–3), açan kişiye
-- gitmez (4); geçmiş tarihli sınav bildirilmez (5); şube geneli şubeye (6–7),
-- kurum geneli herkese (8) gider; başka kuruma sızmaz (9).

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e8100000-0000-0000-0000-0000000e81' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sinav-bildirim-' || n || '@example.test', '', now(), now()
from generate_series(1, 8) as n;

insert into public.organizations (id, name, slug, code)
values ('e8200000-0000-0000-0000-0000000e8201', 'Bildirim Dershanesi', 'bildirim-dershanesi', 7981),
       ('e8200000-0000-0000-0000-0000000e8202', 'Komşu Dershane', 'komsu-bildirim', 7982);

insert into public.branches (id, organization_id, name, is_default)
values ('e8300000-0000-0000-0000-0000000e8301', 'e8200000-0000-0000-0000-0000000e8201', 'Merkez', true),
       ('e8300000-0000-0000-0000-0000000e8302', 'e8200000-0000-0000-0000-0000000e8201', 'Kadıköy', false),
       ('e8300000-0000-0000-0000-0000000e8303', 'e8200000-0000-0000-0000-0000000e8202', 'Merkez', true);

-- 01 yönetici · 02 Kadıköy yöneticisi · 03 12-A rehberi · 04 12-B rehberi
-- 05 12-A öğrencisi · 06 12-A velisi · 07 12-B öğrencisi · 08 komşu kurum yöneticisi
insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('e8400000-0000-0000-0000-0000000e8401', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8101', 'admin', 'active'),
  ('e8400000-0000-0000-0000-0000000e8402', 'e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8302',
   'e8100000-0000-0000-0000-0000000e8102', 'admin', 'active'),
  ('e8400000-0000-0000-0000-0000000e8403', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8103', 'teacher', 'active'),
  ('e8400000-0000-0000-0000-0000000e8404', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8104', 'teacher', 'active'),
  ('e8400000-0000-0000-0000-0000000e8405', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8105', 'student', 'active'),
  ('e8400000-0000-0000-0000-0000000e8406', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8106', 'parent', 'active'),
  ('e8400000-0000-0000-0000-0000000e8407', 'e8200000-0000-0000-0000-0000000e8201', null,
   'e8100000-0000-0000-0000-0000000e8107', 'student', 'active'),
  ('e8400000-0000-0000-0000-0000000e8408', 'e8200000-0000-0000-0000-0000000e8202', null,
   'e8100000-0000-0000-0000-0000000e8108', 'admin', 'active');

insert into public.classes (id, organization_id, branch_id, name, mentor_membership_id)
values
  ('e8500000-0000-0000-0000-0000000e8501', 'e8200000-0000-0000-0000-0000000e8201',
   'e8300000-0000-0000-0000-0000000e8301', '12-A', 'e8400000-0000-0000-0000-0000000e8403'),
  ('e8500000-0000-0000-0000-0000000e8502', 'e8200000-0000-0000-0000-0000000e8201',
   'e8300000-0000-0000-0000-0000000e8302', '12-B', 'e8400000-0000-0000-0000-0000000e8404');

insert into public.students (id, organization_id, branch_id, full_name, auth_user_id)
values
  ('e8600000-0000-0000-0000-0000000e8601', 'e8200000-0000-0000-0000-0000000e8201',
   'e8300000-0000-0000-0000-0000000e8301', 'Ada Öğrenci', 'e8100000-0000-0000-0000-0000000e8105'),
  ('e8600000-0000-0000-0000-0000000e8602', 'e8200000-0000-0000-0000-0000000e8201',
   'e8300000-0000-0000-0000-0000000e8302', 'Can Öğrenci', 'e8100000-0000-0000-0000-0000000e8107');

insert into public.class_enrollments (organization_id, class_id, student_id)
values
  ('e8200000-0000-0000-0000-0000000e8201', 'e8500000-0000-0000-0000-0000000e8501', 'e8600000-0000-0000-0000-0000000e8601'),
  ('e8200000-0000-0000-0000-0000000e8201', 'e8500000-0000-0000-0000-0000000e8502', 'e8600000-0000-0000-0000-0000000e8602');

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('e8700000-0000-0000-0000-0000000e8701', 'e8200000-0000-0000-0000-0000000e8201',
        'Ada Veli', 'e8100000-0000-0000-0000-0000000e8106');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('e8200000-0000-0000-0000-0000000e8201', 'e8600000-0000-0000-0000-0000000e8601',
        'e8700000-0000-0000-0000-0000000e8701');


-- Sınavı açan: 12-A rehberi.
select set_config('request.jwt.claim.sub', 'e8100000-0000-0000-0000-0000000e8103', true);
select set_config('request.jwt.claims',
  '{"sub":"e8100000-0000-0000-0000-0000000e8103","role":"authenticated"}', true);

insert into public.exams (organization_id, class_id, name, exam_date)
values ('e8200000-0000-0000-0000-0000000e8201', 'e8500000-0000-0000-0000-0000000e8501',
        'Fizik Quiz', public.orbit_today() + 3);
insert into public.exams (organization_id, class_id, name, exam_date)
values ('e8200000-0000-0000-0000-0000000e8201', 'e8500000-0000-0000-0000-0000000e8501',
        'Geçmiş Yazılı', public.orbit_today() - 3);

-- 1
select is(
  (select count(*)::int from public.notifications
   where kind = 'exam' and title = 'Yeni sınav: Fizik Quiz'
     and user_id in ('e8100000-0000-0000-0000-0000000e8105', 'e8100000-0000-0000-0000-0000000e8106')),
  2, 'a class exam reaches the student and the parent of that class');

-- 2
select is(
  (select count(*)::int from public.notifications
   where title = 'Yeni sınav: Fizik Quiz' and user_id = 'e8100000-0000-0000-0000-0000000e8107'),
  0, 'a class exam does not reach another class');

-- 3
select is(
  (select count(*)::int from public.notifications
   where title = 'Yeni sınav: Fizik Quiz'
     and user_id in ('e8100000-0000-0000-0000-0000000e8101', 'e8100000-0000-0000-0000-0000000e8104')),
  0, 'a class exam does not reach the admin or a teacher of another class');

-- 4
select is(
  (select count(*)::int from public.notifications
   where title = 'Yeni sınav: Fizik Quiz' and user_id = 'e8100000-0000-0000-0000-0000000e8103'),
  0, 'whoever opens the exam is not notified');

-- 5
select is(
  (select count(*)::int from public.notifications where title = 'Yeni sınav: Geçmiş Yazılı'),
  0, 'a past-dated exam is not announced');

-- Şube geneli (Kadıköy) ve kurum geneli: kurum yöneticisi açar.
select set_config('request.jwt.claim.sub', 'e8100000-0000-0000-0000-0000000e8101', true);
select set_config('request.jwt.claims',
  '{"sub":"e8100000-0000-0000-0000-0000000e8101","role":"authenticated"}', true);

insert into public.exams (organization_id, branch_id, name, exam_date, net_penalty)
values ('e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8302',
        'Kadıköy Denemesi', public.orbit_today(), 4);
insert into public.exams (organization_id, name, exam_date, net_penalty)
values ('e8200000-0000-0000-0000-0000000e8201', 'Kurum Denemesi', public.orbit_today() + 7, 4);

-- 6
select set_eq(
  $$select user_id from public.notifications where title = 'Yeni sınav: Kadıköy Denemesi'$$,
  $$values ('e8100000-0000-0000-0000-0000000e8102'::uuid),
           ('e8100000-0000-0000-0000-0000000e8104'::uuid),
           ('e8100000-0000-0000-0000-0000000e8107'::uuid)$$,
  'a branch exam reaches the branch admin, its teacher and its student');

-- 7
select is(
  (select body from public.notifications
   where title = 'Yeni sınav: Kadıköy Denemesi' limit 1),
  to_char(public.orbit_today(), 'DD.MM.YYYY') || ' · Kadıköy şubesi.',
  'the notification says the day and the scope');

-- 8
select is(
  (select count(distinct user_id)::int from public.notifications
   where title = 'Yeni sınav: Kurum Denemesi'),
  6, 'an institution-wide exam reaches every member except whoever opened it');

-- 9
select is(
  (select count(*)::int from public.notifications
   where kind = 'exam' and user_id = 'e8100000-0000-0000-0000-0000000e8108'),
  0, 'no exam notification leaks to another institution');

select * from finish();
rollback;
