-- K2b: kurum kurulum erişimi (2026-12-07).
--
-- 01 operatör (Arda Op), 02 kurum yöneticisi, 03 öğretmen, 04/05/06 kurulum
-- hesapları (sunucu fonksiyonunun açacağı auth kullanıcılarının yerine).
-- Kurum K (7921).

begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e3f1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'kurulum-erisim-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'e3f1%';
update public.profiles set display_name = 'Arda Op' where id = 'e3f10001-0000-0000-0000-000000000000';

insert into public.platform_operators (user_id, role, status)
values ('e3f10001-0000-0000-0000-000000000000', 'owner', 'active');

insert into public.organizations (id, name, slug, code)
values ('e3f20001-0000-0000-0000-000000000000', 'Erişim Dershanesi', 'erisim-dershanesi', 7921);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('e3f30002-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000', 'e3f10002-0000-0000-0000-000000000000', 'admin', 'active'),
  ('e3f30003-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000', 'e3f10003-0000-0000-0000-000000000000', 'teacher', 'active');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.ac(kisi uuid, kod integer) returns uuid language sql as $$
  select public.internal_start_setup_access('e3f10001-0000-0000-0000-000000000000',
    'e3f20001-0000-0000-0000-000000000000', kisi, kod, '7921' || kod, 'Sözleşme 2026/014');
$$;

-- Başlatma ---------------------------------------------------------------------------

