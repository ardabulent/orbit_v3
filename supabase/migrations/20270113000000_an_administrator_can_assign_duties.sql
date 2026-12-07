-- GH5 — Görevlendirme ekranı (Y'nin görünen yüzü; kurum sahibi 2026-12-06
-- tarif etti, 2026-12-07 görüşme haftasına aldı).
--
-- Yönetici bir öğretmene görev tanımlar: ödemeleri görür / yönetir, tüm
-- sınıfları görür (rehber), kurum geneline duyuru, ders programını düzenler.
-- Kapsam kurum ya da şube; isteğe bağlı bitiş tarihi; denetim kaydı.
--
-- ⚠ BU GÖÇ YETKİ VERMEZ. Görev yalnız kaydedilir. Hiçbir RLS kuralı, hiçbir
-- fonksiyon bu tabloyu yetki için okumaz; yetkiye dönüşmesi Y'nin işidir
-- (sunucuda tek yetki denetimi, modül modül). Ekran bunu açıkça söyler. Böylece
-- yarım bir yetki sistemi canlıya çıkmaz (DECISION_LOG "Görüşme haftası", 3).

create table public.staff_duties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  membership_id uuid not null,
  duty text not null
    constraint staff_duties_duty_check
      check (duty in ('payments_view', 'payments_manage', 'all_classes', 'org_announcements', 'schedule_edit')),
  -- Boş = bütün kurum.
  branch_id uuid,
  -- Boş = süresiz. Bu günün sonuna kadar geçerli.
  ends_on date,
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint staff_duties_member_organization_fkey
    foreign key (membership_id, organization_id)
    references public.organization_memberships (id, organization_id) on delete restrict,
  constraint staff_duties_creator_organization_fkey
    foreign key (created_by_membership_id, organization_id)
    references public.organization_memberships (id, organization_id) on delete restrict,
  constraint staff_duties_branch_organization_fkey
    foreign key (branch_id, organization_id)
    references public.branches (id, organization_id) on delete restrict
);

comment on table public.staff_duties is
  'GH5: yöneticinin öğretmene tanımladığı görevler. YETKİ VERMEZ — hiçbir kural bu tabloyu okumaz; yetkiye dönüşmesi Y''de. Kilitli: yalnız RPC.';

create unique index staff_duties_active_key
  on public.staff_duties (membership_id, duty, coalesce(branch_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where archived_at is null;
create index staff_duties_organization_idx on public.staff_duties (organization_id);
create index staff_duties_branch_idx on public.staff_duties (branch_id);
create index staff_duties_creator_idx on public.staff_duties (created_by_membership_id);

alter table public.staff_duties enable row level security;
revoke all on public.staff_duties from public, anon, authenticated;

-- Yalnız kurumun (tam) yöneticisi; şifre kilidi açıkken değil.
create function public.internal_duty_admin_membership(target_organization_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.organization_memberships as m
  where m.organization_id = target_organization_id
    and m.user_id = (select auth.uid())
    and m.role = 'admin' and m.status = 'active'
    and not public.current_user_must_change_password()
  order by m.branch_id nulls first
  limit 1;
$$;

revoke all on function public.internal_duty_admin_membership(uuid) from public, anon, authenticated;

-- Liste: kurumun etkin öğretmenleri ve geçerli görevleri ------------------------------
create function public.staff_duties_of(target_organization_id uuid)
returns table (membership_id uuid, display_name text, duties jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.internal_duty_admin_membership(target_organization_id) is null then
    raise exception 'Görevleri yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  return query
  select m.id,
         coalesce(nullif(btrim(p.display_name), ''), 'Adsız öğretmen'),
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', g.id, 'duty', g.duty, 'branch_id', g.branch_id,
                    'branch_name', b.name, 'ends_on', g.ends_on,
                    'expired', g.ends_on is not null and g.ends_on < public.orbit_today()
                  ) order by g.created_at)
           from public.staff_duties as g
           left join public.branches as b on b.id = g.branch_id
           where g.membership_id = m.id and g.archived_at is null
         ), '[]'::jsonb)
  from public.organization_memberships as m
  left join public.profiles as p on p.id = m.user_id
  where m.organization_id = target_organization_id
    and m.role = 'teacher' and m.status = 'active'
  order by 2;
