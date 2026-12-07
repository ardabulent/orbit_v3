-- GH2 (görüşme haftası, kurum sahibi 2026-12-07: "sistem daha profesyonel
-- ve tam görünsün"): yönetici Genel Bakış'ında son haftaların eğilimi.
--
-- Tek okuma, üç dizi:
--   attendance — son 8 haftanın devam oranı (geldi + geç / izinli hariç
--                bütün kayıtlar), hafta pazartesiden başlar
--   exams      — son 6 denemenin kurum net ortalaması (öğrenci başına
--                bölüm netlerinin toplamı; net = doğru − yanlış / ceza,
--                ceza yoksa doğru − 0)
--   payments   — son 6 ayın tahsilatı (ödenen, Türkiye saatine göre ay) ve
--                o ay vadesi gelen tutar
-- Yalnız kurum yöneticisi; şifre değiştirme kilidi açıksa okunmaz.

create function public.admin_overview_trends(target_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  bugun date := public.orbit_today();
  ilk_hafta date := date_trunc('week', bugun)::date - 7 * 7;
  ilk_ay date := (date_trunc('month', bugun) - interval '5 months')::date;
  devam jsonb;
  denemeler jsonb;
  odemeler jsonb;
begin
  if not (
    public.current_user_has_membership(target_organization_id, null, array['admin']::public.app_role[])
    and not public.current_user_must_change_password()
  ) then
    raise exception 'Genel bakış eğilimini yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'week_start', h.hafta,
           'records', coalesce(s.kayit, 0),
           'rate', case when coalesce(s.kayit, 0) = 0 then null
                        else round(100.0 * s.gelen / s.kayit, 1) end
         ) order by h.hafta), '[]'::jsonb)
    into devam
  from generate_series(ilk_hafta, date_trunc('week', bugun)::date, interval '1 week') as h0(g)
  cross join lateral (select h0.g::date as hafta) as h
  left join lateral (
    select count(*) filter (where r.status in ('present', 'late', 'absent')) as kayit,
           count(*) filter (where r.status in ('present', 'late')) as gelen
    from public.attendance_records as r
    join public.attendance_sessions as o on o.id = r.session_id
    where r.organization_id = target_organization_id
      and o.organization_id = target_organization_id
      and o.archived_at is null
      and o.session_date >= h.hafta
      and o.session_date < h.hafta + 7
      and o.session_date <= bugun
  ) as s on true;

  select coalesce(jsonb_agg(jsonb_build_object(
           'exam_id', d.id,
           'name', d.name,
           'exam_date', d.exam_date,
           'students', d.ogrenci,
           'average_net', d.ortalama
         ) order by d.exam_date, d.name), '[]'::jsonb)
    into denemeler
  from (
    select e.id, e.name, e.exam_date,
           count(*) as ogrenci,
           round(avg(o.net), 2) as ortalama
    from public.exams as e
    join lateral (
      select r.student_id,
             sum(r.correct - case when e.net_penalty is null then 0
                                  else r.wrong::numeric / e.net_penalty end) as net
      from public.exam_section_results as r
      where r.exam_id = e.id and r.organization_id = target_organization_id
      group by r.student_id
    ) as o on true
    where e.organization_id = target_organization_id
      and e.archived_at is null
      and e.exam_date <= bugun
    group by e.id, e.name, e.exam_date
    order by e.exam_date desc, e.name
    limit 6
  ) as d;

  select coalesce(jsonb_agg(jsonb_build_object(
           'month', a.ay,
           'collected', coalesce((
             select sum(t.amount) from public.installments as t
             where t.organization_id = target_organization_id
               and t.archived_at is null
               and t.paid_at is not null
               and (t.paid_at at time zone 'Europe/Istanbul')::date >= a.ay
               and (t.paid_at at time zone 'Europe/Istanbul')::date < (a.ay + interval '1 month')::date
           ), 0),
           'due', coalesce((
             select sum(t.amount) from public.installments as t
             where t.organization_id = target_organization_id
               and t.archived_at is null
               and t.due_date >= a.ay
               and t.due_date < (a.ay + interval '1 month')::date
           ), 0)
         ) order by a.ay), '[]'::jsonb)
    into odemeler
  from generate_series(ilk_ay, date_trunc('month', bugun)::date, interval '1 month') as a0(g)
  cross join lateral (select a0.g::date as ay) as a;

  return jsonb_build_object('attendance', devam, 'exams', denemeler, 'payments', odemeler);
end;
$$;

comment on function public.admin_overview_trends(uuid) is
  'GH2: yönetici Genel Bakış eğilimi — 8 haftalık devam, son 6 deneme neti, 6 aylık tahsilat. Yalnız kurum yöneticisi.';

revoke all on function public.admin_overview_trends(uuid) from public, anon;
grant execute on function public.admin_overview_trends(uuid) to authenticated;
