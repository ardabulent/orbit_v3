-- REDDEDİLDİ (2026-12-17): liste dalı dinamik sorgu (her çağrıda planlanır).
-- Öğretmen 150'lik listede 192 → 259 ms. Seçilen: yoklama-aday-ici.sql.
create or replace function public.internal_student_attendance_totals(target_student_ids uuid[])
returns table (
  student_id uuid, class_id uuid, organization_id uuid,
  present_count bigint, late_count bigint, absent_count bigint
)
language plpgsql
stable
set search_path = ''
as $fn$
#variable_conflict use_column
begin
  -- Birkaç öğrenci (öğrenci/veli ekranı): kayıt başına oturum dizinden okunur;
  -- tek öğrencide 35 → 4,5 ms. Çok öğrenci (yönetici listesi): oturumlar bir kez
  -- taranıp birleştirilir; 50 öğrenciden sonra bu yol 2–3 kat hızlı.
  -- (sonuc-2026-12-17.md §10). Eşik iki ölçümün kesiştiği yer.
  if coalesce(cardinality(target_student_ids), 0) <= 8 then
    return query
    select kayit.student_id, oturum.class_id, oturum.organization_id,
           count(*) filter (where kayit.status = 'present'),
           count(*) filter (where kayit.status = 'late'),
           count(*) filter (where kayit.status = 'absent')
    from public.attendance_records as kayit
    cross join lateral (
      select o.class_id, o.organization_id
      from public.attendance_sessions as o
      where o.id = kayit.session_id
        and o.organization_id = kayit.organization_id
        and o.archived_at is null
      offset 0  -- birleştirmeye açılmasın: yol seçimi bu satırda
    ) as oturum
    where kayit.student_id = any(target_student_ids)
    group by kayit.student_id, oturum.class_id, oturum.organization_id;
  else
    -- Dinamik: her çağrıda gerçek dizi boyuyla planlanır (saklı genel plan
    -- 150'lik listede %12 yavaştı).
    return query execute $q$
    select kayit.student_id, oturum.class_id, oturum.organization_id,
           count(*) filter (where kayit.status = 'present'),
           count(*) filter (where kayit.status = 'late'),
           count(*) filter (where kayit.status = 'absent')
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any($1)
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id
    $q$ using target_student_ids;
  end if;
end;
$fn$;
revoke all on function public.internal_student_attendance_totals(uuid[]) from public, anon, authenticated;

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
  -- toplamı `internal_student_attendance_totals`'ta (öğrenci sayısına göre yol).
  toplam as materialized (
    select ayrinti.student_id, ayrinti.class_id, ayrinti.organization_id,
           ayrinti.present_count, ayrinti.late_count, ayrinti.absent_count
    from public.internal_student_attendance_totals(target_student_ids) as ayrinti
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
