-- Dikkat listesinin sınıf ortalaması sınıf kümesi başına bir kez hesaplanır
-- (T3 sorgu turu 6, 2026-12-19).
--
-- Sorun: report_attention_students ısınmış hâlde ~210 ms; bunun ~160 ms'si
-- sınıf ortalamasında. Her öğrenci için "aynı görünür sınıflardaki
-- öğrenciler" listesi kuruluyor (1.500 öğrencide 37.500 çift) ve her çift
-- için son denemenin sonucu aranıyordu.
--
-- Çözüm: aynı sınıf kümesine kayıtlı öğrencilerin arkadaş listesi de aynıdır.
-- Ortalama (küme, son deneme) başına bir kez hesaplanır, öğrenciye kümesinden
-- dağıtılır. Anlam değişmez: birleşim aynı, her öğrenci bir kez, üçten az
-- sonuçta ortalama yok. Eşdeğerlik: attendance_weekly_counts testi 6 (13
-- kullanıcıda eski gövdeyle aynı).
--
-- Fonksiyonun geri kalanı 20270225000000'deki tanımla birebir aynıdır.
--
-- GERİ ALMA: 20270225000000_attendance_is_counted_once_a_week.sql içindeki
-- report_attention_students tanımını yeniden çalıştırmak yeterli.

