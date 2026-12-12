-- Öğrencinin konu konu başarısı (konu bazlı başarı KB2, 2026-12-12).
--
-- Kurum sahibinin kararları (2026-12-12): konu başarısını sınav sonucunu
-- görenler görür (öğretmen, yönetici, öğrencinin kendisi, velisi); dağılım
-- kitapçık başına, dağılımı girilmemiş kitapçığın kâğıdı hesaba girmez.
--
-- Fonksiyon çağıranın yetkisiyle çalışır (security invoker): kâğıt, anahtar
-- ve dağılım kendi okuma kurallarıyla süzülür, ayrı bir yetki kuralı yoktur.
-- Kimse görmediği bir öğrencinin sonucunu bu yoldan okuyamaz; sonuç boş
-- gelir.
--
-- Sayım kuralları optik okumayla aynı (`opticalDat.scoreSection`):
--   iptal soru (anahtarda `?`) herkese doğru; çift işaret (`?`) yanlış;
--   boşluk boş. Yanlış = soru − doğru − boş.
--
-- Kitapçık: kâğıt kendi kitapçığının dağılımıyla eşlenir. Bölümde tek
-- kitapçık varsa (anahtar en çok bir kitapçıklı) "tek kitapçık" (`''`)
-- dağılımı da kullanılır — dağılım optik aktarımdan önce girilmiş olabilir
-- ve tek kitapçıkta sıra belirsiz değildir.
--
-- GERİ ALMA: yalnız fonksiyon eklenir, veri değişmez.
--   drop function public.student_topic_success(uuid);

create function public.student_topic_success(target_student_id uuid)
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

comment on function public.student_topic_success(uuid) is
  'Öğrencinin konu konu doğru/yanlış/boş sayıları (KB2). Invoker: görünürlük kâğıt, anahtar ve dağılımın kendi okuma kuralı.';

revoke all on function public.student_topic_success(uuid) from public, anon;
grant execute on function public.student_topic_success(uuid) to authenticated;
