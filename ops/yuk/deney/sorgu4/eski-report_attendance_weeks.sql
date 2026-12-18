CREATE OR REPLACE FUNCTION public.report_attendance_weeks(p_weeks integer DEFAULT 4, p_class_id uuid DEFAULT NULL::uuid)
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
$function$

