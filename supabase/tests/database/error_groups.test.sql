-- Platform panelinde gruplu Hata Kayıtları (A3c-2, 2026-12-05).
--
-- 1     Operatör olmayan grup almaz.
-- 2-3   Operatör grupları görür; aynı kalıp tek grup, adet ve kişi doğru.
-- 4     Üç kişi aynı saatte → kritik.
-- 5     Üç kişi farklı günlere dağılmış → kritik değil (saatlik kural).
-- 6-7   "YENİ": ilk görülmesi son 24 saatte; daha eskiden görülmüşse değil.
-- 8     Süre süzgeci: 24 saat seçilince eski grup görünmez.
-- 9     Kayıt listesi grubun parmak izi ve türüyle süzülür.
-- 10    Kilitli operatör grup almaz.
-- 11    Anonim çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ee100000-0000-0000-0000-0000000ee1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'grup-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;

insert into public.organizations (id, name, slug, code)
values ('ee200000-0000-0000-0000-0000000ee201', 'Grup Kurumu', 'grup-kurumu', 7992);

-- 07 operatör
insert into public.platform_operators (user_id, role, status)
values ('ee100000-0000-0000-0000-0000000ee107', 'owner', 'active');

-- Yerelde örnek veri olabilir: sayımlar yalnız bu testin kalıplarına bakar.
insert into public.client_error_reports (user_id, organization_id, kind, message, path, created_at)
values
  -- A: aynı saatte üç kişi → kritik, yeni
  ('ee100000-0000-0000-0000-0000000ee101', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup A 5 hatası', '/a', now() - interval '10 minutes'),
  ('ee100000-0000-0000-0000-0000000ee102', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup A 6 hatası', '/a', now() - interval '10 minutes'),
  ('ee100000-0000-0000-0000-0000000ee103', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup A 7 hatası', '/a', now() - interval '10 minutes'),
  -- B: üç kişi, üç ayrı günde → orta (birden fazla, çökmesiz), yeni değil
  ('ee100000-0000-0000-0000-0000000ee104', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup B 1 hatası', '/b', now() - interval '3 days'),
  ('ee100000-0000-0000-0000-0000000ee105', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup B 2 hatası', '/b', now() - interval '2 days'),
  ('ee100000-0000-0000-0000-0000000ee106', 'ee200000-0000-0000-0000-0000000ee201', 'error', 'Grup B 3 hatası', '/b', now() - interval '1 hour');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- 1
select set_config('request.jwt.claim.sub', 'ee100000-0000-0000-0000-0000000ee101', true);
select is((select count(*)::int from public.list_client_error_groups()), 0,
  'a non-operator gets no groups');

select set_config('request.jwt.claim.sub', 'ee100000-0000-0000-0000-0000000ee107', true);

-- 2
select is(
  (select count(*)::int from public.list_client_error_groups() where sample like 'Grup %'),
  2, 'six reports fold into two groups for the operator');

-- 3
select is(
  (select occurrences || '/' || people || '/' || organizations
     from public.list_client_error_groups() where fingerprint = 'Grup A <n> hatası'),
  '3/3/1', 'count, people and institutions are counted');

-- 4
select is(
  (select severity from public.list_client_error_groups() where fingerprint = 'Grup A <n> hatası'),
  'kritik', 'three people in the same hour is critical');

-- 5
select is(
  (select severity from public.list_client_error_groups() where fingerprint = 'Grup B <n> hatası'),
  'orta', 'three people spread over days is not critical');

-- 6
select ok(
  (select is_new from public.list_client_error_groups() where fingerprint = 'Grup A <n> hatası'),
  'first seen in the last 24 hours is new');

-- 7
select ok(
  not (select is_new from public.list_client_error_groups(24) where fingerprint = 'Grup B <n> hatası'),
  'first seen earlier is not new, even when it repeats today');

-- 8
select is(
  (select occurrences from public.list_client_error_groups(24) where fingerprint = 'Grup B <n> hatası'),
  1, 'the window narrows the count to the chosen period');

-- 9
select is(
  (select count(*)::int from public.list_client_error_reports(null, 50, 'Grup A <n> hatası', 'error')),
  3, 'the record list is filtered by the group');

-- 10
reset role;
update public.profiles set must_change_password = true
 where id = 'ee100000-0000-0000-0000-0000000ee107';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'ee100000-0000-0000-0000-0000000ee107', true);
select is((select count(*)::int from public.list_client_error_groups()), 0,
  'a locked operator gets no groups');

-- 11
reset role;
select ok(
  not has_function_privilege('anon', 'public.list_client_error_groups(integer)', 'execute'),
  'anonymous callers cannot list groups');

select * from finish();
rollback;
