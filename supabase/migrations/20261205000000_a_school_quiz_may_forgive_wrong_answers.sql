-- Kurum içi sınavda "yanlış doğruyu götürmez" (ana plan 4.20, 2026-12-02).
--
-- Kurum sahibi: kurum içi çoktan seçmeli sınavda yanlış götürme sınav
-- oluşturulurken seçilir, varsayılan "götürmez". Bugüne kadar net yalnız
-- "2–10 yanlış 1 doğruyu götürür" olabiliyordu.
--
-- `net_penalty = 0` "yanlış götürmez" demektir; NULL yine "tek puanlı sınav".
-- Netli sınavı tanıyan her denetim `is not null` ile yazılmış, 0'ı doğru
-- tanır. Bölme yapan üç fonksiyon ortak `net_value`'ya geçti (sıfıra bölme
-- olmasın, formül tek yerde dursun — K-06):
--   recompute_exam_net · exam_averages · tracking_student_metrics
-- Gövdeler bugünkü tanımdan alındı; değişen yalnız bölme satırı.

alter table public.exams drop constraint exams_net_penalty_check;
alter table public.exams add constraint exams_net_penalty_check
  check (net_penalty is null or net_penalty = 0 or net_penalty between 2 and 10);

create or replace function public.net_value(correct numeric, wrong numeric, penalty smallint)
returns numeric
language sql
immutable
parallel safe
set search_path = ''
as $$
  select correct - case when penalty > 0 then wrong / penalty else 0 end;
$$;

comment on function public.net_value(numeric, numeric, smallint) is
  'Net: doğru − yanlış / ceza. Ceza 0 ise yanlış götürmez (kurum içi sınav, 2026-12-02). NULL ceza tek puanlı sınavdır; çağıran bunu ayrıca eler.';

-- Önce kaldır, sonra ver: saf hesap, ama anon'a açık fonksiyon bırakılmaz.
revoke all on function public.net_value(numeric, numeric, smallint) from public, anon;
grant execute on function public.net_value(numeric, numeric, smallint) to authenticated;

