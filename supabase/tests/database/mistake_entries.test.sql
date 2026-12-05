-- Yanlış soru defteri (ana plan 4.21 A, 2026-12-03).
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci · S3 öğrenci · V1 S1'in velisi
--
-- 1    Öğrenci kendi defterine kayıt ekler.
-- 2    Başka öğrencinin defterine yazamaz.
-- 3    Kayıt başka kuruma bağlanamaz (bileşik yabancı anahtar).
-- 4    İz düşer; notun değeri iz kaydında yok.
-- 5    Aynı deneme sorusu ikinci kez eklenemez.
-- 6–7  Veli görür ama değiştiremez.
-- 8–9  Sınıfın öğretmeni görür, başka sınıfın öğretmeni görmez.
-- 10   Öğrenci arşivler; arşiv izi düşer.
-- 11   Silme yok.

begin;

create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ef100000-0000-0000-0000-0000000ef1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'yanlis-defteri-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('ef200000-0000-0000-0000-0000000ef201', 'Yanlış Defteri', 'yanlis-defteri', 7991);
insert into public.branches (id, organization_id, name, is_default)
values ('ef300000-0000-0000-0000-0000000ef301', 'ef200000-0000-0000-0000-0000000ef201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ef400000-0000-0000-0000-0000000ef401', 'ef200000-0000-0000-0000-0000000ef201', null, 'ef100000-0000-0000-0000-0000000ef101', 'teacher', 'active'),
  ('ef400000-0000-0000-0000-0000000ef402', 'ef200000-0000-0000-0000-0000000ef201', null, 'ef100000-0000-0000-0000-0000000ef102', 'teacher', 'active'),
  ('ef400000-0000-0000-0000-0000000ef403', 'ef200000-0000-0000-0000-0000000ef201', null, 'ef100000-0000-0000-0000-0000000ef103', 'student', 'active'),
  ('ef400000-0000-0000-0000-0000000ef404', 'ef200000-0000-0000-0000-0000000ef201', null, 'ef100000-0000-0000-0000-0000000ef104', 'student', 'active'),
  ('ef400000-0000-0000-0000-0000000ef405', 'ef200000-0000-0000-0000-0000000ef201', null, 'ef100000-0000-0000-0000-0000000ef105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('ef500000-0000-0000-0000-0000000ef501', 'ef200000-0000-0000-0000-0000000ef201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('ef600000-0000-0000-0000-0000000ef601', 'ef200000-0000-0000-0000-0000000ef201', 'ef300000-0000-0000-0000-0000000ef301', '12-A'),
  ('ef600000-0000-0000-0000-0000000ef602', 'ef200000-0000-0000-0000-0000000ef201', 'ef300000-0000-0000-0000-0000000ef301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('ef200000-0000-0000-0000-0000000ef201', 'ef600000-0000-0000-0000-0000000ef601', 'ef400000-0000-0000-0000-0000000ef401', 'ef500000-0000-0000-0000-0000000ef501'),
  ('ef200000-0000-0000-0000-0000000ef201', 'ef600000-0000-0000-0000-0000000ef602', 'ef400000-0000-0000-0000-0000000ef402', 'ef500000-0000-0000-0000-0000000ef501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('ef700000-0000-0000-0000-0000000ef701', 'ef200000-0000-0000-0000-0000000ef201', 'ef300000-0000-0000-0000-0000000ef301', 'ef100000-0000-0000-0000-0000000ef103', 'S1', '701'),
  ('ef700000-0000-0000-0000-0000000ef702', 'ef200000-0000-0000-0000-0000000ef201', 'ef300000-0000-0000-0000-0000000ef301', null, 'S2', '702'),
  ('ef700000-0000-0000-0000-0000000ef703', 'ef200000-0000-0000-0000-0000000ef201', 'ef300000-0000-0000-0000-0000000ef301', 'ef100000-0000-0000-0000-0000000ef104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ef200000-0000-0000-0000-0000000ef201', 'ef600000-0000-0000-0000-0000000ef601',
       ('ef700000-0000-0000-0000-0000000ef70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ef800000-0000-0000-0000-0000000ef801', 'ef200000-0000-0000-0000-0000000ef201', 'Veli', 'ef100000-0000-0000-0000-0000000ef105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ef200000-0000-0000-0000-0000000ef201', 'ef700000-0000-0000-0000-0000000ef701', 'ef800000-0000-0000-0000-0000000ef801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ef900000-0000-0000-0000-0000000ef901', 'ef200000-0000-0000-0000-0000000ef201',
        'ef600000-0000-0000-0000-0000000ef601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('efa00000-0000-0000-0000-0000000efa01', 'ef200000-0000-0000-0000-0000000ef201',
        'ef900000-0000-0000-0000-0000000ef901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

insert into public.organizations (id, name, slug, code)
values ('ef200000-0000-0000-0000-0000000ef202', 'Komşu Defter', 'komsu-defter', 7992);
insert into public.branches (id, organization_id, name, is_default)
values ('ef300000-0000-0000-0000-0000000ef302', 'ef200000-0000-0000-0000-0000000ef202', 'Merkez', true);

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef103');

-- 1
select lives_ok(
  $$insert into public.mistake_entries (organization_id, student_id, subject_id, topic, note,
      exam_id, section_id, question_number, given_answer, correct_answer)
    values ('ef200000-0000-0000-0000-0000000ef201',
            'ef700000-0000-0000-0000-0000000ef701', 'ef500000-0000-0000-0000-0000000ef501',
            'Türev', 'İşaret hatası yaptım', 'ef900000-0000-0000-0000-0000000ef901',
            'efa00000-0000-0000-0000-0000000efa01', 3, 'C', 'A')$$,
  'a student adds a question from an exam to their own notebook');

-- 2
select throws_ok(
  $$insert into public.mistake_entries (organization_id, student_id, topic)
    values ('ef200000-0000-0000-0000-0000000ef201', 'ef700000-0000-0000-0000-0000000ef703', 'Limit')$$,
  '42501', null, 'a student cannot write into another student''s notebook');

-- 3
select throws_ok(
  $$insert into public.mistake_entries (organization_id, student_id, topic)
    values ('ef200000-0000-0000-0000-0000000ef202', 'ef700000-0000-0000-0000-0000000ef701', 'Limit')$$,
  '23503', null, 'an entry cannot be tied to another institution');

reset role;
-- 4
select ok(
  (select count(*) = 1 and bool_and(metadata::text not like '%İşaret hatası%')
   from public.audit_events
   where organization_id = 'ef200000-0000-0000-0000-0000000ef201' and action = 'mistake_entry.created'),
  'adding leaves a trace without the note''s text');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef103');
-- 5
select throws_ok(
  $$insert into public.mistake_entries (organization_id, student_id, exam_id, section_id, question_number)
    values ('ef200000-0000-0000-0000-0000000ef201', 'ef700000-0000-0000-0000-0000000ef701',
            'ef900000-0000-0000-0000-0000000ef901', 'efa00000-0000-0000-0000-0000000efa01', 3)$$,
  '23505', null, 'the same exam question is in the notebook once');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef105');
-- 6
select is((select count(*)::int from public.mistake_entries), 1, 'the guardian reads the child''s notebook');
-- 7
update public.mistake_entries set status = 'learned';
reset role;
-- Yetkisiz (postgres) okuma bütün kurumları görür: yerelde örnek veri
-- kuruluyken başka kurumun 3 numaralı sorusu da gelir. Kendi kurumuyla sınırlı.
select is((select status from public.mistake_entries
            where organization_id = 'ef200000-0000-0000-0000-0000000ef201'
              and question_number = 3),
  'review', 'the guardian cannot change it');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef101');
-- 8
select is((select count(*)::int from public.mistake_entries), 1, 'the class teacher reads it');
select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef102');
-- 9
select is((select count(*)::int from public.mistake_entries), 0, 'a teacher of another class does not');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef103');
update public.mistake_entries set archived_at = now() where question_number = 3;
reset role;
-- 10
select is(
  (select count(*)::int from public.audit_events
   where organization_id = 'ef200000-0000-0000-0000-0000000ef201' and action = 'mistake_entry.archived'),
  1, 'the student archives an entry and it leaves a trace');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef103');
-- 11
select throws_ok($$delete from public.mistake_entries$$, '42501', null, 'nobody deletes; entries are archived');

select * from finish();
rollback;