create or replace function public.report_attention_students(p_weeks integer DEFAULT 4)
 RETURNS TABLE(student_id uuid, student_name text, class_names text, lesson_count bigint, attended_count bigint, homework_expected bigint, homework_submitted bigint, last_net numeric, previous_net numeric, class_average numeric, low_attendance boolean, low_homework boolean, net_drop boolean, below_average boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  pencere_basi date;
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Rapor aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  pencere_basi :=
    date_trunc('week', public.orbit_today())::date - (p_weeks - 1) * 7;

  return query
  with uye_kurum as materialized (
    select unnest(public.current_user_member_org_ids()) as org
  ),
  admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_sinif as materialized (
    select sinif.id, sinif.name
    from public.classes as sinif
    join uye_kurum on uye_kurum.org = sinif.organization_id
    where sinif.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        sinif.organization_id in (select org from admin_kurum)
        or public.current_user_reads_class(sinif.id)
      )
  ),
  kayitli as materialized (
    select kayit.class_id as sinif_id, kayit.student_id as ogrenci_id
    from public.class_enrollments as kayit
    join gorunur_sinif on gorunur_sinif.id = kayit.class_id
    where kayit.archived_at is null
  ),
  ogrenci as (
    select
      o.id,
      o.full_name,
      string_agg(distinct gorunur_sinif.name, ', ') as siniflar
    from public.students as o
    join kayitli on kayitli.ogrenci_id = o.id
    join gorunur_sinif on gorunur_sinif.id = kayitli.sinif_id
    where o.archived_at is null
    group by o.id, o.full_name
  ),
  devam as (
    -- Haftalık sayaçtan (20270225000000).
    select
      sayac.student_id as ogrenci_id,
      sum(sayac.present_count + sayac.late_count + sayac.absent_count)::bigint as ders,
      sum(sayac.present_count + sayac.late_count)::bigint as geldi
    from public.attendance_weekly_counts as sayac
    join gorunur_sinif on gorunur_sinif.id = sayac.class_id
    where sayac.week_start >= pencere_basi
      and sayac.week_start <= date_trunc('week', public.orbit_today())::date
    group by sayac.student_id
  ),
  odev as (
    select
      kayitli.ogrenci_id,
      count(*) as beklenen,
      count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join kayitli on kayitli.sinif_id = gorev.class_id
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = kayitli.ogrenci_id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date
            < date_trunc('week', public.orbit_today())::date + 7
    group by kayitli.ogrenci_id
  ),
  net_sonuc as (
    select
      sonuc.student_id as ogrenci_id,
      sonuc.exam_id,
      sonuc.score,
      row_number() over (
        partition by sonuc.student_id
        order by sinav.exam_date desc, sinav.id desc
      ) as sira
    from public.exam_results as sonuc
    join public.exams as sinav on sinav.id = sonuc.exam_id
    where sonuc.student_id in (select ogrenci_id from kayitli)
      and sinav.archived_at is null
      and sinav.net_penalty is not null
      and sinav.exam_date >= pencere_basi
      and sinav.exam_date <= public.orbit_today()
  ),
  son_iki as (
    select
      net_sonuc.ogrenci_id,
      max(net_sonuc.exam_id::text) filter (where net_sonuc.sira = 1)::uuid as son_sinav,
      max(net_sonuc.score) filter (where net_sonuc.sira = 1) as son,
      max(net_sonuc.score) filter (where net_sonuc.sira = 2) as onceki
    from net_sonuc
    where net_sonuc.sira <= 2
    group by net_sonuc.ogrenci_id
  ),
  kume as materialized (
    -- Öğrencinin görünür sınıf kümesi. Aynı kümedeki öğrencilerin "aynı
    -- görünür sınıflardaki öğrenciler" listesi de aynıdır (20270226000000).
    select kayitli.ogrenci_id, array_agg(kayitli.sinif_id order by kayitli.sinif_id) as siniflar
    from kayitli
    group by kayitli.ogrenci_id
  ),
  kume_uye as materialized (
    -- Her farklı kümenin üyeleri (kümedeki sınıfların birleşimi), çift olmadan.
    select distinct k.siniflar, diger.ogrenci_id as arkadas_id
    from (select distinct kume.siniflar from kume) as k
    cross join lateral unnest(k.siniflar) as s(sinif_id)
    join kayitli as diger on diger.sinif_id = s.sinif_id
  ),
  kume_ortalamasi as (
    -- Küme × son deneme başına BİR kez: öğrenci başına değil.
    select
      ks.siniflar,
      ks.son_sinav,
      count(*) as sonuc_sayisi,
      round(avg(diger.score), 2) as ortalama
    from (
      select distinct kume.siniflar, son_iki.son_sinav
      from son_iki
      join kume on kume.ogrenci_id = son_iki.ogrenci_id
      where son_iki.son_sinav is not null
    ) as ks
    join kume_uye on kume_uye.siniflar = ks.siniflar
    join public.exam_results as diger
      on diger.exam_id = ks.son_sinav
     and diger.student_id = kume_uye.arkadas_id
    group by ks.siniflar, ks.son_sinav
  ),
  sinif_ortalamasi as (
    -- Öğrencinin son denemesinde, aynı görünür sınıflardaki öğrencilerin
    -- (kendisi dahil) ortalaması; her öğrenci BİR kez sayılır (iki ortak
    -- sınıf onu çift saymaz). Üçten az sonuçta ortalama yok.
    -- 20270226000000: aynı sınıf kümesindeki öğrenciler için bir kez
    -- hesaplanır (1.500 öğrencide 37.500 öğrenci-arkadaş çifti yerine
    -- 60 küme; ölçüm sonuc-2026-12-17.md §14).
    select
      son_iki.ogrenci_id,
      case when kume_ortalamasi.sonuc_sayisi >= 3 then kume_ortalamasi.ortalama end as ortalama
    from son_iki
    join kume on kume.ogrenci_id = son_iki.ogrenci_id
    join kume_ortalamasi
      on kume_ortalamasi.siniflar = kume.siniflar
     and kume_ortalamasi.son_sinav = son_iki.son_sinav
  ),
  bayrak as (
    select
      ogrenci.id,
      ogrenci.full_name,
      ogrenci.siniflar,
      devam.ders,
      devam.geldi,
      odev.beklenen,
      odev.teslim,
      son_iki.son,
      son_iki.onceki,
      sinif_ortalamasi.ortalama,
      coalesce(devam.ders >= 5
        and round(devam.geldi * 100.0 / devam.ders) < 80, false) as dusuk_devam,
      coalesce(odev.beklenen >= 3
        and round(odev.teslim * 100.0 / odev.beklenen) < 60, false) as dusuk_odev,
      coalesce(son_iki.onceki - son_iki.son >= 5, false) as net_dususu,
      coalesce(sinif_ortalamasi.ortalama - son_iki.son >= 10, false) as ortalama_alti
    from ogrenci
    left join devam on devam.ogrenci_id = ogrenci.id
    left join odev on odev.ogrenci_id = ogrenci.id
    left join son_iki on son_iki.ogrenci_id = ogrenci.id
    left join sinif_ortalamasi on sinif_ortalamasi.ogrenci_id = ogrenci.id
  )
  select
    bayrak.id,
    bayrak.full_name,
    bayrak.siniflar,
    bayrak.ders,
    bayrak.geldi,
    bayrak.beklenen,
    bayrak.teslim,
    bayrak.son,
    bayrak.onceki,
    bayrak.ortalama,
    bayrak.dusuk_devam,
    bayrak.dusuk_odev,
    bayrak.net_dususu,
    bayrak.ortalama_alti
  from bayrak
  where bayrak.dusuk_devam or bayrak.dusuk_odev
     or bayrak.net_dususu or bayrak.ortalama_alti
  order by
    (bayrak.dusuk_devam::int + bayrak.dusuk_odev::int
      + bayrak.net_dususu::int + bayrak.ortalama_alti::int) desc,
    bayrak.full_name,
    bayrak.id;
end;
$function$;
