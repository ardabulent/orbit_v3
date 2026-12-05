-- U1b öğretmenin çevrim içi odası (2026-12-06).
--
-- Sınıf C1 (öğretmeni T): E1 bugün şu an. Sınıf C2 (öğretmeni T2, bugün
-- izinli; vekili V): E3 bugün şu an. Öğrenci S iki sınıfa da kayıtlı.
-- A kurum yöneticisi.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ff1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'oda-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
-- 1 T · 2 S · 4 A · 5 V · 6 T2
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'ff1%';
update public.profiles set display_name = 'Oda Öğretmen ' || right(split_part(id::text, '-', 1), 1)
where id::text like 'ff1%';

insert into public.organizations (id, name, slug, code)
values ('ff200000-0000-0000-0000-000000000000', 'Oda Dershanesi', 'oda-dershanesi', 7997);
insert into public.branches (id, organization_id, name, is_default)
values ('ff300000-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', 'O Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('ff400001-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', null, 'ff100001-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ff400002-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', null, 'ff100002-0000-0000-0000-000000000000', 'student', 'active'),
  ('ff400004-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', null, 'ff100004-0000-0000-0000-000000000000', 'admin', 'active'),
  ('ff400005-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', null, 'ff100005-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ff400006-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', null, 'ff100006-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.classes (id, organization_id, name) values
  ('ff500001-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', 'O 12-A'),
  ('ff500002-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', 'O 11-B');
insert into public.subjects (id, organization_id, name) values
  ('ff600001-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', 'O Matematik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('ff200000-0000-0000-0000-000000000000', 'ff500001-0000-0000-0000-000000000000', 'ff400001-0000-0000-0000-000000000000', 'ff600001-0000-0000-0000-000000000000'),
  ('ff200000-0000-0000-0000-000000000000', 'ff500002-0000-0000-0000-000000000000', 'ff400006-0000-0000-0000-000000000000', 'ff600001-0000-0000-0000-000000000000');

insert into public.students (id, organization_id, auth_user_id, full_name, student_number)
values ('ff700002-0000-0000-0000-000000000000', 'ff200000-0000-0000-0000-000000000000', 'ff100002-0000-0000-0000-000000000000', 'Ada Oda', '9702');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('ff200000-0000-0000-0000-000000000000', 'ff500001-0000-0000-0000-000000000000', 'ff700002-0000-0000-0000-000000000000'),
  ('ff200000-0000-0000-0000-000000000000', 'ff500002-0000-0000-0000-000000000000', 'ff700002-0000-0000-0000-000000000000');

insert into public.substitute_assignments (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on)
values ('ff200000-0000-0000-0000-000000000000', 'ff400006-0000-0000-0000-000000000000',
        'ff400005-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today());

create temp table saat on commit drop as
select case when (now() at time zone 'Europe/Istanbul')::time < '00:10'
            then '00:00'::time
            else date_trunc('minute', (now() at time zone 'Europe/Istanbul')::time - interval '5 minutes')::time
       end as baslar,
       extract(isodow from public.orbit_today())::int as bugun;

insert into public.schedule_entries (id, organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
select 'ff900001-0000-0000-0000-000000000000'::uuid, 'ff200000-0000-0000-0000-000000000000'::uuid,
       'ff500001-0000-0000-0000-000000000000'::uuid, 'ff600001-0000-0000-0000-000000000000'::uuid,
       'ff400001-0000-0000-0000-000000000000'::uuid, bugun, baslar, '23:59:59'::time
from saat
union all
select 'ff900003-0000-0000-0000-000000000000'::uuid, 'ff200000-0000-0000-0000-000000000000'::uuid,
       'ff500002-0000-0000-0000-000000000000'::uuid, 'ff600001-0000-0000-0000-000000000000'::uuid,
       'ff400006-0000-0000-0000-000000000000'::uuid, bugun, baslar, '23:59:59'::time
from saat;

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Oda girme -------------------------------------------------------------------

-- 1 · Öğretmen kendi odasını girer
select pg_temp.olarak('ff100001-0000-0000-0000-000000000000');
select lives_ok($$select public.set_online_teacher_room('ff400001-0000-0000-0000-000000000000', 'https://zoom.us/j/1111111111')$$,
  'a teacher sets their own room');

-- 2 · ⛔ Başka öğretmenin odasını giremez
select throws_ok($$select public.set_online_teacher_room('ff400006-0000-0000-0000-000000000000', 'https://zoom.us/j/1')$$,
  '42501', null, 'a teacher cannot set another teacher''s room');

-- 3 · Öğretmen listede yalnız kendisini görür
select set_eq($$select membership_id::text || '|' || has_room from public.online_teacher_rooms('ff200000-0000-0000-0000-000000000000')$$,
  $$values ('ff400001-0000-0000-0000-000000000000|true')$$,
  'a teacher sees only their own room in settings');
reset role;

-- 4 · ⛔ Öğrenci giremez
select pg_temp.olarak('ff100002-0000-0000-0000-000000000000');
select throws_ok($$select public.set_online_teacher_room('ff400001-0000-0000-0000-000000000000', 'https://zoom.us/j/1')$$,
  '42501', null, 'a student cannot set a room');
reset role;

-- 5 · Yönetici başka öğretmenlerin odasını girer
select pg_temp.olarak('ff100004-0000-0000-0000-000000000000');
select lives_ok($$select public.set_online_teacher_room('ff400006-0000-0000-0000-000000000000', 'https://meet.google.com/aaa-bbbb-ccc')$$,
  'an admin sets a teacher''s room');
select lives_ok($$select public.set_online_teacher_room('ff400005-0000-0000-0000-000000000000', 'https://teams.microsoft.com/l/meetup-join/vekil')$$,
  'an admin sets the substitute''s room');

-- 7 · ⛔ Kurala uymayan adres
select throws_ok($$select public.set_online_teacher_room('ff400005-0000-0000-0000-000000000000', 'https://zoom.us.kotu-site.com/j/1')$$,
  'P0001', null, 'a look-alike domain is refused for a room too');

-- 8 · ⛔ Öğrenci üyeliğine oda girilmez
select throws_ok($$select public.set_online_teacher_room('ff400002-0000-0000-0000-000000000000', 'https://zoom.us/j/1')$$,
  '42501', null, 'a room cannot be set on a student membership');

-- 9 · Yönetici bütün öğretmenleri görür; adres dönmez
select set_eq($$select membership_id::text || '|' || has_room from public.online_teacher_rooms('ff200000-0000-0000-0000-000000000000')$$,
  $$values ('ff400001-0000-0000-0000-000000000000|true'),
           ('ff400005-0000-0000-0000-000000000000|true'),
           ('ff400006-0000-0000-0000-000000000000|true')$$,
  'an admin sees every teacher''s room status, never the link');
reset role;

-- 10 · ⛔ Tablo kimseye okunmaz
select ok(not has_table_privilege('authenticated', 'public.online_teacher_rooms', 'SELECT')
          and not has_table_privilege('anon', 'public.online_teacher_rooms', 'SELECT'),
  'nobody can read the rooms directly');

-- Derse katılma ----------------------------------------------------------------

-- 11 · Dersin kendi bağlantısı yok: öğretmenin odası açılır
select pg_temp.olarak('ff100002-0000-0000-0000-000000000000');
select is(public.join_online_lesson('ff900001-0000-0000-0000-000000000000'), 'https://zoom.us/j/1111111111',
  'without a lesson link the teacher''s room is used');

-- 12 · Ekran bilgisi: bağlantı var ama derse özel değil
select is((select has_link::text || '|' || has_own_link from public.online_lessons(array['ff900001-0000-0000-0000-000000000000']::uuid[])),
  'true|false', 'the screen knows the link comes from the teacher''s room');

-- 13 · Vekil günü: dersi veren vekilin odası (izinli öğretmeninki değil)
select is(public.join_online_lesson('ff900003-0000-0000-0000-000000000000'), 'https://teams.microsoft.com/l/meetup-join/vekil',
  'on a substitute day the substitute''s room is used');
reset role;

-- 14 · Derse özel bağlantı odadan önce gelir
select pg_temp.olarak('ff100001-0000-0000-0000-000000000000');
select public.set_online_lesson_link('ff900001-0000-0000-0000-000000000000', 'https://zoom.us/j/2222222222');
reset role;
select pg_temp.olarak('ff100002-0000-0000-0000-000000000000');
select is(public.join_online_lesson('ff900001-0000-0000-0000-000000000000'), 'https://zoom.us/j/2222222222',
  'a lesson''s own link comes before the teacher''s room');
reset role;

-- 15 · Oda kaldırılınca vekil günü izinli öğretmenin odasına düşer
select pg_temp.olarak('ff100004-0000-0000-0000-000000000000');
select public.set_online_teacher_room('ff400005-0000-0000-0000-000000000000', null);
reset role;
select pg_temp.olarak('ff100002-0000-0000-0000-000000000000');
select is(public.join_online_lesson('ff900003-0000-0000-0000-000000000000'), 'https://meet.google.com/aaa-bbbb-ccc',
  'without the substitute''s room the absent teacher''s room is used');
reset role;

-- 16 · Denetim izi adresi yazmaz
select is(
  (select array_agg(distinct metadata::text) from public.audit_events
    where action like 'online_teacher_room.%' and organization_id = 'ff200000-0000-0000-0000-000000000000'),
  array['{}'],
  'the audit trail records room changes but not the link');

-- 17 · ⛔ Oturumsuz çağrılamaz
select ok(not has_function_privilege('anon', 'public.set_online_teacher_room(uuid, text)', 'EXECUTE')
          and not has_function_privilege('anon', 'public.online_teacher_rooms(uuid)', 'EXECUTE'),
  'rooms cannot be touched without a session');

select * from finish();
rollback;
