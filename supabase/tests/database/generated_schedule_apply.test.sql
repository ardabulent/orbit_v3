-- U3c oluşturucunun önerisi programa yazılır ve son uygulama geri alınır
-- (2026-12-06).
--
-- A kurum yöneticisi, T ve U öğretmen, B başka kurumun yöneticisi. C1
-- oluşturulan sınıf, C2 dokunulmayan sınıf. C1'in eski dersi Pazartesi
-- 09:00; C2'nin dersi Pazartesi 10:00 (U öğretmen, R1 dersliği).

begin;

create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f9100' || n::text || '00-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'uygula-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;
-- 1 A · 2 T · 3 U · 4 B
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'f9100%';

insert into public.organizations (id, name, slug, code) values
  ('f9200000-0000-0000-0000-000000000000', 'Uygula Dershanesi', 'uygula-dershanesi', 7903),
  ('f9200002-0000-0000-0000-000000000000', 'Uygula Komşusu', 'uygula-komsusu', 7904);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('f9400001-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', null, 'f9100100-0000-0000-0000-000000000000', 'admin', 'active'),
  ('f9400002-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', null, 'f9100200-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f9400003-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', null, 'f9100300-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f9400004-0000-0000-0000-000000000000', 'f9200002-0000-0000-0000-000000000000', null, 'f9100400-0000-0000-0000-000000000000', 'admin', 'active');

insert into public.classes (id, organization_id, name) values
  ('f9500001-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U 12-A'),
  ('f9500002-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U 12-B'),
  ('f9500003-0000-0000-0000-000000000000', 'f9200002-0000-0000-0000-000000000000', 'Komşu 9-A');
insert into public.subjects (id, organization_id, name) values
  ('f9600001-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U Matematik'),
  ('f9600002-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U Fizik'),
  ('f9600003-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U Kimya');
insert into public.rooms (id, organization_id, name) values
  ('f9700001-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'U Derslik 1');
insert into public.class_weekly_hours (organization_id, class_id, subject_id, hours) values
  ('f9200000-0000-0000-0000-000000000000', 'f9500001-0000-0000-0000-000000000000', 'f9600001-0000-0000-0000-000000000000', 3),
  ('f9200000-0000-0000-0000-000000000000', 'f9500001-0000-0000-0000-000000000000', 'f9600002-0000-0000-0000-000000000000', 2);
insert into public.schedule_entries (id, organization_id, class_id, subject_id, membership_id, room_id, day_of_week, starts_at, ends_at) values
  ('f9800001-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'f9500001-0000-0000-0000-000000000000',
   'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000', null, 1, '09:00', '09:40'),
  ('f9800002-0000-0000-0000-000000000000', 'f9200000-0000-0000-0000-000000000000', 'f9500002-0000-0000-0000-000000000000',
   'f9600002-0000-0000-0000-000000000000', 'f9400003-0000-0000-0000-000000000000', 'f9700001-0000-0000-0000-000000000000', 1, '10:00', '10:40');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Önerinin bir dersi: C1, gün, saat, ders, öğretmen, derslik.
create function pg_temp.ders(gun int, saat text, ders text, ogretmen text, derslik text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'class_id', 'f9500001-0000-0000-0000-000000000000',
    'subject_id', ders, 'membership_id', ogretmen, 'room_id', derslik,
    'day_of_week', gun, 'starts_at', saat, 'ends_at', (saat::time + interval '40 minutes')::time::text)
$$;
grant execute on function pg_temp.ders(int, text, text, text, text) to authenticated;

create function pg_temp.c1_etkin() returns text language sql as $$
  select string_agg(day_of_week || ' ' || to_char(starts_at, 'HH24:MI'), ',' order by day_of_week, starts_at)
  from public.schedule_entries
  where class_id = 'f9500001-0000-0000-0000-000000000000' and archived_at is null
$$;

-- Yetki ------------------------------------------------------------------------

select pg_temp.olarak('f9100400-0000-0000-0000-000000000000');
-- 1 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}', '[]'::jsonb)$$,
  '42501', null, 'an admin of another organization cannot apply');
reset role;

select pg_temp.olarak('f9100200-0000-0000-0000-000000000000');
-- 2 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}', '[]'::jsonb)$$,
  '42501', null, 'a teacher cannot apply');
-- 3 ⛔
select throws_ok($$select * from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the last application');
reset role;

-- Girdi denetimi ---------------------------------------------------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 4 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500003-0000-0000-0000-000000000000}', '[]'::jsonb)$$,
  'P0001', null, 'a class of another organization cannot be selected');