-- 1 ⛔
select throws_ok($$select * from public.internal_prepare_setup_access('e3f10002-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a kurum administrator is not a platform operator');
-- 2
select is((select organization_code from public.internal_prepare_setup_access('e3f10001-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000')),
  7921, 'the operator prepares an access and gets a person code');
-- 3 ⛔ sözleşme bilgisi zorunlu
select throws_ok($$select public.internal_start_setup_access('e3f10001-0000-0000-0000-000000000000',
    'e3f20001-0000-0000-0000-000000000000', 'e3f10004-0000-0000-0000-000000000000', 1004, '79211004', ' ')$$,
  'P0001', null, 'the contract reference is required');

create temp table ilk as select pg_temp.ac('e3f10004-0000-0000-0000-000000000000', 1004) as erisim_id;
-- 4
select results_eq(
  $$select p.display_name, u.role::text, u.status::text, p.must_change_password
      from public.organization_memberships as u join public.profiles as p on p.id = u.user_id
     where u.user_id = 'e3f10004-0000-0000-0000-000000000000'$$,
  $$values ('ORBIT Kurulum (Arda Op)', 'admin', 'active', false)$$,
  'the setup account is an active administrator named after the operator');
-- 5
select ok((select expires_at between now() + interval '7 days' - interval '1 minute' and now() + interval '7 days'
           from public.organization_setup_access where id = (select erisim_id from ilk)),
  'the access lasts seven days');
-- 6
select is((select count(*)::int from public.audit_events where organization_id = 'e3f20001-0000-0000-0000-000000000000'
            and action = 'setup_access.started' and actor_user_id = 'e3f10001-0000-0000-0000-000000000000')
          + (select count(*)::int from public.platform_audit_events where action = 'platform.setup_access_started'
            and organization_id = 'e3f20001-0000-0000-0000-000000000000'),
  2, 'the start is written to both the institution and the platform trail');
-- 7 ⛔ aynı anda tek erişim
select throws_ok($$select * from public.internal_prepare_setup_access('e3f10001-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000')$$,
  'P0001', 'Bu kurumda açık bir kurulum erişimi zaten var.', 'only one open access per institution');
-- 8
select is(public.internal_setup_access_login('e3f10001-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000'),
  'kurulum-erisim-4@example.test', 'the operator can enter the institution as the setup account');

-- İki yasak --------------------------------------------------------------------------

-- 9 ⛔
select throws_ok($$select public.internal_change_member_role('e3f10004-0000-0000-0000-000000000000', 'e3f30002-0000-0000-0000-000000000000', 'teacher')$$,
  'ORB09', 'Kurulum hesabı yöneticileri değiştiremez.', 'the setup account cannot demote an administrator');
-- 10 ⛔
select throws_ok($$select public.internal_change_member_role('e3f10004-0000-0000-0000-000000000000', 'e3f30003-0000-0000-0000-000000000000', 'admin')$$,
  'ORB09', 'Kurulum hesabı yöneticileri değiştiremez.', 'the setup account cannot make an administrator');
-- 11 ⛔
select throws_ok($$select public.internal_remove_member('e3f10004-0000-0000-0000-000000000000', 'e3f30002-0000-0000-0000-000000000000')$$,
  'ORB09', 'Kurulum hesabı yöneticileri değiştiremez.', 'the setup account cannot remove an administrator');

-- Kurum tarafı -------------------------------------------------------------------------

set local role authenticated;
select pg_temp.olarak('e3f10002-0000-0000-0000-000000000000');
-- 12
select results_eq($$select setup_name, is_me from public.organization_setup_access('e3f20001-0000-0000-0000-000000000000')$$,
  $$values ('ORBIT Kurulum (Arda Op)', false)$$, 'the institution administrator sees the open access');
select pg_temp.olarak('e3f10004-0000-0000-0000-000000000000');
-- 13
select is((select is_me from public.organization_setup_access('e3f20001-0000-0000-0000-000000000000')), true,
  'the setup account recognises itself');
select pg_temp.olarak('e3f10003-0000-0000-0000-000000000000');
-- 14 ⛔
select throws_ok($$select * from public.organization_setup_access('e3f20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot see the setup access');

-- Uzat (operatör) ----------------------------------------------------------------------
select pg_temp.olarak('e3f10001-0000-0000-0000-000000000000');
-- 15
select ok(public.platform_extend_setup_access('e3f20001-0000-0000-0000-000000000000') > now() + interval '13 days',
  'the operator extends the access by seven days');
reset role;

-- Kurum yöneticisi kurulum hesabını Üyeler'den çıkarır → erişim kapanır -----------------
-- 16
select is((public.internal_remove_member('e3f10002-0000-0000-0000-000000000000',
            (select membership_id from public.organization_setup_access where id = (select erisim_id from ilk))) ->> 'setup_access_closed'),
  'true', 'removing the setup account closes the access');
-- 17
select results_eq(
  $$select e.close_reason, u.status::text, k.banned_until > now() + interval '50 years'
      from public.organization_setup_access as e
      join public.organization_memberships as u on u.id = e.membership_id
      join auth.users as k on k.id = e.setup_user_id
     where e.id = (select erisim_id from ilk)$$,
  $$values ('revoked_by_admin', 'suspended', true)$$,
  'the membership is suspended and the login is blocked for good');
-- 18 ⛔
select throws_ok($$select public.internal_setup_access_login('e3f10001-0000-0000-0000-000000000000', 'e3f20001-0000-0000-0000-000000000000')$$,
  'P0001', null, 'a closed access cannot be entered');

-- Kurulum hesabı kendini teslim eder ------------------------------------------------------
select pg_temp.ac('e3f10005-0000-0000-0000-000000000000', 1005);
set local role authenticated;
select pg_temp.olarak('e3f10005-0000-0000-0000-000000000000');
select public.close_setup_access('e3f20001-0000-0000-0000-000000000000');
reset role;
-- 19
select is((select close_reason from public.organization_setup_access where setup_user_id = 'e3f10005-0000-0000-0000-000000000000'),
  'handed_over', 'the setup account hands over by itself');

-- Süre dolar ------------------------------------------------------------------------------
select pg_temp.ac('e3f10006-0000-0000-0000-000000000000', 1006);
update public.organization_setup_access set expires_at = now() - interval '1 minute'
where setup_user_id = 'e3f10006-0000-0000-0000-000000000000';
-- 20
select is(public.internal_expire_setup_access(), 1, 'the hourly job closes an expired access');
-- 21
select is((select close_reason from public.organization_setup_access where setup_user_id = 'e3f10006-0000-0000-0000-000000000000'),
  'expired', 'it is closed as expired');
-- 22
select ok(not public.internal_is_setup_account('e3f10006-0000-0000-0000-000000000000'), 'a closed account is no longer a setup account');

-- Yapı ------------------------------------------------------------------------------------
-- 23
select ok(not ('organization_setup_access' in (select public.internal_organization_content_tables())),
  'the access record is structural, not institution content');
-- 24
select is((select schedule from cron.job where jobname = 'orbit-kurulum-erisimi-suresi'), '17 * * * *',
  'the expiry job runs hourly');

select * from finish();
rollback;
