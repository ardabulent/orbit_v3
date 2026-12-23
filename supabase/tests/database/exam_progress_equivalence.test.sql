-- Deneme gelişimi raporu yetkiyi bir kez sorar (T3b-6, göç 20270216000000).
--
-- Eski gövde (20270115000000) pg_temp'te referans olarak kurulur ve her
-- kullanıcının gözüyle yenisiyle karşılaştırılır. Fikstür
-- `latest_exam_scores_equivalence.test.sql`'inkidir (T3b-5); puanlı
-- sınavlara tavan (100) eklendi, çünkü tavansız puanlı sınav rapora girmez:
--
--   01 12-A öğretmeni · 02 12-B öğretmeni · 03 S1 öğrenci · 04 S3 öğrenci
--   05 S1'in velisi · 06 kurum yöneticisi · 07 şifresi beklenen 12-A
--   öğretmeni · 08 "tüm sınıflar" görevlisi · 09 askıdaki veli · 10 başka
--   kurumun yöneticisi. Net denemeler N0/N1 (bölümsüz), puanlı P1/P2 (P3
--   arşivli, S1'in puanı 99), başka kurumda Başka Deneme. Optik denemelerin
--   (Quiz, Deneme 2) toplam satırı yok; rapora girmezler.
--
--   1  10 kullanıcı × 5 parametre (sınır 4/1/26, sınıf yok/12-A/12-B): yeni = eski.
--   2  Rapordan satır alanlar beklenen kişiler.
--   3  Velinin raporu yalnız çocuğunun sonuçlarından; arşivli P3 girmiyor.
--   4  Başka kurumun yöneticisi yalnız kendi sınavını görür.
--   5  Security definer; authenticated çağırır, anon çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

create function pg_temp.eski_ortalama(p_limit integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(exam_id uuid, exam_name text, exam_date date, average_percent numeric, result_count bigint, average_net numeric, is_net boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_limit is null or p_limit < 1 or p_limit > 26 then
    raise exception 'Rapor aralığı 1 ile 26 sınav arasında olmalı'
      using errcode = '22023';
  end if;

  return query
  with uye_kurum as materialized (
    select unnest(public.current_user_member_org_ids()) as org
  ),
  admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_ogrenci as materialized (
    -- Yetki öğrenci başına bir kez (20260924); şifre kilidi (20260925).
    -- Sınıf süzgeci bu kümeyi yalnız DARALTIR.
    select ogrenci.id
    from public.students as ogrenci
    join uye_kurum on uye_kurum.org = ogrenci.organization_id
    where not (select public.current_user_must_change_password())
      and (
        ogrenci.organization_id in (select org from admin_kurum)
        or public.current_user_reads_student(ogrenci.id)
        or ogrenci.auth_user_id = (select auth.uid())
        or public.current_user_guards_student(ogrenci.id)
      )
      and (
        p_class_id is null
        or exists (
          select 1
          from public.class_enrollments as kayit
          where kayit.student_id = ogrenci.id
            and kayit.class_id = p_class_id
            and kayit.archived_at is null
        )
      )
  ),
  aday as materialized (
    -- Net deneme: `net_penalty` dolu. Puanlı sınav: `max_score > 0` (K-04).
    -- Tavanı da cezası da olmayan sınav hiçbir ortalama üretemez, girmez.
    select
      sinav.id, sinav.name, sinav.exam_date, sinav.max_score,
      sinav.net_penalty is not null as netli
    from public.exams as sinav
    join uye_kurum on uye_kurum.org = sinav.organization_id
    where sinav.archived_at is null
      and (sinav.net_penalty is not null or sinav.max_score > 0)
      and exists (
        select 1
        from public.exam_results as sonuc
        join gorunur_ogrenci on gorunur_ogrenci.id = sonuc.student_id
        where sonuc.exam_id = sinav.id
      )
  ),
  son as (
    select sirali.id, sirali.name, sirali.exam_date, sirali.max_score, sirali.netli
    from (
      select
        aday.*,
        row_number() over (
          partition by aday.netli
          order by aday.exam_date desc, aday.id desc
        ) as sira
      from aday
    ) as sirali
    where sirali.sira <= p_limit
  )
  select
    son.id,
    son.name,
    son.exam_date,
    case when not son.netli
      then round(avg(sonuc.score / son.max_score) * 100, 1)
    end,
    count(*),
    case when son.netli then round(avg(sonuc.score), 2) end,
    son.netli
  from son
  join public.exam_results as sonuc on sonuc.exam_id = son.id
  join gorunur_ogrenci on gorunur_ogrenci.id = sonuc.student_id
  group by son.id, son.name, son.exam_date, son.max_score, son.netli
  order by son.exam_date asc, son.id asc;
end;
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
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty, max_score, archived_at) values
  ('ec900000-0000-0000-0000-0000000ec9a1', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P1', public.orbit_today() - 10, null, 100, null),
  ('ec900000-0000-0000-0000-0000000ec9a2', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P2', public.orbit_today() - 5, null, 100, null),
  ('ec900000-0000-0000-0000-0000000ec9a3', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'P3', public.orbit_today(), null, 100, null);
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
insert into public.exams (id, organization_id, name, exam_date, net_penalty, max_score)
values ('ec900000-0000-0000-0000-0000000ec909', 'ec200000-0000-0000-0000-0000000ec202',
        'Başka Deneme', public.orbit_today(), null, 50);
insert into public.exam_results (organization_id, exam_id, student_id, score)
values ('ec200000-0000-0000-0000-0000000ec202', 'ec900000-0000-0000-0000-0000000ec909',
        'ec700000-0000-0000-0000-0000000ec709', 42);

-- Net denemeler: N0 eski, N1 yeni. Net normalde ders ders kaydedilir; bu
-- test yalnız toplamı okur (report_class_and_range ile aynı yol).
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty) values
  ('ec900000-0000-0000-0000-0000000ec9b0', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'N0', public.orbit_today() - 20, 4),
  ('ec900000-0000-0000-0000-0000000ec9b1', 'ec200000-0000-0000-0000-0000000ec201', 'ec600000-0000-0000-0000-0000000ec601', 'N1', public.orbit_today() - 7, 4);
select set_config('orbit.writing_exam_net', 'on', true);
insert into public.exam_results (organization_id, exam_id, student_id, score) values
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9b0', 'ec700000-0000-0000-0000-0000000ec701', 10),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9b1', 'ec700000-0000-0000-0000-0000000ec701', 30),
  ('ec200000-0000-0000-0000-0000000ec201', 'ec900000-0000-0000-0000-0000000ec9b1', 'ec700000-0000-0000-0000-0000000ec703', 20.5);
select set_config('orbit.writing_exam_net', '', true);

create temp table sonuc (kisi text, param text, yeni jsonb, eski jsonb);
grant all on sonuc to authenticated;
do $$
declare
  kisi int;
  p text;
  params text[] := array['4,', '1,', '26,', '4,ec600000-0000-0000-0000-0000000ec601', '4,ec600000-0000-0000-0000-0000000ec602'];
  sinir int;
  sinif uuid;
begin
  for kisi in 1..10 loop
    perform pg_temp.olarak(('ec100000-0000-0000-0000-0000000ec1' || lpad(kisi::text, 2, '0'))::uuid);
    foreach p in array params loop
      sinir := split_part(p, ',', 1)::int;
      sinif := nullif(split_part(p, ',', 2), '')::uuid;
      insert into sonuc values (
        lpad(kisi::text, 2, '0'), p,
        (select coalesce(jsonb_agg(to_jsonb(y) order by y.exam_date, y.exam_id), '[]')
         from public.report_exam_averages(sinir, sinif) as y),
        (select coalesce(jsonb_agg(to_jsonb(e) order by e.exam_date, e.exam_id), '[]')
         from pg_temp.eski_ortalama(sinir, sinif) as e));
    end loop;
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
reset role;

select is(
  (select string_agg(kisi || '/' || param, ' ' order by kisi, param) from sonuc where yeni is distinct from eski),
  null,
  '1: 10 kullanıcı × 5 parametrede yeni gövde eskisiyle aynı satırları döndürüyor');

select is(
  (select string_agg(kisi, ',' order by kisi) from sonuc where param = '4,' and jsonb_array_length(yeni) > 0),
  '01,03,04,05,06,08,10',
  '2: okutan, kendisi, velisi, yönetici, görevli ve başka kurumun yöneticisi satır alıyor; 12-B öğretmeni, şifresi beklenen ve askıdaki veli almıyor');

select is(
  (select string_agg((e ->> 'exam_name') || '=' || coalesce(e ->> 'average_percent', e ->> 'average_net') || '/' || (e ->> 'result_count'), ' ' order by e ->> 'exam_date', e ->> 'exam_name')
   from sonuc, jsonb_array_elements(yeni) as e where kisi = '05' and param = '4,'),
  'N0=10.00/1 P1=80.0/1 N1=30.00/1 P2=70.0/1',
  '3: velinin raporu yalnız S1''in sonuçlarından; arşivli P3 (99) girmiyor');

select is(
  (select string_agg((e ->> 'exam_name') || '=' || (e ->> 'average_percent'), ',') from sonuc, jsonb_array_elements(yeni) as e where kisi = '10' and param = '4,'),
  'Başka Deneme=84.0',
  '4: başka kurumun yöneticisi yalnız kendi sınavını görüyor');

select ok(
  (select prosecdef from pg_proc where oid = 'public.report_exam_averages(integer, uuid)'::regprocedure)
  and has_function_privilege('authenticated', 'public.report_exam_averages(integer, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.report_exam_averages(integer, uuid)', 'execute'),
  '5: security definer; authenticated çağırır, anon çağıramaz');

select * from finish();
rollback;
