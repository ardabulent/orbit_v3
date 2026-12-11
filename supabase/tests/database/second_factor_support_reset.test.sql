-- C2b — ORBIT destek iki adımlı girişi sıfırlar (2026-12-12).
--
--   1. ⛔ Kurum yöneticisi önizlemeyi çağıramaz.
--   2. ⛔ Kurum yöneticisi sıfırlayamaz.
--   3. Operatör önizlemede kurumu, rolü ve "açık" bilgisini görür.
--   4. Önizleme kişinin adını taşımaz.
--   5. Bilinmeyen numara: bulunamadı.
--   6. ⛔ Notsuz sıfırlama reddedilir.
--   7. Sıfırlama doğrulanmış ve yarım kalmış kayıtları siler.
--   8. Kişinin ikinci adımı kalmadı.
--   9. Denetim kaydına yazıldı: numara, kurum, not, silinen sayı.
--  10. ⛔ Kilitli (kodunu girmemiş) operatör sıfırlayamaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('c2b10000-0000-0000-0000-00000000c2b1', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', '89121001@orbit.invalid', '', now(), now()),
  ('c2b20000-0000-0000-0000-00000000c2b2', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', '89121000@orbit.invalid', '', now(), now()),
  ('c2b30000-0000-0000-0000-00000000c2b3', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c2b-operator@example.test', '', now(), now()),
  ('c2b40000-0000-0000-0000-00000000c2b4', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c2b-kilitli-operator@example.test', '', now(), now());

update public.profiles set must_change_password = false, password_expires_at = null
 where id in ('c2b10000-0000-0000-0000-00000000c2b1', 'c2b20000-0000-0000-0000-00000000c2b2',
              'c2b30000-0000-0000-0000-00000000c2b3', 'c2b40000-0000-0000-0000-00000000c2b4');

insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values
  ('c2bf0000-0000-0000-0000-00000000c2b1', 'c2b10000-0000-0000-0000-00000000c2b1',
   'ORBIT', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'),
  ('c2bf0000-0000-0000-0000-00000000c2b2', 'c2b10000-0000-0000-0000-00000000c2b1',
   'ORBIT-yarim', 'totp', 'unverified', now(), now(), 'JBSWY3DPEHPK3PXP'),
  -- Kilitli operatör: ikinci adımı açık, oturumu aal1.
  ('c2bf0000-0000-0000-0000-00000000c2b4', 'c2b40000-0000-0000-0000-00000000c2b4',
   'ORBIT', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');

insert into public.platform_operators (user_id, role, status)
values ('c2b30000-0000-0000-0000-00000000c2b3', 'operator', 'active'),
       ('c2b40000-0000-0000-0000-00000000c2b4', 'operator', 'active');

insert into public.organizations (id, name, slug, code)
values ('c2bb0000-0000-0000-0000-00000000c2bb', 'Destek Kurumu', 'destek-kurumu', 8912);

insert into public.organization_memberships (organization_id, user_id, role, status, person_code)
values
  ('c2bb0000-0000-0000-0000-00000000c2bb', 'c2b10000-0000-0000-0000-00000000c2b1', 'teacher', 'active', 1001),
  ('c2bb0000-0000-0000-0000-00000000c2bb', 'c2b20000-0000-0000-0000-00000000c2b2', 'admin', 'active', 1000);

set local role authenticated;

-- 1–2 · Kurum yöneticisi
select set_config('request.jwt.claims',
  '{"sub":"c2b20000-0000-0000-0000-00000000c2b2","role":"authenticated","aal":"aal1"}', true);
select throws_ok(
  $$ select public.platform_second_factor_lookup('89121001') $$,
  '42501', null,
  'an institution admin cannot look up a second factor'
);
select throws_ok(
  $$ select public.platform_reset_second_factor('89121001', 'yönetici denemesi') $$,
  '42501', null,
  'an institution admin cannot reset a second factor'
);

-- 3–6 · Operatör
select set_config('request.jwt.claims',
  '{"sub":"c2b30000-0000-0000-0000-00000000c2b3","role":"authenticated","aal":"aal1"}', true);
select is(
  public.platform_second_factor_lookup('8912 1001'),
  '{"found": true, "organization_name": "Destek Kurumu", "role": "teacher", "second_factor": true}'::jsonb,
  'the operator sees the institution, the role and that the second factor is on'
);
select ok(
  not (public.platform_second_factor_lookup('89121001') ? 'full_name'),
  'the preview does not carry the person''s name'
);
select is(
  public.platform_second_factor_lookup('89129999'),
  '{"found": false}'::jsonb,
  'an unknown number is not found'
);
select throws_ok(
  $$ select public.platform_reset_second_factor('89121001', '  ') $$,
  '22023', null,
  'a reset without a note is refused'
);

-- 7–9 · Sıfırlama
select is(
  public.platform_reset_second_factor('89121001', 'destek@ talebi, yönetici telefonla teyit etti'),
  '{"factors_removed": 2}'::jsonb,
  'the reset removes verified and unfinished enrollments'
);

reset role;

select ok(
  not public.internal_user_has_second_factor('c2b10000-0000-0000-0000-00000000c2b1'),
  'the person has no second factor left'
);
select is(
  (select metadata from public.platform_audit_events
   where action = 'platform.second_factor_reset'
     and entity_id = 'c2b10000-0000-0000-0000-00000000c2b1'),
  '{"login_number": "89121001", "organization_name": "Destek Kurumu", "factors_removed": 2, "note": "destek@ talebi, yönetici telefonla teyit etti"}'::jsonb,
  'the reset is written to the platform audit log'
);

-- 10 · Kodunu girmemiş operatör
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"c2b40000-0000-0000-0000-00000000c2b4","role":"authenticated","aal":"aal1"}', true);
select throws_ok(
  $$ select public.platform_reset_second_factor('89121000', 'kilitli operatör denemesi') $$,
  '42501', null,
  'an operator who has not entered their own code cannot reset'
);

select * from finish();
rollback;
