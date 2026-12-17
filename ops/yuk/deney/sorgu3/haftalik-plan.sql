-- report_attendance_weeks gövdesindeki sorgu, yönetici gözüyle (8 hafta, tüm sınıflar).
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'kullanici', 'role', 'authenticated')::text, true) \g /dev/null
set local role authenticated;
explain (analyze, buffers, costs off)
    select
      date_trunc('week', oturum.session_date)::date as hafta,
      count(*) filter (where kayit.status = 'present'),
      count(*) filter (where kayit.status = 'late'),
      count(*) filter (where kayit.status = 'absent')
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
    where oturum.archived_at is null
      and oturum.session_date >= date_trunc('week', public.orbit_today())::date - 7 * 7
      and oturum.session_date <= public.orbit_today()
    group by 1;
rollback;