-- 5 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(2, '09:00', 'f9600001-0000-0000-0000-000000000000', null)
      || '{"class_id": "f9500002-0000-0000-0000-000000000000"}'))$$,
  'P0001', null, 'a lesson of a class that was not selected is refused');
-- 6 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'yeni',
    '{f9500001-0000-0000-0000-000000000000}', '[]'::jsonb)$$,
  'P0001', null, 'an unknown scenario is refused');

-- Çakışma: hiçbir şey yazılmaz -------------------------------------------------

-- 7 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(1, '10:00', 'f9600001-0000-0000-0000-000000000000', 'f9400003-0000-0000-0000-000000000000')))$$,
  'ORB07', null, 'a teacher busy in an untouched class blocks the application');
-- 8 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(1, '10:00', 'f9600001-0000-0000-0000-000000000000', null, 'f9700001-0000-0000-0000-000000000000')))$$,
  null, null, 'a room busy in an untouched class blocks the application');
-- 9
select is(pg_temp.c1_etkin(), '1 09:00', 'after a refused application the old lesson is still in place');

-- Uygula -----------------------------------------------------------------------

-- 10
select lives_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(
      pg_temp.ders(2, '09:00', 'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000'),
      pg_temp.ders(3, '09:00', 'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000'),
      pg_temp.ders(2, '10:00', 'f9600002-0000-0000-0000-000000000000', 'f9400003-0000-0000-0000-000000000000')))$$,
  'the admin applies a suggestion');
-- 11
select is(pg_temp.c1_etkin(), '2 09:00,2 10:00,3 09:00', 'the old lessons are archived and the suggestion is written');
-- 12
select is((select row(scenario, class_names, archived_count, created_count)::text
           from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000')),
  row('balanced', '{"U 12-A"}'::text[], 1, 3)::text, 'the last application is listed with its counts');
reset role;
-- 13
select is((select count(*)::int from public.audit_events
           where organization_id = 'f9200000-0000-0000-0000-000000000000' and action = 'schedule_generator.applied'),
  1, 'the application is audited');
-- 14
select is((select count(*)::int from public.schedule_entries
           where class_id = 'f9500002-0000-0000-0000-000000000000' and archived_at is null),
  1, 'the untouched class keeps its lesson');

-- Haftalık saati yerleşen kadar azalt ------------------------------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 15
select lives_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'teacher',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(4, '09:00', 'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000')),
    true)$$,
  'the admin applies and lowers the weekly hours to what was placed');
reset role;
-- 16
select is((select string_agg(subject_id::text || '=' || hours, ',' order by subject_id)
           from public.class_weekly_hours where class_id = 'f9500001-0000-0000-0000-000000000000'),
  'f9600001-0000-0000-0000-000000000000=1', 'weekly hours follow the placed lessons; a subject with none leaves');

-- Geri al ----------------------------------------------------------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 17 ⛔
select throws_ok($$select public.undo_generated_schedule(
    (select id from public.schedule_generator_runs where scenario = 'balanced'))$$,
  '42501', null, 'the run table is not readable, so the id cannot be looked up directly');
reset role;
-- 18 ⛔ yalnız son uygulama
select set_config('test.ilk_uygulama', (select id::text from public.schedule_generator_runs
  where scenario = 'balanced' and organization_id = 'f9200000-0000-0000-0000-000000000000'), true);
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
select throws_ok(format($$select public.undo_generated_schedule(%L)$$, current_setting('test.ilk_uygulama')),
  'P0001', null, 'only the last application can be undone');
