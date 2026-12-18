-- T3 sorgu turu 4: yoklama sayıları haftalık sayaçtan okunur.
--
-- Sorun (ops/yuk/sonuc-2026-12-17.md §11.6, §12): raporlar ve listeler
-- yoklamayı her açılışta baştan sayıyordu. 1.620 öğrencili kurumda 8 haftada
-- 210.500 kayıt; haftalık rapor yöneticide ~0,6 sn, öğrenci listesinin devam
-- sayıları ~0,55 sn, dikkat listesi ~1 sn. Maliyet sorgunun yazılışında değil,
-- okunan kayıt sayısında.
--
-- Çözüm: `attendance_weekly_counts` — öğrenci × sınıf × hafta başına geldi /
-- geç / gelmedi / izinli sayısı. Yoklama yazılırken, düzeltilirken, silinirken
-- ve oturum arşivlenirken / tarihi ya da sınıfı değişirken aynı işlem içinde
-- güncellenir (deyim başına bir kez; satır başına değil). Kural okuyucularla
-- aynı: yalnız arşivlenmemiş oturumların kayıtları sayılır; hafta, oturum
-- tarihinin pazartesisi.
--
-- Ölçüm (test sunucusu, 1.620 öğrenci; sonuc-2026-12-17.md §12): haftalık rapor
-- yönetici 471 → 25 ms; öğrenci listesi devam sayıları (1.620) 1.164 → 53 ms; dikkat
-- listesi 1.221 → 580 ms. Merdiven 500 kişide okuma p95 2.303 → 1.267 ms, yazma p95
-- 1.717 → 744 ms; yük 800 yoklama yazdıktan sonra sayaç = kayıtlardan sayılan.
-- İlk doldurma 1,1 milyon kayıtta 6 sn (tek işlemde; bu sürede yoklama yazılamaz).
--
-- Karar: anında güncellenen sayaç, gece yenilenen özet değil (kurum sahibi
-- 2026-12-18 seçimi bıraktı; DECISION_LOG — "Yoklama sayıları haftalık
-- sayaçtan okunur"). Gün içinde alınan yoklama rapora hemen yansır.
--
-- Doğruluk:
-- * Sayaç artı/eksi farkla güncellenir (`on conflict do update`), eşzamanlı iki
--   yazma birbirini ezmez.
-- * Kayıt yazan deyim oturum satırını `for share` kilitler; oturumu arşivleyen
--   ya da taşıyan deyim (`for no key update`) onu bekler, ya da o bunu. Böylece
--   "kayıt eklenirken oturum arşivlendi" yarışında sayaç kaymaz.
-- * Bütün yoklama yabancı anahtarları RESTRICT: zincirleme silme yok, her silme
--   kayıt tetikleyicisinden geçer.
-- * Sayıları sıfıra inen satır silinir. Önce sayaç sonra kayıt silinirse
--   (kurum boşaltma sırası) eksiye inen satır da silinir.
-- * `internal_rebuild_attendance_weekly_counts(kurum)` sayacı kayıtlardan
--   yeniden kurar (onarım; zamanlanmış iş değil).
--
-- Okuyucular: `report_attendance_weeks` (çağıranın yetkisiyle; sayaçta
-- kayıtların ve oturumların okuma kuralının birleşimi var),
-- `report_attention_students`, `student_attendance_counts`. Dikkat listesinin
-- asıl yükü yoklama değil sınıf ortalamasıydı (öğrenci başına alt sorgu);
-- o da tek birleştirmeye çevrildi. Öbür okuyucular
-- (`report_class_comparison`, `tracking_student_metrics`, `admin_overview_trends`,
-- `ai_institution_facts`, `student_progress_facts`) bu göçte değişmedi.
--
-- GERİ ALMA: üç fonksiyonun eski gövdeleri 20270223000000
-- (`student_attendance_counts`) ve canlıdaki tanımlarda (pg_get_functiondef;
-- `ops/yuk/deney/sorgu4/` eski gövdeleri saklar); sonra
-- `drop table public.attendance_weekly_counts cascade;` ve dört tetikleyici
-- fonksiyonu düşürülür. Kayıtlara dokunulmaz.
--
-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. İki `delete from`
-- yalnız yeni türetilmiş sayaç tablosuna yazılır: sıfıra inen sayaç satırını
-- kaldırmak ve onarımda bir kurumun sayaç satırlarını yeniden kurmak. Kaynak
-- yoklama kayıtlarına dokunulmaz.

-- Tablo ------------------------------------------------------------------

create table public.attendance_weekly_counts (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  class_id uuid not null,
  student_id uuid not null,
  week_start date not null,
  present_count integer not null default 0,
  late_count integer not null default 0,
  absent_count integer not null default 0,
  excused_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (class_id, student_id, week_start),
  foreign key (class_id, organization_id)
    references public.classes (id, organization_id) on delete cascade,
  foreign key (student_id, organization_id)
    references public.students (id, organization_id) on delete cascade,
  constraint attendance_weekly_counts_week_is_monday
    check (week_start = date_trunc('week', week_start::timestamp)::date)
);

comment on table public.attendance_weekly_counts is
  'Türetilmiş: öğrenci × sınıf × hafta yoklama sayıları (arşivlenmemiş oturumlar). Tetikleyiciler yazar; elle yazılmaz. Onarım: internal_rebuild_attendance_weekly_counts(kurum).';

create index attendance_weekly_counts_organization_week_idx
  on public.attendance_weekly_counts (organization_id, week_start);
create index attendance_weekly_counts_student_idx
  on public.attendance_weekly_counts (student_id);

alter table public.attendance_weekly_counts enable row level security;

revoke all on public.attendance_weekly_counts from public, anon, authenticated;
grant select on public.attendance_weekly_counts to authenticated;

-- Okuma kuralı = kayıtların kuralı (öğrenciye göre) VE oturumların kuralı
-- (sınıfa göre). Bir sayaç satırının bütün kayıtları aynı öğrenci, aynı kurum
-- ve aynı sınıfın oturumlarıdır; ikisini birden geçen satır, eskiden ikisini
-- birden geçen kayıtların toplamıdır.
create policy attendance_weekly_counts_select
  on public.attendance_weekly_counts
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
      or student_id = any ((select public.current_user_duty_class_student_ids(array['all_classes']))::uuid[])
    )
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or class_id = any ((select public.current_user_visible_class_ids())::uuid[])
      or class_id = any ((select public.current_user_duty_class_ids(array['all_classes']))::uuid[])
    )
  );

