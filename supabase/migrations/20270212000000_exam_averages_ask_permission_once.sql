-- GERİ ALMA:
--   `public.exam_averages(uuid[])`'yi 20270209000000'deki tanımıyla (create or
--   replace, aynı imza) yeniden kur. Tablo, tetikleyici ve veri değişmez;
--   `current_user_sees_exam` değişmez (başka fonksiyonlar onu kullanmaya devam eder).
--
-- Deneme ortalamaları görünürlüğü istek başına bir kez sorar (T3b-2, 2026-12-16).
--
-- T3a-5 (20270209000000) ortalamayı tutulan toplamlardan okumaya başladı; sekme
-- taramasında (ops/yuk/sonuc-2026-12-15.md, 2026-12-16 düzeltmesi, 50 öğretmen)
-- `exam_averages` öğretmen panelinde yine çağrı başına ~6,7 sn sürdü. Kalan
-- maliyet görünürlük denetimiydi: panel tek istekte kurumun bütün denemelerini
-- sorar ve fonksiyon HER deneme için `current_user_sees_exam` çağırır; o da
-- deneme başına yönetici, üyelik, okutma (vekillik dahil), görev, öğrencilik ve
-- velilik sorgularını baştan çalıştırır.
--
-- Yeni gövde aynı kuralı kişiye bağlı kümelerle bir kez hesaplar:
--   kilit                 current_user_must_change_password
--   yönetici kurumları    current_user_admin_org_ids  (= has_membership(kurum,
--                         null, admin): şube yöneticisi dahil)
--   üye kurumları         current_user_member_org_ids (sınıfsız deneme)
--   okuttuğum sınıflar    current_user_teaching_class_ids (= teaches_class:
--                         atama, rehberlik, bugünkü vekillik)
--                         ∪ current_user_duty_class_ids(all_classes)
--                         (= current_user_reads_class)
--   öğrencisi olduğum     arşivsiz kayıt + hesabı bana bağlı öğrenci
--                         (= current_user_attends_class)
--   velisi olduğum        arşivsiz kayıt + arşivsiz veli bağı + arşivsiz veli
--                         kaydı bana bağlı (= current_user_guards_class)
-- `current_user_sees_exam` değişirse bu gövde de değişmelidir. Eşdeğerlik:
-- supabase/tests/database/exam_visibility_equivalence.test.sql.

create or replace function public.exam_averages(target_exam_ids uuid[])
returns table (exam_id uuid, section_id uuid, result_count bigint, average numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select
      (select public.current_user_must_change_password()) as kilitli,
      (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
      (select public.current_user_member_org_ids()) as uye_kurumlar,
      (select public.current_user_teaching_class_ids())
        || (select public.current_user_duty_class_ids(array['all_classes'])) as okuttugum,
      coalesce(
        (
          select array_agg(kayit.class_id)
          from public.class_enrollments as kayit
          join public.students as ogrenci
            on ogrenci.id = kayit.student_id
          where kayit.archived_at is null
            and ogrenci.auth_user_id = (select auth.uid())
        ),
        '{}'
      ) as ogrencisi,
      coalesce(
        (
          select array_agg(kayit.class_id)
          from public.class_enrollments as kayit
          join public.student_guardians as bag
            on bag.student_id = kayit.student_id
          join public.guardians as veli
            on veli.id = bag.guardian_id
          where kayit.archived_at is null
            and bag.archived_at is null
            and veli.archived_at is null
            and veli.auth_user_id = (select auth.uid())
        ),
        '{}'
      ) as velisi
  ),
  visible as (
    select sinav.id
    from public.exams as sinav
    cross join yetki
    where sinav.id = any (target_exam_ids)
      and sinav.archived_at is null
      and not yetki.kilitli
      and (
        sinav.organization_id = any (yetki.yonetici_kurumlar)
        or (sinav.class_id is null and sinav.organization_id = any (yetki.uye_kurumlar))
        or (
          sinav.class_id is not null
          and (
            sinav.class_id = any (yetki.okuttugum)
            or sinav.class_id = any (yetki.ogrencisi)
            or sinav.class_id = any (yetki.velisi)
          )
        )
      )
  ),
  totals as (
    select toplam.exam_id, null::uuid as section_id,
           toplam.result_count,
           toplam.score_sum / toplam.result_count as average
    from public.exam_score_totals as toplam
    join visible on visible.id = toplam.exam_id
    where toplam.result_count > 0
  ),
  sections as (
    select toplam.exam_id, toplam.section_id,
           toplam.result_count,
           toplam.net_sum / toplam.result_count as average
    from public.exam_section_net_totals as toplam
    join visible on visible.id = toplam.exam_id
    join public.exam_sections as bolum
      on bolum.id = toplam.section_id and bolum.archived_at is null
    where toplam.result_count > 0
  )
  select
    satir.exam_id,
    satir.section_id,
    satir.result_count,
    -- Üç sonuçtan azsa ortalama gösterilmez: kendi puanını bilen, diğerini
    -- hesaplayabilirdi.
    case when satir.result_count >= 3 then round(satir.average, 2) end as average
  from (select * from totals union all select * from sections) as satir;
$$;
