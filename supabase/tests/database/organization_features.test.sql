-- C6b — kurum bazında özellik anahtarı (2026-12-12).
--
--   1. ⛔ Kurum yöneticisi özellik açamaz.
--   2. ⛔ Kurum yöneticisi platform listesini okuyamaz.
--   3. ⛔ İstemci tabloya doğrudan yazamaz.
--   4. Varsayılan kapalı: operatör listesinde "kapalı".
--   5. Kapalıyken kapı kurum üyesine false der.
--   6. Operatör açar.
--   7. Listede "açık".
--   8. Açıkken kapı kurum üyesine true der.
--   9. Kapı başka kurumun üyesine false der (sızmaz).
--  10. Açma denetim kaydına yazıldı (anahtar, ad, kurum).
--  11. İkinci kez açmak ikinci kayıt yazmaz.
--  12. Operatör kapatır; kapı yeniden false.
--  13. Kapatma denetim kaydına yazıldı.
--  14. ⛔ Katalogda olmayan özellik açılamaz.
--  15. ⛔ Kilitli (kodunu girmemiş) operatör açamaz.
--  16. Özellik kaydı kurum içeriği sayılmaz (kurum boşaltmayı engellemez).
--  17. Kapatma satırı silmez: enabled=false, kapatan operatör kayıtta.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('c6b10000-0000-0000-0000-00000000c6b1', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c6b-yonetici@example.test', '', now(), now()),
  ('c6b20000-0000-0000-0000-00000000c6b2', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c6b-baska@example.test', '', now(), now()),
  ('c6b30000-0000-0000-0000-00000000c6b3', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c6b-operator@example.test', '', now(), now()),
  ('c6b40000-0000-0000-0000-00000000c6b4', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c6b-kilitli@example.test', '', now(), now());

update public.profiles set must_change_password = false, password_expires_at = null
 where id in ('c6b10000-0000-0000-0000-00000000c6b1', 'c6b20000-0000-0000-0000-00000000c6b2',
              'c6b30000-0000-0000-0000-00000000c6b3', 'c6b40000-0000-0000-0000-00000000c6b4');

-- Kilitli operatör: ikinci adımı açık, oturumu aal1.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('c6bf0000-0000-0000-0000-00000000c6b4', 'c6b40000-0000-0000-0000-00000000c6b4',
        'ORBIT', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');

insert into public.platform_operators (user_id, role, status)
values ('c6b30000-0000-0000-0000-00000000c6b3', 'operator', 'active'),
       ('c6b40000-0000-0000-0000-00000000c6b4', 'operator', 'active');

insert into public.organizations (id, name, slug, code)
values ('c6ba0000-0000-0000-0000-00000000c6ba', 'Pilot Kurum', 'pilot-kurum-c6b', 8961),
       ('c6bb0000-0000-0000-0000-00000000c6bb', 'Başka Kurum', 'baska-kurum-c6b', 8962);

insert into public.organization_memberships (organization_id, user_id, role, status, person_code)
values
  ('c6ba0000-0000-0000-0000-00000000c6ba', 'c6b10000-0000-0000-0000-00000000c6b1', 'admin', 'active', 1000),
  ('c6bb0000-0000-0000-0000-00000000c6bb', 'c6b20000-0000-0000-0000-00000000c6b2', 'admin', 'active', 1000);

-- Katalog yalnız göçle dolar; test kendi özelliğini ekler (işlem geri alınır).
insert into public.features (key, label, description)
values ('deneme_ozellik', 'Deneme özelliği', 'Yalnız bu testin kullandığı özellik.');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', kisi, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $$;

-- 1–3 · Kurum yöneticisi
select pg_temp.olarak('c6b10000-0000-0000-0000-00000000c6b1');
select throws_ok(
  $$ select public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik', true) $$,
  '42501', null, 'an institution admin cannot turn a feature on');
select throws_ok(
  $$ select * from public.platform_organization_features('c6ba0000-0000-0000-0000-00000000c6ba') $$,
  '42501', null, 'an institution admin cannot read the platform list');
select throws_ok(
  $$ insert into public.organization_features (organization_id, feature_key)
     values ('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik') $$,
  '42501', null, 'the client cannot write the table directly');
reset role;

-- 4–5 · Varsayılan kapalı
select pg_temp.olarak('c6b30000-0000-0000-0000-00000000c6b3');
select is(
  (select enabled from public.platform_organization_features('c6ba0000-0000-0000-0000-00000000c6ba')
    where feature_key = 'deneme_ozellik'),
  false, 'a feature is off by default');
reset role;

select pg_temp.olarak('c6b10000-0000-0000-0000-00000000c6b1');
select is(
  public.organization_feature_enabled('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik'),
  false, 'the gate says no while the feature is off');
reset role;

-- 6–7 · Operatör açar
select pg_temp.olarak('c6b30000-0000-0000-0000-00000000c6b3');
select is(
  public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik', true),
  true, 'the operator turns the feature on');
select is(
  (select enabled from public.platform_organization_features('c6ba0000-0000-0000-0000-00000000c6ba')
    where feature_key = 'deneme_ozellik'),
  true, 'the list shows it on');
reset role;

-- 8–9 · Kapı
select pg_temp.olarak('c6b10000-0000-0000-0000-00000000c6b1');
select is(
  public.organization_feature_enabled('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik'),
  true, 'the gate lets a member of that institution through');
reset role;

select pg_temp.olarak('c6b20000-0000-0000-0000-00000000c6b2');
select is(
  public.organization_feature_enabled('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik'),
  false, 'the gate says no to a member of another institution');
reset role;

-- 10–11 · Denetim kaydı, tekrar
select is(
  (select metadata from public.platform_audit_events
    where action = 'platform.feature_enabled'
      and organization_id = 'c6ba0000-0000-0000-0000-00000000c6ba'),
  '{"feature_key": "deneme_ozellik", "feature_label": "Deneme özelliği", "organization_name": "Pilot Kurum"}'::jsonb,
  'turning it on is written to the platform audit log');

select pg_temp.olarak('c6b30000-0000-0000-0000-00000000c6b3');
select public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik', true);
reset role;
select is(
  (select count(*)::int from public.platform_audit_events
    where action = 'platform.feature_enabled'
      and organization_id = 'c6ba0000-0000-0000-0000-00000000c6ba'),
  1, 'turning it on twice writes one event');

-- 12–13 · Kapatma
select pg_temp.olarak('c6b30000-0000-0000-0000-00000000c6b3');
select public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik', false);
reset role;
select pg_temp.olarak('c6b10000-0000-0000-0000-00000000c6b1');
select is(
  public.organization_feature_enabled('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik'),
  false, 'after turning it off the gate says no again');
reset role;
select is(
  (select count(*)::int from public.platform_audit_events
    where action = 'platform.feature_disabled'
      and organization_id = 'c6ba0000-0000-0000-0000-00000000c6ba'),
  1, 'turning it off is written to the platform audit log');

-- 14–15 · Ret
select pg_temp.olarak('c6b30000-0000-0000-0000-00000000c6b3');
select throws_ok(
  $$ select public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'uydurma', true) $$,
  '23503', null, 'a feature that is not in the catalog cannot be turned on');
reset role;

select pg_temp.olarak('c6b40000-0000-0000-0000-00000000c6b4');
select throws_ok(
  $$ select public.platform_set_organization_feature('c6ba0000-0000-0000-0000-00000000c6ba', 'deneme_ozellik', true) $$,
  '42501', null, 'a locked operator cannot turn a feature on');
reset role;

-- 16 · Yapısal, içerik değil
select ok(
  'organization_features' <> all (array(select public.internal_organization_content_tables())),
  'a feature record is not institution content');

-- 17 · Kapatma silmez
select results_eq(
  $$ select enabled, changed_by from public.organization_features
      where organization_id = 'c6ba0000-0000-0000-0000-00000000c6ba'
        and feature_key = 'deneme_ozellik' $$,
  $$ values (false, 'c6b30000-0000-0000-0000-00000000c6b3'::uuid) $$,
  'turning it off keeps the row, marked off, with who turned it off');

select * from finish();
rollback;
