-- Öğretmenin branşı (2026-12-06).
--
-- Kurum K: T1, T2 öğretmen, A yönetici, S öğrenci, X askıdaki öğretmen,
-- P şifresini değiştirmesi gereken yönetici. Kurum L: B yönetici.
-- Dersler: M Matematik, G Geometri, F Fizik (K); Y Yabancı (L).

begin;

create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('a7b1' || lpad(n::text, 4, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'brans-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;
-- 1 T1 · 2 T2 · 3 A · 4 S · 5 X · 6 P · 7 B
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'a7b1%';
update public.profiles set must_change_password = true
where id = 'a7b10006-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('a7b20001-0000-0000-0000-000000000000', 'Branş Dershanesi', 'brans-dershanesi', 7905),
  ('a7b20002-0000-0000-0000-000000000000', 'Öbür Dershane', 'obur-dershane', 7906);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('a7b40001-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10001-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('a7b40002-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('a7b40003-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10003-0000-0000-0000-000000000000', 'admin', 'active'),
  ('a7b40004-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10004-0000-0000-0000-000000000000', 'student', 'active'),
  ('a7b40005-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10005-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('a7b40006-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', null, 'a7b10006-0000-0000-0000-000000000000', 'admin', 'active'),
  ('a7b40007-0000-0000-0000-000000000000', 'a7b20002-0000-0000-0000-000000000000', null, 'a7b10007-0000-0000-0000-000000000000', 'admin', 'active');

insert into public.subjects (id, organization_id, name) values
  ('a7b60001-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', 'B Matematik'),
  ('a7b60002-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', 'B Geometri'),
  ('a7b60003-0000-0000-0000-000000000000', 'a7b20001-0000-0000-0000-000000000000', 'B Fizik'),
  ('a7b60004-0000-0000-0000-000000000000', 'a7b20002-0000-0000-0000-000000000000', 'B Yabancı');
-- Sınır denemesi için 21 ders.
insert into public.subjects (organization_id, name)
select 'a7b20001-0000-0000-0000-000000000000', 'B Ek ' || n from generate_series(1, 21) as n;

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Yönetici branş verir ---------------------------------------------------------

select pg_temp.olarak('a7b10003-0000-0000-0000-000000000000');

-- 1
select results_eq(
  $$select added, removed from public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
      array['a7b60001-0000-0000-0000-000000000000', 'a7b60002-0000-0000-0000-000000000000',
            'a7b60002-0000-0000-0000-000000000000']::uuid[])$$,
  $$values (2, 0)$$,
  'an admin gives a teacher two subjects; a repeated id counts once');

-- 2
select lives_ok($$select public.set_teacher_subjects('a7b40002-0000-0000-0000-000000000000',
    array['a7b60003-0000-0000-0000-000000000000']::uuid[])$$,
  'an admin gives a second teacher a subject');

-- 3
select set_eq($$select membership_id::text || ' ' || subject_name from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')$$,
  $$values ('a7b40001-0000-0000-0000-000000000000 B Matematik'),
           ('a7b40001-0000-0000-0000-000000000000 B Geometri'),
           ('a7b40002-0000-0000-0000-000000000000 B Fizik')$$,
  'an admin reads every teacher''s subjects');

-- 4 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
    array['a7b60004-0000-0000-0000-000000000000']::uuid[])$$,
  'P0001', null, 'a subject of another institution is refused');

-- 5 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40004-0000-0000-0000-000000000000',
    array['a7b60001-0000-0000-0000-000000000000']::uuid[])$$,
  'P0001', 'Branş yalnız kurumdaki etkin bir öğretmene verilir.', 'a student cannot hold a subject');

-- 5b ⛔ Yönetici öğretmen hesabından ders verir (hesaplar arası geçiş)
select throws_ok($$select public.set_teacher_subjects('a7b40003-0000-0000-0000-000000000000',
    array['a7b60001-0000-0000-0000-000000000000']::uuid[])$$,
  'P0001', null, 'an administrator account cannot hold a subject');

-- 6 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40005-0000-0000-0000-000000000000',
    array['a7b60001-0000-0000-0000-000000000000']::uuid[])$$,
  'P0001', null, 'a removed (suspended) teacher cannot be given a subject');

-- 7 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
    (select array_agg(id) from public.subjects where name like 'B Ek %'))$$,
  'P0001', 'Bir öğretmene en fazla 20 branş verilebilir.', 'at most twenty subjects');

-- 8 · Aynı liste ikinci kez: değişiklik yok, iz de yok
select results_eq(
  $$select added, removed from public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
      array['a7b60002-0000-0000-0000-000000000000', 'a7b60001-0000-0000-0000-000000000000']::uuid[])$$,
  $$values (0, 0)$$,
  'the same list again changes nothing');

