-- U4b: sınıf kaynağı olarak yüklenen belge (2026-12-07).
--
-- Kurum K (7924): 01 yönetici, 02 öğretmen (12-A'ya atanmış), 03 öğretmen
-- (atanmamış), 04 öğrenci (12-A), 05 öğrenci (12-B), 06 veli (04'ün).
-- Dosya yolu: <kurum>/<sınıf>/<rastgele>.<uzantı>

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('a5b1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'dosya-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'a5b1%';

insert into public.organizations (id, name, slug, code)
values ('a5b20001-0000-0000-0000-000000000000', 'Dosya Dershanesi', 'dosya-dershanesi', 7924);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('a5b30001-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('a5b30002-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('a5b30003-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10003-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('a5b30004-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10004-0000-0000-0000-000000000000', 'student', 'active'),
  ('a5b30005-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10005-0000-0000-0000-000000000000', 'student', 'active'),
  ('a5b30006-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'a5b10006-0000-0000-0000-000000000000', 'parent', 'active');
insert into public.subjects (id, organization_id, name)
values ('a5b40001-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'Matematik');
insert into public.classes (id, organization_id, name) values
  ('a5b50001-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', '12-A'),
  ('a5b50002-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', '12-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('a5b20001-0000-0000-0000-000000000000', 'a5b50001-0000-0000-0000-000000000000', 'a5b30002-0000-0000-0000-000000000000', 'a5b40001-0000-0000-0000-000000000000');
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('a5b60001-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'Ada Bir', 'a5b10004-0000-0000-0000-000000000000'),
  ('a5b60002-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'Can İki', 'a5b10005-0000-0000-0000-000000000000');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('a5b20001-0000-0000-0000-000000000000', 'a5b50001-0000-0000-0000-000000000000', 'a5b60001-0000-0000-0000-000000000000'),
  ('a5b20001-0000-0000-0000-000000000000', 'a5b50002-0000-0000-0000-000000000000', 'a5b60002-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('a5b70001-0000-0000-0000-000000000000', 'a5b20001-0000-0000-0000-000000000000', 'Veli Bir', 'a5b10006-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('a5b20001-0000-0000-0000-000000000000', 'a5b60001-0000-0000-0000-000000000000', 'a5b70001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'a5b1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'a5b1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.gorur() returns integer language sql as $$
  select count(*)::int from storage.objects
  where bucket_id = 'class-files'
    and name = 'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001.pdf';
$$;

-- Yükleme ------------------------------------------------------------------------------
select pg_temp.olarak(2);
-- 1
select lives_ok($$insert into storage.objects (bucket_id, name, owner, metadata)
    values ('class-files', 'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001.pdf',
            'a5b10002-0000-0000-0000-000000000000', '{"size": 2048, "mimetype": "application/pdf"}')$$,
  'the class teacher uploads into the class folder');
-- 2 ⛔
select throws_ok($$insert into storage.objects (bucket_id, name, owner)
    values ('class-files', 'a5b20001-0000-0000-0000-000000000000/a5b50002-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000002.pdf',
            'a5b10002-0000-0000-0000-000000000000')$$,
  '42501', null, 'not into a class the teacher does not teach');
-- 3 ⛔
select pg_temp.olarak(4);
select throws_ok($$insert into storage.objects (bucket_id, name, owner)
    values ('class-files', 'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000003.pdf',
            'a5b10004-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot upload');

-- Kayıt --------------------------------------------------------------------------------
select pg_temp.olarak(2);
-- 4 · Kaydı yokken öğrenci dosyayı göremez
select pg_temp.olarak(4);
select is(pg_temp.gorur(), 0, 'an unregistered upload is invisible to students');
select pg_temp.olarak(2);
create temp table eklenen as
select public.add_class_file('a5b50001-0000-0000-0000-000000000000', 'Deneme 3 kitapçığı',
  'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001.pdf',
  'deneme-3.pdf', 'a5b40001-0000-0000-0000-000000000000') as id;
grant select on eklenen to authenticated;
-- 5
select results_eq($$select title, kind from public.class_resources_of('a5b50001-0000-0000-0000-000000000000')$$,
  $$values ('Deneme 3 kitapçığı', 'file')$$, 'the uploaded file is listed as a resource');
-- 6 ⛔ başka sınıfın yolu
select throws_ok($$select public.add_class_file('a5b50001-0000-0000-0000-000000000000', 'X',
    'a5b20001-0000-0000-0000-000000000000/a5b50002-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000009.pdf', 'x.pdf')$$,
  '42501', null, 'a path of another class is refused');
-- 7 ⛔ yüklenmemiş dosya
select throws_ok($$select public.add_class_file('a5b50001-0000-0000-0000-000000000000', 'X',
    'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000009.pdf', 'x.pdf')$$,
  'P0001', null, 'a file that was not uploaded is refused');

-- Okuma ---------------------------------------------------------------------------------
select pg_temp.olarak(4);
-- 8
select is(pg_temp.gorur(), 1, 'an enrolled student can read the file');
-- 9
select results_eq($$select kind, embed_url is null, storage_path is not null from public.open_class_resource((select id from eklenen))$$,
  $$values ('file', true, true)$$, 'opening a file returns its path, not an embed address');
select pg_temp.olarak(5);
-- 10 ⛔
select is(pg_temp.gorur(), 0, 'a student of another class cannot read it');
select pg_temp.olarak(6);
-- 11 ⛔
select is(pg_temp.gorur(), 0, 'a parent cannot read it');

-- Kaldırma ------------------------------------------------------------------------------
select pg_temp.olarak(2);
-- 12
select is(public.archive_class_resource((select id from eklenen)),
  'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001.pdf',
  'removing returns the path so the file can be deleted');
select pg_temp.olarak(4);
-- 13
select is(pg_temp.gorur(), 0, 'after removal the student can no longer read it');

-- Sınır ----------------------------------------------------------------------------------
reset role;
insert into storage.objects (bucket_id, name, owner)
select 'class-files',
       'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/' ||
       lpad(to_hex(n), 8, '0') || '-0000-0000-0000-000000000000.pdf',
       'a5b10002-0000-0000-0000-000000000000'
from generate_series(100, 198) as n;
select pg_temp.olarak(2);
-- 14 ⛔
select throws_ok($$insert into storage.objects (bucket_id, name, owner)
    values ('class-files', 'a5b20001-0000-0000-0000-000000000000/a5b50001-0000-0000-0000-000000000000/0000000a-0000-0000-0000-0000000000ff.pdf',
            'a5b10002-0000-0000-0000-000000000000')$$,
  '42501', null, 'a class holds at most 100 files');
reset role;
-- 15
select is((select file_size_limit from storage.buckets where id = 'class-files'), 10485760::bigint,
  'the bucket refuses files over 10 MB');

select * from finish();
rollback;
