-- Yoklama sayıları haftalık sayaçtan okunur (T3 sorgu 4, göç 20270225000000).
--
-- Sayaç (`attendance_weekly_counts`) kayıtlardan türetilir; her yazma yolundan
-- sonra kayıtlardan baştan sayılanla aynı olmalı. Üç okuyucunun eski gövdeleri
-- pg_temp'te kurulur ve her kullanıcının gözüyle karşılaştırılır.
--
--   1  İlk doldurma: sayaç = kayıtlardan sayılan.
--   2  Yoklama ekleme, durum düzeltme, öğrenci değiştirme, silme sonrası aynı.
--   3  Oturum arşivleme / geri alma, başka haftaya ve başka sınıfa taşıma sonrası aynı.
--   4  Sıfıra inen satır kalmıyor.
--   5  report_attendance_weeks: 13 kullanıcı × (bütün sınıflar, A1) yeni = eski.
--   6  report_attention_students: 13 kullanıcıda yeni = eski.
--   7  student_attendance_counts: 13 kullanıcıda (3 ve 12 öğrenci) yeni = eski.
--   8  Örnek boş geçmiyor: yönetici, öğretmen, veli, öğrenci haftalık raporda dolu;
--      S1 dikkat listesinde (8b). 8 haftalık pencerenin bir hafta dışında bir kayıt var.
--      8d: iki sınıflı S4'ün ortalaması iki sınıfın birleşiminden (20270226000000:
--      sınıf kümesi başına bir kez hesaplanır).
--   9  Okuma kuralı: öğretmen öbür kurumun, veli başka öğrencinin satırını görmüyor.
--  10  ⛔ anon sayacı okuyamaz; authenticated yazamaz.
--  11  Onarım fonksiyonu sayacı aynı sonuçla yeniden kurar; dışarıdan çağrılamaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

-- Eski gövdeler ----------------------------------------------------------------