CREATE OR REPLACE FUNCTION public.recompute_exam_net(target_exam_id uuid, target_student_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ceza smallint;
  kurum uuid;
  toplam numeric;
  kayit_var boolean;
begin
  select sinav.net_penalty, sinav.organization_id
  into ceza, kurum
  from public.exams as sinav
  where sinav.id = target_exam_id;

  if ceza is null then
    return;
  end if;

  select
    round(sum(public.net_value(sonuc.correct, sonuc.wrong, ceza)), 2),
    count(*) > 0
  into toplam, kayit_var
  from public.exam_section_results as sonuc
  join public.exam_sections as bolum on bolum.id = sonuc.section_id
  where sonuc.exam_id = target_exam_id
    and sonuc.student_id = target_student_id
    and bolum.archived_at is null;

  -- Bu işlem içinde exam_results'a yazan tek yol budur; koruma tetikleyicisi
  -- bu işareti görünce yazıya izin verir.
  perform set_config('orbit.writing_exam_net', 'on', true);

  -- Öğrencinin hiç etkin bölüm sonucu yoksa yazılacak toplam da yoktur.
  -- Bu durum oluşamaz: sonucu olan bir öğrencinin son etkin bölümü
  -- arşivlenemez (`enforce_section_archive_keeps_totals`). Toplam satırı
  -- hiçbir koşulda silinmez.
  if kayit_var then
    insert into public.exam_results (organization_id, exam_id, student_id, score)
    values (kurum, target_exam_id, target_student_id, toplam)
    on conflict (exam_id, student_id) do update set score = excluded.score
    where public.exam_results.score is distinct from excluded.score;
  end if;

  perform set_config('orbit.writing_exam_net', 'off', true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.exam_averages(target_exam_ids uuid[])
 RETURNS TABLE(exam_id uuid, section_id uuid, result_count bigint, average numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with visible as (
    select sinav.id, sinav.net_penalty
    from public.exams as sinav
    where sinav.id = any(target_exam_ids)
      and public.current_user_sees_exam(sinav.id)
  ),
  totals as (
    select sonuc.exam_id, null::uuid as section_id,
           count(*) as result_count,
           avg(sonuc.score) as average
    from public.exam_results as sonuc
    join visible on visible.id = sonuc.exam_id
    group by sonuc.exam_id
  ),
  sections as (
    select sonuc.exam_id, sonuc.section_id,
           count(*) as result_count,
           avg(public.net_value(sonuc.correct, sonuc.wrong, visible.net_penalty)) as average
    from public.exam_section_results as sonuc
    join visible on visible.id = sonuc.exam_id
    join public.exam_sections as bolum
      on bolum.id = sonuc.section_id and bolum.archived_at is null
    group by sonuc.exam_id, sonuc.section_id
  )
  select
    satir.exam_id,
    satir.section_id,
    satir.result_count,
    -- Üç sonuçtan azsa ortalama gösterilmez: kendi puanını bilen, diğerini
    -- hesaplayabilirdi.
    case when satir.result_count >= 3 then round(satir.average, 2) end as average
  from (select * from totals union all select * from sections) as satir;
$function$;

CREATE OR REPLACE FUNCTION public.tracking_student_metrics(p_weeks integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid, p_student_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(student_id uuid, student_name text, class_names text, lesson_count bigint, present_count bigint, late_count bigint, absent_count bigint, excused_count bigint, absence_streak bigint, exam_expected bigint, exam_missed bigint, last_net numeric, previous_net numeric, net_avg3 numeric, class_avg_last numeric, subject_nets jsonb, homework_expected bigint, homework_submitted bigint, targets jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  bugun date := public.orbit_today();
  pencere_basi date;
  hafta_sonu date;
  uye_kurumlar uuid[];
  tam_yonetici uuid[];
  yonetici uuid[];
  yonetilen_sube uuid[];
  okutulan uuid[];
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 26 then
    raise exception 'Takip aralığı 1 ile 26 hafta arasında olmalı'
      using errcode = '22023';
  end if;

  if public.current_user_must_change_password() then
    return;
  end if;

  pencere_basi := date_trunc('week', bugun)::date - (p_weeks - 1) * 7;
  hafta_sonu := date_trunc('week', bugun)::date + 7;

  uye_kurumlar := public.current_user_member_org_ids();
  tam_yonetici := public.current_user_full_admin_org_ids();
  yonetici := public.current_user_admin_org_ids();
  yonetilen_sube := public.current_user_admin_branch_ids();
  okutulan := public.current_user_teaching_class_ids();

  return query
  with gorunur_sinif as materialized (
    select sinif.id, sinif.name, sinif.organization_id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.organization_id = any (uye_kurumlar)
      and (p_class_id is null or sinif.id = p_class_id)
      and (
        sinif.organization_id = any (tam_yonetici)
        or (sinif.branch_id is null and sinif.organization_id = any (yonetici))
        or sinif.branch_id = any (yonetilen_sube)
        or sinif.id = any (okutulan)
      )
  ),
  kayitli as materialized (
    select kayit.class_id as sinif_id, kayit.student_id as ogrenci_id
    from public.class_enrollments as kayit
    join gorunur_sinif on gorunur_sinif.id = kayit.class_id
    join public.students as o on o.id = kayit.student_id and o.archived_at is null
    where kayit.archived_at is null
      and (p_student_id is null or kayit.student_id = p_student_id)
  ),
  ogrenci as (
    select
      o.id,
      o.full_name,
      string_agg(distinct gorunur_sinif.name, ', ') as siniflar
    from kayitli
    join public.students as o on o.id = kayitli.ogrenci_id
    join gorunur_sinif on gorunur_sinif.id = kayitli.sinif_id
    group by o.id, o.full_name
  ),
  -- Devam -------------------------------------------------------------------
  devam_kayit as materialized (
    select
      k.student_id as ogrenci_id,
      k.status,
      row_number() over (
        partition by k.student_id
        order by oturum.session_date desc,
                 oturum.starts_at desc nulls last,
                 oturum.id desc
      ) as sira
    from public.attendance_sessions as oturum
    join kayitli on kayitli.sinif_id = oturum.class_id
    join public.attendance_records as k
      on k.session_id = oturum.id
     and k.student_id = kayitli.ogrenci_id
    where oturum.archived_at is null
      and oturum.session_date >= pencere_basi
      and oturum.session_date <= bugun
  ),
  devam as (
    select
      d.ogrenci_id,
      count(*) filter (where d.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where d.status = 'present') as geldi,
      count(*) filter (where d.status = 'late') as gec,
      count(*) filter (where d.status = 'absent') as gelmedi,
      count(*) filter (where d.status = 'excused') as izinli
    from devam_kayit as d
    group by d.ogrenci_id
  ),
  seri as (
    -- İzinliler atılıp yeniden sıralanır; ilk "geldi/geç" kaydından önceki
    -- kayıtların hepsi "gelmedi"dir.
    select
      s.ogrenci_id,
      coalesce(
        min(s.yeni_sira) filter (where s.status in ('present', 'late')) - 1,
        count(*)
      ) as uzunluk
    from (
      select
        d.ogrenci_id,
        d.status,
        row_number() over (partition by d.ogrenci_id order by d.sira) as yeni_sira
      from devam_kayit as d
      where d.status <> 'excused'
    ) as s
    group by s.ogrenci_id
  ),
  -- Denemeler ---------------------------------------------------------------
  sinav_penceresi as materialized (
    select sinav.id, sinav.class_id, sinav.exam_date, sinav.net_penalty
    from public.exams as sinav
    where sinav.organization_id in (select distinct organization_id from gorunur_sinif)
      and sinav.archived_at is null
      and sinav.net_penalty is not null
      and sinav.exam_date >= pencere_basi
      and sinav.exam_date <= bugun
  ),
  sonuc as materialized (
    select
      r.student_id as ogrenci_id,
      r.exam_id,
      r.score,
      row_number() over (
        partition by r.student_id
        order by sp.exam_date desc, sp.id desc
      ) as sira
    from public.exam_results as r
    join sinav_penceresi as sp on sp.id = r.exam_id
    where r.student_id in (select distinct ogrenci_id from kayitli)
  ),
  net_ozet as (
    select
      s.ogrenci_id,
      max(s.exam_id::text) filter (where s.sira = 1)::uuid as son_sinav,
      max(s.score) filter (where s.sira = 1) as son,
      max(s.score) filter (where s.sira = 2) as onceki,
      round(avg(s.score) filter (where s.sira <= 3), 2) as ort3
    from sonuc as s
    group by s.ogrenci_id
  ),
  yokluk as materialized (
    select y.student_id as ogrenci_id, y.exam_id
    from public.exam_absences as y
    join sinav_penceresi as sp on sp.id = y.exam_id
    where y.archived_at is null
      and y.student_id in (select distinct ogrenci_id from kayitli)
  ),
  beklenen as (
    select b.ogrenci_id, count(*) as adet
    from (
      select s.ogrenci_id, s.exam_id from sonuc as s
      union
      select y.ogrenci_id, y.exam_id from yokluk as y
      union
      select kayitli.ogrenci_id, sp.id
      from sinav_penceresi as sp
      join kayitli on kayitli.sinif_id = sp.class_id
    ) as b
    group by b.ogrenci_id
  ),
  girmedi as (
    select y.ogrenci_id, count(*) as adet
    from yokluk as y
    group by y.ogrenci_id
  ),
  sinif_sinav as (
    -- Son denemelerin sınıf toplamları: (sınıf, sınav) başına tek satır.
    select kayitli.sinif_id, r.exam_id, sum(r.score) as toplam, count(*) as adet
    from public.exam_results as r
    join kayitli on kayitli.ogrenci_id = r.student_id
    where r.exam_id in (select n.son_sinav from net_ozet as n)
    group by kayitli.sinif_id, r.exam_id
  ),
  sinif_ortalamasi as (
    select
      n.ogrenci_id,
      case when sum(ss.adet) >= 3 then round(sum(ss.toplam) / sum(ss.adet), 2) end as ortalama
    from net_ozet as n
    join kayitli on kayitli.ogrenci_id = n.ogrenci_id
    join sinif_sinav as ss
      on ss.sinif_id = kayitli.sinif_id
     and ss.exam_id = n.son_sinav
    group by n.ogrenci_id
  ),
  -- Ders netleri ------------------------------------------------------------
  ders_sinav as materialized (
    select
      bs.student_id as ogrenci_id,
      bolum.subject_id,
      bs.exam_id,
      sum(public.net_value(bs.correct, bs.wrong, sp.net_penalty)) as net
    from sinav_penceresi as sp
    join public.exam_sections as bolum
      on bolum.exam_id = sp.id
     and bolum.archived_at is null
     and bolum.subject_id is not null
    join public.exam_section_results as bs on bs.section_id = bolum.id
    where bs.student_id in (select distinct ogrenci_id from kayitli)
    group by bs.student_id, bolum.subject_id, bs.exam_id
  ),
  ders_ogrenci as materialized (
    select d.ogrenci_id, d.subject_id, avg(d.net) as ortalama, count(*) as adet
    from ders_sinav as d
    group by d.ogrenci_id, d.subject_id
  ),
  ders_sinif as (
    select kayitli.sinif_id, d.subject_id, sum(d.ortalama) as toplam, count(*) as adet
    from ders_ogrenci as d
    join kayitli on kayitli.ogrenci_id = d.ogrenci_id
    group by kayitli.sinif_id, d.subject_id
  ),
  ders_sinif_ogrenci as (
    select
      kayitli.ogrenci_id,
      ds.subject_id,
      case when sum(ds.adet) >= 3 then round(sum(ds.toplam) / sum(ds.adet), 2) end as ortalama
    from kayitli
    join ders_sinif as ds on ds.sinif_id = kayitli.sinif_id
    group by kayitli.ogrenci_id, ds.subject_id
  ),
  ders_json as (
    select
      d.ogrenci_id,
      jsonb_agg(
        jsonb_build_object(
          'subject_id', d.subject_id,
          'subject_name', ders.name,
          'avg_net', round(d.ortalama, 2),
          'class_avg', dso.ortalama,
          'exam_count', d.adet
        )
        order by ders.name, d.subject_id
      ) as dersler
    from ders_ogrenci as d
    join public.subjects as ders on ders.id = d.subject_id
    left join ders_sinif_ogrenci as dso
      on dso.ogrenci_id = d.ogrenci_id
     and dso.subject_id = d.subject_id
    group by d.ogrenci_id
  ),
  -- Ödev --------------------------------------------------------------------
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
      and gorev.due_date < hafta_sonu
    group by kayitli.ogrenci_id
  ),
  -- Hedef net (4.10b) -------------------------------------------------------
  -- Değeri boş satır "hedef kaldırıldı" demektir ve listeye girmez.
  hedef as (
    select
      h.student_id as ogrenci_id,
      jsonb_agg(
        jsonb_build_object('subject_id', h.subject_id, 'target_net', h.target_net)
        order by h.subject_id nulls first
      ) as hedefler
    from public.student_targets as h
    where h.target_net is not null
      and h.student_id in (select distinct ogrenci_id from kayitli)
    group by h.student_id
  )
  select
    ogrenci.id,
    ogrenci.full_name,
    ogrenci.siniflar,
    coalesce(devam.ders, 0),
    coalesce(devam.geldi, 0),
    coalesce(devam.gec, 0),
    coalesce(devam.gelmedi, 0),
    coalesce(devam.izinli, 0),
    coalesce(seri.uzunluk, 0),
    coalesce(beklenen.adet, 0),
    coalesce(girmedi.adet, 0),
    net_ozet.son,
    net_ozet.onceki,
    net_ozet.ort3,
    sinif_ortalamasi.ortalama,
    coalesce(ders_json.dersler, '[]'::jsonb),
    coalesce(odev.beklenen, 0),
    coalesce(odev.teslim, 0),
    coalesce(hedef.hedefler, '[]'::jsonb)
  from ogrenci
  left join devam on devam.ogrenci_id = ogrenci.id
  left join seri on seri.ogrenci_id = ogrenci.id
  left join net_ozet on net_ozet.ogrenci_id = ogrenci.id
  left join beklenen on beklenen.ogrenci_id = ogrenci.id
  left join girmedi on girmedi.ogrenci_id = ogrenci.id
  left join sinif_ortalamasi on sinif_ortalamasi.ogrenci_id = ogrenci.id
  left join ders_json on ders_json.ogrenci_id = ogrenci.id
  left join odev on odev.ogrenci_id = ogrenci.id
  left join hedef on hedef.ogrenci_id = ogrenci.id
  order by ogrenci.full_name, ogrenci.id;
end;
$function$;
