-- Girişte "Gelişmeler" penceresi tercihi (ana plan 4.16, 2026-12-01).
--
-- Varsayılan açık (1); kişi kendi tercihini kapatabilir (2) ve okuyabilir
-- (3); başkasının tercihini değiştiremez — politika satırı sahibine sınırlar,
-- deneme sessizce sıfır satır etkiler (4); yetki bu sütunla sınırlı kalır,
-- kişi kendi şifre kilidini yine yazamaz (5).

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('e9100000-0000-0000-0000-0000000e9101', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'gelismeler-1@example.test', 'hash', now(), now()),
  ('e9100000-0000-0000-0000-0000000e9102', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'gelismeler-2@example.test', 'hash', now(), now());

-- 1
select is(
  (select show_updates_on_login from public.profiles
   where id = 'e9100000-0000-0000-0000-0000000e9101'),
  true,
  'the updates window is on by default'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e9100000-0000-0000-0000-0000000e9101', true);
select set_config('request.jwt.claims',
  '{"sub":"e9100000-0000-0000-0000-0000000e9101","role":"authenticated"}', true);

update public.profiles set show_updates_on_login = false
where id = 'e9100000-0000-0000-0000-0000000e9101';

-- 2–3
select is(
  (select show_updates_on_login from public.profiles
   where id = 'e9100000-0000-0000-0000-0000000e9101'),
  false,
  'a user can turn their own updates window off and read it back'
);

update public.profiles set show_updates_on_login = false
where id = 'e9100000-0000-0000-0000-0000000e9102';

reset role;

select is(
  (select show_updates_on_login from public.profiles
   where id = 'e9100000-0000-0000-0000-0000000e9102'),
  true,
  'a user cannot change someone else''s preference'
);

-- 4
select is(
  (select show_updates_on_login from public.profiles
   where id = 'e9100000-0000-0000-0000-0000000e9101'),
  false,
  'the owner''s change is stored'
);

-- 5
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e9100000-0000-0000-0000-0000000e9101', true);
select throws_ok(
  $$update public.profiles set must_change_password = false
    where id = 'e9100000-0000-0000-0000-0000000e9101'$$,
  '42501',
  null,
  'the new grant is limited to the preference column'
);

select * from finish();
rollback;
