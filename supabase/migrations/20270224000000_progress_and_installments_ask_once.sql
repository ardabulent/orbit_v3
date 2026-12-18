-- T3 sorgu turu 3: gelişim özeti ve taksit okuma kuralı aynı işi her satırda
-- yeniden yapmıyor.
--
-- 1. `student_progress_facts` (Genel Bakış'taki gelişim kartı, yükte 6.336
--    çağrı) dört haftalık yoklamayı oturumlarla birleştirerek okuyordu.
--    Fonksiyonun saklı (genel) planı "çok öğrenci" varsayıyor ve kurumun dört
--    haftalık bütün oturumlarını tarıyordu. Artık öğrencinin kayıtları dizinden,
--    her kaydın oturumu dizinden okunur (`student_attendance_counts`'un küçük
--    dalıyla aynı kalıp, göç 20270223000000). Kurallar aynen: arşivlenmiş
--    oturum sayılmaz, pencere aynı.
-- 2. `installments_select_authorized`: yönetici için görünür planlar dizisi
--    kurumun bütün planlarıydı (1.620 öğrencide ~1.600 öğe) ve her taksit bu
--    dev dizide aranıyordu. Kural artık önce yöneticinin kurumunu sorar.
--    Eşdeğer: taksit plana (plan_id, organization_id) yabancı anahtarıyla
--    bağlı, yöneticinin kurumundaki her plan zaten görünür planlar kümesinde;
--    yeni satır açılmaz, hiçbir satır kapanmaz. Kısıtlayıcı kiracı süzgeci
--    (`installments_tenant_prefilter`) değişmedi.
--
-- Ölçüm (test sunucusu, 1.620 öğrenci; ops/yuk/sonuc-2026-12-17.md §11):
--   gelişim özeti        öğrenci 26,7 → 9,7 ms; veli 30,3 → 11,2 ms;
--                        öğretmen (5 öğrenci) 231 → 126 ms; yönetici 163 → 57 ms
--   öğrenci ödeme özeti  yönetici, 500 öğrenci: 350 → 56 ms
--   plan ödeme özeti     yönetici, bütün planlar: 1.090 → 181 ms
--   veli/öğrenci/öğretmen: uygulamanın taksit okumaları (plan süzgeçli)
--                        değişmedi; süzgeçsiz tablo okuması 1,9 → 6 ms
--                        (uygulama bunu yapmıyor)
-- Yükte (tur L, merdiven, önce = sorgu 2 kurulu): okuma p95 300 kişide 610 → 278 ms,
-- 500 kişide 2.614 → 2.217 ms; gelişim özeti toplam süresi 735 → 226 sn.
-- Eşdeğerlik: dört rolde sonucu farklı hesap 0; pgTAP
-- `progress_and_installments_ask_once.test.sql`.
--
-- GERİ ALMA: fonksiyonun eski gövdesi 20270126000000'da; kuralın eski hâli
-- `using (plan_id = any ((select public.current_user_visible_payment_plan_ids())::uuid[])
--  and not (select public.current_user_must_change_password()))`.

create or replace function public.student_progress_facts(target_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ogrenci public.students;
  bugun date := public.orbit_today();
  pencere_basi date;
  hafta_sonu date;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    return null;
  end if;

  select * into ogrenci
  from public.students as satir
  where satir.id = target_student_id
    and satir.archived_at is null;

  if not found then
    return null;
  end if;

  if not (
    ogrenci.organization_id = any (public.current_user_admin_org_ids())
    or ogrenci.id = any (public.current_user_own_student_ids())
    or ogrenci.id = any (public.current_user_guarded_student_ids())
    or ogrenci.id = any (public.current_user_read_student_ids())
  ) then
    return null;
  end if;

  pencere_basi := date_trunc('week', bugun)::date - 3 * 7;
  hafta_sonu := date_trunc('week', bugun)::date + 7;

  with son_denemeler as (
    select sinav.id, sinav.name, sinav.exam_date, sinav.class_id, sinav.branch_id,
           sonuc.score
    from public.exam_results as sonuc
    join public.exams as sinav
      on sinav.id = sonuc.exam_id
     and sinav.archived_at is null
     and sinav.net_penalty is not null
     and sinav.exam_date <= bugun
    where sonuc.student_id = ogrenci.id
      and sonuc.score is not null
    order by sinav.exam_date desc, sinav.id desc
    limit 6
  ),
  ortalama as (
    select sonuc.exam_id, count(*) as adet, avg(sonuc.score) as deger
    from public.exam_results as sonuc
    where sonuc.exam_id in (select id from son_denemeler)
      and sonuc.score is not null
    group by sonuc.exam_id
  ),
  devam as (
    select
      count(*) filter (where kayit.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where kayit.status = 'present') as geldi,
      count(*) filter (where kayit.status = 'late') as gec,
      count(*) filter (where kayit.status = 'absent') as gelmedi
    from public.attendance_records as kayit
    -- Öğrencinin kayıtları dizinden, her birinin oturumu dizinden: kurumun
    -- dört haftalık bütün oturumlarını taramaz ve saklı (genel) planda da
    -- aynı yolu izler (ops/yuk/sonuc-2026-12-17.md §11; `student_attendance_counts`
    -- ile aynı kalıp).
    cross join lateral (
      select 1
      from public.attendance_sessions as oturum
      where oturum.id = kayit.session_id
        and oturum.archived_at is null
        and oturum.session_date >= pencere_basi
        and oturum.session_date <= bugun
      offset 0  -- birleştirmeye açılmasın: yol seçimi bu
    ) as oturum
    where kayit.student_id = ogrenci.id
  ),
  odev as (
    select count(*) as beklenen, count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join public.class_enrollments as kayit
      on kayit.class_id = gorev.class_id
     and kayit.student_id = ogrenci.id
     and kayit.archived_at is null
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = ogrenci.id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date < hafta_sonu
  )
  select jsonb_build_object(
    'window_start', pencere_basi,
    'nets', coalesce(
      (select jsonb_agg(
                jsonb_build_object(
                  'exam_id', d.id,
                  'name', d.name,
                  'date', d.exam_date,
                  'net', round(d.score, 2),
                  'average', case when o.adet >= 3 then round(o.deger, 2) end,
                  'scope', case
                             when d.class_id is not null then 'class'
                             when d.branch_id is not null then 'branch'
                             else 'organization'
                           end
                )
                order by d.exam_date, d.id
              )
       from son_denemeler as d
       left join ortalama as o on o.exam_id = d.id),
      '[]'::jsonb
    ),
    'attendance', (select jsonb_build_object(
                     'lessons', devam.ders, 'present', devam.geldi,
                     'late', devam.gec, 'absent', devam.gelmedi)
                   from devam),
    'homework', (select jsonb_build_object(
                   'expected', odev.beklenen, 'submitted', odev.teslim)
                 from odev),
    'target_net', (select hedef.target_net
                   from public.student_targets as hedef
                   where hedef.student_id = ogrenci.id
                     and hedef.subject_id is null
                     and hedef.target_net is not null
                   limit 1)
  )
  into sonuc;

  return sonuc;
end;
$$;

alter policy installments_select_authorized on public.installments
  using (
    (
      -- Önce yöneticinin kurumu: kurumun bütün planlarını tek tek aramadan.
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or plan_id = any ((select public.current_user_visible_payment_plan_ids())::uuid[])
    )
    and not (select public.current_user_must_change_password())
  );
