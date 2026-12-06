-- G1b-1: veli hesabı (2026-12-06).
--
-- Kurum K (7917): 01 yönetici, 02 öğrenci S1 (1002), 03 öğrenci S2 (1003,
-- S1'in kardeşi), 04 öğrenci S3 (1004), 05 öğretmen, 06 velinin hesabı
-- (sonradan açılır). Aktarmadan gelen veli kaydı G0 (Ayşe Veli, 0532 111 22 33)
-- S1'e bağlı, hesabı yok.

begin;

create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('b9d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       '7917' || (1000 + n) || '@orbit.invalid', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'b9d1%';

insert into public.organizations (id, name, slug, code)
values ('b9d20001-0000-0000-0000-000000000000', 'Veli Dershanesi', 'veli-dershanesi', 7917);
insert into public.branches (id, organization_id, name, is_default)
values ('b9d30001-0000-0000-0000-000000000000', 'b9d20001-0000-0000-0000-000000000000', 'Merkez', true);

insert into public.organization_memberships (organization_id, user_id, role, status, person_code) values
  ('b9d20001-0000-0000-0000-000000000000', 'b9d10001-0000-0000-0000-000000000000', 'admin', 'active', 1001),
  ('b9d20001-0000-0000-0000-000000000000', 'b9d10002-0000-0000-0000-000000000000', 'student', 'active', 1002),
  ('b9d20001-0000-0000-0000-000000000000', 'b9d10003-0000-0000-0000-000000000000', 'student', 'active', 1003),
  ('b9d20001-0000-0000-0000-000000000000', 'b9d10004-0000-0000-0000-000000000000', 'student', 'active', 1004),
  ('b9d20001-0000-0000-0000-000000000000', 'b9d10005-0000-0000-0000-000000000000', 'teacher', 'active', 1005);

insert into public.students (id, organization_id, branch_id, full_name, auth_user_id) values
  ('b9d70001-0000-0000-0000-000000000000', 'b9d20001-0000-0000-0000-000000000000', 'b9d30001-0000-0000-0000-000000000000', 'S Bir', 'b9d10002-0000-0000-0000-000000000000'),
  ('b9d70002-0000-0000-0000-000000000000', 'b9d20001-0000-0000-0000-000000000000', 'b9d30001-0000-0000-0000-000000000000', 'S İki', 'b9d10003-0000-0000-0000-000000000000'),
  ('b9d70003-0000-0000-0000-000000000000', 'b9d20001-0000-0000-0000-000000000000', 'b9d30001-0000-0000-0000-000000000000', 'S Üç', 'b9d10004-0000-0000-0000-000000000000');

insert into public.guardians (id, organization_id, full_name, phone)
values ('b9d80001-0000-0000-0000-000000000000', 'b9d20001-0000-0000-0000-000000000000', 'Ayşe Veli', '0532 111 22 33');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('b9d20001-0000-0000-0000-000000000000', 'b9d70001-0000-0000-0000-000000000000', 'b9d80001-0000-0000-0000-000000000000');

create function pg_temp.kaynak(n int) returns text language sql as $$ select lpad(to_hex(n), 64, '0') $$;

-- Yetki -----------------------------------------------------------------------------

-- 1 ⛔
select throws_ok($$select * from public.internal_prepare_guardian_account('b9d10004-0000-0000-0000-000000000000',
    'b9d70001-0000-0000-0000-000000000000', 'Ayşe Veli', '05321112233')$$,
  '42501', null, 'another student cannot open a guardian account for S1');
-- 2 ⛔
select throws_ok($$select * from public.internal_prepare_guardian_account('b9d10005-0000-0000-0000-000000000000',
    'b9d70001-0000-0000-0000-000000000000', 'Ayşe Veli', '05321112233')$$,
  '42501', null, 'a teacher cannot open a guardian account');
-- 3 ⛔
select throws_ok($$select * from public.internal_prepare_guardian_account('b9d10002-0000-0000-0000-000000000000',
    'b9d70001-0000-0000-0000-000000000000', 'Ayşe Veli', '12345')$$,
  'P0001', null, 'a phone that is not ten digits is refused');

-- Öğrencinin kendisi açar; aktarmadan gelen veli kaydı kullanılır -----------------------

create temp table hazirlik as
select * from public.internal_prepare_guardian_account('b9d10002-0000-0000-0000-000000000000',
  'b9d70001-0000-0000-0000-000000000000', 'ayşe veli', '+90 532 111 22 33');
-- 4
select results_eq($$select status, guardian_id::text, organization_code from hazirlik$$,
  $$values ('create', 'b9d80001-0000-0000-0000-000000000000', 7917)$$,
  'the student opens it; the imported guardian record with the same phone is used');
-- 5
select ok((select person_code is not null from hazirlik), 'a person code is set aside');

-- 6
select isnt(public.internal_finish_guardian_account('b9d10002-0000-0000-0000-000000000000',
    'b9d70001-0000-0000-0000-000000000000', 'b9d80001-0000-0000-0000-000000000000',
    'b9d10006-0000-0000-0000-000000000000', (select person_code from hazirlik), '79171006'),
  null, 'the account is finished');
-- 7
select results_eq(
  $$select v.auth_user_id::text, u.role::text, p.must_change_password, p.password_expires_at is null
      from public.guardians as v
      join public.organization_memberships as u on u.user_id = v.auth_user_id
      join public.profiles as p on p.id = v.auth_user_id
     where v.id = 'b9d80001-0000-0000-0000-000000000000'$$,
  $$values ('b9d10006-0000-0000-0000-000000000000', 'parent', true, true)$$,
  'the guardian is linked to a parent account waiting for its first login, without expiry');
-- 8
select is((select actor_user_id::text from public.audit_events where action = 'guardian.account_created'
            and organization_id = 'b9d20001-0000-0000-0000-000000000000'),
  'b9d10002-0000-0000-0000-000000000000', 'the trace names the student who opened it');

-- Tek hesap ------------------------------------------------------------------------------

-- 9 ⛔
select throws_ok($$select * from public.internal_prepare_guardian_account('b9d10001-0000-0000-0000-000000000000',
    'b9d70001-0000-0000-0000-000000000000', 'Mehmet Baba', '05339998877')$$,
  'P0001', 'Bu öğrencinin veli hesabı zaten var.', 'a student has at most one guardian account');

-- 10 · Kardeş aynı veliyle: hesap açılmaz, bağlanır
select is((select status from public.internal_prepare_guardian_account('b9d10003-0000-0000-0000-000000000000',
    'b9d70002-0000-0000-0000-000000000000', 'Ayşe Veli', '0532 111 22 33')),
  'linked', 'a sibling is linked to the existing guardian account');
-- 11
select is((select count(*)::int from public.student_guardians where student_id = 'b9d70002-0000-0000-0000-000000000000'
            and guardian_id = 'b9d80001-0000-0000-0000-000000000000' and archived_at is null),
  1, 'the sibling now shares the guardian');

-- 12 ⛔ Aynı telefon başka ad
select throws_ok($$select * from public.internal_prepare_guardian_account('b9d10001-0000-0000-0000-000000000000',
    'b9d70003-0000-0000-0000-000000000000', 'Başka Biri', '05321112233')$$,
  'P0001', null, 'the same phone with another name is refused');

-- 13 · Yönetici yeni veli kaydı açar; kayıt izinde yönetici yazar
select is((select status from public.internal_prepare_guardian_account('b9d10001-0000-0000-0000-000000000000',
    'b9d70003-0000-0000-0000-000000000000', 'Yeni Veli', '0533 444 55 66')),
  'create', 'the admin opens a new guardian record when none matches');
select is((select actor_user_id::text from public.audit_events
            where entity_type = 'guardian' and organization_id = 'b9d20001-0000-0000-0000-000000000000'
            order by id desc limit 1),
  'b9d10001-0000-0000-0000-000000000000', 'the new guardian record''s trace names the admin');

-- Giriş -----------------------------------------------------------------------------------

-- 15
select is(public.internal_guardian_login_email('7917 1003'), '79171006@orbit.invalid',
  'the sibling''s number leads to the same guardian login');
-- 15b · Sınırlı sarmalayıcı
select results_eq($$select status, auth_email from public.internal_lookup_guardian_login('79171002', pg_temp.kaynak(2), true)$$,
  $$values ('ok', '79171006@orbit.invalid')$$, 'the limited lookup returns the guardian login');
select is((select status from public.internal_lookup_guardian_login('79171004', pg_temp.kaynak(2), true)),
  'no_match', 'a student without a guardian account gives no address');

-- 16
select is((select status from public.internal_claim_guardian_first_login('79171002', '0532 000 00 00', pg_temp.kaynak(1), true)),
  'no_match', 'a wrong phone does not open');
-- 17
select results_eq(
  $$select status, user_id::text from public.internal_claim_guardian_first_login('79171003', '05321112233', pg_temp.kaynak(1), true)$$,
  $$values ('ok', 'b9d10006-0000-0000-0000-000000000000')$$,
  'the guardian opens with a child''s number and the registered phone');

update public.profiles set must_change_password = false where id = 'b9d10006-0000-0000-0000-000000000000';
-- 18
select is((select status from public.internal_claim_guardian_first_login('79171002', '05321112233', pg_temp.kaynak(1), true)),
  'already_set', 'after setting a password the phone no longer opens it');

-- 19 · Uygulamaya kapalı
select ok(not has_function_privilege('anon', 'public.internal_guardian_login_email(text)', 'EXECUTE')
          and not has_function_privilege('authenticated', 'public.internal_guardian_login_email(text)', 'EXECUTE'),
  'the login lookup is closed to the application');

-- Durum okuma: öğrenci kendi kaydını kimlik vermeden okur; öğretmen okuyamaz
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b9d10002-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claims', json_build_object('sub', 'b9d10002-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
select results_eq($$select student_id::text, guardian_name, has_account from public.student_guardian_account()$$,
  $$values ('b9d70001-0000-0000-0000-000000000000', 'Ayşe Veli', true)$$,
  'a student reads their own guardian account without naming the record');
select set_config('request.jwt.claim.sub', 'b9d10005-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claims', json_build_object('sub', 'b9d10005-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
select throws_ok($$select * from public.student_guardian_account('b9d70001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read a student''s guardian account');
reset role;

select * from finish();
rollback;