create function pg_temp.eski_report_attendance_weeks(p_weeks integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(week_start date, present_count bigint, late_count bigint, absent_count bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Rapor aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  return query
  with eksen as (
    select
      date_trunc('week', public.orbit_today())::date - (gecmis * 7) as hafta
    from generate_series(0, p_weeks - 1) as gecmis
  ),
  sayim as (
    select
      date_trunc('week', oturum.session_date)::date as hafta,
      count(*) filter (where kayit.status = 'present') as present_count,
      count(*) filter (where kayit.status = 'late') as late_count,
      count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
    where oturum.archived_at is null
      and (p_class_id is null or oturum.class_id = p_class_id)
      and oturum.session_date
            >= date_trunc('week', public.orbit_today())::date - (p_weeks - 1) * 7
      and oturum.session_date <= public.orbit_today()
    group by date_trunc('week', oturum.session_date)::date
    having count(*) filter (
      where kayit.status in ('present', 'late', 'absent')
    ) > 0
  )
  select
    eksen.hafta,
    sayim.present_count,
    sayim.late_count,
    sayim.absent_count
  from eksen
  left join sayim on sayim.hafta = eksen.hafta
  order by eksen.hafta;
end;
$function$;

create function pg_temp.eski_report_attention_students(p_weeks integer DEFAULT 4)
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
    select
      k.student_id as ogrenci_id,
      count(*) filter (where k.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where k.status in ('present', 'late')) as geldi
    from public.attendance_records as k
    join public.attendance_sessions as oturum on oturum.id = k.session_id
    join gorunur_sinif on gorunur_sinif.id = oturum.class_id
    where oturum.archived_at is null
      and oturum.session_date >= pencere_basi
      and oturum.session_date <= public.orbit_today()
    group by k.student_id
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
  sinif_ortalamasi as (
    -- Öğrencinin son denemesinde, aynı görünür sınıflardaki öğrencilerin
    -- (kendisi dahil) ortalaması; her öğrenci BİR kez sayılır (iki ortak
    -- sınıf onu çift saymaz). Üçten az sonuçta ortalama yok.
    select
      son_iki.ogrenci_id,
      (
        select case when count(*) >= 3 then round(avg(diger.score), 2) end
        from public.exam_results as diger
        where diger.exam_id = son_iki.son_sinav
          and diger.student_id in (
            select arkadas.ogrenci_id
            from kayitli as kendi
            join kayitli as arkadas on arkadas.sinif_id = kendi.sinif_id
            where kendi.ogrenci_id = son_iki.ogrenci_id
          )
      ) as ortalama
    from son_iki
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

create function pg_temp.eski_student_attendance_counts(target_student_ids uuid[])
 RETURNS TABLE(student_id uuid, present_count bigint, late_count bigint, absent_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yetki as materialized (
    -- Kilitli hesapta satır yok: aşağıdaki bütün birleştirmeler boş döner.
    select
      coalesce((
        select array_agg(uyelik.organization_id)
        from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role = 'admin'
      ), '{}'::uuid[]) as yonetici_kurumlari,
      public.current_user_read_student_ids() as ogrettigi_ogrenciler,
      public.current_user_read_class_ids() as ogrettigi_siniflar,
      public.current_user_own_student_ids() as kendi_kaydi,
      public.current_user_attended_class_ids() as okudugu_siniflar,
      public.current_user_guarded_student_ids() as velisi_oldugu
    where not (select public.current_user_must_change_password())
  ),
  veli_siniflari as materialized (
    select coalesce(array_agg(distinct kayit.class_id), '{}'::uuid[]) as siniflar
    from public.class_enrollments as kayit, yetki
    where kayit.archived_at is null
      and kayit.student_id = any(yetki.velisi_oldugu)
  ),
  -- Önce (öğrenci, sınıf) başına sayılır, sonra süzülür. Ayrıntılı kayıtların
  -- toplamı öğrenci sayısına göre iki yoldan biriyle.
  toplam as materialized (
    -- Birkaç öğrenci (öğrenci/veli ekranı): kayıt başına oturum dizinden
    -- okunur (tek öğrencide 35 → 4,5 ms). Çok öğrenci (yönetici/öğretmen
    -- listesi): oturumlar bir kez taranıp birleştirilir (50 öğrenciden sonra
    -- 2–3 kat hızlı). Koşul satıra bakmaz; seçilmeyen dal hiç çalışmaz.
    select kayit.student_id, oturum.class_id, oturum.organization_id,
           count(*) filter (where kayit.status = 'present') as present_count,
           count(*) filter (where kayit.status = 'late') as late_count,
           count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    cross join lateral (
      select o.class_id, o.organization_id
      from public.attendance_sessions as o
      where o.id = kayit.session_id
        and o.organization_id = kayit.organization_id
        and o.archived_at is null
      offset 0  -- birleştirmeye açılmasın: yol seçimi bu
    ) as oturum
    where coalesce(cardinality(target_student_ids), 0) <= 8
      and kayit.student_id = any(target_student_ids)
    group by kayit.student_id, oturum.class_id, oturum.organization_id
    union all
    select
      kayit.student_id,
      oturum.class_id,
      oturum.organization_id,
      count(*) filter (where kayit.status = 'present') as present_count,
      count(*) filter (where kayit.status = 'late') as late_count,
      count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where coalesce(cardinality(target_student_ids), 0) > 8
      and kayit.student_id = any(target_student_ids)
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id
    -- D1b: geçmiş yılların ayrıntısı aylık özete döndü; sayılar oradan.
    union all
    select
      ozet.student_id,
      ozet.class_id,
      ozet.organization_id,
      sum(ozet.present_count),
      sum(ozet.late_count),
      sum(ozet.absent_count)
    from public.attendance_monthly_summaries as ozet
    where ozet.student_id = any(target_student_ids)
    group by ozet.student_id, ozet.class_id, ozet.organization_id
  )
  select
    toplam.student_id,
    sum(toplam.present_count)::bigint as present_count,
    sum(toplam.late_count)::bigint as late_count,
    sum(toplam.absent_count)::bigint as absent_count
  from toplam, yetki, veli_siniflari
  where toplam.organization_id = any(yetki.yonetici_kurumlari)
     or (toplam.student_id = any(yetki.ogrettigi_ogrenciler)
         and toplam.class_id = any(yetki.ogrettigi_siniflar))
     or (toplam.student_id = any(yetki.kendi_kaydi)
         and toplam.class_id = any(yetki.okudugu_siniflar))
     or (toplam.student_id = any(yetki.velisi_oldugu)
         and toplam.class_id = any(veli_siniflari.siniflar))
  group by toplam.student_id;
$function$;

-- Kayıtlardan baştan sayılan (sayacın tanımı).
create function pg_temp.dogru_sayac() returns text language sql as $$
  select coalesce(string_agg(t::text, '|' order by t::text), '') from (
    select oturum.organization_id, oturum.class_id, kayit.student_id,
           date_trunc('week', oturum.session_date::timestamp)::date,
           count(*) filter (where kayit.status = 'present'),
           count(*) filter (where kayit.status = 'late'),
           count(*) filter (where kayit.status = 'absent'),
           count(*) filter (where kayit.status = 'excused')
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum on oturum.id = kayit.session_id
    where oturum.archived_at is null
    group by 1, 2, 3, 4) as t
$$;
create function pg_temp.sayac() returns text language sql as $$
  select coalesce(string_agg(t::text, '|' order by t::text), '') from (
    select organization_id, class_id, student_id, week_start,
           present_count::bigint, late_count::bigint, absent_count::bigint, excused_count::bigint
    from public.attendance_weekly_counts) as t
$$;

-- Kurgu ---------------------------------------------------------------------
-- Kullanıcılar (c1NN): 01 A yöneticisi · 02 A1 öğretmeni (arşivli A2'de de
-- ataması var) · 03 A3 rehberi · 04 bugün 02'nin vekili · 05 öğrenci S1 ·
-- 06 veli (S1, S2) · 07 bağı arşivli veli (S1) · 08 B velisi (SB) ·
-- 09 B öğretmeni · 10 üyeliksiz · 11 B yöneticisi · 12 dünkü vekil
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sb-' || n || '@example.test', '', now(), now()
from generate_series(1, 12) as n;

insert into public.organizations (id, name, slug, code) values
  ('c2a00000-0000-0000-0000-000000000000', 'Sayım A', 'sayim-a', 8961),
  ('c2b00000-0000-0000-0000-000000000000', 'Sayım B', 'sayim-b', 8962);

insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('c3010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1010000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1020000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1040000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1050000-0000-0000-0000-000000000000', 'student', 'active'),
  ('c3060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1060000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c3070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1070000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c4080000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c4090000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1090000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c4110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1110000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3120000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1120000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('c5a00000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('c5b00000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Fizik');

-- A1 (02 okutur), A2 (02 okutur, sınıf arşivli), A3 (03 rehber), B1 (09 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('c6a10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('c6a20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('c6a30000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A3', 'c3030000-0000-0000-0000-000000000000'),
  ('c6b10000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'B1', null);

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c4090000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000');

insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('c2a00000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c3040000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('c2a00000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c3120000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

-- Öğrenciler: S1 (05'in hesabı), S2, SB.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('c8010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'c1050000-0000-0000-0000-000000000000'),
  ('c8020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', null),
  ('c8030000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);

-- S1: A1, (arşivli sınıf) A2 ve A3'te arşivli kayıt; S2: A3, A1'de arşivli
-- kayıt; SB: B1.
insert into public.class_enrollments (id, organization_id, class_id, student_id) values
  ('c9010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000'),
  ('c9020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000'),
  ('c9030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000'),
  ('c9040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000'),
  ('c9050000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000'),
  ('c9060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000');
update public.class_enrollments set archived_at = now()
where id in ('c9040000-0000-0000-0000-000000000000', 'c9060000-0000-0000-0000-000000000000');

insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('ca060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Altı', 'c1060000-0000-0000-0000-000000000000'),
  ('ca070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Yedi', 'c1070000-0000-0000-0000-000000000000'),
  ('ca080000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'c1080000-0000-0000-0000-000000000000');

insert into public.student_guardians (id, organization_id, student_id, guardian_id) values
  ('cb010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca060000-0000-0000-0000-000000000000'),
  ('cb020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'ca060000-0000-0000-0000-000000000000'),
  ('cb030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca070000-0000-0000-0000-000000000000'),
  ('cb040000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'ca080000-0000-0000-0000-000000000000');
update public.student_guardians set archived_at = now() where id = 'cb030000-0000-0000-0000-000000000000';

-- Ödemeler: P1 S1, P2 S2, P3 SB (B), P4 S1 arşivli plan.
insert into public.payment_plans (id, organization_id, student_id, name, total_amount, archived_at) values
  ('cc010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'P1', 99999, null),
  ('cc020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'P2', 99999, null),
  ('cc030000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'P3', 99999, null),
  ('cc040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'P4', 99999, now());

-- Gün sınırları Türkiye saatiyle: ay başı ve yarının gece yarısı (an).
create temp table sinir as
select date_trunc('month', public.orbit_today()::timestamp) at time zone 'Europe/Istanbul' as ay_basi,
       (public.orbit_today() + 1)::timestamp at time zone 'Europe/Istanbul' as yarin;

insert into public.installments (organization_id, plan_id, sequence_no, due_date, amount, paid_at, archived_at)
select v.kurum, v.plan, v.sira, public.orbit_today() + v.vade, v.tutar, v.odendi, v.arsiv
from sinir, lateral (values
  -- P1: ödenmişler (tutarlar ikinin kuvveti; hangisinin sayıldığı toplamdan okunur)
  ('c2a00000-0000-0000-0000-000000000000'::uuid, 'cc010000-0000-0000-0000-000000000000'::uuid, 1, -40, 1::numeric, sinir.ay_basi - interval '1 second', null::timestamptz),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 2, -30, 2, sinir.ay_basi, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 3, -20, 4, now(), null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 4, -10, 8, sinir.yarin - interval '1 second', null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 5, -5, 16, sinir.yarin, null),
  -- P1: ödenmemişler: bugün, +7, +8, −1 (gecikmiş), −2 arşivli
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 6, 0, 32, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 7, 7, 64, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 8, 8, 128, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 9, -1, 256, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 10, -2, 512, null, now()),
  -- P2: gecikmiş + bugün ödenmiş
  ('c2a00000-0000-0000-0000-000000000000', 'cc020000-0000-0000-0000-000000000000', 1, -3, 1024, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc020000-0000-0000-0000-000000000000', 2, -1, 2048, now(), null),
  -- P3 (B): bugün ödenmiş, yarın vadeli
  ('c2b00000-0000-0000-0000-000000000000', 'cc030000-0000-0000-0000-000000000000', 1, -1, 4096, now(), null),
  ('c2b00000-0000-0000-0000-000000000000', 'cc030000-0000-0000-0000-000000000000', 2, 1, 8192, null, null),
  -- P4 (arşivli plan): gecikmiş
  ('c2a00000-0000-0000-0000-000000000000', 'cc040000-0000-0000-0000-000000000000', 1, -1, 16384, null, null)
) as v(kurum, plan, sira, vade, tutar, odendi, arsiv);

-- Yoklama: A1'de üç oturum (biri arşivli), A2'de bir, A3'te bir, B1'de bir.
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, archived_at) values
  ('cd010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null),
  ('cd020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 2, now()),
  ('cd030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 3, null),
  ('cd040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 4, null),
  ('cd050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null),
  ('cd060000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null);

insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('c2a00000-0000-0000-0000-000000000000', 'cd010000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'present'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd020000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'late'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd030000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'absent'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd030000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'late'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd040000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'present'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd050000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'present'),
  ('c2b00000-0000-0000-0000-000000000000', 'cd060000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'late');

insert into public.attendance_monthly_summaries
  (organization_id, student_id, class_id, subject_id, month, present_count, absent_count)
values ('c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000',
        'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000',
        (date_trunc('month', public.orbit_today()::timestamp) - interval '13 months')::date, 3, 2);


-- Göç kurgudan önce kurulduğu için sayaç tetikleyicilerle doldu; ilk
-- doldurmayı sınamak için sayaç onarım fonksiyonuyla değil, göçteki sorguyla
-- da karşılaştırılır (madde 1 = tetikleyicilerle dolan hâl, madde 11 = onarım).
select is(pg_temp.sayac(), pg_temp.dogru_sayac(), '1: kurgudan sonra sayaç kayıtlardan sayılanla aynı');

-- Yazma yolları: ekle, düzelt, öğrenci değiştir, sil (tek ve çok satırlı deyimler).
insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('c2a00000-0000-0000-0000-000000000000', 'cd050000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'excused'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd010000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'absent');
update public.attendance_records set status = 'late'
where session_id = 'cd010000-0000-0000-0000-000000000000';
update public.attendance_records set student_id = 'c8010000-0000-0000-0000-000000000000'
where session_id = 'cd030000-0000-0000-0000-000000000000' and student_id = 'c8020000-0000-0000-0000-000000000000'
  and not exists (select 1 from public.attendance_records where session_id = 'cd030000-0000-0000-0000-000000000000' and student_id = 'c8010000-0000-0000-0000-000000000000');
delete from public.attendance_records
where session_id = 'cd050000-0000-0000-0000-000000000000' and student_id = 'c8020000-0000-0000-0000-000000000000';
select is(pg_temp.sayac(), pg_temp.dogru_sayac(), '2: ekleme, düzeltme, öğrenci değişimi ve silme sonrası aynı');

-- Oturum: arşivle, geri al, başka haftaya taşı, başka sınıfa taşı (A1 → A3;
-- S1'in A3 kaydı arşivli olduğu için taşıma S2'nin tek kaydı olan oturumla).
update public.attendance_sessions set archived_at = now() where id = 'cd010000-0000-0000-0000-000000000000';
update public.attendance_sessions set archived_at = null where id = 'cd020000-0000-0000-0000-000000000000';
update public.attendance_sessions set session_date = public.orbit_today() - 15 where id = 'cd030000-0000-0000-0000-000000000000';
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date) values
  ('cd0a0000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 9);
insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('c2a00000-0000-0000-0000-000000000000', 'cd0a0000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'present');
update public.class_enrollments set archived_at = null where id = 'c9040000-0000-0000-0000-000000000000';
update public.attendance_sessions set class_id = 'c6a30000-0000-0000-0000-000000000000' where id = 'cd0a0000-0000-0000-0000-000000000000';
update public.class_enrollments set archived_at = now() where id = 'c9040000-0000-0000-0000-000000000000';
select is(pg_temp.sayac(), pg_temp.dogru_sayac(), '3: arşivleme, geri alma, hafta ve sınıf taşıma sonrası aynı');

select is((select count(*) from public.attendance_weekly_counts
           where present_count + late_count + absent_count + excused_count = 0), 0::bigint,
  '4: sıfıra inen sayaç satırı kalmıyor');

-- Dikkat listesi ve pencere sınırı: S1, A1'de beş gün daha gelmedi (devam
-- %80'in altına düşer, listeye girer); 8 haftalık pencerenin bir hafta
-- dışında bir "geldi" daha var (sayılmamalı).
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date)
select ('cf' || lpad(n::text, 6, '0') || '-0000-0000-0000-000000000000')::uuid,
       'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000',
       'c5a00000-0000-0000-0000-000000000000',
       case when n = 0 then date_trunc('week', public.orbit_today()::timestamp)::date - 56
            else public.orbit_today() - 9 - n end
from generate_series(0, 5) as n;
insert into public.attendance_records (organization_id, session_id, student_id, status)
select 'c2a00000-0000-0000-0000-000000000000',
       ('cf' || lpad(n::text, 6, '0') || '-0000-0000-0000-000000000000')::uuid,
       'c8010000-0000-0000-0000-000000000000',
       (case when n = 0 then 'present' else 'absent' end)::public.attendance_status
from generate_series(0, 5) as n;

-- Sınıf ortalaması: S4–S6 A1'de; iki net deneme. S1 son denemede 40 (önceki
-- 60: net düşüşü), A1 ortalaması (40+70+75+80)/4 = 66,25 (ortalama altı). S2
-- A3'te, A1 ortalamasına girmez. S4'ün iki sınıfı ortak (A1, A3): bir kez sayılır.
-- S4 önceki denemede 90 (net düşüşü: listeye düşer); ortalaması A1 ∪ A3'ten:
-- (40+70+75+80+10)/5 = 55 — yalnız A1'den alınsaydı 66,25 olurdu.
insert into public.students (id, organization_id, full_name) values
  ('c8040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Dört'),
  ('c8050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Beş'),
  ('c8060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Altı');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8060000-0000-0000-0000-000000000000');
insert into public.exams (id, organization_id, name, exam_date, net_penalty) values
  ('ca100000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Deneme 1', public.orbit_today() - 20, 4),
  ('ca200000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Deneme 2', public.orbit_today() - 5, 4);
select set_config('orbit.writing_exam_net', 'on', true);
insert into public.exam_results (organization_id, exam_id, student_id, score) values
  ('c2a00000-0000-0000-0000-000000000000', 'ca100000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 60),
  ('c2a00000-0000-0000-0000-000000000000', 'ca100000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000', 90),
  ('c2a00000-0000-0000-0000-000000000000', 'ca200000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 40),
  ('c2a00000-0000-0000-0000-000000000000', 'ca200000-0000-0000-0000-000000000000', 'c8040000-0000-0000-0000-000000000000', 70),
  ('c2a00000-0000-0000-0000-000000000000', 'ca200000-0000-0000-0000-000000000000', 'c8050000-0000-0000-0000-000000000000', 75),
  ('c2a00000-0000-0000-0000-000000000000', 'ca200000-0000-0000-0000-000000000000', 'c8060000-0000-0000-0000-000000000000', 80),
  ('c2a00000-0000-0000-0000-000000000000', 'ca200000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 10);
select set_config('orbit.writing_exam_net', 'off', true);

-- Karşılaştırma ----------------------------------------------------------------
create function pg_temp.metin(sorgu text) returns text language plpgsql as $$
declare sonuc text;
begin
  execute format('select string_agg(t::text, %L order by t::text) from (%s) as t', '|', sorgu) into sonuc;
  return coalesce(sonuc, '');
end $$;

create temp table sonuc (kisi uuid, ad text, yeni text, eski text);
grant all on sonuc to authenticated;

-- report_attendance_weeks çağıranın yetkisiyle çalışır: ikisi de gerçek rolle.
create function pg_temp.karsilastir(kisi uuid) returns void language plpgsql as $$
declare
  kucuk text := 'array[''c8010000-0000-0000-0000-000000000000'', ''c8020000-0000-0000-0000-000000000000'', ''c8030000-0000-0000-0000-000000000000'']::uuid[]';
  buyuk text := kucuk || ' || array(select (''ce'' || lpad(n::text, 6, ''0'') || ''-0000-0000-0000-000000000000'')::uuid from generate_series(1, 9) as n)';
  y1 text; e1 text; y2 text; e2 text; y3 text; e3 text;
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  y1 := pg_temp.metin('select * from public.report_attendance_weeks(8, null)');
  e1 := pg_temp.metin('select * from pg_temp.eski_report_attendance_weeks(8, null)');
  y2 := pg_temp.metin('select * from public.report_attendance_weeks(8, ''c6a10000-0000-0000-0000-000000000000'')');
  e2 := pg_temp.metin('select * from pg_temp.eski_report_attendance_weeks(8, ''c6a10000-0000-0000-0000-000000000000'')');
  reset role;
  insert into sonuc values (kisi, 'haftalik', y1, e1), (kisi, 'haftalik_a1', y2, e2),
    (kisi, 'dikkat', pg_temp.metin('select * from public.report_attention_students(8)'),
                     pg_temp.metin('select * from pg_temp.eski_report_attention_students(8)')),
    (kisi, 'sayim_kucuk', pg_temp.metin('select * from public.student_attendance_counts(' || kucuk || ')'),
                          pg_temp.metin('select * from pg_temp.eski_student_attendance_counts(' || kucuk || ')')),
    (kisi, 'sayim_buyuk', pg_temp.metin('select * from public.student_attendance_counts(' || buyuk || ')'),
                          pg_temp.metin('select * from pg_temp.eski_student_attendance_counts(' || buyuk || ')'));
end $$;

select pg_temp.karsilastir(u.id) from auth.users as u where u.email like 'sb-%@example.test';

select is((select count(*) from sonuc where ad like 'haftalik%' and yeni is distinct from eski), 0::bigint,
  '5: report_attendance_weeks 12 kullanıcı × (bütün sınıflar, A1) eskisiyle aynı');
select is((select count(*) from sonuc where ad = 'dikkat' and yeni is distinct from eski), 0::bigint,
  '6: report_attention_students eskisiyle aynı');
select is((select count(*) from sonuc where ad like 'sayim%' and yeni is distinct from eski), 0::bigint,
  '7: student_attendance_counts (3 ve 12 öğrenci) eskisiyle aynı');

select is(
  (select count(*) from sonuc
   where ad = 'haftalik' and eski ~ '[0-9],[0-9]'
     and kisi in ('c1010000-0000-0000-0000-000000000000', 'c1020000-0000-0000-0000-000000000000',
                  'c1050000-0000-0000-0000-000000000000', 'c1060000-0000-0000-0000-000000000000',
                  'c1110000-0000-0000-0000-000000000000')),
  5::bigint,
  '8a: yönetici, öğretmen, öğrenci, veli ve B yöneticisi haftalık raporda dolu sonuç görüyor');
select is(
  (select count(*) from sonuc
   where ad = 'dikkat' and eski like '%c8010000-0000-0000-0000-000000000000%'
     and kisi in ('c1010000-0000-0000-0000-000000000000', 'c1020000-0000-0000-0000-000000000000')),
  2::bigint,
  '8b: S1 düşük devamla yöneticinin ve öğretmeninin dikkat listesinde');
select is(
  (select yeni from sonuc where ad = 'dikkat' and kisi = 'c1010000-0000-0000-0000-000000000000') ~ 'c8010000[^)]*,40[.0]*,60[.0]*,66\.25,t,f,t,t\)',
  true,
  '8c: S1 için sınıf ortalaması 66,25 (S4 iki ortak sınıfta bir kez); net düşüşü ve ortalama altı');
select is(
  (select yeni from sonuc where ad = 'dikkat' and kisi = 'c1010000-0000-0000-0000-000000000000') ~ 'c8040000[^)]*,70[.0]*,90[.0]*,55\.00,f,f,t,f\)',
  true,
  '8d: iki sınıflı S4 için ortalama iki sınıfın birleşiminden (55,00), kendisi bir kez');

-- 9: satır düzeyi: B öğretmeni A'nın, veli 08 B dışının satırını görmüyor.
do $$ begin perform set_config('request.jwt.claim.sub', 'c1090000-0000-0000-0000-000000000000', true); end $$;
set local role authenticated;
create temp table gorulen_b as
  select organization_id from public.attendance_weekly_counts;
reset role;
do $$ begin perform set_config('request.jwt.claim.sub', 'c1080000-0000-0000-0000-000000000000', true); end $$;
set local role authenticated;
create temp table gorulen_veli as
  select student_id from public.attendance_weekly_counts;
reset role;
select ok(
  not exists (select 1 from gorulen_b where organization_id <> 'c2b00000-0000-0000-0000-000000000000')
  and exists (select 1 from gorulen_b)
  and not exists (select 1 from gorulen_veli where student_id <> 'c8030000-0000-0000-0000-000000000000')
  and exists (select 1 from gorulen_veli),
  '9: öğretmen yalnız kendi kurumunu, veli yalnız kendi öğrencisini görüyor');

select ok(
  not has_table_privilege('anon', 'public.attendance_weekly_counts', 'select')
  and not has_table_privilege('authenticated', 'public.attendance_weekly_counts', 'insert')
  and not has_table_privilege('authenticated', 'public.attendance_weekly_counts', 'update')
  and not has_table_privilege('authenticated', 'public.attendance_weekly_counts', 'delete'),
  '10: ⛔ anon okuyamıyor; authenticated yazamıyor');

select ok(
  public.internal_rebuild_attendance_weekly_counts('c2a00000-0000-0000-0000-000000000000') > 0
  and public.internal_rebuild_attendance_weekly_counts('c2b00000-0000-0000-0000-000000000000') > 0
  and pg_temp.sayac() = pg_temp.dogru_sayac()
  and not has_function_privilege('authenticated', 'public.internal_rebuild_attendance_weekly_counts(uuid)', 'execute'),
  '11: onarım sayacı aynı sonuçla kuruyor; authenticated çağıramıyor');

select * from finish();
rollback;
