-- Yanlış defteri fotoğrafı (ana plan 4.21 B, 2026-12-03).
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1, S3 öğrenci · V1 S1'in velisi
--
-- 1–2  Öğrenci kendi klasörüne yükler; başkasının klasörüne yükleyemez.
-- 3–4  Kaydına kendi klasöründeki yolu yazar; başka yol reddedilir.
-- 5    Fotoğrafın değiştiği izde, yolu değil.
-- 6–7  Veli fotoğrafı görür; başka sınıfın öğretmeni görmez.
-- 8    Kaydı olmayan dosya sahipsiz sayılır.
-- 9    Öğrenci başına 200 fotoğraf sınırı.

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f1100000-0000-0000-0000-0000000f11' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'defter-foto-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('f1200000-0000-0000-0000-0000000f1201', 'Defter Foto', 'defter-foto', 7993);
insert into public.branches (id, organization_id, name, is_default)
values ('f1300000-0000-0000-0000-0000000f1301', 'f1200000-0000-0000-0000-0000000f1201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('f1400000-0000-0000-0000-0000000f1401', 'f1200000-0000-0000-0000-0000000f1201', null, 'f1100000-0000-0000-0000-0000000f1101', 'teacher', 'active'),
  ('f1400000-0000-0000-0000-0000000f1402', 'f1200000-0000-0000-0000-0000000f1201', null, 'f1100000-0000-0000-0000-0000000f1102', 'teacher', 'active'),
  ('f1400000-0000-0000-0000-0000000f1403', 'f1200000-0000-0000-0000-0000000f1201', null, 'f1100000-0000-0000-0000-0000000f1103', 'student', 'active'),
  ('f1400000-0000-0000-0000-0000000f1404', 'f1200000-0000-0000-0000-0000000f1201', null, 'f1100000-0000-0000-0000-0000000f1104', 'student', 'active'),
  ('f1400000-0000-0000-0000-0000000f1405', 'f1200000-0000-0000-0000-0000000f1201', null, 'f1100000-0000-0000-0000-0000000f1105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('f1500000-0000-0000-0000-0000000f1501', 'f1200000-0000-0000-0000-0000000f1201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('f1600000-0000-0000-0000-0000000f1601', 'f1200000-0000-0000-0000-0000000f1201', 'f1300000-0000-0000-0000-0000000f1301', '12-A'),
  ('f1600000-0000-0000-0000-0000000f1602', 'f1200000-0000-0000-0000-0000000f1201', 'f1300000-0000-0000-0000-0000000f1301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('f1200000-0000-0000-0000-0000000f1201', 'f1600000-0000-0000-0000-0000000f1601', 'f1400000-0000-0000-0000-0000000f1401', 'f1500000-0000-0000-0000-0000000f1501'),
  ('f1200000-0000-0000-0000-0000000f1201', 'f1600000-0000-0000-0000-0000000f1602', 'f1400000-0000-0000-0000-0000000f1402', 'f1500000-0000-0000-0000-0000000f1501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('f1700000-0000-0000-0000-0000000f1701', 'f1200000-0000-0000-0000-0000000f1201', 'f1300000-0000-0000-0000-0000000f1301', 'f1100000-0000-0000-0000-0000000f1103', 'S1', '701'),
  ('f1700000-0000-0000-0000-0000000f1702', 'f1200000-0000-0000-0000-0000000f1201', 'f1300000-0000-0000-0000-0000000f1301', null, 'S2', '702'),
  ('f1700000-0000-0000-0000-0000000f1703', 'f1200000-0000-0000-0000-0000000f1201', 'f1300000-0000-0000-0000-0000000f1301', 'f1100000-0000-0000-0000-0000000f1104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'f1200000-0000-0000-0000-0000000f1201', 'f1600000-0000-0000-0000-0000000f1601',
       ('f1700000-0000-0000-0000-0000000f170' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('f1800000-0000-0000-0000-0000000f1801', 'f1200000-0000-0000-0000-0000000f1201', 'Veli', 'f1100000-0000-0000-0000-0000000f1105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('f1200000-0000-0000-0000-0000000f1201', 'f1700000-0000-0000-0000-0000000f1701', 'f1800000-0000-0000-0000-0000000f1801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('f1900000-0000-0000-0000-0000000f1901', 'f1200000-0000-0000-0000-0000000f1201',
        'f1600000-0000-0000-0000-0000000f1601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('f1a00000-0000-0000-0000-0000000f1a01', 'f1200000-0000-0000-0000-0000000f1201',
        'f1900000-0000-0000-0000-0000000f1901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

insert into public.organizations (id, name, slug, code)
values ('f1200000-0000-0000-0000-0000000f1202', 'Komşu Foto', 'komsu-foto', 7994);
insert into public.branches (id, organization_id, name, is_default)
values ('f1300000-0000-0000-0000-0000000f1302', 'f1200000-0000-0000-0000-0000000f1202', 'Merkez', true);

insert into public.mistake_entries (id, organization_id, student_id, topic)
values ('f1b00000-0000-0000-0000-0000000f1b01', 'f1200000-0000-0000-0000-0000000f1201', 'f1700000-0000-0000-0000-0000000f1701', 'Türev');

select pg_temp.olarak('f1100000-0000-0000-0000-0000000f1103');

-- 1
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('mistake-photos', 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/a.jpg', 'f1100000-0000-0000-0000-0000000f1103')$$,
  'a student uploads a photo into their own folder');

-- 2
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('mistake-photos', 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1703/b.jpg', 'f1100000-0000-0000-0000-0000000f1103')$$,
  '42501', null, 'not into another student''s folder');

-- 3
update public.mistake_entries set photo_path = 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/a.jpg'
where id = 'f1b00000-0000-0000-0000-0000000f1b01';
reset role;
select is((select photo_path from public.mistake_entries where id = 'f1b00000-0000-0000-0000-0000000f1b01'),
  'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/a.jpg', 'the student puts the photo on their entry');

select pg_temp.olarak('f1100000-0000-0000-0000-0000000f1103');
-- 4
select throws_ok(
  $$update public.mistake_entries set photo_path = 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1703/c.jpg'
    where id = 'f1b00000-0000-0000-0000-0000000f1b01'$$,
  '23514', null, 'a path outside the student''s folder is refused');

reset role;
-- 5
select ok(
  (select metadata ? 'changed' and (metadata -> 'changed') ? 'photo_path'
          and metadata::text not like '%a.jpg%'
   from public.audit_events
   where organization_id = 'f1200000-0000-0000-0000-0000000f1201' and action = 'mistake_entry.updated'
   order by id desc limit 1),
  'the trace says the photo changed, not where it is');

select pg_temp.olarak('f1100000-0000-0000-0000-0000000f1105');
-- 6
select is((select count(*)::int from storage.objects where bucket_id = 'mistake-photos'), 1,
  'the guardian sees the photo of a visible entry');

select pg_temp.olarak('f1100000-0000-0000-0000-0000000f1102');
-- 7
select is((select count(*)::int from storage.objects where bucket_id = 'mistake-photos'), 0,
  'a teacher of another class does not');

reset role;
create temp table onceki as select public.mistake_photo_orphan_count() as adet;
insert into storage.objects (bucket_id, name) values ('mistake-photos', 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/yetim.jpg');
-- 8
select is(public.mistake_photo_orphan_count() - (select adet from onceki), 1::bigint,
  'a file without an entry is counted as an orphan');

-- 9
insert into public.mistake_entries (organization_id, student_id, topic, photo_path)
select 'f1200000-0000-0000-0000-0000000f1201', 'f1700000-0000-0000-0000-0000000f1701', 'Konu ' || n, 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/' || n || '.jpg'
from generate_series(1, 199) as n;
insert into public.mistake_entries (organization_id, student_id, topic) values ('f1200000-0000-0000-0000-0000000f1201', 'f1700000-0000-0000-0000-0000000f1701', 'Fotoğrafsız');
select throws_ok(
  $$update public.mistake_entries set photo_path = 'f1200000-0000-0000-0000-0000000f1201/f1700000-0000-0000-0000-0000000f1701/fazla.jpg'
    where id = (select id from public.mistake_entries where student_id = 'f1700000-0000-0000-0000-0000000f1701' and photo_path is null limit 1)$$,
  '54000', null, 'a student has at most 200 photos');

select * from finish();
rollback;
