-- Deneme gelişimi raporu yetkiyi bir kez sorar (T3b-6, güvenlik taraması 2026-12-16).
--
-- `report_exam_averages` Raporlar ekranının "deneme gelişimi" kartını
-- doldurur. Görünür öğrenci kümesi, kurumun her öğrencisi için
-- `current_user_reads_student` ve `current_user_guards_student` çağrılarak
-- kuruluyordu. Yönetici dalı kısa devre yaptığı için yük ölçümlerinde
-- görünmedi; T3b'den sonra koşan güvenlik taraması büyük kurumda (1.620
-- öğrenci) öğrenci ve veli çağrısının 8 sn sınırında düştüğünü yakaladı.
-- Boşta ölçüm: öğretmen 6,4 sn, öğrenci 7,3 sn, veli 7,6 sn, yönetici 60 ms.
-- Öğretmen için bu, ekranın yük altında hata vermesi demek; öğrenci ve veli
-- için ekranda kullanılmayan bir çağrıyla veritabanını 8 sn meşgul edebilmek.
--
-- Yeni gövde aynı kararı kümelerle bir kez verir (T3b-5 ile aynı eşleme):
--   * `current_user_reads_student(s)`  → s = any(read_student_ids)
--   * `ogrenci.auth_user_id = auth.uid()` → s = any(own_student_ids)
--   * `current_user_guards_student(s)` → s = any(guarded_student_ids)
-- Üyelik, yönetici kurumu, şifre kilidi, sınıf süzgeci ve sınav seçimi
-- aynen korunur.
--
-- Eşdeğerlik: `exam_progress_equivalence.test.sql` eski gövdeyle her
-- kullanıcının gözüyle karşılaştırır.

create or replace function public.report_exam_averages(p_limit integer default 4, p_class_id uuid default null)
returns table (
  exam_id uuid,
  exam_name text,
  exam_date date,
  average_percent numeric,
  result_count bigint,
  average_net numeric,
  is_net boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 26 then
    raise exception 'Rapor aralığı 1 ile 26 sınav arasında olmalı'
      using errcode = '22023';
  end if;

  return query
  with yetki as materialized (
    select
      not public.current_user_must_change_password() as acik,
      public.current_user_member_org_ids() as uye,
      public.current_user_admin_org_ids() as yonetici,
      public.current_user_read_student_ids()
        || public.current_user_own_student_ids()
        || public.current_user_guarded_student_ids() as kisiler
  ),
  gorunur_ogrenci as materialized (
    -- Sınıf süzgeci bu kümeyi yalnız DARALTIR.
    select ogrenci.id
    from yetki
    join public.students as ogrenci
      on ogrenci.organization_id = any (yetki.uye)
    where yetki.acik
      and (
        ogrenci.organization_id = any (yetki.yonetici)
        or ogrenci.id = any (yetki.kisiler)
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
    from yetki
    join public.exams as sinav
      on sinav.organization_id = any (yetki.uye)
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
$$;

comment on function public.report_exam_averages(integer, uuid) is
  'Çağıranın görebildiği sonuçlara göre son p_limit (1..26, varsayılan 4) net deneme ve son p_limit puanlı sınavın ortalaması. Net denemede `average_net` (ortalama net), puanlı sınavda `average_percent` (kendi tavanına göre yüzde) dolu; `is_net` hangisi olduğunu söyler. p_class_id verilirse o sınıfa arşivsiz kayıtlı öğrencilerin sonuçları. Ortalama ÇAĞIRANA GÖRE DEĞİŞİR. Yetki istek başına BİR KEZ, kümelerle çözülür (T3b-6; eşdeğerlik testi exam_progress_equivalence); `security definer`, şifre kilidi içeride.';

revoke all on function public.report_exam_averages(integer, uuid) from public, anon;
grant execute on function public.report_exam_averages(integer, uuid) to authenticated;

-- GERİ ALMA:
--   Eski gövde: 20270115000000_a_duty_shows_all_classes.sql içindeki
--   `create or replace function public.report_exam_averages` tanımı
--   (öğrenci başına yetki yardımcıları) aynen yeniden uygulanır;
--   grant/revoke satırları tekrarlanır.
