-- Deneme ortalamaları hazır toplamdan okunur (T3a-5, göç 20270209000000).
--
-- exam_averages artık sonuç satırlarını baştan toplamıyor; tetikleyicinin
-- tuttuğu sınav ve bölüm toplamlarını okuyor. Anlam değişmemelidir. Bu dosya
-- eski gövdeyi pg_temp'te referans olarak kurar ve her yazım türünden sonra
-- iki sonucu karşılaştırır. Yanlış toplam = öğrenciye yanlış sınıf ortalaması.
--
--   1  İlk yazımdan sonra yeni = eski (tek puanlı, netli, ceza 0, eşik altı,
--      sonuçsuz).
--   2  Güncelleme ve silmeden sonra yeni = eski.
--   3  Ceza 4 → 3 değişince bölüm ortalamaları yeniden hesaplanıyor, yeni = eski.
--   4  Baştan sayım tetikleyicinin tuttuğu toplamla aynı.
--   5  Kurum dışı kullanıcı iki gövdede de hiçbir şey görmüyor.
--   6  Yeni gövde sonuç tablolarını okumuyor.
--   7  ⛔ Toplam tablolarını authenticated okuyamaz; anon fonksiyonu çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(7);

-- Eski gövde (göç 20261205000000), referans.
create function pg_temp.eski_ortalama(target_exam_ids uuid[])
returns table (exam_id uuid, section_id uuid, result_count bigint, average numeric)
language sql stable as $$
  with visible as (
    select sinav.id, sinav.net_penalty
    from public.exams as sinav
    where sinav.id = any(target_exam_ids)
      and public.current_user_sees_exam(sinav.id)
  ),
  totals as (
    select sonuc.exam_id, null::uuid as section_id,
           count(*) as result_count,
           avg(sonuc.score) as average
    from public.exam_results as sonuc
    join visible on visible.id = sonuc.exam_id
    group by sonuc.exam_id
  ),
  sections as (
    select sonuc.exam_id, sonuc.section_id,
           count(*) as result_count,
           avg(public.net_value(sonuc.correct, sonuc.wrong, visible.net_penalty)) as average
    from public.exam_section_results as sonuc
    join visible on visible.id = sonuc.exam_id
    join public.exam_sections as bolum
      on bolum.id = sonuc.section_id and bolum.archived_at is null
    group by sonuc.exam_id, sonuc.section_id
  )
  select satir.exam_id, satir.section_id, satir.result_count,
         case when satir.result_count >= 3 then round(satir.average, 2) end as average
  from (select * from totals union all select * from sections) as satir;
