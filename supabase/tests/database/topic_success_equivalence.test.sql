-- Konu başarısı yetkiyi bir kez sorar (T3b-4, göç 20270214000000).
--
-- Eski invoker gövde (20270124000000) pg_temp'te referans olarak kurulur ve
-- her kullanıcının gözüyle yenisiyle karşılaştırılır. Fikstür
-- `student_topic_success.test.sql`'inkidir, yetki uçlarıyla genişletildi:
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci · S2 hesapsız öğrenci
--   S3 öğrenci · V1 S1'in velisi · 06 kurum yöneticisi · 07 şifresini
--   değiştirmesi gereken 12-A öğretmeni · 08 "tüm sınıflar" görevlisi
--   09 S1'in velisi ama üyeliği askıda · 10 başka kurumun yöneticisi
--   Ek: arşivli deneme (kâğıdı var) ve arşivli bölüm (kâğıdı var).
--
--   1  10 kullanıcı × 3 öğrenci: yeni = eski (bütün JSON).
--   2  Görenler beklenen kişiler (öğrenci, veli, okutan, yönetici, görevli);
--      askıdaki veli, şifresi beklenen öğretmen, başka kurum görmez.
--   3  Arşivli deneme ve arşivli bölüm sayılmaz.
--   4  Yeni gövde security definer; anon çağıramaz, authenticated çağırır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

