-- Soru → konu dağılımı (konu bazlı başarı KB1, 2026-12-12).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci (kâğıdı var)
--   S3 öğrenci (aynı sınıf, kâğıdı yok) · V1 S1'in velisi
--
-- 1–2  Öğretmen A kitapçığının dağılımını kaydeder; konu kırpılır, sıralanır; tek iz.
-- 3    Yeniden kayıt üzerine yazar (satır sayısı artmaz).
-- 4    Örtüşen aralık reddedilir.
-- 5    Soru sayısını aşan aralık reddedilir.
-- 6    Boş konu adı reddedilir.
-- 7    Başka sınıfın öğretmeni kaydedemez.
-- 8    Tabloya doğrudan yazılamaz.
-- 9    Kâğıdı olan öğrenci dağılımı görür; 10 velisi de görür.
-- 11   Başka sınıfın öğretmeni görmez.
-- 12   B kitapçığı ayrı satırdır.
-- 13   Aynı ders, aynı soru sayılı başka denemenin dağılımı kopyalama kaynağıdır.
-- 14   Konu önerisi kurumda yazılmış konuları getirir.

begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ef100000-0000-0000-0000-0000000ef1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'konu-dagilimi-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('ef200000-0000-0000-0000-0000000ef201', 'Konu Dağılımı', 'konu-dagilimi', 7991);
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

-- İkinci deneme: aynı ders, aynı soru sayısı (kopyalama kaynağı için).
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ef900000-0000-0000-0000-0000000ef902', 'ef200000-0000-0000-0000-0000000ef201',
        'ef600000-0000-0000-0000-0000000ef601', 'Deneme 2', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count, subject_id)
values ('efa00000-0000-0000-0000-0000000efa02', 'ef200000-0000-0000-0000-0000000ef201',
        'ef900000-0000-0000-0000-0000000ef902', 'Matematik', 5, 'ef500000-0000-0000-0000-0000000ef501');
update public.exam_sections set subject_id = 'ef500000-0000-0000-0000-0000000ef501'
where id = 'efa00000-0000-0000-0000-0000000efa01';


select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef101');
-- S1'in kâğıdı (görünürlük kâğıttan gelir).
select public.record_exam_answer_sheets('ef900000-0000-0000-0000-0000000ef901',
  '[{"section_id": "efa00000-0000-0000-0000-0000000efa01", "booklet": "A", "answers": "ABCDE"}]'::jsonb,
  '[{"section_id": "efa00000-0000-0000-0000-0000000efa01", "student_id": "ef700000-0000-0000-0000-0000000ef701", "booklet": "A", "answers": "ABCDA"}]'::jsonb);

-- 1
select is(
  public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A',
    '[{"first": 4, "last": 5, "topic": "Fonksiyonlar"}, {"first": 1, "last": 3, "topic": "  Sayılar "}]'::jsonb),
  2, 'the class teacher saves the distribution of booklet A');

reset role;
-- 2
select is(
  (select ranges from public.exam_topic_maps where section_id = 'efa00000-0000-0000-0000-0000000efa01' and booklet = 'A'),
  '[{"first": 1, "last": 3, "topic": "Sayılar"}, {"first": 4, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb,
  'ranges are trimmed and sorted');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef101');
select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A',
  '[{"first": 1, "last": 3, "topic": "Sayılar"}, {"first": 4, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb);
reset role;
-- 3
select is(
  (select count(*)::integer from public.exam_topic_maps where section_id = 'efa00000-0000-0000-0000-0000000efa01'),
  1, 'saving again overwrites the same row');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef101');
-- 4
select throws_ok(
  $$select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A',
      '[{"first": 1, "last": 3, "topic": "Sayılar"}, {"first": 3, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb)$$,
  '22023', 'Konu aralıkları örtüşüyor: bir soru iki konuya yazılamaz.', 'overlapping ranges are refused');
-- 5
select throws_ok(
  $$select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A',
      '[{"first": 1, "last": 6, "topic": "Sayılar"}]'::jsonb)$$,
  '22023', null, 'a range beyond the question count is refused');
-- 6
select throws_ok(
  $$select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A',
      '[{"first": 1, "last": 2, "topic": "   "}]'::jsonb)$$,
  '22023', null, 'an empty topic is refused');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef102');
-- 7
select throws_ok(
  $$select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'A', '[]'::jsonb)$$,
  '42501', null, 'a teacher of another class cannot save');
-- 8
select throws_ok(
  $$insert into public.exam_topic_maps (organization_id, exam_id, section_id, ranges)
    values ('ef200000-0000-0000-0000-0000000ef201', 'ef900000-0000-0000-0000-0000000ef901',
            'efa00000-0000-0000-0000-0000000efa01', '[]'::jsonb)$$,
  '42501', null, 'nobody writes the table directly');
-- 11 (sırası aşağıda, kimlik burada)
select is(
  (select count(*)::integer from public.exam_topic_maps),
  0, 'a teacher of another class does not see the distribution');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef103');
-- 9
select is(
  (select count(*)::integer from public.exam_topic_maps where exam_id = 'ef900000-0000-0000-0000-0000000ef901'),
  1, 'a student with a sheet sees the distribution');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef105');
-- 10
select is(
  (select count(*)::integer from public.exam_topic_maps where exam_id = 'ef900000-0000-0000-0000-0000000ef901'),
  1, 'the guardian sees it too');

select pg_temp.olarak('ef100000-0000-0000-0000-0000000ef101');
select public.save_exam_topic_map('efa00000-0000-0000-0000-0000000efa01', 'B',
  '[{"first": 1, "last": 2, "topic": "Fonksiyonlar"}, {"first": 3, "last": 5, "topic": "Sayılar"}]'::jsonb);
-- 12
select is(
  (select array_agg(booklet order by booklet) from public.exam_topic_maps where section_id = 'efa00000-0000-0000-0000-0000000efa01'),
  array['A', 'B'], 'booklet B is a row of its own');

-- 13
select is(
  (select count(*)::integer from public.exam_topic_map_sources('efa00000-0000-0000-0000-0000000efa02')),
  2, 'the same subject with the same question count is a copy source (both booklets)');

-- 14
select is(
  (select array_agg(topic order by topic) from public.exam_topic_suggestions('efa00000-0000-0000-0000-0000000efa02')),
  array['Fonksiyonlar', 'Sayılar'], 'suggestions are the topics written in the institution');

select * from finish();
rollback;
