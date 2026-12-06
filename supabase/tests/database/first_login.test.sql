-- G1a-1: ilk giriş kurumun koduyla (2026-12-06).
--
-- Kurum K (kod 7909): 01 yönetici (şifresini belirlemiş), 02 öğretmen
-- (şifresini belirlemedi), 03 öğrenci (şifresini belirlemiş), 04 öğrenci
-- (süresi dolmuş geçici şifre), 05 askıdaki öğrenci, 06 yönetici (şifresini
-- belirlemedi). Kurum L (kod 7910): 07 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c3d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       '7909' || (1000 + n) || '@orbit.invalid', '', now(), now()
from generate_series(1, 7) as n;
update auth.users set email = '79101007@orbit.invalid' where id = 'c3d10007-0000-0000-0000-000000000000';

update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c3d1%';
update public.profiles set must_change_password = true
where id in ('c3d10002-0000-0000-0000-000000000000', 'c3d10004-0000-0000-0000-000000000000',
             'c3d10005-0000-0000-0000-000000000000', 'c3d10006-0000-0000-0000-000000000000');
update public.profiles set password_expires_at = now() - interval '1 day'
where id = 'c3d10004-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('c3d20001-0000-0000-0000-000000000000', 'İlk Giriş Dershanesi', 'ilk-giris', 7909),
  ('c3d20002-0000-0000-0000-000000000000', 'Öbür İlk Giriş', 'obur-ilk-giris', 7910);

insert into public.organization_memberships (id, organization_id, user_id, role, status, person_code) values
  ('c3d40001-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10001-0000-0000-0000-000000000000', 'admin', 'active', 1001),
  ('c3d40002-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10002-0000-0000-0000-000000000000', 'teacher', 'active', 1002),
  ('c3d40003-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10003-0000-0000-0000-000000000000', 'student', 'active', 1003),
  ('c3d40004-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10004-0000-0000-0000-000000000000', 'student', 'active', 1004),
  ('c3d40005-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10005-0000-0000-0000-000000000000', 'student', 'suspended', 1005),
  ('c3d40006-0000-0000-0000-000000000000', 'c3d20001-0000-0000-0000-000000000000', 'c3d10006-0000-0000-0000-000000000000', 'admin', 'active', 1006),
  ('c3d40007-0000-0000-0000-000000000000', 'c3d20002-0000-0000-0000-000000000000', 'c3d10007-0000-0000-0000-000000000000', 'admin', 'active', 1007);

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Kaynak özeti (64 onaltılık hane).
create function pg_temp.kaynak(n int) returns text language sql as $$ select lpad(to_hex(n), 64, '0') $$;
create function pg_temp.kod() returns text language sql as $$
  select code from public.organization_first_login_codes where organization_id = 'c3d20001-0000-0000-0000-000000000000'
$$;

-- Kod -------------------------------------------------------------------------------

-- 1
select matches(pg_temp.kod(), '^[A-HJ-NP-Z2-9]{6}$', 'a new institution gets a six-character code by itself');

-- 2
select isnt(pg_temp.kod(),
  (select code from public.organization_first_login_codes where organization_id = 'c3d20002-0000-0000-0000-000000000000'),
  'two institutions get different codes');

create temp table eski_kod as select pg_temp.kod() as kod;
grant select on eski_kod to authenticated;

select pg_temp.olarak('c3d10001-0000-0000-0000-000000000000');
-- 3
select is(public.organization_first_login_code('c3d20001-0000-0000-0000-000000000000'), (select kod from eski_kod),
  'the admin reads the code');
-- 4
select matches(public.rotate_organization_first_login_code('c3d20001-0000-0000-0000-000000000000'),
  '^[A-HJ-NP-Z2-9]{6}$', 'the admin changes the code');
reset role;
-- 5
select isnt(pg_temp.kod(), (select kod from eski_kod), 'the code is new');

select pg_temp.olarak('c3d10001-0000-0000-0000-000000000000');
-- 6 ⛔
select throws_ok($$select public.organization_first_login_code('c3d20002-0000-0000-0000-000000000000')$$,
  '42501', null, 'an admin cannot read another institution''s code');
reset role;

-- 7
select is((select count(*)::int from public.audit_events
            where action = 'organization.first_login_code_rotated'
              and organization_id = 'c3d20001-0000-0000-0000-000000000000'
              and metadata = '{}'::jsonb),
  1, 'the change leaves a trace without the code');

