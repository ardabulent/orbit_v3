-- Son deneme puanları yetkiyi bir kez sorar (T3b-5, göç 20270215000000).
--
-- Eski gövde (20270115000000) pg_temp'te referans olarak kurulur ve her
-- kullanıcının gözüyle yenisiyle karşılaştırılır. Fikstür
-- `topic_success_equivalence.test.sql`'inkidir (T3b-4):
--
--   01 12-A öğretmeni · 02 12-B öğretmeni · 03 S1 öğrenci · 04 S3 öğrenci
--   05 S1'in velisi · 06 kurum yöneticisi · 07 şifresi beklenen 12-A
--   öğretmeni · 08 "tüm sınıflar" görevlisi · 09 askıdaki veli · 10 başka
--   kurumun yöneticisi. Ek: S9 başka kurumun öğrencisi; arşivli denemede
--   S1'in daha yüksek puanı var.
--
--   1  10 kullanıcı × (S1,S2,S3,S9 birlikte ve tek tek): yeni = eski.
--   2  S1'in son puanını görenler beklenen kişiler.
--   3  Arşivli deneme seçilmez; S1'in son puanı P2'ninki.
--   4  Başka kurumun yöneticisi yalnız kendi öğrencisini görür.
--   5  Security definer; authenticated çağırır, anon çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

create function pg_temp.eski_puan(target_student_ids uuid[])
 RETURNS TABLE(student_id uuid, score numeric, exam_id uuid, exam_name text, exam_date date, max_score numeric, net_penalty smallint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ham as materialized (
    select
      sonuc.student_id,
      sonuc.score,
      sinav.id as exam_id,
      sinav.name as exam_name,
      sinav.exam_date,
      sinav.max_score,
      sinav.net_penalty,
      sinav.organization_id
    from public.exam_results as sonuc
    join public.exams as sinav
      on sinav.id = sonuc.exam_id
     and sinav.organization_id = sonuc.organization_id
    where sonuc.student_id = any(target_student_ids)
      and sinav.archived_at is null
  ),
  cift as materialized (
    select distinct student_id, organization_id from ham
  ),
  gorunur as (
    select cift.student_id
    from cift
    where
      not (select public.current_user_must_change_password())
      and public.current_user_has_membership(cift.organization_id)
      and (
        public.current_user_has_membership(
          cift.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_student(cift.student_id)
        or public.current_user_owns_student_record(cift.student_id)
        or public.current_user_guards_student(cift.student_id)
      )
  )
  select distinct on (ham.student_id)
    ham.student_id,
    ham.score,
    ham.exam_id,
    ham.exam_name,
    ham.exam_date,
    ham.max_score,
    ham.net_penalty
  from ham
  join gorunur on gorunur.student_id = ham.student_id
  order by ham.student_id, ham.exam_date desc, ham.exam_id desc;
$function$;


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

reset role;
-- Puanlık sınavlar (bölümsüz; toplam elle yazılır). P3 en yeni ama arşivli.
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty, archived_at) values
  ('ec900000-0000-0000-0000-0000000ec9a1', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P1', public.orbit_today() - 10, null, null),
  ('ec900000-0000-0000-0000-0000000ec9a2', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P2', public.orbit_today() - 5, null, null),
  ('ec900000-0000-0000-0000-0000000ec9a3', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P3', public.orbit_today(), null, null);
insert into public.exam_results (organization_id, exam_id, student_id, score) values
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9a1', 'ec700000-0000-0000-0000-0000000ec701', 80),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9a2', 'ec700000-0000-0000-0000-0000000ec701', 70),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9a3', 'ec700000-0000-0000-0000-0000000ec701', 99),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9a1', 'ec700000-0000-0000-0000-0000000ec702', 60),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9a2', 'ec700000-0000-0000-0000-0000000ec703', 50);
update public.exams set archived_at = now() where id = 'ec900000-0000-0000-0000-0000000ec9a3';

-- Başka kurum: S9 ve bir sınav.
insert into public.branches (id, organization_id, name, is_default)
values ('ec300000-0000-0000-0000-0000000ec309', 'ec200000-0000-0000-0000-0000000ec202', 'Merkez', true);
insert into public.students (id, organization_id, branch_id, full_name, student_number)
values ('ec700000-0000-0000-0000-0000000ec709', 'ec200000-0000-0000-0000-0000000ec202',
        'ec300000-0000-0000-0000-0000000ec309', 'S9', '709');
insert into public.exams (id, organization_id, name, exam_date, net_penalty)
values ('ec900000-0000-0000-0000-0000000ec909', 'ec200000-0000-0000-0000-0000000ec202',
        'Başka Deneme', public.orbit_today(), null);
insert into public.exam_results (organization_id, exam_id, student_id, score)
values ('ec200000-0000-0000-0000-0000000ec202', 'ec900000-0000-0000-0000-0000000ec909',
        'ec700000-0000-0000-0000-0000000ec709', 42);

create temp table sonuc (kisi text, hedef text, yeni jsonb, eski jsonb);
grant all on sonuc to authenticated;
do $$
declare
  kisi int;
  hedef text;
  hedefler text[] := array['1,2,3,9', '1', '2', '3', '9'];
  idler uuid[];
begin
  for kisi in 1..10 loop
    perform pg_temp.olarak(('ec100000-0000-0000-0000-0000000ec1' || lpad(kisi::text, 2, '0'))::uuid);
    foreach hedef in array hedefler loop
      select array_agg(('ec700000-0000-0000-0000-0000000ec70' || x)::uuid)
      into idler from unnest(string_to_array(hedef, ',')) as x;
      insert into sonuc values (
        lpad(kisi::text, 2, '0'), hedef,
        (select coalesce(jsonb_agg(to_jsonb(y) order by y.student_id), '[]')
         from public.student_latest_exam_scores(idler) as y),
        (select coalesce(jsonb_agg(to_jsonb(e) order by e.student_id), '[]')
         from pg_temp.eski_puan(idler) as e));
    end loop;
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
reset role;

select is(
  (select string_agg(kisi || '/' || hedef, ' ' order by kisi, hedef) from sonuc where yeni is distinct from eski),
  null,
  '1: 10 kullanıcı × 5 hedef listesinde yeni gövde eskisiyle aynı satırları döndürüyor');

select is(
  (select string_agg(kisi, ',' order by kisi) from sonuc where hedef = '1' and jsonb_array_length(yeni) > 0),
  '01,03,05,06,08',
  '2: S1''i okutan, kendisi, velisi, yönetici ve görevli görüyor; ötekiler görmüyor');

select is(
  (select (yeni -> 0 ->> 'score') || '/' || (yeni -> 0 ->> 'exam_name') from sonuc where kisi = '06' and hedef = '1'),
  '70.00/P2',
  '3: arşivli denemenin daha yüksek puanı seçilmiyor');

select is(
  (select string_agg(e ->> 'score', ',') from sonuc, jsonb_array_elements(yeni) as e where kisi = '10' and hedef = '1,2,3,9'),
  '42.00',
  '4: başka kurumun yöneticisi yalnız kendi öğrencisini görüyor');

select ok(
  (select prosecdef from pg_proc where oid = 'public.student_latest_exam_scores(uuid[])'::regprocedure)
  and has_function_privilege('authenticated', 'public.student_latest_exam_scores(uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.student_latest_exam_scores(uuid[])', 'execute'),
  '5: security definer; authenticated çağırır, anon çağıramaz');

select * from finish();
rollback;
