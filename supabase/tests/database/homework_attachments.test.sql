-- Ödev ekleri (ana plan 4.19, 2026-12-02).
--
-- Kurum: 12-A (rehberi ve öğretmeni 03) ve 12-B (öğretmeni 04).
--   01 yönetici · 03 12-A öğretmeni · 04 12-B öğretmeni
--   05 12-A öğrencisi · 06 12-A velisi · 07 12-B öğrencisi · 08 komşu kurum yöneticisi
--
-- 1–3  12-A öğretmeni eki ekler; ekleyen sunucuda yazılır; iz düşer.
-- 4    Başka sınıfın öğretmeni o ödeve ek ekleyemez.
-- 5    Yol satırın kurumu ve ödeviyle başlamalı.
-- 6–9  Görünürlük: 12-A öğrencisi ve velisi görür; 12-B öğrencisi ve komşu kurum görmez.
-- 10   Öğrenci eki silemez (sıfır satır).
-- 11–12 Depo: öğretmen kendi ödevinin yoluna dosya koyabilir, başka sınıfın ödevine koyamaz.
-- 13   Depo: öğrenci dosyayı kaydı görünür olduğu için okuyabilir, 12-B öğrencisi okuyamaz.
-- 15   Öğretmen eki kaldırır; kaldırma iz bırakır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

-- Yerelde başka denemelerden kalmış sahipsiz dosya olabilir; sayaç ona göre.
create temp table onceki_sahipsiz as select public.homework_orphan_file_count() as adet;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ea100000-0000-0000-0000-0000000ea1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'odev-ek-' || n || '@example.test', '', now(), now()
from generate_series(1, 8) as n;

insert into public.organizations (id, name, slug, code)
values ('ea200000-0000-0000-0000-0000000ea201', 'Ek Dershanesi', 'ek-dershanesi', 7983),
       ('ea200000-0000-0000-0000-0000000ea202', 'Komşu Ek', 'komsu-ek', 7984);