create function pg_temp.eski_konu(target_student_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with kagit as (
    select kagit.exam_id,
           kagit.section_id,
           kagit.answers,
           anahtar.answers as anahtar,
           coalesce(
             (select harita.ranges
              from public.exam_topic_maps as harita
              where harita.section_id = kagit.section_id
                and harita.booklet = kagit.booklet
                and jsonb_array_length(harita.ranges) > 0),
             (select harita.ranges
              from public.exam_topic_maps as harita
              where harita.section_id = kagit.section_id
                and harita.booklet = ''
                and jsonb_array_length(harita.ranges) > 0
                and (select count(distinct diger.booklet)
                     from public.exam_answer_keys as diger
                     where diger.section_id = kagit.section_id) <= 1)
           ) as ranges
    from public.exam_answer_sheets as kagit
    join public.exam_answer_keys as anahtar
      on anahtar.section_id = kagit.section_id
     and anahtar.booklet = kagit.booklet
    join public.exams as sinav
      on sinav.id = kagit.exam_id
     and sinav.archived_at is null
    join public.exam_sections as bolum
      on bolum.id = kagit.section_id
     and bolum.archived_at is null
    where kagit.student_id = target_student_id
  ),
  soru as (
    select kagit.exam_id,
           kagit.section_id,
           btrim(aralik ->> 'topic') as topic,
           substr(kagit.anahtar, numara, 1) as dogru,
           substr(kagit.answers, numara, 1) as verilen
    from kagit
    cross join lateral jsonb_array_elements(kagit.ranges) as aralik
    cross join lateral generate_series(
      (aralik ->> 'first')::integer,
      (aralik ->> 'last')::integer
    ) as numara
    where kagit.ranges is not null
  ),
  konu as (
    select coalesce(ders.name, bolum.name) as subject,
           min(soru.topic) as topic,
           count(*)::integer as questions,
           count(*) filter (
             where soru.dogru = '?'
                or (soru.verilen = soru.dogru and soru.verilen not in (' ', '?'))
           )::integer as correct,
           count(*) filter (where soru.dogru <> '?' and soru.verilen = ' ')::integer as blank,
           count(distinct soru.exam_id)::integer as exams
    from soru
    join public.exam_sections as bolum on bolum.id = soru.section_id
    left join public.subjects as ders on ders.id = bolum.subject_id
    group by coalesce(ders.name, bolum.name), lower(soru.topic)
  )
  select jsonb_build_object(
    'topics',
    coalesce(
      (select jsonb_agg(
                jsonb_build_object(
                  'subject', konu.subject,
                  'topic', konu.topic,
                  'questions', konu.questions,
                  'correct', konu.correct,
                  'wrong', konu.questions - konu.correct - konu.blank,
                  'blank', konu.blank,
                  'exams', konu.exams
                )
                order by konu.subject, konu.topic
              )
       from konu),
      '[]'::jsonb
    ),
    'exams_counted',
    (select count(distinct kagit.exam_id) from kagit where kagit.ranges is not null),
    'exams_without_map',
    (select count(distinct kagit.exam_id) from kagit where kagit.ranges is null)
  );
$$;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ec100000-0000-0000-0000-0000000ec1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'konu-basarisi-' || n || '@example.test', '', now(), now()
from generate_series(1, 10) as n;

insert into public.organizations (id, name, slug, code)
values ('ec200000-0000-0000-0000-0000000ec201', 'Konu Başarısı', 'konu-basarisi', 7992);
insert into public.branches (id, organization_id, name, is_default)
values ('ec300000-0000-0000-0000-0000000ec301', 'ec200000-0000-0000-0000-0000000ec201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ec400000-0000-0000-0000-0000000ec401', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec101', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec402', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec102', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec403', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec103', 'student', 'active'),
  ('ec400000-0000-0000-0000-0000000ec404', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec104', 'student', 'active'),
  ('ec400000-0000-0000-0000-0000000ec405', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec105', 'parent', 'active');

insert into public.subjects (id, organization_id, name)
values ('ec500000-0000-0000-0000-0000000ec501', 'ec200000-0000-0000-0000-0000000ec201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('ec600000-0000-0000-0000-0000000ec601', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', '12-A'),
  ('ec600000-0000-0000-0000-0000000ec602', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'ec400000-0000-0000-0000-0000000ec401', 'ec500000-0000-0000-0000-0000000ec501'),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec602', 'ec400000-0000-0000-0000-0000000ec402', 'ec500000-0000-0000-0000-0000000ec501');

-- S1, S2 (hesapsız), S3
insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('ec700000-0000-0000-0000-0000000ec701', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', 'ec100000-0000-0000-0000-0000000ec103', 'S1', '701'),
  ('ec700000-0000-0000-0000-0000000ec702', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', null, 'S2', '702'),
  ('ec700000-0000-0000-0000-0000000ec703', 'ec200000-0000-0000-0000-0000000ec201', 'ec300000-0000-0000-0000-0000000ec301', 'ec100000-0000-0000-0000-0000000ec104', 'S3', '703');
insert into public.class_enrollments (organization_id, class_id, student_id)
select 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601',
       ('ec700000-0000-0000-0000-0000000ec70' || n)::uuid
from generate_series(1, 3) as n;

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ec800000-0000-0000-0000-0000000ec801', 'ec200000-0000-0000-0000-0000000ec201', 'Veli', 'ec100000-0000-0000-0000-0000000ec105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ec200000-0000-0000-0000-0000000ec201', 'ec700000-0000-0000-0000-0000000ec701', 'ec800000-0000-0000-0000-0000000ec801');

insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec901', 'ec200000-0000-0000-0000-0000000ec201',
        'ec600000-0000-0000-0000-0000000ec601', 'Quiz', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eca00000-0000-0000-0000-0000000eca01', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec901', 'Matematik', 5);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

update public.exam_sections set subject_id = 'ec500000-0000-0000-0000-0000000ec501'
where id = 'eca00000-0000-0000-0000-0000000eca01';

-- İkinci deneme: tek kitapçık (A), dağılım "tek kitapçık" olarak girilmiş.
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec902', 'ec200000-0000-0000-0000-0000000ec201',
        'ec600000-0000-0000-0000-0000000ec601', 'Deneme 2', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values ('eca00000-0000-0000-0000-0000000eca02', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec902', 'Geometri', 2);

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec901',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca01", "booklet": "A", "answers": "ABC?E"},
    {"section_id": "eca00000-0000-0000-0000-0000000eca01", "booklet": "B", "answers": "EDCBA"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca01", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "AB? E"},
    {"section_id": "eca00000-0000-0000-0000-0000000eca01", "student_id": "ec700000-0000-0000-0000-0000000ec702", "booklet": "B", "answers": "EDC  "}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca01', 'A',
  '[{"first": 1, "last": 2, "topic": "Sayılar"}, {"first": 3, "last": 5, "topic": "Fonksiyonlar"}]'::jsonb);


reset role;
-- Yetki uçları.
insert into public.organizations (id, name, slug, code)
values ('ec200000-0000-0000-0000-0000000ec202', 'Başka Kurum', 'konu-basarisi-baska', 7993);
insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('ec400000-0000-0000-0000-0000000ec406', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec106', 'admin', 'active'),
  ('ec400000-0000-0000-0000-0000000ec407', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec107', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec408', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec108', 'teacher', 'active'),
  ('ec400000-0000-0000-0000-0000000ec409', 'ec200000-0000-0000-0000-0000000ec201', null, 'ec100000-0000-0000-0000-0000000ec109', 'parent', 'suspended'),
  ('ec400000-0000-0000-0000-0000000ec410', 'ec200000-0000-0000-0000-0000000ec202', null, 'ec100000-0000-0000-0000-0000000ec110', 'admin', 'active');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'ec400000-0000-0000-0000-0000000ec407', 'ec500000-0000-0000-0000-0000000ec501');
insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id)
values ('ec200000-0000-0000-0000-0000000ec201', 'ec400000-0000-0000-0000-0000000ec408', 'all_classes', 'ec400000-0000-0000-0000-0000000ec406');
insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('ec800000-0000-0000-0000-0000000ec809', 'ec200000-0000-0000-0000-0000000ec201', 'Askıdaki Veli', 'ec100000-0000-0000-0000-0000000ec109');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('ec200000-0000-0000-0000-0000000ec201', 'ec700000-0000-0000-0000-0000000ec701', 'ec800000-0000-0000-0000-0000000ec809');

select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca01', 'B',
  '[{"first": 1, "last": 3, "topic": "Fonksiyonlar"}, {"first": 4, "last": 5, "topic": "Sayılar"}]'::jsonb);
select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec902',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca02", "booklet": "A", "answers": "AB"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca02", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "AC"}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca02', '',
  '[{"first": 1, "last": 2, "topic": "Üçgenler"}]'::jsonb);

reset role;
-- Arşivli deneme ve arşivli bölüm (ikisinde de S1'in kâğıdı ve dağılım var).
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec903', 'ec200000-0000-0000-0000-0000000ec201',
        'ec600000-0000-0000-0000-0000000ec601', 'Arşivlenecek', public.orbit_today(), 0);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count, subject_id)
values ('eca00000-0000-0000-0000-0000000eca03', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec903', 'Fizik', 2, null),
       ('eca00000-0000-0000-0000-0000000eca04', 'ec200000-0000-0000-0000-0000000ec201',
        'ec900000-0000-0000-0000-0000000ec902', 'Kimya', 2, null);
select pg_temp.olarak('ec100000-0000-0000-0000-0000000ec101');
select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec903',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca03", "booklet": "A", "answers": "AB"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca03", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "AB"}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca03', '',
  '[{"first": 1, "last": 2, "topic": "Kuvvet"}]'::jsonb);
select public.record_exam_answer_sheets('ec900000-0000-0000-0000-0000000ec902',
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca04", "booklet": "A", "answers": "AB"}]'::jsonb,
  '[{"section_id": "eca00000-0000-0000-0000-0000000eca04", "student_id": "ec700000-0000-0000-0000-0000000ec701", "booklet": "A", "answers": "BB"}]'::jsonb);
select public.save_exam_topic_map('eca00000-0000-0000-0000-0000000eca04', '',
  '[{"first": 1, "last": 2, "topic": "Asitler"}]'::jsonb);
reset role;
update public.exams set archived_at = now() where id = 'ec900000-0000-0000-0000-0000000ec903';
update public.exam_sections set archived_at = now() where id = 'eca00000-0000-0000-0000-0000000eca04';
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'ec100000-%';
update public.profiles set must_change_password = true where id = 'ec100000-0000-0000-0000-0000000ec107';

create temp table sonuc (kisi text, ogrenci text, yeni jsonb, eski jsonb);
grant all on sonuc to authenticated;
do $$
declare
  kisi int;
  ogrenci int;
begin
  for kisi in 1..10 loop
    perform pg_temp.olarak(('ec100000-0000-0000-0000-0000000ec1' || lpad(kisi::text, 2, '0'))::uuid);
    for ogrenci in 1..3 loop
      insert into sonuc values (
        lpad(kisi::text, 2, '0'), 'S' || ogrenci,
        public.student_topic_success(('ec700000-0000-0000-0000-0000000ec70' || ogrenci)::uuid),
        pg_temp.eski_konu(('ec700000-0000-0000-0000-0000000ec70' || ogrenci)::uuid));
    end loop;
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
reset role;

select is(
  (select string_agg(kisi || '/' || ogrenci, ' ' order by kisi, ogrenci) from sonuc where yeni is distinct from eski),
  null,
  '1: 10 kullanıcı × 3 öğrencide yeni gövde eskisiyle aynı JSON''u döndürüyor');

select is(
  (select string_agg(kisi, ',' order by kisi) from sonuc
   where ogrenci = 'S1' and (yeni ->> 'exams_counted')::int > 0),
  '01,03,05,06,08',
  '2: S1''i okutan, kendisi, velisi, yönetici ve görevli görüyor; askıdaki veli, şifresi beklenen öğretmen, başka sınıf ve başka kurum görmüyor');

select is(
  (select (yeni ->> 'exams_counted') || '/' ||
          (select string_agg(k ->> 'topic', ',' order by k ->> 'topic')
           from jsonb_array_elements(yeni -> 'topics') as k)
   from sonuc where kisi = '06' and ogrenci = 'S1'),
  '2/Fonksiyonlar,Sayılar,Üçgenler',
  '3: arşivli deneme (Kuvvet) ve arşivli bölüm (Asitler) sayılmıyor');

select ok(
  (select prosecdef from pg_proc where oid = 'public.student_topic_success(uuid)'::regprocedure)
  and has_function_privilege('authenticated', 'public.student_topic_success(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.student_topic_success(uuid)', 'execute'),
  '4: security definer; authenticated çağırır, anon çağıramaz');

select * from finish();
rollback;
