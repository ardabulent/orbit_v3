-- U2 öğretmenin uygunluğu ve ders formu uyarıları (2026-12-06).
--
-- T öğretmen (Salı 14:00–14:40 dersi var), T2 öğretmen (Çarşamba
-- 10:00–10:40 dersi var), A kurum yöneticisi, S öğrenci. Sınıf C1.

begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('fa1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'uygun-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;
-- 1 T · 2 T2 · 3 A · 4 S
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fa1%';
update public.profiles set display_name = 'Uygun Kişi ' || right(split_part(id::text, '-', 1), 1)
where id::text like 'fa1%';

insert into public.organizations (id, name, slug, code)
values ('fa200000-0000-0000-0000-000000000000', 'Uygun Dershanesi', 'uygun-dershanesi', 7985);
insert into public.branches (id, organization_id, name, is_default)
values ('fa300000-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', 'U Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('fa400001-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', null, 'fa100001-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fa400002-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', null, 'fa100002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fa400003-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', null, 'fa100003-0000-0000-0000-000000000000', 'admin', 'active'),
  ('fa400004-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', null, 'fa100004-0000-0000-0000-000000000000', 'student', 'active');

insert into public.classes (id, organization_id, name) values
  ('fa500001-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', 'U 12-A');
insert into public.subjects (id, organization_id, name) values
  ('fa600001-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', 'U Matematik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('fa200000-0000-0000-0000-000000000000', 'fa500001-0000-0000-0000-000000000000', 'fa400001-0000-0000-0000-000000000000', 'fa600001-0000-0000-0000-000000000000'),
  ('fa200000-0000-0000-0000-000000000000', 'fa500001-0000-0000-0000-000000000000', 'fa400002-0000-0000-0000-000000000000', 'fa600001-0000-0000-0000-000000000000');

insert into public.schedule_entries (id, organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at) values
  ('fa900001-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', 'fa500001-0000-0000-0000-000000000000',
   'fa600001-0000-0000-0000-000000000000', 'fa400001-0000-0000-0000-000000000000', 2, '14:00', '14:40'),
  ('fa900002-0000-0000-0000-000000000000', 'fa200000-0000-0000-0000-000000000000', 'fa500001-0000-0000-0000-000000000000',
   'fa600001-0000-0000-0000-000000000000', 'fa400002-0000-0000-0000-000000000000', 3, '10:00', '10:40');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Öğretmen kendi uygunluğunu girer --------------------------------------------

select pg_temp.olarak('fa100001-0000-0000-0000-000000000000');

-- 1
select lives_ok($$select public.add_teacher_unavailability('fa400001-0000-0000-0000-000000000000', 1::smallint, '09:00', '12:00', 'Okulda dersim var')$$,
  'a teacher adds their own unavailable range');

-- 2 ⛔
select throws_ok($$select public.add_teacher_unavailability('fa400002-0000-0000-0000-000000000000', 1::smallint, '09:00', '12:00')$$,
  '42501', null, 'a teacher cannot change another teacher''s availability');

-- 3 ⛔
select throws_ok($$select public.add_teacher_unavailability('fa400001-0000-0000-0000-000000000000', 1::smallint, '12:00', '12:00')$$,
  'P0001', null, 'the end must be after the start');

-- 4 ⛔
select throws_ok($$select public.add_teacher_unavailability('fa400001-0000-0000-0000-000000000000', 1::smallint, '11:00', '13:00')$$,
  'P0001', null, 'ranges of the same day cannot overlap');

-- 5
select set_eq($$select membership_id::text from public.availability_teachers('fa200000-0000-0000-0000-000000000000')$$,
  $$values ('fa400001-0000-0000-0000-000000000000')$$,
  'a teacher sees only themselves');

-- 6 · Var olan dersiyle çakışan aralık (Salı 13–18, dersi 14:00)
select lives_ok($$select public.add_teacher_unavailability('fa400001-0000-0000-0000-000000000000', 2::smallint, '13:00', '18:00')$$,
  'a teacher may mark a time that holds one of their lessons');

-- 7
select is((select lesson_count from public.teacher_unavailability('fa400001-0000-0000-0000-000000000000') where day_of_week = 2),
  1, 'the range shows how many lessons fall inside it');
reset role;

-- 8 · Yöneticiye bildirim
select is((select count(*)::int from public.notifications
            where kind = 'schedule' and user_id = 'fa100003-0000-0000-0000-000000000000'),
  1, 'the admin is notified when a teacher''s change hits a lesson');

-- 9
select is((select body from public.notifications
            where kind = 'schedule' and user_id = 'fa100003-0000-0000-0000-000000000000'),
  '1 dersi artık uygun olmadığı saatte: Salı 13:00–18:00',
  'the notification says how many lessons and which range');

-- 10 · Öğretmenin kendisine bildirim gitmez
select is((select count(*)::int from public.notifications
            where kind = 'schedule' and user_id = 'fa100001-0000-0000-0000-000000000000'),
  0, 'the teacher is not notified of their own change');

-- 11 ⛔ Öğrenci giremez
select pg_temp.olarak('fa100004-0000-0000-0000-000000000000');
select throws_ok($$select public.add_teacher_unavailability('fa400001-0000-0000-0000-000000000000', 4::smallint, '09:00', '10:00')$$,
  '42501', null, 'a student cannot change availability');
reset role;

-- Yönetici ---------------------------------------------------------------------

select pg_temp.olarak('fa100003-0000-0000-0000-000000000000');

-- 12 · Yöneticinin girdiği çakışan aralık bildirim üretmez
select lives_ok($$select public.add_teacher_unavailability('fa400002-0000-0000-0000-000000000000', 3::smallint, '09:00', '12:00')$$,
  'an admin sets a teacher''s availability');
select is((select count(*)::int from public.notifications where kind = 'schedule'),
  1, 'an admin''s own change does not notify');

-- 14
select set_eq($$select membership_id::text || '|' || block_count || '|' || lessons_outside
                from public.availability_teachers('fa200000-0000-0000-0000-000000000000')$$,
  $$values ('fa400001-0000-0000-0000-000000000000|2|1'), ('fa400002-0000-0000-0000-000000000000|1|1')$$,
  'the admin list counts ranges and lessons outside availability');

-- 15 · Ders formu: uygunluk dışı
select is((select message from public.schedule_entry_warnings('fa500001-0000-0000-0000-000000000000',
            'fa400001-0000-0000-0000-000000000000', null, 2::smallint, '15:00', '15:40') where kind = 'unavailable'),
  'Uygun Kişi 1 bu saatte uygun değil: Salı 13:00–18:00.',
  'the lesson form warns about an unavailable teacher');

-- 16 · Ders formu: sınıf çakışması (kayıt da bununla reddedilir)
select is((select kind from public.schedule_entry_warnings('fa500001-0000-0000-0000-000000000000',
            'fa400002-0000-0000-0000-000000000000', null, 2::smallint, '14:20', '15:00')),
  'conflict', 'the lesson form warns about an overlap before saving');

-- 17 · Düzenlenen dersin kendisi çakışma sayılmaz
select is((select count(*)::int from public.schedule_entry_warnings('fa500001-0000-0000-0000-000000000000',
            'fa400002-0000-0000-0000-000000000000', null, 2::smallint, '14:00', '14:40',
            'fa900001-0000-0000-0000-000000000000') where kind = 'conflict'),
  0, 'the lesson being edited is not its own conflict');

-- 18 · Uyarı engel değildir: uygunluk dışı saate ders kaydedilir
select lives_ok($$insert into public.schedule_entries (organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
                  values ('fa200000-0000-0000-0000-000000000000', 'fa500001-0000-0000-0000-000000000000',
                          'fa600001-0000-0000-0000-000000000000', 'fa400001-0000-0000-0000-000000000000', 2, '16:00', '16:40')$$,
  'a lesson can still be saved at an unavailable time (warning, not a block)');
reset role;

-- 19 ⛔ Öğretmen ders formu uyarılarını çağıramaz; başkasının aralığını kaldıramaz
create temp table baskasi on commit drop as
select id from public.teacher_unavailability where membership_id = 'fa400002-0000-0000-0000-000000000000';
grant select on baskasi to authenticated;
select pg_temp.olarak('fa100001-0000-0000-0000-000000000000');
select throws_ok($$select * from public.schedule_entry_warnings('fa500001-0000-0000-0000-000000000000', null, null, 1::smallint, '09:00', '09:40')$$,
  '42501', null, 'only an admin asks for lesson form warnings');
select throws_ok(format('select public.remove_teacher_unavailability(%L)',
    (select id from baskasi)),
  '42501', null, 'a teacher cannot remove another teacher''s range');
reset role;

-- 21 · Denetim izi notu yazmaz; tablo kimseye açık değil
select ok(
  not exists (select 1 from public.audit_events
               where action like 'teacher_unavailability.%' and metadata ? 'note')
  and exists (select 1 from public.audit_events where action = 'teacher_unavailability.added')
  and not has_table_privilege('authenticated', 'public.teacher_unavailability', 'SELECT')
  and not has_function_privilege('anon', 'public.add_teacher_unavailability(uuid, smallint, time, time, text)', 'EXECUTE'),
  'audit has no note; the table and functions are closed to direct and anonymous access');

select * from finish();
rollback;
