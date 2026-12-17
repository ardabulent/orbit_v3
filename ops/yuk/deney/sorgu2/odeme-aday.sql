-- Aday: payment_overview_counts. Anlam aynı; "bugün", ay başı ve velinin
-- öğrencileri istek başına bir kez. Taksit başına fonksiyon çağrısı yok.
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