$$;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('ea110000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ort-yonetici@example.test', '', now(), now()),
  ('ea120000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ort-yabanci@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code) values
  ('ea210000-0000-0000-0000-000000000000', 'Ortalama Dershanesi', 'ortalama-dershanesi', 8949),
  ('ea220000-0000-0000-0000-000000000000', 'Yabancı Dershane', 'yabanci-dershane', 8950);

insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('ea210000-0000-0000-0000-000000000000', 'ea110000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('ea220000-0000-0000-0000-000000000000', 'ea120000-0000-0000-0000-000000000000', 'admin', 'active');

insert into public.subjects (id, organization_id, name)
values ('ea510000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000', 'Matematik');

insert into public.students (id, organization_id, full_name)
select ('ea7' || n || '0000-0000-0000-0000-000000000000')::uuid,
       'ea210000-0000-0000-0000-000000000000', 'Öğrenci ' || n
from generate_series(1, 6) as n;

-- E1 tek puanlı · E2 netli (ceza 4, iki bölüm) · E3 netli, ceza 0 ("yanlış
-- götürmez", sıfıra bölme yok), önce iki sonuç (eşik altı) · E4 sonuçsuz.
insert into public.exams (id, organization_id, name, exam_date, max_score, net_penalty) values
  ('ea810000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000', 'Yazılı', current_date, 100, null),
  ('ea820000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000', 'TYT', current_date, null, 4),
  ('ea830000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000', 'AYT', current_date, null, 0),
  ('ea840000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000', 'Boş', current_date, 100, null);

insert into public.exam_sections (id, organization_id, exam_id, subject_id, name, question_count, position) values
  ('ea910000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000',
   'ea820000-0000-0000-0000-000000000000', 'ea510000-0000-0000-0000-000000000000', 'Matematik', 40, 1),
  ('ea920000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000',
   'ea820000-0000-0000-0000-000000000000', null, 'Türkçe', 40, 2),
  ('ea930000-0000-0000-0000-000000000000', 'ea210000-0000-0000-0000-000000000000',
   'ea830000-0000-0000-0000-000000000000', null, 'Fizik', 14, 1);

-- Kesirli puanlar ve yanlışlar: bölmenin yuvarlaması eskisiyle aynı olmalı.
insert into public.exam_results (organization_id, exam_id, student_id, score)
select 'ea210000-0000-0000-0000-000000000000', 'ea810000-0000-0000-0000-000000000000',
       ('ea7' || n || '0000-0000-0000-0000-000000000000')::uuid,
       (array[33.33, 66.67, 12.5, 90, 47.25])[n]
from generate_series(1, 5) as n;

insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
select 'ea210000-0000-0000-0000-000000000000', 'ea820000-0000-0000-0000-000000000000',
       bolum, ('ea7' || n || '0000-0000-0000-0000-000000000000')::uuid,
       (n * 7) % 30, (n * 5) % 9
from generate_series(1, 6) as n,
     unnest(array['ea910000-0000-0000-0000-000000000000', 'ea920000-0000-0000-0000-000000000000']::uuid[]) as bolum;

insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong) values
  ('ea210000-0000-0000-0000-000000000000', 'ea830000-0000-0000-0000-000000000000',
   'ea930000-0000-0000-0000-000000000000', 'ea710000-0000-0000-0000-000000000000', 9, 3),
  ('ea210000-0000-0000-0000-000000000000', 'ea830000-0000-0000-0000-000000000000',
   'ea930000-0000-0000-0000-000000000000', 'ea720000-0000-0000-0000-000000000000', 5, 7);

-- Kişinin gözüyle yeni ve eski sonuç (sıralı metin).
create function pg_temp.iki_sonuc(kisi uuid, out yeni text[], out eski text[])
language plpgsql as $$
declare
  sinavlar uuid[] := array(select id from public.exams where id::text like 'ea8%');
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  select array_agg(concat_ws('/', s.exam_id, s.section_id, s.result_count, s.average)
                   order by concat_ws('/', s.exam_id, s.section_id, s.result_count, s.average))
    into yeni from public.exam_averages(sinavlar) as s;
  select array_agg(concat_ws('/', s.exam_id, s.section_id, s.result_count, s.average)
                   order by concat_ws('/', s.exam_id, s.section_id, s.result_count, s.average))
    into eski from pg_temp.eski_ortalama(sinavlar) as s;
end $$;

create function pg_temp.ayni(kisi uuid) returns boolean
language sql as $$
  select s.yeni is not distinct from s.eski and coalesce(array_length(s.yeni, 1), 0) > 0
  from pg_temp.iki_sonuc(kisi) as s;
$$;

select ok(pg_temp.ayni('ea110000-0000-0000-0000-000000000000'),
  '1: ilk yazımdan sonra yeni tanım eskisiyle aynı (tek puanlı, netli, eşik altı, sonuçsuz)');

-- Güncelleme (çok satırlı), silme, eşik altına inip geri çıkma.
update public.exam_results set score = score + 1.11
where exam_id = 'ea810000-0000-0000-0000-000000000000' and student_id <> 'ea710000-0000-0000-0000-000000000000';
delete from public.exam_results
where exam_id = 'ea810000-0000-0000-0000-000000000000' and student_id = 'ea720000-0000-0000-0000-000000000000';
update public.exam_section_results set correct = correct + 1, wrong = (wrong + 2) % 9
where section_id = 'ea910000-0000-0000-0000-000000000000';
delete from public.exam_section_results
where section_id = 'ea920000-0000-0000-0000-000000000000' and student_id = 'ea730000-0000-0000-0000-000000000000';
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong) values
  ('ea210000-0000-0000-0000-000000000000', 'ea830000-0000-0000-0000-000000000000',
   'ea930000-0000-0000-0000-000000000000', 'ea730000-0000-0000-0000-000000000000', 11, 1);

select ok(pg_temp.ayni('ea110000-0000-0000-0000-000000000000'),
  '2: güncelleme ve silmeden sonra yeni tanım eskisiyle aynı');

update public.exams set net_penalty = 3 where id = 'ea820000-0000-0000-0000-000000000000';

select ok(pg_temp.ayni('ea110000-0000-0000-0000-000000000000'),
  '3: ceza 4 → 3 değişince bölüm ortalamaları yeniden hesaplanıyor');

create temp table tutulan as
select 's' as tur, exam_id::text as anahtar, result_count, score_sum as toplam from public.exam_score_totals
where exam_id::text like 'ea8%'
union all
select 'b', section_id::text, result_count, net_sum from public.exam_section_net_totals
where exam_id::text like 'ea8%';
select public.internal_exam_totals_rebuild();
select is(
  (select count(*) from (
     (select 's' as tur, exam_id::text, result_count, score_sum from public.exam_score_totals
      where exam_id::text like 'ea8%' and result_count > 0
      union all
      select 'b', section_id::text, result_count, net_sum from public.exam_section_net_totals
      where exam_id::text like 'ea8%' and result_count > 0)
     except
     select * from tutulan
   ) as fark)
  + (select count(*) from tutulan where result_count > 0)
  - (select count(*) from public.exam_score_totals where exam_id::text like 'ea8%')
  - (select count(*) from public.exam_section_net_totals where exam_id::text like 'ea8%'),
  0::bigint,
  '4: baştan sayım tetikleyicinin tuttuğu toplamla aynı');

select ok(
  (select s.yeni is null and s.eski is null from pg_temp.iki_sonuc('ea120000-0000-0000-0000-000000000000') as s),
  '5: kurum dışı kullanıcı iki gövdede de hiçbir şey görmüyor');

select ok(
  pg_get_functiondef('public.exam_averages(uuid[])'::regprocedure)
    !~ 'public\.exam_(section_)?results\M',
  '6: yeni gövde sonuç satırlarını okumuyor, yalnız toplamları');

select ok(
  not has_table_privilege('authenticated', 'public.exam_score_totals', 'select')
  and not has_table_privilege('authenticated', 'public.exam_section_net_totals', 'select')
  and not has_function_privilege('anon', 'public.exam_averages(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_exam_totals_rebuild()', 'execute'),
  '7: ⛔ toplam tablolarını authenticated okuyamaz; anon fonksiyonu, kimse baştan sayımı çağıramaz');

select * from finish();
rollback;
