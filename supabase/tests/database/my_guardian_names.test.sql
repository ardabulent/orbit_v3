-- Öğrenci kendi velisinin adını görür (2026-12-04, `my_guardian_names`).
--
-- `security definer` RLS'i atlar; kiracı ve kişi duvarı fonksiyonun içinde
-- elle yazılı. Bu yüzden testlerin çoğu OLUMSUZ: kurguda iki öğrenci, her
-- birinin ayrı velisi, arşivlenmiş bir bağ ve başka kurumdan bir veli var.
-- Fonksiyon yanlışlıkla "kurumun bütün velileri" derse 2. iddia kırılır.
--
-- 1  Öğrenci yalnız kendi (arşivsiz bağlı) velisinin adını alır.
-- 2  Öğrenci hâlâ `guardians` tablosunu doğrudan okuyamaz (telefon kapalı).
-- 3  Sonuç yalnız ad ve kimlik taşır — telefon sütunu yok.
-- 4  Öğretmen (öğrenci kaydı yok) boş küme alır.
-- 5  Şifre değiştirme kilidindeki öğrenci boş küme alır.
-- 6  anon fonksiyonu çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ab100000-0000-0000-0000-0000000ab1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'veli-adi-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;

insert into public.organizations (id, name, slug, code)
values ('ab200000-0000-0000-0000-0000000ab201', 'Veli Adı A', 'veli-adi-a', 7987),
       ('ab200000-0000-0000-0000-0000000ab202', 'Veli Adı B', 'veli-adi-b', 7988);

insert into public.branches (id, organization_id, name, is_default)
values ('ab300000-0000-0000-0000-0000000ab301', 'ab200000-0000-0000-0000-0000000ab201', 'Merkez', true),
       ('ab300000-0000-0000-0000-0000000ab302', 'ab200000-0000-0000-0000-0000000ab202', 'Merkez', true);

-- 01 öğrenci bir · 02 öğrenci iki · 03 öğretmen · 04 kilitli öğrenci (B kurumu)
insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
values
  ('ab200000-0000-0000-0000-0000000ab201', 'ab300000-0000-0000-0000-0000000ab301', 'ab100000-0000-0000-0000-0000000ab101', 'student', 'active'),
  ('ab200000-0000-0000-0000-0000000ab201', 'ab300000-0000-0000-0000-0000000ab301', 'ab100000-0000-0000-0000-0000000ab102', 'student', 'active'),
  ('ab200000-0000-0000-0000-0000000ab201', 'ab300000-0000-0000-0000-0000000ab301', 'ab100000-0000-0000-0000-0000000ab103', 'teacher', 'active'),
  ('ab200000-0000-0000-0000-0000000ab202', 'ab300000-0000-0000-0000-0000000ab302', 'ab100000-0000-0000-0000-0000000ab104', 'student', 'active');

insert into public.students (id, organization_id, branch_id, auth_user_id, full_name)
values
  ('ab400000-0000-0000-0000-0000000ab401', 'ab200000-0000-0000-0000-0000000ab201', 'ab300000-0000-0000-0000-0000000ab301', 'ab100000-0000-0000-0000-0000000ab101', 'Öğrenci Bir'),
  ('ab400000-0000-0000-0000-0000000ab402', 'ab200000-0000-0000-0000-0000000ab201', 'ab300000-0000-0000-0000-0000000ab301', 'ab100000-0000-0000-0000-0000000ab102', 'Öğrenci İki'),
  ('ab400000-0000-0000-0000-0000000ab404', 'ab200000-0000-0000-0000-0000000ab202', 'ab300000-0000-0000-0000-0000000ab302', 'ab100000-0000-0000-0000-0000000ab104', 'Öğrenci Kilitli');

insert into public.guardians (id, organization_id, full_name, phone)
values
  ('ab500000-0000-0000-0000-0000000ab501', 'ab200000-0000-0000-0000-0000000ab201', 'Anne Bir', '05551112233'),
  ('ab500000-0000-0000-0000-0000000ab502', 'ab200000-0000-0000-0000-0000000ab201', 'Eski Baba Bir', '05551112244'),
  ('ab500000-0000-0000-0000-0000000ab503', 'ab200000-0000-0000-0000-0000000ab201', 'Veli İki', '05551112255'),
  ('ab500000-0000-0000-0000-0000000ab504', 'ab200000-0000-0000-0000-0000000ab202', 'Veli Kilitli', '05551112266');

insert into public.student_guardians (organization_id, student_id, guardian_id, archived_at)
values
  ('ab200000-0000-0000-0000-0000000ab201', 'ab400000-0000-0000-0000-0000000ab401', 'ab500000-0000-0000-0000-0000000ab501', null),
  ('ab200000-0000-0000-0000-0000000ab201', 'ab400000-0000-0000-0000-0000000ab401', 'ab500000-0000-0000-0000-0000000ab502', now()),
  ('ab200000-0000-0000-0000-0000000ab201', 'ab400000-0000-0000-0000-0000000ab402', 'ab500000-0000-0000-0000-0000000ab503', null),
  ('ab200000-0000-0000-0000-0000000ab202', 'ab400000-0000-0000-0000-0000000ab404', 'ab500000-0000-0000-0000-0000000ab504', null);

update public.profiles set must_change_password = true
where id = 'ab100000-0000-0000-0000-0000000ab104';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- 1 · 2 · 3 — öğrenci bir
select set_config('request.jwt.claim.sub', 'ab100000-0000-0000-0000-0000000ab101', true);

select results_eq(
  $$select full_name from public.my_guardian_names()$$,
  $$values ('Anne Bir'::text)$$,
  'a student gets only their own guardian; the archived link and the other student''s guardian stay out'
);

select is(
  (select count(*)::int from public.guardians),
  0, 'the guardians table itself stays closed to the student (phone is on that row)');

select is(
  pg_get_function_result('public.my_guardian_names()'::regprocedure),
  'TABLE(guardian_id uuid, full_name text)',
  'the result carries only id and name, no phone');

-- 4 — öğretmen
select set_config('request.jwt.claim.sub', 'ab100000-0000-0000-0000-0000000ab103', true);
select is(
  (select count(*)::int from public.my_guardian_names()),
  0, 'a caller without a student record of their own gets nothing');

-- 5 — şifre kilidindeki öğrenci
select set_config('request.jwt.claim.sub', 'ab100000-0000-0000-0000-0000000ab104', true);
select is(
  (select count(*)::int from public.my_guardian_names()),
  0, 'a student under the password-change lock gets nothing');

-- 6 — anon
reset role;
select is(
  has_function_privilege('anon', 'public.my_guardian_names()', 'execute'),
  false, 'anon cannot execute my_guardian_names');

select * from finish();
rollback;
