-- B: class_staff_names tek görev çağrısı, okutma kümesi görülen sınıflardan.
create or replace function public.class_staff_names(target_class_ids uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql stable security definer set search_path = ''
as $f$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_duty_class_ids(array['all_classes', 'schedule_edit']))
             || (select public.current_user_visible_class_ids()) as siniflar,
           (select public.current_user_must_change_password()) as kilitli
  ),
  visible as (
    select class_row.id, class_row.organization_id, class_row.mentor_membership_id
    from public.classes as class_row, yetki
    where class_row.id = any (target_class_ids)
      and class_row.archived_at is null
      and not yetki.kilitli
      and (class_row.organization_id = any (yetki.yonetici_kurumlar)
           or class_row.id = any (yetki.siniflar))
  ),
  staff as (
    select visible.id as class_id, visible.mentor_membership_id as membership_id
    from visible where visible.mentor_membership_id is not null
    union
    select assignment.class_id, assignment.membership_id
    from public.class_teachers as assignment
    join visible on visible.id = assignment.class_id
    where assignment.archived_at is null
    union
    select entry.class_id, entry.membership_id
    from public.schedule_entries as entry
    join visible on visible.id = entry.class_id
    where entry.membership_id is not null and entry.archived_at is null
  )
  select staff.class_id, staff.membership_id, profile.display_name
  from staff
  join public.organization_memberships as membership on membership.id = staff.membership_id
  join public.profiles as profile on profile.id = membership.user_id;
$f$;