-- 19
select lives_ok(format($$select public.undo_generated_schedule(%L)$$,
    (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000'))),
  'the admin undoes the last application');
reset role;
-- 20
select is(pg_temp.c1_etkin() || ' | ' || (select string_agg(hours::text, ',' order by subject_id)
           from public.class_weekly_hours where class_id = 'f9500001-0000-0000-0000-000000000000'),
  '2 09:00,2 10:00,3 09:00 | 3,2', 'undo brings back the earlier lessons and weekly hours');

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 21
select is((select count(*)::int from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000')),
  0, 'once the last application is undone there is nothing left to undo');
reset role;

-- Geri alma çakışırsa durur ----------------------------------------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'morning',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(5, '09:00', 'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000')));
reset role;
-- Arada elle eklenen ders, geri gelecek Salı 09:00 dersiyle çakışır.
insert into public.schedule_entries (organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
values ('f9200000-0000-0000-0000-000000000000', 'f9500001-0000-0000-0000-000000000000',
        'f9600002-0000-0000-0000-000000000000', null, 2, '09:00', '09:40');
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 22 ⛔
select throws_ok(format($$select public.undo_generated_schedule(%L)$$,
    (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000'))),
  'ORB07', null, 'undo stops when a lesson added meanwhile clashes with a restored one');
reset role;
update public.schedule_entries set archived_at = now()
where class_id = 'f9500001-0000-0000-0000-000000000000' and title is null and subject_id = 'f9600002-0000-0000-0000-000000000000'
  and day_of_week = 2 and archived_at is null;

-- Öğretmensiz ders, derslik ve kapanan kaynaklar --------------------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 23
select lives_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(1, '11:00', 'f9600002-0000-0000-0000-000000000000', null, 'f9700001-0000-0000-0000-000000000000')))$$,
  'a lesson without a teacher is written with its room');
-- 24
select is(pg_temp.c1_etkin(), '1 11:00', 'only the new lesson is active');
reset role;

update public.subjects set archived_at = now() where id = 'f9600003-0000-0000-0000-000000000000';
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 25 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(1, '12:00', 'f9600003-0000-0000-0000-000000000000', null)))$$,
  'P0001', 'Önerideki bir ders ya da derslik artık yok; önerileri yeniden hazırlayın.',
  'a subject closed after the suggestion was prepared is refused');
-- 26
select lives_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'teacher',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(2, '13:00', 'f9600001-0000-0000-0000-000000000000', 'f9400002-0000-0000-0000-000000000000')))$$,
  'another application archives the lesson that used the room');
reset role;

-- Eski programın dersliği kapatılır: geri al onu geri getirmez.
update public.schedule_entries set archived_at = now() where id = 'f9800002-0000-0000-0000-000000000000';
update public.rooms set archived_at = now() where id = 'f9700001-0000-0000-0000-000000000000';
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 27 ⛔
select throws_ok(format($$select public.undo_generated_schedule(%L)$$,
    (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000'))),
  'P0001', 'Geri alınamıyor: eski programdaki «U Derslik 1» dersliği kapatıldı. Programı elle düzenleyin.',
  'undo refuses to bring back a lesson in a closed room');
reset role;

update public.rooms set archived_at = null where id = 'f9700001-0000-0000-0000-000000000000';
update public.classes set archived_at = now() where id = 'f9500001-0000-0000-0000-000000000000';
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 28 ⛔
select throws_ok(format($$select public.undo_generated_schedule(%L)$$,
    (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000'))),
  'P0001', 'Geri alınamıyor: «U 12-A» sınıfı arşivlendi. Programı elle düzenleyin.',
  'undo refuses to bring back lessons of an archived class');
reset role;

update public.classes set archived_at = null where id = 'f9500001-0000-0000-0000-000000000000';
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
select public.undo_generated_schedule(
  (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000')));
reset role;
-- 29
select is(pg_temp.c1_etkin(), '1 11:00', 'once the room and the class are back, undo restores the teacherless lesson');

-- Kurumdan çıkarılan öğretmen (üyelik askıda, rol öğretmen) -----------------------

select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(3, '11:00', 'f9600001-0000-0000-0000-000000000000', 'f9400003-0000-0000-0000-000000000000')));
select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'teacher',
    '{f9500001-0000-0000-0000-000000000000}', '[]'::jsonb);
reset role;
update public.organization_memberships set status = 'suspended' where id = 'f9400003-0000-0000-0000-000000000000';
select pg_temp.olarak('f9100100-0000-0000-0000-000000000000');
-- 30 ⛔
select throws_ok($$select public.apply_generated_schedule('f9200000-0000-0000-0000-000000000000', 'balanced',
    '{f9500001-0000-0000-0000-000000000000}',
    jsonb_build_array(pg_temp.ders(4, '11:00', 'f9600001-0000-0000-0000-000000000000', 'f9400003-0000-0000-0000-000000000000')))$$,
  'P0001', 'Önerideki bir öğretmen artık kurumda değil; önerileri yeniden hazırlayın.',
  'a suggestion with a removed teacher is refused');
-- 31 ⛔
select throws_ok(format($$select public.undo_generated_schedule(%L)$$,
    (select run_id from public.last_generated_schedule('f9200000-0000-0000-0000-000000000000'))),
  'P0001', null, 'undo refuses to bring back a lesson of a removed teacher');
reset role;
-- 32
select ok((select count(*) = 0 from public.schedule_entries
           where class_id = 'f9500001-0000-0000-0000-000000000000' and archived_at is null),
  'after the refused undo the class is still empty');

select * from finish();
rollback;
