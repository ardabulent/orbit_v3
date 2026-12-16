-- Konu başarısı yetkiyi bir kez sorar (T3b-4, yük testi 2026-12-16).
--
-- `student_topic_success` invoker'dı: okuduğu beş tablonun (cevap kâğıdı,
-- anahtar, konu dağılımı, sınav, bölüm, ders) satır kuralları ayrı ayrı ve iç
-- içe işliyordu. Anahtar ile dağılımın kuralı "bu sınavda görünür bir kâğıt
-- var mı" diye kâğıt kuralını yeniden çalıştırıyor; aynı yetki kümeleri bir
-- çağrıda defalarca hesaplanıyordu. Büyük kurumda boşta öğrenci 30 ms,
-- öğretmen 26–49 ms (kuralsız 2,5 ms); 700 kişilik "sınav sonucu" anında
-- ortalama 573 ms ve veritabanı bağlantısını o kadar tutuyor — o anın
-- hatalarının (%37) sebebi bağlantı sırası (PGRST003).
--
-- Yeni gövde security definer; satır kurallarının bu fonksiyon için
-- söylediğini bir kez, açıkça uygular:
--
--   * kâğıt (exam_answer_sheets_select): kâğıdın kurumunun yöneticisi ya da
--     öğrenciyi koruyan / kendisi olan / okutan / "tüm sınıflar" görevlisi.
--   * anahtar ve dağılım: kuralları "yönetici ya da bu sınavda görünür kâğıt
--     var" der; okunan her anahtar ve dağılım görünür bir kâğıdın sınavına
--     ait olduğundan koşul hep doğrudur — ayrıca sorulmaz.
--   * sınav, bölüm, ders: kullanıcının üyesi olduğu kurum.
--   * şifresini değiştirmesi gereken kullanıcı hiçbir şey görmez.
--
-- Hesap (soru → konu, iptal, boş, kitapçık) birebir aynı. Eşdeğerlik:
-- `topic_success_equivalence.test.sql` eski invoker gövdeyle her kullanıcının
-- gözüyle karşılaştırır.

create or replace function public.student_topic_success(target_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select not public.current_user_must_change_password() as acik,
           public.current_user_admin_org_ids() as yonetici,
           public.current_user_member_org_ids() as uye,
           (
             target_student_id = any (public.current_user_guarded_student_ids())
             or target_student_id = any (public.current_user_own_student_ids())
             or target_student_id = any (public.current_user_taught_student_ids())
             or target_student_id = any (
               public.current_user_duty_class_student_ids(array['all_classes']))
           ) as kisi
  ),
  kagit as (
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
    from yetki
    join public.exam_answer_sheets as kagit
      on kagit.student_id = target_student_id
     and (kagit.organization_id = any (yetki.yonetici) or yetki.kisi)
    join public.exam_answer_keys as anahtar
      on anahtar.section_id = kagit.section_id
     and anahtar.booklet = kagit.booklet
    join public.exams as sinav
      on sinav.id = kagit.exam_id
     and sinav.archived_at is null
     and sinav.organization_id = any (yetki.uye)
    join public.exam_sections as bolum
      on bolum.id = kagit.section_id
     and bolum.archived_at is null
     and bolum.organization_id = any (yetki.uye)
    where yetki.acik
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
    cross join yetki
    join public.exam_sections as bolum on bolum.id = soru.section_id
    left join public.subjects as ders
      on ders.id = bolum.subject_id
     and ders.organization_id = any (yetki.uye)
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
  'Öğrencinin konu konu başarısı (KB2). T3b-4: security definer, cevap kâğıdı/sınav/bölüm/ders satır kurallarını bir kez uygular (eşdeğerlik testi topic_success_equivalence).';

revoke all on function public.student_topic_success(uuid) from public, anon;
grant execute on function public.student_topic_success(uuid) to authenticated;

-- GERİ ALMA:
--   Eski invoker gövde: 20270124000000_a_student_sees_success_topic_by_topic.sql
--   içindeki `create ... function public.student_topic_success` tanımı
--   `create or replace` ile yeniden uygulanır (security definer YOK, yani
--   invoker) ve aynı grant/revoke satırları tekrarlanır.
