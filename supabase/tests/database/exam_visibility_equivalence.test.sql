-- Deneme ortalamaları görünürlüğü istek başına bir kez sorar (T3b-2, göç
-- 20270212000000).
--
-- exam_averages her deneme için current_user_sees_exam çağırıyordu; yeni gövde
-- aynı kuralı kişiye bağlı kümelerle bir kez hesaplar. Eski gövde (20270209000000)
-- pg_temp'te referans olarak kurulur ve her kullanıcının gözüyle karşılaştırılır.
-- Fazla satır = görmemesi gereken denemenin ortalamasını görmek.
--
--   1  17 kullanıcıda, 10 denemede yeni = eski (bütün sütunlar).
--   2  Öğrenci kendi sınıfının ve kurum geneli denemeleri görür, arşivli
--      kaydının sınıfını görmez; velisi aynısını görür; bağı arşivli veli
--      yalnız kurum genelini görür (veli üyeliğiyle).
--   3  Bugünkü vekil yerine geçtiği öğretmenin sınıflarını görür, dünkü vekil
--      görmez; "tüm sınıflar" görevlisi arşivsiz bütün sınıfları görür; şube
--      yöneticisi bütün kurumu görür. Not (bugünkü kural, değişmedi): öğretmen
--      ataması arşivlenmemişse ARŞİVLİ sınıfın denemesi o öğretmene (ve
--      vekiline) görünmeye devam eder (`current_user_teaches_class` atama
--      dalında sınıfın arşivine bakmaz).
--   4  Kilitli öğretmen, üyeliksiz kullanıcı ve başka kurumun öğretmeni A
--      kurumunun hiçbir denemesini görmez; arşivli deneme kimseye görünmez.
--   5  Yeni gövde deneme başına görünürlük sormuyor; yetkiler değişmedi.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

-- Eski gövde (20270209000000), referans.
create function pg_temp.eski_ortalama(target_exam_ids uuid[])
returns table (exam_id uuid, section_id uuid, result_count bigint, average numeric)
language sql stable as $$
  with visible as (
    select sinav.id from public.exams as sinav
    where sinav.id = any(target_exam_ids) and public.current_user_sees_exam(sinav.id)
  ),
  totals as (
    select toplam.exam_id, null::uuid as section_id, toplam.result_count,
           toplam.score_sum / toplam.result_count as average
    from public.exam_score_totals as toplam
    join visible on visible.id = toplam.exam_id
    where toplam.result_count > 0
  ),
  sections as (
    select toplam.exam_id, toplam.section_id, toplam.result_count,
           toplam.net_sum / toplam.result_count as average
    from public.exam_section_net_totals as toplam
    join visible on visible.id = toplam.exam_id
    join public.exam_sections as bolum on bolum.id = toplam.section_id and bolum.archived_at is null
    where toplam.result_count > 0
  )
  select satir.exam_id, satir.section_id, satir.result_count,
         case when satir.result_count >= 3 then round(satir.average, 2) end
  from (select * from totals union all select * from sections) as satir;
$$;

