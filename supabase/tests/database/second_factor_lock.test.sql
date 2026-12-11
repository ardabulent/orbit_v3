-- C2a — İki adımlı giriş kilidi (2026-12-11).
--
-- Kural: doğrulanmış ikinci adımı olan kullanıcının oturumu `aal2` değilse
-- (kodu girmediyse) ortak kilit sorusu "evet" der ve kilide bağlı her kural
-- kapanır. İkinci adımı olmayan kullanıcı hiç etkilenmez (isteğe bağlı).
--
--   1. İkinci adımı olmayan yönetici, aal1 oturumda kilitli değil.
--   2. ⛔ İkinci adımı açık yönetici, aal1 oturumda kilitli.
--   3. ⛔ Aynı yönetici aal1'de sınıfları göremez.
--   4. Aynı yönetici aal2 oturumda kilitli değil.
--   5. Aynı yönetici aal2'de sınıfları görür.
--   6. ⛔ Jetonda aal yoksa (eski biçim) aal1 sayılır: kilitli.
--   7. Yarım kalmış (doğrulanmamış) kurulum kilitlemez.
--   8. Edge kapısının sorusu: doğrulanmış ikinci adım var.
--   9. Edge kapısının sorusu: doğrulanmamış kurulum sayılmaz.
--  10. ⛔ Edge kapısının sorusunu oturum açmış kullanıcı çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('c2a10000-0000-0000-0000-00000000c2a1', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c2a-yok@example.test', '', now(), now()),
  ('c2a20000-0000-0000-0000-00000000c2a2', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c2a-acik@example.test', '', now(), now()),
  ('c2a30000-0000-0000-0000-00000000c2a3', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'c2a-yarim@example.test', '', now(), now());

update public.profiles set must_change_password = false, password_expires_at = null
 where id in ('c2a10000-0000-0000-0000-00000000c2a1',
              'c2a20000-0000-0000-0000-00000000c2a2',
              'c2a30000-0000-0000-0000-00000000c2a3');

insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values
  ('c2af0000-0000-0000-0000-00000000c2a2', 'c2a20000-0000-0000-0000-00000000c2a2',
   'ORBIT', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'),
  ('c2af0000-0000-0000-0000-00000000c2a3', 'c2a30000-0000-0000-0000-00000000c2a3',
   'ORBIT', 'totp', 'unverified', now(), now(), 'JBSWY3DPEHPK3PXP');

insert into public.organizations (id, name, slug, code)
values ('c2ab0000-0000-0000-0000-00000000c2ab', 'İki Adım Kurumu', 'iki-adim-kurumu', 8911);

insert into public.organization_memberships (organization_id, user_id, role, status)
values
  ('c2ab0000-0000-0000-0000-00000000c2ab', 'c2a10000-0000-0000-0000-00000000c2a1', 'admin', 'active'),
  ('c2ab0000-0000-0000-0000-00000000c2ab', 'c2a20000-0000-0000-0000-00000000c2a2', 'admin', 'active'),
  ('c2ab0000-0000-0000-0000-00000000c2ab', 'c2a30000-0000-0000-0000-00000000c2a3', 'admin', 'active');

insert into public.classes (organization_id, name)
values ('c2ab0000-0000-0000-0000-00000000c2ab', 'İki Adım 9-A');

-- 8–10 · Edge kapısının sorusu (service_role tarafı)
select ok(
  public.internal_user_has_second_factor('c2a20000-0000-0000-0000-00000000c2a2'),
  'the edge gate sees a verified second factor'
);
select ok(
  not public.internal_user_has_second_factor('c2a30000-0000-0000-0000-00000000c2a3'),
  'an unfinished (unverified) enrollment is not a second factor'
);
select ok(
  not has_function_privilege('authenticated', 'public.internal_user_has_second_factor(uuid)', 'execute'),
  'a signed-in user cannot call the edge gate question'
);

set local role authenticated;

-- 1 · İkinci adımı olmayan: etkilenmez
select set_config('request.jwt.claims',
  '{"sub":"c2a10000-0000-0000-0000-00000000c2a1","role":"authenticated","aal":"aal1"}', true);
select ok(
  not public.current_user_must_change_password(),
  'an admin without a second factor is not locked in an aal1 session'
);

-- 2–3 · İkinci adımı açık, kod girilmemiş
select set_config('request.jwt.claims',
  '{"sub":"c2a20000-0000-0000-0000-00000000c2a2","role":"authenticated","aal":"aal1"}', true);
select ok(
  public.current_user_must_change_password(),
  'an admin with a second factor is locked until the code is entered'
);
select is(
  (select count(*)::int from public.classes where organization_id = 'c2ab0000-0000-0000-0000-00000000c2ab'),
  0,
  'without the code the admin sees no classes'
);

-- 4–5 · Kod girildi
select set_config('request.jwt.claims',
  '{"sub":"c2a20000-0000-0000-0000-00000000c2a2","role":"authenticated","aal":"aal2"}', true);
select ok(
  not public.current_user_must_change_password(),
  'after the code (aal2) the admin is not locked'
);
select is(
  (select count(*)::int from public.classes where organization_id = 'c2ab0000-0000-0000-0000-00000000c2ab'),
  1,
  'after the code the admin sees the classes'
);

-- 6 · Jetonda aal yok: aal1 sayılır
select set_config('request.jwt.claims',
  '{"sub":"c2a20000-0000-0000-0000-00000000c2a2","role":"authenticated"}', true);
select ok(
  public.current_user_must_change_password(),
  'a token without an aal claim counts as aal1 and stays locked'
);

-- 7 · Yarım kalmış kurulum
select set_config('request.jwt.claims',
  '{"sub":"c2a30000-0000-0000-0000-00000000c2a3","role":"authenticated","aal":"aal1"}', true);
select ok(
  not public.current_user_must_change_password(),
  'an unfinished enrollment does not lock the account'
);

select * from finish();
rollback;
