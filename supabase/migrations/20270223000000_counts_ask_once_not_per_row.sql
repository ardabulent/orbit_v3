-- T3 sorgu turu 2: sayımlar yetkiyi ve "bugün"ü bir kez sorar, satır başına değil.
--
-- Bulgu (ops/yuk/sonuc-2026-12-17.md §10): 1a'dan sonra en pahalı RPC'lerde
-- süre planlamada değil, satır başına tekrarlanan küçük çağrılardaydı:
--
--   payment_overview_counts       9.720 taksitin her birinde orbit_today() ve
--                                 orbit_local_date(), 1.620 planın her birinde
--                                 current_user_guards_student().
--   current_user_taught_student_ids
--                                 kurumdaki ~3.000 kayıt satırının her birinde
--                                 current_user_teaches_class().
--   current_user_attended_class_ids
--                                 her sınıfta current_user_attends_class().
--   student_attendance_counts     tek öğrencinin 700 kaydı için 49.334 oturumun
--                                 hepsini taramak (fonksiyon kaç öğrenci
--                                 sorulacağını bilmeden "çok" varsayıyordu).
--
-- Değişen: aynı kurallar kümeyle bir kez hesaplanır. Anlam aynıdır:
--   - "bugün" ve ay başı bir kez; orbit_local_date(an) >= gün ⇔ an >= o günün
--     Türkiye'deki gece yarısı (tarih dönüşümü sırayı korur).
--   - velinin öğrencileri current_user_guarded_student_ids() (aynı koşullar).
--   - okuttuğum sınıflar current_user_teaching_class_ids() (teaches_class'ın
--     aynı üç dalı: ders ataması, rehberlik, bugünkü vekillik; kapsam kurumları).
--   - yoklama: 8 öğrenciye kadar kayıt başına oturum dizinden okunur; fazlasında
--     bugünkü birleştirme aynen kalır.
--
-- Ölçüm (test sunucusu, 1.620 öğrenci, boş makine, 10 çağrı ortalaması):
--   payment_overview_counts   yönetici 571 → 12,7 ms; veli 79 → 5,7 ms
--   taught_student_ids        13 → 0,5–1 ms (dört rol)
--   attended_class_ids        2,5 → 0,2 ms
--   student_attendance_counts öğrenci/veli 61 → 12,6 ms; 150'lik ve 1.620'lik
--                             listede değişmedi (−%11 … −%2)
-- Yükte (tur L, merdiven): okuma p95 300 kişide 2.085 → 427 ms, 500 kişide
-- 5.460 → 2.469 ms; dirsek 100/300'den 300/500'e taşındı.
-- Sonuç eşdeğerliği (sunucu): ödeme 31, küme yardımcıları 61'er, yoklama 34
-- karşılaştırma, fark 0; pgTAP
-- counts_ask_once_equivalence.test.sql eski gövdeleri pg_temp'te kurup karşılaştırır.
--
-- GERİ ALMA: tablo ve veri değişmez. Eski gövdeler:
--   payment_overview_counts         20260925000000_the_password_lock_must_hold_inside_definer_too.sql
--   student_attendance_counts       20270204000000_last_years_attendance_becomes_a_monthly_summary.sql
--   current_user_taught_student_ids 20270222000000_permission_helpers_keep_their_plans.sql
--   current_user_attended_class_ids 20270222000000_permission_helpers_keep_their_plans.sql
-- Yetkiler create or replace ile korunur.

create or replace function public.current_user_taught_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_teaches_student`: etkin kayıt, arşivlenmemiş sınıf ve
  -- okuttuğum sınıflar kümesi (`current_user_teaching_class_ids`, kapsam
  -- kurumları dahil; `current_user_teaches_class` ile aynı üç dal).
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  join public.classes as sinif on sinif.id = kayit.class_id
  where kayit.archived_at is null
    and sinif.archived_at is null
    and sinif.id = any ((select public.current_user_teaching_class_ids())::uuid[])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_attended_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_attends_class`: hesabı bana bağlı öğrenci kaydının etkin
  -- olduğu sınıflar (sınıfın arşivi sorulmaz; eskisi de sormuyordu).
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (
      select kayit.class_id
      from public.class_enrollments as kayit
      join public.students as ogrenci on ogrenci.id = kayit.student_id
      where kayit.archived_at is null
        and ogrenci.auth_user_id = (select auth.uid())
    )
) as q limit 1);
end;
$fn$;

create or replace function public.payment_overview_counts()
returns table (collected_this_month numeric, upcoming_count bigint, overdue_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  veli_ogrenci as materialized (
    select unnest(public.current_user_guarded_student_ids()) as ogrenci
  ),
  -- orbit_local_date(an) >= gün  ⇔  an >= o günün Türkiye'deki gece yarısı.
  sinir as materialized (
    select g.bugun,
           date_trunc('month', g.bugun::timestamp) at time zone 'Europe/Istanbul' as ay_basi_an,
           (g.bugun + 1)::timestamp at time zone 'Europe/Istanbul' as yarin_an
    from (select public.orbit_today() as bugun) as g
  ),
  gorunur_plan as materialized (
    select plan.id
    from public.payment_plans as plan
    where plan.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        plan.organization_id in (select org from admin_kurum)
        or plan.student_id in (select ogrenci from veli_ogrenci)
      )
  )
  select
    coalesce(
      sum(taksit.amount) filter (
        where taksit.paid_at >= sinir.ay_basi_an
          and taksit.paid_at < sinir.yarin_an
      ),
      0
    ) as collected_this_month,
    count(*) filter (
      where taksit.paid_at is null
        and taksit.due_date >= sinir.bugun
        and taksit.due_date <= sinir.bugun + 7
    ) as upcoming_count,
    count(*) filter (
      where taksit.paid_at is null
        and taksit.due_date < sinir.bugun
    ) as overdue_count
  from public.installments as taksit
  join gorunur_plan on gorunur_plan.id = taksit.plan_id
  cross join sinir
  where taksit.archived_at is null
  having count(*) > 0;
$$;

create or replace function public.student_attendance_counts(target_student_ids uuid[])
returns table (student_id uuid, present_count bigint, late_count bigint, absent_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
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
$$;
