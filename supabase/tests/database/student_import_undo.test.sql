-- "Son aktarımı geri al" (T4 C bulgusu, kurum sahibi kararı 2026-12-21):
-- `student_import_batches`, `undo_last_student_import`, `get_last_student_import`.
--
--   1. Ön izleme aktarım kaydı yazmaz.
--   2. Kayıt, sayılarla bir aktarım satırı yazar.
--   3. Son aktarım "geri alınabilir" görünür.
--   4. ⛔ Öğretmen geri alamaz (42501).
--   5. ⛔ Başka kurumun yöneticisi geri alamaz (42501).
--   6. Aktarımdan sonra girilen kayıt (başka sınıfa kayıt) engeldir: hiçbir şey silinmez.
--   7. Engelde öğrenciler yerinde.
--   8. Engel kalkınca geri alma: 2 öğrenci, 1 yeni veli, 1 yeni sınıf silinir.
--   9. Aktarılan öğrenciler gitti; eski öğrenci kaldı.
--  10. Önceden olan veli ve sınıf yerinde.
--  11. Aktarım "geri alındı" işaretli, denetim kaydı yazıldı.
--  12. ⛔ İkinci geri alma reddedilir.
--  13. ⛔ Doğrudan `internal_record_student_import` sahte kayıt yazamaz (öğrenci yok).
--  14. ⛔ En son aktarım geri alınmışsa ondan eskisi aday olmaz.
--  15. ⛔ 7 günden eski aktarım geri alınamaz.
--
-- Test tek işlemdir ve `now()` sabittir: aktarımdan ÖNCE var olan her satır
-- `created_at = now() - 1 gün` ile yazılır, yoksa aktarımın damgasını taşırdı.

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('c7110000-0000-0000-0000-0000000c7110', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ga-yonetici@example.test', '', now(), now()),
  ('c7120000-0000-0000-0000-0000000c7120', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ga-ogretmen@example.test', '', now(), now()),
  ('c7130000-0000-0000-0000-0000000c7130', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ga-baska@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code)
values
  ('c7210000-0000-0000-0000-0000000c7210', 'Geri Alma Dershanesi', 'geri-alma-dershanesi', 7981),
  ('c7220000-0000-0000-0000-0000000c7220', 'Başka Dershane', 'baska-dershane-ga', 7982);

insert into public.branches (id, organization_id, name, is_default)
values ('c7250000-0000-0000-0000-0000000c7250', 'c7210000-0000-0000-0000-0000000c7210', 'Merkez', true);

insert into public.organization_memberships (organization_id, user_id, role, status)
values
  ('c7210000-0000-0000-0000-0000000c7210', 'c7110000-0000-0000-0000-0000000c7110', 'admin', 'active'),
  ('c7210000-0000-0000-0000-0000000c7210', 'c7120000-0000-0000-0000-0000000c7120', 'teacher', 'active'),
  ('c7220000-0000-0000-0000-0000000c7220', 'c7130000-0000-0000-0000-0000000c7130', 'admin', 'active');

insert into public.classes (id, organization_id, branch_id, name, created_at)
values
  ('c7510000-0000-0000-0000-0000000c7510', 'c7210000-0000-0000-0000-0000000c7210',
   'c7250000-0000-0000-0000-0000000c7250', '12-A', now() - interval '1 day'),
  ('c7520000-0000-0000-0000-0000000c7520', 'c7210000-0000-0000-0000-0000000c7210',
   'c7250000-0000-0000-0000-0000000c7250', '11-B', now() - interval '1 day');

insert into public.students (organization_id, branch_id, full_name, student_number, created_at)
values ('c7210000-0000-0000-0000-0000000c7210', 'c7250000-0000-0000-0000-0000000c7250',
        'Eski Öğrenci', '100', now() - interval '1 day');

insert into public.guardians (id, organization_id, full_name, phone, created_at)
values ('c7810000-0000-0000-0000-0000000c7810', 'c7210000-0000-0000-0000-0000000c7210',
        'Mevcut Veli', '0532 000 00 01', now() - interval '1 day');

create temp table dosya on commit drop as
select '[
  {"full_name":"Doğru Yerde","student_number":"301","class_name":"12-A","guardian_name":"Mevcut Veli","guardian_phone":"05320000001"},
  {"full_name":"Yanlış Dosyadan","student_number":"302","class_name":"9-Z","guardian_name":"Yeni Veli","guardian_phone":"0555 444 33 22"}
]'::jsonb as satirlar;
grant select on dosya to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'c7110000-0000-0000-0000-0000000c7110', true);

-- 1 · Ön izleme kayıt yazmaz
select is(
  (select public.import_students('c7210000-0000-0000-0000-0000000c7210', satirlar, true, true)
     ->> 'saved' from dosya)
    || ' ' || (select count(*) from public.student_import_batches),
  'false 0',
  'a preview leaves no import record'
);

-- 2 · Kayıt aktarım satırı yazar
select public.import_students('c7210000-0000-0000-0000-0000000c7210', satirlar, false, true) from dosya;
select is(
  (select students || '/' || guardians_created || '/' || classes_created || ' ' || (created_by is not null)
     from public.student_import_batches),
  '2/1/1 true',
  'a saved import records two students, one new guardian and one new class'
);

-- 3 · Geri alınabilir görünür
select is(
  (public.get_last_student_import('c7210000-0000-0000-0000-0000000c7210') ->> 'can_undo'),
  'true',
  'the last import can be undone'
);

