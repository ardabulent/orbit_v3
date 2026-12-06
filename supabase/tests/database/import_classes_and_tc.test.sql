-- G1a-3: aktarmada eksik sınıflar ve TC denetimi (2026-12-06).
--
-- Kurum K (7915): 01 yönetici, varsayılan şube "Merkez", var olan sınıf
-- "12-A Sayısal".

begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('f9b10001-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'aktarim-sinif@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
where id = 'f9b10001-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code)
values ('f9b20001-0000-0000-0000-000000000000', 'Sınıf Açan Dershane', 'sinif-acan', 7915);
insert into public.branches (id, organization_id, name, is_default) values
  ('f9b30001-0000-0000-0000-000000000000', 'f9b20001-0000-0000-0000-000000000000', 'Merkez', true),
  ('f9b30002-0000-0000-0000-000000000000', 'f9b20001-0000-0000-0000-000000000000', 'Yan Şube', false);
insert into public.organization_memberships (organization_id, user_id, role, status)
values ('f9b20001-0000-0000-0000-000000000000', 'f9b10001-0000-0000-0000-000000000000', 'admin', 'active');
insert into public.classes (organization_id, branch_id, name)
values ('f9b20001-0000-0000-0000-000000000000', 'f9b30001-0000-0000-0000-000000000000', '12-A Sayısal');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'f9b10001-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claims', json_build_object('sub', 'f9b10001-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);

create temp table dosya on commit drop as
select '[
  {"full_name": "Ada Bir",  "student_number": "501", "class_name": "12-A Sayısal"},
  {"full_name": "Can İki",  "student_number": "502", "class_name": "12-C"},
  {"full_name": "Ece Üç",   "student_number": "503", "class_name": "12-c"},
  {"full_name": "Efe Dört", "student_number": "504", "class_name": "11-D"}
]'::jsonb as satirlar;

-- 1 · İstenmezse eskisi gibi: olmayan sınıf hata
select is(
  (select jsonb_array_length(public.import_students('f9b20001-0000-0000-0000-000000000000', satirlar, true) -> 'errors') from dosya),
  3, 'without the choice, a missing class is still an error on each row');

-- 2 · Önizleme eksik sınıfları adıyla, tekilleşmiş söyler (ilk yazım)
select is(
  (select public.import_students('f9b20001-0000-0000-0000-000000000000', satirlar, true) -> 'missing_classes' from dosya),
  '["11-D", "12-C"]'::jsonb, 'the preview names the missing classes once each');

-- 3 · Seçilirse önizleme hatasız
select is(
  (select jsonb_array_length(public.import_students('f9b20001-0000-0000-0000-000000000000', satirlar, true, true) -> 'errors') from dosya),
  0, 'with the choice, the preview has no errors');

-- 4 · Önizleme sınıf açmaz
select is((select count(*)::int from public.classes where organization_id = 'f9b20001-0000-0000-0000-000000000000'),
  1, 'a preview opens no class');

-- 5 · Kayıt: iki sınıf açılır
select is(
  (select (public.import_students('f9b20001-0000-0000-0000-000000000000', satirlar, false, true) ->> 'classes_created')::int from dosya),
  2, 'saving opens the two missing classes');

-- 6 · "12-C" ve "12-c" aynı sınıf; açılan sınıflar varsayılan şubede
select set_eq(
  $$select name || '|' || coalesce(branch_id::text, '-') from public.classes
     where organization_id = 'f9b20001-0000-0000-0000-000000000000' and name <> '12-A Sayısal'$$,
  $$values ('12-C|f9b30001-0000-0000-0000-000000000000'), ('11-D|f9b30001-0000-0000-0000-000000000000')$$,
  'the new classes are opened once, in the default branch');

-- 7 · Öğrenciler doğru sınıflara kaydedildi
select set_eq(
  $$select ogrenci.full_name || '|' || sinif.name
      from public.students as ogrenci
      join public.class_enrollments as kayit on kayit.student_id = ogrenci.id
      join public.classes as sinif on sinif.id = kayit.class_id
     where ogrenci.organization_id = 'f9b20001-0000-0000-0000-000000000000'$$,
  $$values ('Ada Bir|12-A Sayısal'), ('Can İki|12-C'), ('Ece Üç|12-C'), ('Efe Dört|11-D')$$,
  'each student is enrolled in the right class');

-- 8 · Yeni öğrencinin şubesi yeni sınıfın şubesi
select is((select branch_id from public.students where full_name = 'Efe Dört'),
  'f9b30001-0000-0000-0000-000000000000'::uuid, 'a student of a new class gets its branch');

-- TC --------------------------------------------------------------------------------

-- 9
select is(
  (public.import_students('f9b20001-0000-0000-0000-000000000000',
     '[{"full_name": "Deneme", "student_number": "10000000146"}]'::jsonb, true) -> 'errors' -> 0 ->> 'message'),
  'Bu değer TC kimlik numarası gibi görünüyor; ORBIT TC saklamaz. Öğrenci No için doğru sütunu seçin.',
  'a student number that is a valid identity number is refused');

-- 10 · Boşluklu yazım da yakalanır
select is(
  jsonb_array_length(public.import_students('f9b20001-0000-0000-0000-000000000000',
     '[{"full_name": "Deneme", "student_number": "100 000 001 46"}]'::jsonb, true) -> 'errors'),
  1, 'a spaced identity number is refused too');

-- 11 · TC kuralına uymayan 11 hane öğrenci numarası olabilir
select is(
  jsonb_array_length(public.import_students('f9b20001-0000-0000-0000-000000000000',
     '[{"full_name": "Deneme", "student_number": "10000000147"}]'::jsonb, true) -> 'errors'),
  0, 'eleven digits that fail the identity check are an ordinary number');

-- 12 · Eski üç argümanlı çağrı çalışır (varsayılan: sınıf açılmaz)
select is(
  (public.import_students('f9b20001-0000-0000-0000-000000000000',
     '[{"full_name": "Deneme", "student_number": "505", "class_name": "10-Z"}]'::jsonb, true) -> 'errors' -> 0 ->> 'field'),
  'class_name', 'the three-argument call still treats a missing class as an error');

select * from finish();
rollback;
