-- Optik okuyucu form şablonu (ana plan 4.20, 2026-12-02).
--
--   01 yönetici · 02 öğretmen · 03 komşu kurum yöneticisi
--
-- 1–2  Yönetici şablon ekler; iz düşer.
-- 3    Öğretmen şablonu okur (sonuç girerken kullanır).
-- 4    Öğretmen şablon ekleyemez.
-- 5    Komşu kurum şablonu görmez.
-- 6    Tarif nesne olmak zorunda.
-- 7    Aynı kurumda aynı ad iki kez kullanılamaz (arşivlenmemişler arasında).
-- 8–9  Yönetici arşivler; arşivden sonra aynı ad yeniden kullanılabilir.
-- 10   Silme izni yok.

begin;

create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ec100000-0000-0000-0000-0000000ec1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'optik-sablon-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;

insert into public.organizations (id, name, slug, code)
values ('ec200000-0000-0000-0000-0000000ec201', 'Optik Dershanesi', 'optik-dershanesi', 7987),
       ('ec200000-0000-0000-0000-0000000ec202', 'Komşu Optik', 'komsu-optik', 7988);

insert into public.branches (id, organization_id, name, is_default)
values ('ec300000-0000-0000-0000-0000000ec301', 'ec200000-0000-0000-0000-0000000ec201', 'Merkez', true),
       ('ec300000-0000-0000-0000-0000000ec302', 'ec200000-0000-0000-0000-0000000ec202', 'Merkez', true);

insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
values
  ('ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec101', 'admin', 'active'),
  ('ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec102', 'teacher', 'active'),
  ('ec200000-0000-0000-0000-0000000ec202', null, 'ec100000-0000-0000-0000-0000000ec103', 'admin', 'active');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');

-- 1
select lives_ok(
  $$insert into public.optical_form_templates (organization_id, name, definition)
    values ('ec200000-0000-0000-0000-0000000ec201', 'Okuyucu TYT',
            '{"number":{"start":26,"end":34},"name":null,"booklet":null,"sections":[],"keyRows":{"kind":"none"}}')$$,
  'an admin saves a reader template'
);

reset role;
-- 2
select is(
  (select count(*)::int from public.audit_events
   where organization_id = 'ec200000-0000-0000-0000-0000000ec201'
     and action = 'optical_form_template.created'),
  1, 'saving a template leaves a trace');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec102');
-- 3
select is(
  (select count(*)::int from public.optical_form_templates),
  1, 'a teacher reads the template (needs it to import results)');

-- 4
select throws_ok(
  $$insert into public.optical_form_templates (organization_id, name, definition)
    values ('ec200000-0000-0000-0000-0000000ec201', 'Öğretmenin', '{}')$$,
  '42501', null, 'a teacher cannot add a template');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec103');
-- 5
select is(
  (select count(*)::int from public.optical_form_templates),
  0, 'a neighbouring institution does not see it');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
-- 6
select throws_ok(
  $$insert into public.optical_form_templates (organization_id, name, definition)
    values ('ec200000-0000-0000-0000-0000000ec201', 'Dizi', '[1,2]')$$,
  '23514', null, 'the definition must be an object');

-- 7
select throws_ok(
  $$insert into public.optical_form_templates (organization_id, name, definition)
    values ('ec200000-0000-0000-0000-0000000ec201', ' okuyucu tyt ', '{}')$$,
  '23505', null, 'a name is used once per institution');

-- 8
update public.optical_form_templates set archived_at = now()
where organization_id = 'ec200000-0000-0000-0000-0000000ec201';
reset role;
select is(
  (select count(*)::int from public.audit_events
   where organization_id = 'ec200000-0000-0000-0000-0000000ec201'
     and action like 'optical_form_template.%'),
  2, 'archiving leaves a trace too');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
-- 9
select lives_ok(
  $$insert into public.optical_form_templates (organization_id, name, definition)
    values ('ec200000-0000-0000-0000-0000000ec201', 'Okuyucu TYT', '{}')$$,
  'an archived name can be used again');

-- 10
select throws_ok(
  $$delete from public.optical_form_templates$$,
  '42501', null, 'nobody deletes a template; it is archived');

select * from finish();
rollback;
