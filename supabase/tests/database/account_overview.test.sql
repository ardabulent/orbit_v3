-- G1a-2: Hesap durumu ve "Hesapları hazırla" sınırı (2026-12-06).
--
-- Kurum K (7913): 01 yönetici, 02 öğretmen (şifresini belirledi, branşı
-- Matematik), 03 öğretmen (ilk giriş bekliyor), 04 öğrenci hesabı (ilk giriş
-- bekliyor), öğrenci kayıtları: S1 (04'ün kaydı, 12-A), S2 (hesabı yok),
-- S3 (arşivlenmiş). Kurum L (7914): 05 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('d5e1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'hesap-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'd5e1%';
update public.profiles set must_change_password = true
where id in ('d5e10003-0000-0000-0000-000000000000', 'd5e10004-0000-0000-0000-000000000000');
update public.profiles set display_name = 'Hesap ' || right(split_part(id::text, '-', 1), 1) where id::text like 'd5e1%';

insert into public.organizations (id, name, slug, code) values
  ('d5e20001-0000-0000-0000-000000000000', 'Hesap Dershanesi', 'hesap-dershanesi', 7913),
  ('d5e20002-0000-0000-0000-000000000000', 'Öbür Hesap', 'obur-hesap', 7914);

insert into public.organization_memberships (id, organization_id, user_id, role, status, person_code) values
  ('d5e40001-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'd5e10001-0000-0000-0000-000000000000', 'admin', 'active', 1001),
  ('d5e40002-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'd5e10002-0000-0000-0000-000000000000', 'teacher', 'active', 1002),
  ('d5e40003-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'd5e10003-0000-0000-0000-000000000000', 'teacher', 'active', 1003),
  ('d5e40004-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'd5e10004-0000-0000-0000-000000000000', 'student', 'active', 1004),
  ('d5e40005-0000-0000-0000-000000000000', 'd5e20002-0000-0000-0000-000000000000', 'd5e10005-0000-0000-0000-000000000000', 'admin', 'active', 1005);

insert into public.subjects (id, organization_id, name)
values ('d5e60001-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'H Matematik');
insert into public.teacher_subjects (organization_id, membership_id, subject_id)
values ('d5e20001-0000-0000-0000-000000000000', 'd5e40002-0000-0000-0000-000000000000', 'd5e60001-0000-0000-0000-000000000000');

insert into public.classes (id, organization_id, name)
values ('d5e50001-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'H 12-A');

insert into public.students (id, organization_id, full_name, auth_user_id, archived_at) values
  ('d5e70001-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'Hesaplı Öğrenci', 'd5e10004-0000-0000-0000-000000000000', null),
  ('d5e70002-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'Hesapsız Öğrenci', null, null),
  ('d5e70003-0000-0000-0000-000000000000', 'd5e20001-0000-0000-0000-000000000000', 'Arşivli Öğrenci', null, now());
insert into public.class_enrollments (organization_id, class_id, student_id)
values ('d5e20001-0000-0000-0000-000000000000', 'd5e50001-0000-0000-0000-000000000000', 'd5e70001-0000-0000-0000-000000000000');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

select pg_temp.olarak('d5e10001-0000-0000-0000-000000000000');

-- 1
select set_eq(
  $$select kind || '|' || display_name || '|' || coalesce(login_number, '-') || '|' || state || '|' || coalesce(detail, '-')
    from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')$$,
  $$values ('teacher|Hesap 2|79131002|active|H Matematik'),
           ('teacher|Hesap 3|79131003|pending|-'),
           ('student|Hesaplı Öğrenci|79131004|pending|H 12-A'),
           ('student|Hesapsız Öğrenci|-|no_account|-')$$,
  'the admin sees every teacher and student with number, state, subject and class');

-- 2
select is((select count(*)::int from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')
            where display_name = 'Arşivli Öğrenci'),
  0, 'an archived student is not listed');

-- 3
select is((select count(*)::int from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')
            where kind not in ('teacher', 'student')),
  0, 'administrators are not listed');

-- 4 ⛔
select throws_ok($$select * from public.organization_account_overview('d5e20002-0000-0000-0000-000000000000')$$,
  '42501', null, 'an admin cannot read another institution');
reset role;

select pg_temp.olarak('d5e10002-0000-0000-0000-000000000000');
-- 5 ⛔
select throws_ok($$select * from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the account overview');
reset role;

select pg_temp.olarak('d5e10004-0000-0000-0000-000000000000');
-- 6 ⛔
select throws_ok($$select * from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot read the account overview');
reset role;

-- 7 · Öğrencinin hesabı kurumdan çıkarılırsa "hesabı yok" görünür
update public.organization_memberships set status = 'suspended' where id = 'd5e40004-0000-0000-0000-000000000000';
select pg_temp.olarak('d5e10001-0000-0000-0000-000000000000');
select is((select state from public.organization_account_overview('d5e20001-0000-0000-0000-000000000000')
            where display_name = 'Hesaplı Öğrenci'),
  'no_account', 'a student whose account was removed shows as having none');
reset role;

-- 8 · Toplu hesap açmanın saatlik sınırı 100
select matches(pg_get_functiondef('public.internal_begin_function_call'::regproc),
  'when ''create-members-bulk'' then 100', 'preparing accounts allows a hundred calls an hour');

-- 9 · Fonksiyon dışarıya kapalı
select ok(not has_function_privilege('anon', 'public.organization_account_overview(uuid)', 'EXECUTE'),
  'the overview is closed to anonymous callers');

select * from finish();
rollback;