-- 9 · Liste değişir: biri çıkar, biri girer
select results_eq(
  $$select added, removed from public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
      array['a7b60002-0000-0000-0000-000000000000', 'a7b60003-0000-0000-0000-000000000000']::uuid[])$$,
  $$values (1, 1)$$,
  'a new list replaces the old one');
reset role;

-- 10 · İz: üç değişiklik, değişmeyen kayıt iz bırakmadı
select is((select count(*)::int from public.audit_events
            where action = 'teacher_subjects.changed'
              and organization_id = 'a7b20001-0000-0000-0000-000000000000'),
  3, 'every change leaves a trace, a no-op does not');

-- Öğretmen, öğrenci, öbür kurum ----------------------------------------------

select pg_temp.olarak('a7b10001-0000-0000-0000-000000000000');

-- 11
select set_eq($$select subject_name from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')$$,
  $$values ('B Geometri'), ('B Fizik')$$,
  'a teacher reads only their own subjects');

-- 12 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000',
    array['a7b60001-0000-0000-0000-000000000000']::uuid[])$$,
  '42501', null, 'a teacher cannot change even their own subjects');

-- 13 ⛔
select throws_ok($$select * from public.teacher_subjects$$,
  '42501', null, 'the table itself is closed');
reset role;

select pg_temp.olarak('a7b10004-0000-0000-0000-000000000000');

-- 14
select is((select count(*)::int from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')),
  0, 'a student reads nothing');

-- 15 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000', '{}'::uuid[])$$,
  '42501', null, 'a student cannot change subjects');
reset role;

select pg_temp.olarak('a7b10007-0000-0000-0000-000000000000');

-- 16
select is((select count(*)::int from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')),
  0, 'an admin of another institution reads nothing');

-- 17 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000', '{}'::uuid[])$$,
  '42501', null, 'an admin of another institution cannot change subjects');
reset role;

-- 18 ⛔ Şifresini değiştirmesi gereken yönetici
select pg_temp.olarak('a7b10006-0000-0000-0000-000000000000');
select throws_ok($$select public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000', '{}'::uuid[])$$,
  '42501', null, 'an admin who must change their password cannot change subjects');
-- 19
select is((select count(*)::int from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')),
  0, 'nor read them');
reset role;

-- Arşivlenen ders -------------------------------------------------------------

update public.subjects set archived_at = now() where id = 'a7b60003-0000-0000-0000-000000000000';

select pg_temp.olarak('a7b10003-0000-0000-0000-000000000000');

-- 20
select set_eq($$select subject_name from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')
                 where membership_id = 'a7b40001-0000-0000-0000-000000000000'$$,
  $$values ('B Geometri')$$,
  'an archived subject drops out of the list');

-- 21 ⛔
select throws_ok($$select public.set_teacher_subjects('a7b40002-0000-0000-0000-000000000000',
    array['a7b60003-0000-0000-0000-000000000000']::uuid[])$$,
  'P0001', null, 'an archived subject cannot be given');

-- 22 · Boş liste görünen branşları kaldırır, arşivdekine dokunmaz
select results_eq(
  $$select added, removed from public.set_teacher_subjects('a7b40001-0000-0000-0000-000000000000', '{}'::uuid[])$$,
  $$values (0, 1)$$,
  'an empty list removes the visible subjects');
reset role;

-- 23
select is((select count(*)::int from public.teacher_subjects
            where membership_id = 'a7b40001-0000-0000-0000-000000000000'
              and subject_id = 'a7b60003-0000-0000-0000-000000000000'),
  1, 'the archived subject''s row is kept');

update public.subjects set archived_at = null where id = 'a7b60003-0000-0000-0000-000000000000';

select pg_temp.olarak('a7b10003-0000-0000-0000-000000000000');
-- 24
select set_eq($$select subject_name from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')
                 where membership_id = 'a7b40001-0000-0000-0000-000000000000'$$,
  $$values ('B Fizik')$$,
  'a subject that is opened again comes back');
reset role;

-- Kurumdan çıkarılan öğretmen -----------------------------------------------------

update public.organization_memberships set status = 'suspended'
where id = 'a7b40002-0000-0000-0000-000000000000';

select pg_temp.olarak('a7b10003-0000-0000-0000-000000000000');
-- 25
select is((select count(*)::int from public.teacher_subjects_of_organization('a7b20001-0000-0000-0000-000000000000')
            where membership_id = 'a7b40002-0000-0000-0000-000000000000'),
  0, 'a teacher removed from the institution drops out of the list');
reset role;

-- 26 · Üyelik silinirse branş satırları da gider (kurum silme yolu)
delete from public.organization_memberships where id = 'a7b40002-0000-0000-0000-000000000000';
select is((select count(*)::int from public.teacher_subjects
            where membership_id = 'a7b40002-0000-0000-0000-000000000000'),
  0, 'deleting a membership takes its subjects with it');

select * from finish();
rollback;