create policy attendance_weekly_counts_tenant_prefilter
  on public.attendance_weekly_counts
  as restrictive
  for select to authenticated
  using (
    organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

-- Farkı uygula -------------------------------------------------------------
-- Girdi: anahtar + dört sayı (artı ya da eksi) satırları, jsonb dizi olarak.
-- Geçici tablo kullanılmaz: yoklama başına katalog yazmasın.

create function public.internal_apply_attendance_weekly_delta(fark jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinif uuid[];
  ogrenci uuid[];
  hafta date[];
begin
  if fark is null or jsonb_array_length(fark) = 0 then
    return;
  end if;

  with toplam as (
    select f.organization_id, f.class_id, f.student_id, f.week_start,
           sum(f.present_count) as present_count, sum(f.late_count) as late_count,
           sum(f.absent_count) as absent_count, sum(f.excused_count) as excused_count
    from jsonb_to_recordset(fark) as f(
      organization_id uuid, class_id uuid, student_id uuid, week_start date,
      present_count integer, late_count integer, absent_count integer, excused_count integer)
    group by f.organization_id, f.class_id, f.student_id, f.week_start
    having bool_or(f.present_count <> 0 or f.late_count <> 0
                   or f.absent_count <> 0 or f.excused_count <> 0)
  ),
  yazilan as (
    insert into public.attendance_weekly_counts as sayac
      (organization_id, class_id, student_id, week_start,
       present_count, late_count, absent_count, excused_count)
    select organization_id, class_id, student_id, week_start,
           present_count, late_count, absent_count, excused_count
    from toplam
    order by class_id, student_id, week_start  -- kilit sırası sabit
    on conflict (class_id, student_id, week_start) do update
      set present_count = sayac.present_count + excluded.present_count,
          late_count = sayac.late_count + excluded.late_count,
          absent_count = sayac.absent_count + excluded.absent_count,
          excused_count = sayac.excused_count + excluded.excused_count,
          updated_at = now()
    returning sayac.class_id, sayac.student_id, sayac.week_start,
              sayac.present_count, sayac.late_count, sayac.absent_count, sayac.excused_count
  )
  select array_agg(yazilan.class_id), array_agg(yazilan.student_id), array_agg(yazilan.week_start)
  into sinif, ogrenci, hafta
  from yazilan
  where yazilan.present_count <= 0 and yazilan.late_count <= 0
    and yazilan.absent_count <= 0 and yazilan.excused_count <= 0;

  -- Sıfıra (ya da boşaltma sırasında eksiye) inen satır silinir.
  if sinif is not null then
    delete from public.attendance_weekly_counts as sayac
    using unnest(sinif, ogrenci, hafta) as bos(class_id, student_id, week_start)
    where sayac.class_id = bos.class_id
      and sayac.student_id = bos.student_id
      and sayac.week_start = bos.week_start;
  end if;
end;
$$;

revoke all on function public.internal_apply_attendance_weekly_delta(jsonb) from public, anon, authenticated;

-- Kayıt tetikleyicisi --------------------------------------------------------

create function public.internal_attendance_records_count_weekly()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  eklenen jsonb := '[]';
  cikan jsonb := '[]';
begin
  if tg_op in ('INSERT', 'UPDATE') then
    -- Oturum kilitlenir: aynı anda arşivlenen ya da taşınan oturum ya bu
    -- deyimi bekler ya bu deyim onu; okunan durum her iki yolda da son durum.
    perform 1
    from public.attendance_sessions as oturum
    where oturum.id in (select yeni.session_id from yeni)
    order by oturum.id
    for share;

    select coalesce(jsonb_agg(jsonb_build_object(
             'organization_id', oturum.organization_id, 'class_id', oturum.class_id,
             'student_id', yeni.student_id,
             'week_start', date_trunc('week', oturum.session_date::timestamp)::date,
             'present_count', (yeni.status = 'present')::int,
             'late_count', (yeni.status = 'late')::int,
             'absent_count', (yeni.status = 'absent')::int,
             'excused_count', (yeni.status = 'excused')::int)), '[]')
    into eklenen
    from yeni
    join public.attendance_sessions as oturum on oturum.id = yeni.session_id
    where oturum.archived_at is null;
  end if;

  if tg_op in ('DELETE', 'UPDATE') then
    perform 1
    from public.attendance_sessions as oturum
    where oturum.id in (select eski.session_id from eski)
    order by oturum.id
    for share;

    select coalesce(jsonb_agg(jsonb_build_object(
             'organization_id', oturum.organization_id, 'class_id', oturum.class_id,
             'student_id', eski.student_id,
             'week_start', date_trunc('week', oturum.session_date::timestamp)::date,
             'present_count', -(eski.status = 'present')::int,
             'late_count', -(eski.status = 'late')::int,
             'absent_count', -(eski.status = 'absent')::int,
             'excused_count', -(eski.status = 'excused')::int)), '[]')
    into cikan
    from eski
    join public.attendance_sessions as oturum on oturum.id = eski.session_id
    where oturum.archived_at is null;
  end if;

  perform public.internal_apply_attendance_weekly_delta(eklenen || cikan);
  return null;
end;
$$;

revoke all on function public.internal_attendance_records_count_weekly() from public, anon, authenticated;

-- Oturum tetikleyicisi -------------------------------------------------------
-- Arşivlenen / geri alınan, tarihi ya da sınıfı değişen oturumun bütün
-- kayıtları eski anahtardan düşülür, yeni anahtara eklenir. Oturum ekleme
-- (henüz kaydı yok) ve silme (kaydı varsa RESTRICT engeller) sayaca dokunmaz.

create function public.internal_attendance_sessions_count_weekly()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fark jsonb;
begin
  with degisen as (
    select eski.id,
           eski.organization_id as eski_kurum, eski.class_id as eski_sinif,
           date_trunc('week', eski.session_date::timestamp)::date as eski_hafta,
           eski.archived_at is null as eski_sayilir,
           yeni.organization_id as yeni_kurum, yeni.class_id as yeni_sinif,
           date_trunc('week', yeni.session_date::timestamp)::date as yeni_hafta,
           yeni.archived_at is null as yeni_sayilir
    from eski
    join yeni on yeni.id = eski.id
    where (eski.archived_at is null) is distinct from (yeni.archived_at is null)
       or eski.class_id is distinct from yeni.class_id
       or eski.organization_id is distinct from yeni.organization_id
       or date_trunc('week', eski.session_date::timestamp)
            is distinct from date_trunc('week', yeni.session_date::timestamp)
  ),
  satir as (
    select degisen.eski_kurum as organization_id, degisen.eski_sinif as class_id,
           kayit.student_id, degisen.eski_hafta as week_start, -1 as isaret, kayit.status
    from degisen
    join public.attendance_records as kayit on kayit.session_id = degisen.id
    where degisen.eski_sayilir
    union all
    select degisen.yeni_kurum, degisen.yeni_sinif, kayit.student_id, degisen.yeni_hafta,
           1, kayit.status
    from degisen
    join public.attendance_records as kayit on kayit.session_id = degisen.id
    where degisen.yeni_sayilir
  )
  select jsonb_agg(jsonb_build_object(
           'organization_id', satir.organization_id, 'class_id', satir.class_id,
           'student_id', satir.student_id, 'week_start', satir.week_start,
           'present_count', satir.isaret * (satir.status = 'present')::int,
           'late_count', satir.isaret * (satir.status = 'late')::int,
           'absent_count', satir.isaret * (satir.status = 'absent')::int,
           'excused_count', satir.isaret * (satir.status = 'excused')::int))
  into fark
  from satir;

  perform public.internal_apply_attendance_weekly_delta(fark);
  return null;
end;
$$;

revoke all on function public.internal_attendance_sessions_count_weekly() from public, anon, authenticated;

-- Onarım: sayaç kayıtlardan yeniden kurulur ------------------------------------

create function public.internal_rebuild_attendance_weekly_counts(target_organization_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  yazilan integer;
begin
  -- Yeniden kurulurken kimse yoklama yazmasın (yazan bekler, okuyan okur).
  lock table public.attendance_records, public.attendance_sessions in share mode;

  delete from public.attendance_weekly_counts
  where organization_id = target_organization_id;

  insert into public.attendance_weekly_counts
    (organization_id, class_id, student_id, week_start,
     present_count, late_count, absent_count, excused_count)
  select oturum.organization_id, oturum.class_id, kayit.student_id,
         date_trunc('week', oturum.session_date::timestamp)::date,
         count(*) filter (where kayit.status = 'present'),
         count(*) filter (where kayit.status = 'late'),
         count(*) filter (where kayit.status = 'absent'),
         count(*) filter (where kayit.status = 'excused')
  from public.attendance_records as kayit
  join public.attendance_sessions as oturum on oturum.id = kayit.session_id
  where oturum.archived_at is null
    and oturum.organization_id = target_organization_id
  group by 1, 2, 3, 4;

  get diagnostics yazilan = row_count;
  return yazilan;
end;
$$;

revoke all on function public.internal_rebuild_attendance_weekly_counts(uuid) from public, anon, authenticated;

-- Tetikleyiciler ve ilk doldurma ----------------------------------------------
-- Tek `do` bloğunda, yani tek işlemde: tablolar kilitlenir, tetikleyiciler
-- kurulur, sayaç doldurulur. Kilit bırakılana kadar yoklama yazılamaz (okuma
-- sürer). Blok şart: Supabase CLI göç dosyasını tek işlemde çalıştırmıyor;
-- düz `lock table` işlem dışında hata verir (CI'da görüldü, TECRUBELER §3).

do $$
begin
  lock table public.attendance_records, public.attendance_sessions in share row exclusive mode;

  create trigger attendance_records_count_weekly_insert
    after insert on public.attendance_records
    referencing new table as yeni
    for each statement execute function public.internal_attendance_records_count_weekly();

  create trigger attendance_records_count_weekly_update
    after update on public.attendance_records
    referencing old table as eski new table as yeni
    for each statement execute function public.internal_attendance_records_count_weekly();

  create trigger attendance_records_count_weekly_delete
    after delete on public.attendance_records
    referencing old table as eski
    for each statement execute function public.internal_attendance_records_count_weekly();

  create trigger attendance_sessions_count_weekly_update
    after update on public.attendance_sessions
    referencing old table as eski new table as yeni
    for each statement execute function public.internal_attendance_sessions_count_weekly();

  insert into public.attendance_weekly_counts
    (organization_id, class_id, student_id, week_start,
     present_count, late_count, absent_count, excused_count)
  select oturum.organization_id, oturum.class_id, kayit.student_id,
         date_trunc('week', oturum.session_date::timestamp)::date,
         count(*) filter (where kayit.status = 'present'),
         count(*) filter (where kayit.status = 'late'),
         count(*) filter (where kayit.status = 'absent'),
         count(*) filter (where kayit.status = 'excused')
  from public.attendance_records as kayit
  join public.attendance_sessions as oturum on oturum.id = kayit.session_id
  where oturum.archived_at is null
  group by 1, 2, 3, 4;
end
$$;

-- Okuyucular -----------------------------------------------------------------

create or replace function public.report_attendance_weeks(p_weeks integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid)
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
    -- Haftalık sayaçtan (20270225000000); okuma kuralı sayaçta da aynı.
    select
      sayac.week_start as hafta,
      sum(sayac.present_count)::bigint as present_count,
      sum(sayac.late_count)::bigint as late_count,
      sum(sayac.absent_count)::bigint as absent_count
    from public.attendance_weekly_counts as sayac
    where (p_class_id is null or sayac.class_id = p_class_id)
      and sayac.week_start
            >= date_trunc('week', public.orbit_today())::date - (p_weeks - 1) * 7
      and sayac.week_start <= date_trunc('week', public.orbit_today())::date
    group by sayac.week_start
    having sum(sayac.present_count + sayac.late_count + sayac.absent_count) > 0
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
  arkadas as materialized (
    -- Aynı görünür sınıflardaki öğrenciler (kendisi dahil), çift olmadan.
    select distinct kendi.ogrenci_id, diger.ogrenci_id as arkadas_id
    from kayitli as kendi
    join kayitli as diger on diger.sinif_id = kendi.sinif_id
  ),
  sinif_ortalamasi as (
    -- Öğrencinin son denemesinde, aynı görünür sınıflardaki öğrencilerin
    -- (kendisi dahil) ortalaması; her öğrenci BİR kez sayılır (iki ortak
    -- sınıf onu çift saymaz). Üçten az sonuçta ortalama yok.
    -- 20270225000000: öğrenci başına alt sorgu yerine tek birleştirme
    -- (1.500 öğrencide 1,4 sn → ölçüm sonuc-2026-12-17.md §12).
    select
      son_iki.ogrenci_id,
      case when count(*) >= 3 then round(avg(diger.score), 2) end as ortalama
    from son_iki
    join arkadas on arkadas.ogrenci_id = son_iki.ogrenci_id
    join public.exam_results as diger
      on diger.exam_id = son_iki.son_sinav
     and diger.student_id = arkadas.arkadas_id
    group by son_iki.ogrenci_id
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

create or replace function public.student_attendance_counts(target_student_ids uuid[])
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
  -- Önce (öğrenci, sınıf) başına sayılır, sonra süzülür. Ayrıntılı kayıtlar
  -- haftalık sayaçtan (20270225000000): öğrenci başına kayıt değil hafta okunur.
  toplam as materialized (
    select sayac.student_id, sayac.class_id, sayac.organization_id,
           sum(sayac.present_count) as present_count,
           sum(sayac.late_count) as late_count,
           sum(sayac.absent_count) as absent_count
    from public.attendance_weekly_counts as sayac
    where sayac.student_id = any(target_student_ids)
    group by sayac.student_id, sayac.class_id, sayac.organization_id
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
