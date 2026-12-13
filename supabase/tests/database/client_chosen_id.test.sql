-- Yeni kayıt kendi kimliğini taşır: çift kayıt engeli (R1b-2, 2026-12-13,
-- göç 20270131000000).
--
--   1     Beş tablonun `id` sütununa `authenticated` ekleyebilir.
--   2     Yönetici öğrenciyi istemcinin ürettiği kimlikle ekler.
--   3     Aynı kimlikle ikinci ekleme birincil anahtara çarpar (23505,
--         `students_pkey`) — istemci bunu "zaten kaydedildi" sayar.
--   4     Çarpan ekleme var olan satırı değiştirmez.
--   5     ⛔ Kimlik seçebilmek kurum sınırını aşmaz: başka kuruma ekleme RLS'e
--         takılır (42501).
--   6     ⛔ Başka kurumun yöneticisi var olan bir kimliği denese de satıra
--         dokunamaz (çarpar, içerik değişmez).

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('d1100000-0000-0000-0000-0000000d1100', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ck-yonetici@example.test', '', now(), now()),
  ('d1200000-0000-0000-0000-0000000d1200', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ck-baska@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code)
values ('d2100000-0000-0000-0000-0000000d2100', 'Kimlik Dershanesi', 'kimlik-dershanesi', 8934),
       ('d2200000-0000-0000-0000-0000000d2200', 'Başka Dershane', 'baska-dershane-ck', 8935);

insert into public.organization_memberships (id, organization_id, user_id, role, status)
values
  ('d3100000-0000-0000-0000-0000000d3100', 'd2100000-0000-0000-0000-0000000d2100',
   'd1100000-0000-0000-0000-0000000d1100', 'admin', 'active'),
  ('d3200000-0000-0000-0000-0000000d3200', 'd2200000-0000-0000-0000-0000000d2200',
   'd1200000-0000-0000-0000-0000000d1200', 'admin', 'active');

create function pg_temp.olarak(kisi uuid, komut text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  execute komut;
  execute 'reset role';
exception when others then
  execute 'reset role';
  raise;
end $$;

-- 1
select ok(
  has_column_privilege('authenticated', 'public.students', 'id', 'INSERT')
  and has_column_privilege('authenticated', 'public.exams', 'id', 'INSERT')
  and has_column_privilege('authenticated', 'public.homework_assignments', 'id', 'INSERT')
  and has_column_privilege('authenticated', 'public.daily_feed_posts', 'id', 'INSERT')
  and has_column_privilege('authenticated', 'public.mistake_entries', 'id', 'INSERT')
  and not has_column_privilege('authenticated', 'public.students', 'id', 'UPDATE'),
  'the five tables accept a client-chosen id on insert, never on update');

-- 2
select lives_ok(
  $$select pg_temp.olarak('d1100000-0000-0000-0000-0000000d1100',
    'insert into public.students (id, organization_id, full_name)
     values (''d4100000-0000-0000-0000-0000000d4100'', ''d2100000-0000-0000-0000-0000000d2100'', ''Ada Deneme'')')$$,
  'the admin adds a student with the id the client chose');

-- 3
select throws_like(
  $$select pg_temp.olarak('d1100000-0000-0000-0000-0000000d1100',
    'insert into public.students (id, organization_id, full_name)
     values (''d4100000-0000-0000-0000-0000000d4100'', ''d2100000-0000-0000-0000-0000000d2100'', ''Ada Deneme'')')$$,
  '%students_pkey%',
  'sending the same form again hits the primary key, not a second row');

-- 4
select is(
  (select count(*)::int from public.students
    where organization_id = 'd2100000-0000-0000-0000-0000000d2100'),
  1,
  'the retry leaves exactly one student');

-- 5
select throws_ok(
  $$select pg_temp.olarak('d1100000-0000-0000-0000-0000000d1100',
    'insert into public.students (id, organization_id, full_name)
     values (''d4200000-0000-0000-0000-0000000d4200'', ''d2200000-0000-0000-0000-0000000d2200'', ''Sızma'')')$$,
  '42501', null,
  'choosing an id does not let anyone write into another institution');

-- 6
select throws_ok(
  $$select pg_temp.olarak('d1200000-0000-0000-0000-0000000d1200',
    'insert into public.students (id, organization_id, full_name)
     values (''d4100000-0000-0000-0000-0000000d4100'', ''d2200000-0000-0000-0000-0000000d2200'', ''Ele Geçir'')')$$,
  '23505', null,
  'another institution reusing an existing id is refused and changes nothing');

select * from finish();
rollback;