insert into public.branches (id, organization_id, name, is_default)
values ('ea300000-0000-0000-0000-0000000ea301', 'ea200000-0000-0000-0000-0000000ea201', 'Merkez', true),
       ('ea300000-0000-0000-0000-0000000ea302', 'ea200000-0000-0000-0000-0000000ea202', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ea400000-0000-0000-0000-0000000ea401', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea101', 'admin', 'active'),
  ('ea400000-0000-0000-0000-0000000ea403', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea103', 'teacher', 'active'),
  ('ea400000-0000-0000-0000-0000000ea404', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea104', 'teacher', 'active'),
  ('ea400000-0000-0000-0000-0000000ea405', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea105', 'student', 'active'),
  ('ea400000-0000-0000-0000-0000000ea406', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea106', 'parent', 'active'),
  ('ea400000-0000-0000-0000-0000000ea407', 'ea200000-0000-0000-0000-0000000ea201', null, 'ea100000-0000-0000-0000-0000000ea107', 'student', 'active'),
  ('ea400000-0000-0000-0000-0000000ea408', 'ea200000-0000-0000-0000-0000000ea202', null, 'ea100000-0000-0000-0000-0000000ea108', 'admin', 'active');

insert into public.classes (id, organization_id, branch_id, name, mentor_membership_id)
values
  ('ea500000-0000-0000-0000-0000000ea501', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', '12-A', 'ea400000-0000-0000-0000-0000000ea403'),
  ('ea500000-0000-0000-0000-0000000ea502', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', '12-B', 'ea400000-0000-0000-0000-0000000ea404');

insert into public.students (id, organization_id, branch_id, full_name, auth_user_id)
values
  ('ea600000-0000-0000-0000-0000000ea601', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', 'Ada Öğrenci', 'ea100000-0000-0000-0000-0000000ea105'),
  ('ea600000-0000-0000-0000-0000000ea602', 'ea200000-0000-0000-0000-0000000ea201', 'ea300000-0000-0000-0000-0000000ea301', 'Can Öğrenci', 'ea100000-0000-0000-0000-0000000ea107');

insert into public.class_enrollments (organization_id, class_id, student_id)
values
  ('ea200000-0000-0000-0000-0000000ea201', 'ea500000-0000-0000-0000-0000000ea501', 'ea600000-0000-0000-0000-0000000ea601'),
  ('ea200000-0000-0000-0000-0000000ea201', 'ea500000-0000-0000-0000-0000000ea502', 'ea600000-0000-0000-0000-0000000ea602');

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ea700000-0000-0000-0000-0000000ea701', 'ea200000-0000-0000-0000-0000000ea201', 'Ada Veli', 'ea100000-0000-0000-0000-0000000ea106');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ea200000-0000-0000-0000-0000000ea201', 'ea600000-0000-0000-0000-0000000ea601', 'ea700000-0000-0000-0000-0000000ea701');

insert into public.homework_assignments (id, organization_id, class_id, title, assigned_on, due_date)
values
  ('ea800000-0000-0000-0000-0000000ea801', 'ea200000-0000-0000-0000-0000000ea201', 'ea500000-0000-0000-0000-0000000ea501', 'Türev seti', public.orbit_today(), public.orbit_today() + 3),
  ('ea800000-0000-0000-0000-0000000ea802', 'ea200000-0000-0000-0000-0000000ea201', 'ea500000-0000-0000-0000-0000000ea502', 'Limit seti', public.orbit_today(), public.orbit_today() + 3);

-- Bir kişi olarak davranmak için yardımcı.
create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

-- 12-A öğretmeni ekler.
select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea103');

-- 1
select lives_ok(
  $$insert into public.homework_attachments (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
    values ('ea200000-0000-0000-0000-0000000ea201', 'ea800000-0000-0000-0000-0000000ea801',
            'ea200000-0000-0000-0000-0000000ea201/ea800000-0000-0000-0000-0000000ea801/x-turev.pdf',
            'turev.pdf', 'application/pdf', 2048)$$,
  'the teacher of the class attaches a file to its homework'
);

-- 4
select throws_ok(
  $$insert into public.homework_attachments (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
    values ('ea200000-0000-0000-0000-0000000ea201', 'ea800000-0000-0000-0000-0000000ea802',
            'ea200000-0000-0000-0000-0000000ea201/ea800000-0000-0000-0000-0000000ea802/x-limit.pdf',
            'limit.pdf', 'application/pdf', 2048)$$,
  '42501', null,
  'a teacher cannot attach to another class''s homework'
);

-- 5
select throws_ok(
  $$insert into public.homework_attachments (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
    values ('ea200000-0000-0000-0000-0000000ea201', 'ea800000-0000-0000-0000-0000000ea801',
            'baska-yol/x.pdf', 'x.pdf', 'application/pdf', 2048)$$,
  '23514', null,
  'the path must start with the row''s organization and homework'
);

-- 11
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('homework-files', 'ea200000-0000-0000-0000-0000000ea201/ea800000-0000-0000-0000-0000000ea801/x-turev.pdf',
            'ea100000-0000-0000-0000-0000000ea103')$$,
  'the teacher can put a file under their homework''s folder'
);

-- 12
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('homework-files', 'ea200000-0000-0000-0000-0000000ea201/ea800000-0000-0000-0000-0000000ea802/y.pdf',
            'ea100000-0000-0000-0000-0000000ea103')$$,
  '42501', null,
  'but not under another class''s homework'
);

reset role;

-- 2
select is(
  (select uploaded_by_membership_id from public.homework_attachments
   where file_name = 'turev.pdf'),
  'ea400000-0000-0000-0000-0000000ea403'::uuid,
  'the uploader is written by the server'
);

-- 3
select is(
  (select count(*)::int from public.audit_events
   where organization_id = 'ea200000-0000-0000-0000-0000000ea201'
     and action = 'homework_attachment.created'),
  1,
  'the attachment leaves an audit trace'
);

-- 6–9 görünürlük
select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea105');
select is((select count(*)::int from public.homework_attachments), 1,
  'a student of the class sees the attachment');
-- 13
select is((select count(*)::int from storage.objects where bucket_id = 'homework-files'), 1,
  'and can read the file itself');
-- 10
delete from public.homework_attachments;
select is((select count(*)::int from public.homework_attachments), 1,
  'a student cannot delete an attachment (the delete touches nothing)');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea106');
select is((select count(*)::int from public.homework_attachments), 1,
  'the parent of that student sees it');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea107');
select is((select count(*)::int from public.homework_attachments) +
          (select count(*)::int from storage.objects where bucket_id = 'homework-files'), 0,
  'a student of another class sees neither the record nor the file');

select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea108');
select is((select count(*)::int from public.homework_attachments), 0,
  'another institution sees nothing');

reset role;

select is(public.homework_orphan_file_count(), (select adet from onceki_sahipsiz),
  'a file with a record is not counted as orphaned');

-- 15
select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea103');
delete from public.homework_attachments where file_name = 'turev.pdf';
reset role;
select is(
  (select count(*)::int from public.audit_events
   where organization_id = 'ea200000-0000-0000-0000-0000000ea201'
     and action = 'homework_attachment.removed'
     and metadata ->> 'file_name' = 'turev.pdf'),
  1,
  'the teacher removes the attachment and the removal leaves a trace'
);

-- 16–17 Kaydı silinmiş dosya: öğretmen (silebilmek için) görür, öğrenci görmez.
select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea103');
select is((select count(*)::int from storage.objects where bucket_id = 'homework-files'), 1,
  'the teacher still sees a file in their homework folder after its record is gone (so it can be deleted)');
select pg_temp.olarak('ea100000-0000-0000-0000-0000000ea105');
select is((select count(*)::int from storage.objects where bucket_id = 'homework-files'), 0,
  'a student does not see a file whose record is gone');
reset role;

select * from finish();
rollback;