select pg_temp.olarak('c3d10002-0000-0000-0000-000000000000');
-- 8 ⛔
select throws_ok($$select public.organization_first_login_code('c3d20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the code');
-- 9 ⛔
select throws_ok($$select * from public.organization_first_login_codes$$,
  '42501', null, 'the code table is closed');
reset role;

-- İlk giriş ------------------------------------------------------------------------

-- 10
select results_eq(
  $$select status, user_id::text, auth_email from public.internal_claim_first_login('79091002', lower(pg_temp.kod()), pg_temp.kaynak(1), true)$$,
  $$values ('ok', 'c3d10002-0000-0000-0000-000000000000', '79091002@orbit.invalid')$$,
  'a teacher who has not set a password opens with number and code (case does not matter)');

-- 11
select is((select status from public.internal_claim_first_login('7909 1002', 'AAAAAA', pg_temp.kaynak(1), true)),
  'no_match', 'a wrong code does not open');

-- 12
select is((select status from public.internal_claim_first_login('79091003', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'already_set', 'someone who has set a password is told to use it');

-- 13
select is((select status from public.internal_claim_first_login('79091006', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'no_match', 'an administrator account is never opened with the code');

-- 14
select is((select status from public.internal_claim_first_login('79091005', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'no_match', 'a suspended member is not opened');

-- 15
select is((select status from public.internal_claim_first_login('79101007', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'no_match', 'one institution''s code does not open another institution''s number');

-- 16
select is((select status from public.internal_claim_first_login('79099999', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'no_match', 'an unknown number gives the same answer as a wrong code');

-- 17 · Süresi dolmuş geçici şifre
select is((select status from public.internal_claim_first_login('79091004', pg_temp.kod(), pg_temp.kaynak(1), true)),
  'ok', 'a student with an expired temporary password opens with the code');
-- 18
select is((select password_expires_at from public.profiles where id = 'c3d10004-0000-0000-0000-000000000000'),
  null, 'and the expiry is removed so that setting a password lifts the lock');

-- 19
select is((select count(*)::int from public.audit_events
            where action = 'membership.first_login_started'
              and organization_id = 'c3d20001-0000-0000-0000-000000000000'),
  2, 'each first login leaves a trace');

-- Hız sınırı ----------------------------------------------------------------------

-- 20 · Numara başına saatte 10 (1002 için şimdiye kadar 2 deneme)
select is((select array_agg(status order by n) from (
    select n, deneme.status
    from generate_series(1, 9) as n
    cross join lateral public.internal_claim_first_login('79091002', 'AAAAAA', pg_temp.kaynak(2), n > 0) as deneme) as x),
  array['no_match','no_match','no_match','no_match','no_match','no_match','no_match','no_match','rate_limited'],
  'ten attempts per number per hour');

-- 21 · Kaynak başına saatte 300
insert into public.first_login_attempts (source_hash, source_known, login_number)
select pg_temp.kaynak(3), true, '79091003' from generate_series(1, 300);
select is((select status from public.internal_claim_first_login('79091004', pg_temp.kod(), pg_temp.kaynak(3), true)),
  'rate_limited', 'three hundred attempts per source per hour');

-- 22 · Biçimsiz giriş
select is((select status from public.internal_claim_first_login('0123', pg_temp.kod(), pg_temp.kaynak(4), true)),
  'no_match', 'a malformed number is refused without a trace');

-- 23 · Uygulama çağıramaz
select pg_temp.olarak('c3d10001-0000-0000-0000-000000000000');
select throws_ok($$select * from public.internal_claim_first_login('79091002', 'AAAAAA', lpad('0', 64, '0'), true)$$,
  '42501', null, 'the application cannot call the claim');
reset role;

-- Oturum kapatma --------------------------------------------------------------------

insert into auth.sessions (id, user_id, created_at, updated_at)
values (gen_random_uuid(), 'c3d10003-0000-0000-0000-000000000000', now(), now()),
       (gen_random_uuid(), 'c3d10003-0000-0000-0000-000000000000', now(), now());
-- 24
select is(public.internal_revoke_user_sessions('c3d10003-0000-0000-0000-000000000000'), 2,
  'every session of the person is closed');

select * from finish();
rollback;
