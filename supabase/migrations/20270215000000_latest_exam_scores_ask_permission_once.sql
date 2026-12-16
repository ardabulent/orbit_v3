-- Son deneme puanları yetkiyi bir kez sorar (T3b-5, yük testi 2026-12-16).
--
-- `student_latest_exam_scores` öğrenci listesinin "son puan" sütununu
-- doldurur; liste bütün öğrenci kimliklerini tek çağrıda verir. Görünürlük
-- (öğrenci, kurum) çifti başına `current_user_reads_student`,
-- `current_user_owns_student_record`, `current_user_guards_student` ve iki
-- `current_user_has_membership` çağrısıyla soruluyordu. Büyük kurumda
-- (1.620 öğrenci) öğretmen için 5,9 sn — 8 sn sınırına yakın; yönetici
-- 225 ms (yönetici dalı kısa devre yapıyor).
--
-- Yeni gövde aynı kararı kümelerle bir kez verir:
--   * `current_user_has_membership(org)`            → org = any(member_org_ids)
--   * `current_user_has_membership(org,null,admin)` → org = any(admin_org_ids)
--   * `current_user_reads_student(s)`               → s = any(read_student_ids)
--   * `current_user_owns_student_record(s)`         → s = any(own_student_ids)
--   * `current_user_guards_student(s)`              → s = any(guarded_student_ids)
-- Küme yardımcılarının her biri tekil karşılığının yorumunda adı geçen,
-- aynı koşulları taşıyan sürümüdür (T3a-1..4 ile aynı kalıp). Görünmeyen
-- öğrencinin sonuçları artık hiç toplanmaz (eski gövde önce hepsini
-- topluyor, sonra eliyordu). Seçim (en yeni aktif sınav) aynı.
--
-- Eşdeğerlik: `latest_exam_scores_equivalence.test.sql` eski gövdeyle her
-- kullanıcının gözüyle karşılaştırır.

create or replace function public.student_latest_exam_scores(target_student_ids uuid[])
returns table (
  student_id uuid,
  score numeric,
  exam_id uuid,
  exam_name text,
  exam_date date,
  max_score numeric,
  net_penalty smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select not public.current_user_must_change_password() as acik,
           public.current_user_member_org_ids() as uye,
           public.current_user_admin_org_ids() as yonetici,
           public.current_user_read_student_ids()
             || public.current_user_own_student_ids()
             || public.current_user_guarded_student_ids() as kisiler
  )
  select distinct on (sonuc.student_id)
    sonuc.student_id,
    sonuc.score,
    sinav.id as exam_id,
    sinav.name as exam_name,
    sinav.exam_date,
    sinav.max_score,
    sinav.net_penalty
  from yetki
  join public.exam_results as sonuc
    on sonuc.student_id = any (target_student_ids)
  join public.exams as sinav
    on sinav.id = sonuc.exam_id
   and sinav.organization_id = sonuc.organization_id
  where yetki.acik
    and sinav.archived_at is null
    and sinav.organization_id = any (yetki.uye)
    and (
      sinav.organization_id = any (yetki.yonetici)
      or sonuc.student_id = any (yetki.kisiler)
    )
  order by sonuc.student_id, sinav.exam_date desc, sinav.id desc;
$$;

comment on function public.student_latest_exam_scores(uuid[]) is
  'Öğrenci başına en yeni aktif sınav puanı. T3b-5: görünürlük kümelerle bir kez sorulur (eşdeğerlik testi latest_exam_scores_equivalence).';

revoke all on function public.student_latest_exam_scores(uuid[]) from public, anon;
grant execute on function public.student_latest_exam_scores(uuid[]) to authenticated;

-- GERİ ALMA:
--   Eski gövde: 20270115000000_a_duty_shows_all_classes.sql içindeki
--   `create or replace function public.student_latest_exam_scores` tanımı
--   (satır başına yetki yardımcıları) aynen yeniden uygulanır; grant/revoke
--   satırları tekrarlanır.