end;
$$;

revoke all on function public.staff_duties_of(uuid) from public, anon;
grant execute on function public.staff_duties_of(uuid) to authenticated;

-- Görev ver --------------------------------------------------------------------------
create function public.assign_staff_duty(
  target_membership_id uuid,
  target_duty text,
  target_branch_id uuid,
  target_ends_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uye public.organization_memberships;
  yonetici_id uuid;
  kimlik uuid;
begin
  select * into uye from public.organization_memberships as m where m.id = target_membership_id;
  if uye.id is null then
    raise exception 'Görevi yalnız kurum yöneticisi verebilir.' using errcode = '42501';
  end if;
  yonetici_id := public.internal_duty_admin_membership(uye.organization_id);
  if yonetici_id is null then
    raise exception 'Görevi yalnız kurum yöneticisi verebilir.' using errcode = '42501';
  end if;
  if uye.role <> 'teacher' or uye.status <> 'active' then
    raise exception 'Görev yalnız etkin bir öğretmene verilebilir.' using errcode = 'P0001';
  end if;
  if target_duty is null or target_duty not in ('payments_view', 'payments_manage', 'all_classes', 'org_announcements', 'schedule_edit') then
    raise exception 'Görev türünü seçin.' using errcode = 'P0001';
  end if;
  if target_branch_id is not null and not exists (
    select 1 from public.branches as b
    where b.id = target_branch_id and b.organization_id = uye.organization_id and b.archived_at is null
  ) then
    raise exception 'Şube bulunamadı.' using errcode = 'P0001';
  end if;
  if target_ends_on is not null and target_ends_on < public.orbit_today() then
    raise exception 'Bitiş tarihi bugünden önce olamaz.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.staff_duties as g
    where g.membership_id = uye.id and g.duty = target_duty and g.archived_at is null
      and g.branch_id is not distinct from target_branch_id
  ) then
    raise exception 'Bu öğretmende bu görev zaten var.' using errcode = 'P0001';
  end if;

  insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id)
  values (uye.organization_id, uye.id, target_duty, target_branch_id, target_ends_on, yonetici_id)
  returning id into kimlik;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (uye.organization_id, (select auth.uid()), 'staff_duty.assigned', 'staff_duty', kimlik,
          jsonb_build_object('membership_id', uye.id, 'duty', target_duty,
                             'branch_id', target_branch_id, 'ends_on', target_ends_on));
  return kimlik;
end;
$$;

revoke all on function public.assign_staff_duty(uuid, text, uuid, date) from public, anon;
grant execute on function public.assign_staff_duty(uuid, text, uuid, date) to authenticated;

-- Görevi geri al (silinmez, arşivlenir) -------------------------------------------------
create function public.remove_staff_duty(target_duty_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.staff_duties;
begin
  select * into g from public.staff_duties as x where x.id = target_duty_id and x.archived_at is null;
  if g.id is null or public.internal_duty_admin_membership(g.organization_id) is null then
    raise exception 'Görevi yalnız kurum yöneticisi geri alabilir.' using errcode = '42501';
  end if;
  update public.staff_duties set archived_at = now() where id = g.id;
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (g.organization_id, (select auth.uid()), 'staff_duty.removed', 'staff_duty', g.id,
          jsonb_build_object('membership_id', g.membership_id, 'duty', g.duty));
end;
$$;

revoke all on function public.remove_staff_duty(uuid) from public, anon;
grant execute on function public.remove_staff_duty(uuid) to authenticated;
