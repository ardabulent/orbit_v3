-- Y3a — "Kurum geneline duyuru" görevi yetki verir (2026-12-11).
-- Karar: DECISION_LOG "Y görevlendirme yetkiye bağlanır" (#642), madde 4.
--
-- Görevli öğretmen kurum geneli duyuru (sınıfsız akış gönderisi) yazar ve
-- YALNIZ KENDİ yazdığı kurum geneli duyuruyu düzenler / kaldırır. Başkasının
-- duyurusu ve sınıf duyuruları değişmez (sınıf duyurusu zaten okuttuğu sınıfa
-- bağlı). Duyurular şubeye ayrılmadığı için görev yalnız bütün kurum
-- kapsamıyla verilir: `assign_staff_duty` şubeli isteği reddeder, kurallar da
-- yalnız şubesiz görevi sayar.

-- Şubesiz (bütün kurum) geçerli görevi olan kurumlar ------------------------------
create function public.current_user_duty_org_ids(target_duties text[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct g.organization_id), '{}'::uuid[])
  from public.current_user_valid_duties(target_duties) as g
  where g.branch_id is null;
$$;
comment on function public.current_user_duty_org_ids(text[]) is
  'Y3a: verilen türde BÜTÜN KURUM kapsamlı geçerli görevi olan kurumlar (şubeli görev sayılmaz). Kurallarda `(select …)` ile sorgu başına bir kez.';
revoke all on function public.current_user_duty_org_ids(text[]) from public, anon;
grant execute on function public.current_user_duty_org_ids(text[]) to authenticated;

-- Duyuru yazma -----------------------------------------------------------------------
-- Yazar `set_feed_post_author` tetikleyicisiyle çağıranın üyeliğinden yazılır
-- (yalnız boş gelirse); kural yazarın çağıranın kendisi olmasını da şart koşar,
-- başkası adına duyuru yazılamaz.
create policy daily_feed_posts_insert_duty
  on public.daily_feed_posts
  for insert
  to authenticated
  with check (
    class_id is null
    and organization_id = any ((select public.current_user_duty_org_ids(array['org_announcements']))::uuid[])
    and author_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

-- Yalnız kendi yazdığı kurum geneli duyuru; sınıfa taşınamaz.
create policy daily_feed_posts_update_duty
  on public.daily_feed_posts
  for update
  to authenticated
  using (
    class_id is null
    and organization_id = any ((select public.current_user_duty_org_ids(array['org_announcements']))::uuid[])
    and author_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  )
  with check (
    class_id is null
    and organization_id = any ((select public.current_user_duty_org_ids(array['org_announcements']))::uuid[])
    and author_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

-- Görev verme: duyuru görevi şubeyle verilmez -----------------------------------------
create or replace function public.assign_staff_duty(target_membership_id uuid, target_duty text, target_branch_id uuid, target_ends_on date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- Y3a: duyurular şubeye ayrılmaz; kurum geneli duyuru görevi yalnız bütün kurum için.
  if target_duty = 'org_announcements' and target_branch_id is not null then
    raise exception 'Kurum geneli duyuru görevi yalnız bütün kurum için verilir.' using errcode = 'P0001';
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
$function$;