-- Kullanıcılar (c1NN): 01 A1 öğretmeni · 03 A3 rehberi · 05 bugün 01'in
-- vekili · 06 dün 01'in vekiliydi · 07 öğrenci S1 · 08 S1'in velisi
-- 10 bağı arşivli veli (S3) · 11 iki kurumlu (A'da A3 öğretmeni, B'de veli)
-- 12 arşivli öğrenci kaydının hesabı (S4, A1) · 13 üyeliksiz · 14 B öğretmeni
-- 15 A yöneticisi · 16 "tüm sınıflar" görevlisi · 17 kilitli öğretmen (A1)
-- 18 A'nın şube yöneticisi · 19 askıdaki öğretmen (A1) · 20 A'nın velisi, çocuğu yok
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ev-' || n || '@example.test', '', now(), now()
from unnest(array[1, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) as n;

-- Tetikleyiciler (denetim, yayın, tutarlılık) bu fikstürün konusu değil.
set local session_replication_role = replica;

insert into public.organizations (id, name, slug, code) values
  ('c2a00000-0000-0000-0000-000000000000', 'Görünürlük A', 'gorunurluk-a', 8953),
  ('c2b00000-0000-0000-0000-000000000000', 'Görünürlük B', 'gorunurluk-b', 8954);
insert into public.branches (id, organization_id, name, is_default) values
  ('cba10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Merkez', true),
  ('cba20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Şube', false);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('c3010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1010000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1050000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1060000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1070000-0000-0000-0000-000000000000', 'student', 'active'),
  ('c3080000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c3100000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1100000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c3110000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1110000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c4110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', null, 'c1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c3120000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1120000-0000-0000-0000-000000000000', 'student', 'active'),
  ('c4140000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', null, 'c1140000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3150000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1150000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3160000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1160000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3170000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1170000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3180000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'cba20000-0000-0000-0000-000000000000', 'c1180000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3190000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1190000-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('c3200000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', null, 'c1200000-0000-0000-0000-000000000000', 'parent', 'active');

-- Sınıflar: A1 (01, 17 kilitli, 19 askıda), A2, A3 (03 rehber, 11 okutur),
-- A4 arşivli (01 okutur), B1 (14 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id, archived_at) values
  ('c6a10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A1', null, null),
  ('c6a20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A2', null, null),
  ('c6a30000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A3', 'c3030000-0000-0000-0000-000000000000', null),
  ('c6a40000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A4', null, now()),
  ('c6b10000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'B1', null, null);
insert into public.subjects (id, organization_id, name) values
  ('c5a00000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('c5b00000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Fizik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3170000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3190000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c3110000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a40000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c4140000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000');

insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('c2a00000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('c2a00000-0000-0000-0000-000000000000', 'c3010000-0000-0000-0000-000000000000', 'c3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);
insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c3160000-0000-0000-0000-000000000000', 'all_classes', 'c3150000-0000-0000-0000-000000000000');

-- Öğrenciler: S1 (07) A1'de etkin, A2'de arşivli kayıt · S3 (hesapsız) A2'de
-- · S4 (12) A3'te arşivli kayıt · SB (hesapsız) B1'de.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('c8010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'c1070000-0000-0000-0000-000000000000'),
  ('c8030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Üç', null),
  ('c8040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Dört', 'c1120000-0000-0000-0000-000000000000'),
  ('c8050000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);
insert into public.class_enrollments (organization_id, class_id, student_id, archived_at) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', now()),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000', now()),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000', null);
insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('ca080000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'c1080000-0000-0000-0000-000000000000'),
  ('ca100000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli On', 'c1100000-0000-0000-0000-000000000000'),
  ('ca110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'c1110000-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id, archived_at) values
  ('c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca080000-0000-0000-0000-000000000000', null),
  ('c2a00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'ca100000-0000-0000-0000-000000000000', now()),
  ('c2b00000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000', 'ca110000-0000-0000-0000-000000000000', null);

-- Denemeler (ceNN): 01 A1 · 02 A2 · 03 A3 · 04 A geneli · 05 A geneli, şubeye
-- bağlı · 06 A1 arşivli · 07 B1 · 08 B geneli · 09 A4 (arşivli sınıf) · 10 A3,
-- iki bölümlü (biri arşivli). Hepsinde 3 sonuçluk toplam.
insert into public.exams (id, organization_id, class_id, branch_id, name, exam_date, archived_at)
select ('ce' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       case when n in (7, 8) then 'c2b00000-0000-0000-0000-000000000000' else 'c2a00000-0000-0000-0000-000000000000' end::uuid,
       case n when 1 then 'c6a10000-0000-0000-0000-000000000000' when 2 then 'c6a20000-0000-0000-0000-000000000000'
              when 3 then 'c6a30000-0000-0000-0000-000000000000' when 6 then 'c6a10000-0000-0000-0000-000000000000'
              when 7 then 'c6b10000-0000-0000-0000-000000000000' when 9 then 'c6a40000-0000-0000-0000-000000000000'
              when 10 then 'c6a30000-0000-0000-0000-000000000000' end::uuid,
       case when n = 5 then 'cba20000-0000-0000-0000-000000000000'::uuid end,
       'Deneme ' || n, current_date - n, case when n = 6 then now() end
from generate_series(1, 10) as n;
insert into public.exam_score_totals (exam_id, result_count, score_sum)
select id, 3, 210 from public.exams where id::text like 'ce__0000-0000-0000-0000-000000000000';
insert into public.exam_sections (id, organization_id, exam_id, name, question_count, position, archived_at) values
  ('cf010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'ce100000-0000-0000-0000-000000000000', 'Türkçe', 40, 1, null),
  ('cf020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'ce100000-0000-0000-0000-000000000000', 'Fen', 20, 2, now());
insert into public.exam_section_net_totals (section_id, exam_id, result_count, net_sum) values
  ('cf010000-0000-0000-0000-000000000000', 'ce100000-0000-0000-0000-000000000000', 3, 75),
  ('cf020000-0000-0000-0000-000000000000', 'ce100000-0000-0000-0000-000000000000', 3, 30);

reset session_replication_role;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c1%';
update public.profiles set must_change_password = true where id = 'c1170000-0000-0000-0000-000000000000';

-- Kişinin gözüyle yeni ve eski sonuç; görülen denemeler kısa adla.
create function pg_temp.iki_sonuc(kisi uuid, out yeni text[], out eski text[], out gorulen text)
language plpgsql as $$
declare
  hepsi uuid[] := array(select id from public.exams where id::text like 'ce__0000-0000-0000-0000-000000000000');
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(x::text order by x::text) into yeni from public.exam_averages(hepsi) as x;
  select array_agg(x::text order by x::text) into eski from pg_temp.eski_ortalama(hepsi) as x;
  select string_agg(distinct substr(x.exam_id::text, 3, 2), ',' order by substr(x.exam_id::text, 3, 2))
    into gorulen from public.exam_averages(hepsi) as x;
  gorulen := coalesce(gorulen, '');
end $$;

create temp table sonuc as
select substr(u.id::text, 3, 2) as kisi, s.*
from auth.users as u, lateral pg_temp.iki_sonuc(u.id) as s
where u.email like 'ev-%@example.test';

select is(
  (select count(*) from sonuc where yeni is distinct from eski),
  0::bigint,
  '1: 17 kullanıcıda yeni tanım eskisiyle aynı satırları döndürüyor');

select is(
  (select string_agg(kisi || '=' || gorulen, ' ' order by kisi) from sonuc where kisi in ('07', '08', '10', '12', '20')),
  '07=01,04,05 08=01,04,05 10=04,05 12=04,05 20=04,05',
  '2: öğrenci ve velisi kendi sınıfını ve kurum genelini görüyor; arşivli kayıt ve arşivli bağ sınıfı açmıyor');

select is(
  (select string_agg(kisi || '=' || gorulen, ' ' order by kisi) from sonuc where kisi in ('05', '06', '16', '18')),
  '05=01,04,05,09 06=04,05 16=01,02,03,04,05,10 18=01,02,03,04,05,09,10',
  '3: bugünkü vekil, dünkü vekil, "tüm sınıflar" görevlisi ve şube yöneticisi beklenen denemeleri görüyor');

select ok(
  (select bool_and(gorulen = '') from sonuc where kisi in ('13', '17'))
  and (select gorulen = '07,08' from sonuc where kisi = '14')
  and not exists (select 1 from sonuc where gorulen like '%06%'),
  '4: kilitli ve üyeliksiz kimse bir şey görmüyor, B öğretmeni yalnız B''yi; arşivli deneme kimseye görünmüyor');

select ok(
  pg_get_functiondef('public.exam_averages(uuid[])'::regprocedure) !~ 'current_user_sees_exam\('
  and has_function_privilege('authenticated', 'public.exam_averages(uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.exam_averages(uuid[])', 'execute'),
  '5: yeni gövde deneme başına görünürlük sormuyor; authenticated çağırır, anon çağıramaz');

select * from finish();
rollback;
