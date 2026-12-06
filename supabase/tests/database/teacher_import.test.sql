-- K1b: toplu öğretmen aktarma — önizleme (2026-12-07).
--
-- Kurum K (7918): 01 yönetici, 02 öğretmen "Ayşe Yılmaz", 03 öğretmen
-- (başka kurum, aynı ad). Dersler: Matematik, İngilizce, arşivli Fizik.

begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c1d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ogretmen-aktar-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c1d1%';
update public.profiles set display_name = 'Ayşe Yılmaz' where id in ('c1d10002-0000-0000-0000-000000000000', 'c1d10003-0000-0000-0000-000000000000');

insert into public.organizations (id, name, slug, code) values
  ('c1d20001-0000-0000-0000-000000000000', 'Öğretmen Dershanesi', 'ogretmen-dershanesi', 7918),
  ('c1d20002-0000-0000-0000-000000000000', 'Başka Dershane', 'baska-dershane', 7919);
insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('c1d20001-0000-0000-0000-000000000000', 'c1d10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c1d20001-0000-0000-0000-000000000000', 'c1d10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c1d20002-0000-0000-0000-000000000000', 'c1d10003-0000-0000-0000-000000000000', 'teacher', 'active');
insert into public.subjects (id, organization_id, name, archived_at) values
  ('c1d30001-0000-0000-0000-000000000000', 'c1d20001-0000-0000-0000-000000000000', 'Matematik', null),
  ('c1d30002-0000-0000-0000-000000000000', 'c1d20001-0000-0000-0000-000000000000', 'İngilizce', null),
  ('c1d30003-0000-0000-0000-000000000000', 'c1d20001-0000-0000-0000-000000000000', 'Fizik', now());

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.olarak('c1d10001-0000-0000-0000-000000000000');

create temp table onizleme as
select public.preview_teacher_import('c1d20001-0000-0000-0000-000000000000', '[
  {"full_name": "  Can   Demir ", "subjects": "matematik, İNGİLİZCE; Matematik"},
  {"full_name": "Ayşe Yılmaz", "subjects": "Matematk"},
  {"full_name": "", "subjects": "Matematik"},
  {"full_name": "Can Demir", "subjects": "fizik"},
  {"full_name": "Ece Kaya", "subjects": ""}
]'::jsonb) as s;

-- 1
select is((select s -> 'rows' -> 0 ->> 'full_name' from onizleme), 'Can Demir',
  'the name is trimmed and inner spaces are collapsed');
-- 2
select is((select s -> 'rows' -> 0 -> 'subject_ids' from onizleme),
  '["c1d30001-0000-0000-0000-000000000000", "c1d30002-0000-0000-0000-000000000000"]'::jsonb,
  'subjects match regardless of case and Turkish letters, once each');
-- 3
select is((select s -> 'rows' -> 1 -> 'unknown_subjects' from onizleme), '["Matematk"]'::jsonb,
  'a misspelled subject is reported as unknown, not guessed');
-- 4
select ok((select (s -> 'rows' -> 1 ->> 'same_name')::boolean from onizleme),
  'a teacher with the same name in the institution is a warning');
-- 5
select is((select s -> 'errors' -> 0 ->> 'message' from onizleme), 'Ad soyad boş.',
  'an empty name is an error on its row');
-- 6
select is((select (s -> 'errors' -> 0 ->> 'row')::int from onizleme), 3, 'the error names the file row');
-- 7
select is((select s -> 'rows' -> 2 -> 'unknown_subjects' from onizleme), '["fizik"]'::jsonb,
  'an archived subject is not matched');
-- 8
select ok((select (s -> 'rows' -> 2 ->> 'duplicate_in_file')::boolean from onizleme),
  'the same name twice in the file is a warning');
-- 9
select is((select s -> 'unknown_subjects' from onizleme), '["Matematk", "fizik"]'::jsonb,
  'unknown subjects are listed once for the whole file');
-- 10 · Başka kurumdaki aynı adlı öğretmen uyarı değil
select ok(not (select (s -> 'rows' -> 3 ->> 'same_name')::boolean from onizleme),
  'a namesake in another institution is not a warning');

-- 11 ⛔ Öğretmen çağıramaz
select pg_temp.olarak('c1d10002-0000-0000-0000-000000000000');
select throws_ok($$select public.preview_teacher_import('c1d20001-0000-0000-0000-000000000000', '[]'::jsonb)$$,
  '42501', null, 'a teacher cannot preview a teacher import');

-- 12 ⛔ 100'den fazla satır
select pg_temp.olarak('c1d10001-0000-0000-0000-000000000000');
select throws_ok($$select public.preview_teacher_import('c1d20001-0000-0000-0000-000000000000',
    (select jsonb_agg(jsonb_build_object('full_name', 'Ö ' || n)) from generate_series(1, 101) as n))$$,
  'P0001', 'Bir dosyada en çok 100 öğretmen aktarılabilir.', 'a file of more than 100 teachers is refused');

reset role;
select * from finish();
rollback;