-- 4 · Öğretmen geri alamaz
select set_config('request.jwt.claim.sub', 'c7120000-0000-0000-0000-0000000c7120', true);
select throws_ok(
  $$ select public.undo_last_student_import('c7210000-0000-0000-0000-0000000c7210') $$,
  '42501', null,
  'a teacher cannot undo an import'
);

-- 5 · Başka kurumun yöneticisi geri alamaz
select set_config('request.jwt.claim.sub', 'c7130000-0000-0000-0000-0000000c7130', true);
select throws_ok(
  $$ select public.undo_last_student_import('c7210000-0000-0000-0000-0000000c7210') $$,
  '42501', null,
  'an admin of another institution cannot undo it'
);

-- 6 · Sonradan girilen kayıt engeldir
reset role;
insert into public.class_enrollments (organization_id, class_id, student_id, created_at)
select o.organization_id, 'c7520000-0000-0000-0000-0000000c7520', o.id, now() - interval '1 hour'
  from public.students o where o.student_number = '301';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c7110000-0000-0000-0000-0000000c7110', true);
select is(
  public.undo_last_student_import('c7210000-0000-0000-0000-0000000c7210'),
  '{"undone": false, "blockers": [{"table": "class_enrollments", "students": 1}]}'::jsonb,
  'a record entered after the import blocks the undo and names it'
);

-- 7 · Engelde hiçbir şey silinmedi
select is(
  (select count(*) from public.students where student_number in ('301', '302')),
  2::bigint,
  'a blocked undo deletes nothing'
);

-- 8 · Engel kalkınca geri alma
reset role;
delete from public.class_enrollments where class_id = 'c7520000-0000-0000-0000-0000000c7520';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c7110000-0000-0000-0000-0000000c7110', true);
select is(
  public.undo_last_student_import('c7210000-0000-0000-0000-0000000c7210'),
  '{"undone": true, "students": 2, "guardians": 1, "classes": 1}'::jsonb,
  'the undo deletes the two students, the new guardian and the new class'
);

reset role;

-- 9 · Aktarılanlar gitti, eski öğrenci kaldı
select is(
  (select string_agg(student_number, ',' order by student_number) from public.students
    where organization_id = 'c7210000-0000-0000-0000-0000000c7210'),
  '100',
  'only the student that existed before the import remains'
);

-- 10 · Önceden olan veli ve sınıflar yerinde, yeni olanlar gitti
select is(
  (select count(*) from public.guardians where organization_id = 'c7210000-0000-0000-0000-0000000c7210')
    || '/' || (select string_agg(name, ',' order by name) from public.classes
                where organization_id = 'c7210000-0000-0000-0000-0000000c7210'),
  '1/11-B,12-A',
  'the guardian and classes that existed before stay; the new ones are gone'
);

-- 11 · İşaret ve denetim kaydı
select is(
  (select (undone_at is not null) || ' ' || (undone_by = 'c7110000-0000-0000-0000-0000000c7110')
     from public.student_import_batches)
    || ' ' || (select count(*) from public.audit_events
                where action = 'student_import.undone'
                  and organization_id = 'c7210000-0000-0000-0000-0000000c7210'),
  'true true 1',
  'the import is marked undone and the audit log has one entry'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'c7110000-0000-0000-0000-0000000c7110', true);

-- 12 · İkinci geri alma
select throws_ok(
  $$ select public.undo_last_student_import('c7210000-0000-0000-0000-0000000c7210') $$,
  '22023', 'Son aktarım zaten geri alındı',
  'an import cannot be undone twice'
);

-- 13 · Doğrudan çağrı sahte kayıt yazamaz
select throws_ok(
  $$ select public.internal_record_student_import('c7210000-0000-0000-0000-0000000c7210') $$,
  '22023', null,
  'the record cannot be written when no students were imported in this transaction'
);

-- 14 · En son aktarım geri alınmışsa eskisi aday olmaz
reset role;
insert into public.student_import_batches
  (organization_id, created_by, created_at, students, undone_at)
values
  ('c7220000-0000-0000-0000-0000000c7220', 'c7130000-0000-0000-0000-0000000c7130', now() - interval '2 days', 5, null),
  ('c7220000-0000-0000-0000-0000000c7220', 'c7130000-0000-0000-0000-0000000c7130', now() - interval '1 day', 5, now());
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c7130000-0000-0000-0000-0000000c7130', true);
select throws_ok(
  $$ select public.undo_last_student_import('c7220000-0000-0000-0000-0000000c7220') $$,
  '22023', 'Son aktarım zaten geri alındı',
  'only the latest import is a candidate'
);

-- 15 · 7 günden eski
reset role;
update public.student_import_batches set created_at = now() - interval '9 days'
 where organization_id = 'c7220000-0000-0000-0000-0000000c7220' and undone_at is not null;
update public.student_import_batches set created_at = now() - interval '8 days'
 where organization_id = 'c7220000-0000-0000-0000-0000000c7220' and undone_at is null;
set local role authenticated;
select throws_ok(
  $$ select public.undo_last_student_import('c7220000-0000-0000-0000-0000000c7220') $$,
  '22023', 'Son aktarımın üzerinden 7 günden fazla geçti; artık geri alınamaz',
  'an import older than seven days cannot be undone'
);

select * from finish();
rollback;
