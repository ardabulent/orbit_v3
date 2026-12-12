-- Bir denemede sınıfın konu konu başarısı (konu bazlı başarı KB3, 2026-12-12).
--
-- Kurum sahibinin onayladığı tasarım (2026-12-12): öğretmen ve yönetici bir
-- denemede sınıfın konu konu doğru yüzdesini görür; en çok yanlış yapılan
-- konular üstte.
--
-- Fonksiyon çağıranın yetkisiyle çalışır (security invoker), KB2'deki
-- `student_topic_success` gibi: yalnız görebildiği kâğıtlar toplanır.
-- Öğretmen okuttuğu öğrencileri, yönetici herkesi toplar; öğrenci ve veli
-- çağırırsa yalnız kendi kâğıdı toplanır (ekran onlara bu tabloyu
-- göstermez). Sayım kuralları ve kitapçık eşlemesi KB2 ile aynı.
--
-- `target_student_ids` verilirse yalnız o öğrenciler toplanır (kurum ya da
-- şube geneli denemede ekrandaki sınıf süzgeci).
--
-- GERİ ALMA: yalnız fonksiyon eklenir, veri değişmez.
--   drop function public.exam_topic_success(uuid, uuid[]);

create function public.exam_topic_success(
  target_exam_id uuid,
  target_student_ids uuid[] default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with kagit as (
    select kagit.student_id,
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
    join public.exam_sections as bolum
      on bolum.id = kagit.section_id
     and bolum.archived_at is null
    where kagit.exam_id = target_exam_id
      and (target_student_ids is null or kagit.student_id = any (target_student_ids))
  ),
  soru as (
    select kagit.student_id,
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
           min(bolum.position) as position,
           min(soru.topic) as topic,
           count(*)::integer as answers,
           count(*) filter (
             where soru.dogru = '?'
                or (soru.verilen = soru.dogru and soru.verilen not in (' ', '?'))
           )::integer as correct,
           count(*) filter (where soru.dogru <> '?' and soru.verilen = ' ')::integer as blank,
           count(distinct soru.student_id)::integer as students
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
                  'answers', konu.answers,
                  'correct', konu.correct,
                  'wrong', konu.answers - konu.correct - konu.blank,
                  'blank', konu.blank,
                  'students', konu.students
                )
                order by konu.position, konu.subject, konu.topic
              )
       from konu),
      '[]'::jsonb
    ),
    'students_counted',
    (select count(distinct kagit.student_id) from kagit where kagit.ranges is not null),
    'sheets_without_map',
    (select count(*) from kagit where kagit.ranges is null)
  );
$$;

comment on function public.exam_topic_success(uuid, uuid[]) is
  'Denemede konu konu toplam doğru/yanlış/boş (KB3). Invoker: yalnız çağıranın görebildiği kâğıtlar toplanır.';

revoke all on function public.exam_topic_success(uuid, uuid[]) from public, anon;
grant execute on function public.exam_topic_success(uuid, uuid[]) to authenticated;
