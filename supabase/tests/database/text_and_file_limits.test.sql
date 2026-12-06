-- S0: yazı ve dosya sınırları sunucuda (2026-12-06).
--
-- 01 yönetici · 02 12-A öğretmeni · 03 12-A öğrencisi. Ödev H1 (ekler),
-- ödev H2 (depo klasörü).
--
-- 1–6   Altı alanın uzunluk kuralı var (katalog).
-- 7–8   Sınıf program adı: 60 karakter geçer, 61 reddedilir.
-- 9–10  Bir ödeve 10 ek eklenir, 11. reddedilir.
-- 11–12 Depoda bir ödev klasörüne 10 dosya konur, 11. reddedilir.
-- 13–14 Depoda öğrencinin 200. fotoğrafı konur, 201. reddedilir.

begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('b8c10000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sinir-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'b8c1%';

insert into public.organizations (id, name, slug, code)
values ('b8c20000-0000-0000-0000-000000000001', 'Sınır Dershanesi', 'sinir-dershanesi', 7907);
insert into public.branches (id, organization_id, name, is_default)
values ('b8c30000-0000-0000-0000-000000000001', 'b8c20000-0000-0000-0000-000000000001', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('b8c40000-0000-0000-0000-000000000001', 'b8c20000-0000-0000-0000-000000000001', null, 'b8c10000-0000-0000-0000-000000000001', 'admin', 'active'),
  ('b8c40000-0000-0000-0000-000000000002', 'b8c20000-0000-0000-0000-000000000001', null, 'b8c10000-0000-0000-0000-000000000002', 'teacher', 'active'),
  ('b8c40000-0000-0000-0000-000000000003', 'b8c20000-0000-0000-0000-000000000001', null, 'b8c10000-0000-0000-0000-000000000003', 'student', 'active');

insert into public.classes (id, organization_id, branch_id, name, mentor_membership_id)
values ('b8c50000-0000-0000-0000-000000000001', 'b8c20000-0000-0000-0000-000000000001',
        'b8c30000-0000-0000-0000-000000000001', 'S 12-A', 'b8c40000-0000-0000-0000-000000000002');

insert into public.students (id, organization_id, branch_id, full_name, auth_user_id)
values ('b8c60000-0000-0000-0000-000000000001', 'b8c20000-0000-0000-0000-000000000001',
        'b8c30000-0000-0000-0000-000000000001', 'Sınır Öğrenci', 'b8c10000-0000-0000-0000-000000000003');
insert into public.class_enrollments (organization_id, class_id, student_id)
values ('b8c20000-0000-0000-0000-000000000001', 'b8c50000-0000-0000-0000-000000000001', 'b8c60000-0000-0000-0000-000000000001');

insert into public.homework_assignments (id, organization_id, class_id, title, assigned_on, due_date) values
  ('b8c80000-0000-0000-0000-000000000001', 'b8c20000-0000-0000-0000-000000000001', 'b8c50000-0000-0000-0000-000000000001', 'H1', public.orbit_today(), public.orbit_today() + 3),
  ('b8c80000-0000-0000-0000-000000000002', 'b8c20000-0000-0000-0000-000000000001', 'b8c50000-0000-0000-0000-000000000001', 'H2', public.orbit_today(), public.orbit_today() + 3);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kural(tablo text, sutun text, sinir int) returns boolean language sql as $$
  select exists (
    select 1 from pg_constraint as k
    join pg_class as t on t.oid = k.conrelid
    join pg_namespace as n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = tablo and k.contype = 'c'
      and pg_get_constraintdef(k.oid) ~ ('char_length\(' || sutun || '\) <= ' || sinir || '\M')
  );
$$;

-- 1–6
select ok(pg_temp.kural('daily_feed_posts', 'body', 5000), 'a notice body is at most 5000 characters');
select ok(pg_temp.kural('homework_assignments', 'description', 5000), 'a homework description is at most 5000 characters');
select ok(pg_temp.kural('tasks', 'detail', 2000), 'a task detail is at most 2000 characters');
select ok(pg_temp.kural('calendar_events', 'subtitle', 200), 'a calendar subtitle is at most 200 characters');
select ok(pg_temp.kural('classes', 'program', 60), 'a class program is at most 60 characters');
select ok(pg_temp.kural('profiles', 'avatar_url', 500), 'an avatar address is at most 500 characters');

-- 7–8 · Yönetici olarak, gerçek yazma yolundan
select pg_temp.olarak('b8c10000-0000-0000-0000-000000000001');
select lives_ok(
  $$update public.classes set program = repeat('Y', 60) where id = 'b8c50000-0000-0000-0000-000000000001'$$,
  'a 60-character program name is accepted');
select throws_ok(
  $$update public.classes set program = repeat('Y', 61) where id = 'b8c50000-0000-0000-0000-000000000001'$$,
  '23514', null, 'a 61-character program name is refused');
reset role;

-- 9–10 · Öğretmen bir ödeve 10 ek ekler, 11. reddedilir
select pg_temp.olarak('b8c10000-0000-0000-0000-000000000002');
select lives_ok(
  $$insert into public.homework_attachments (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
    select 'b8c20000-0000-0000-0000-000000000001', 'b8c80000-0000-0000-0000-000000000001',
           'b8c20000-0000-0000-0000-000000000001/b8c80000-0000-0000-0000-000000000001/' || n || '.pdf',
           n || '.pdf', 'application/pdf', 1024
    from generate_series(1, 10) as n$$,
  'ten attachments fit on one homework');
select throws_ok(
  $$insert into public.homework_attachments (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
    values ('b8c20000-0000-0000-0000-000000000001', 'b8c80000-0000-0000-0000-000000000001',
            'b8c20000-0000-0000-0000-000000000001/b8c80000-0000-0000-0000-000000000001/11.pdf',
            '11.pdf', 'application/pdf', 1024)$$,
  'P0001', 'Bir ödeve en çok 10 dosya eklenebilir; önce bir eki kaldırın.',
  'the eleventh attachment is refused');
reset role;

-- 11–12 · Depoda klasör başına 10 dosya (kayıt yazılmadan yüklense de)
insert into storage.objects (bucket_id, name, owner)
select 'homework-files',
       'b8c20000-0000-0000-0000-000000000001/b8c80000-0000-0000-0000-000000000002/' || n || '.pdf',
       'b8c10000-0000-0000-0000-000000000002'
from generate_series(1, 9) as n;

select pg_temp.olarak('b8c10000-0000-0000-0000-000000000002');
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('homework-files', 'b8c20000-0000-0000-0000-000000000001/b8c80000-0000-0000-0000-000000000002/10.pdf',
            'b8c10000-0000-0000-0000-000000000002')$$,
  'the tenth file goes into a homework folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('homework-files', 'b8c20000-0000-0000-0000-000000000001/b8c80000-0000-0000-0000-000000000002/11.pdf',
            'b8c10000-0000-0000-0000-000000000002')$$,
  '42501', null, 'the eleventh file is refused even without a record');
reset role;

-- 13–14 · Öğrencinin fotoğraf klasörü: depoda da 200
insert into storage.objects (bucket_id, name, owner)
select 'mistake-photos',
       'b8c20000-0000-0000-0000-000000000001/b8c60000-0000-0000-0000-000000000001/' || n || '.jpg',
       'b8c10000-0000-0000-0000-000000000003'
from generate_series(1, 199) as n;

select pg_temp.olarak('b8c10000-0000-0000-0000-000000000003');
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('mistake-photos', 'b8c20000-0000-0000-0000-000000000001/b8c60000-0000-0000-0000-000000000001/200.jpg',
            'b8c10000-0000-0000-0000-000000000003')$$,
  'a student''s 200th photo goes in');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('mistake-photos', 'b8c20000-0000-0000-0000-000000000001/b8c60000-0000-0000-0000-000000000001/201.jpg',
            'b8c10000-0000-0000-0000-000000000003')$$,
  '42501', null, 'the 201st photo is refused even without a record');
reset role;

select * from finish();
rollback;
