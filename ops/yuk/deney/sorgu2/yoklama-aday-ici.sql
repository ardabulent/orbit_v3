-- SEÇİLEN (2026-12-17, göç 20270223000000): aynı SQL içinde iki dal, koşul satıra
-- bakmaz (bir kez değerlendirilir). Öğrenci/veli 61 → 12,6 ms; listeler değişmedi.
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
