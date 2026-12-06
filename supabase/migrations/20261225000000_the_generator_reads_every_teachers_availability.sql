-- U3b: ders programı oluşturucu bütün öğretmenlerin "uygun değilim"
-- aralıklarını tek sorguda okur (karar 2026-12-06).
--
-- Oluşturucu hesabı tarayıcıda yapar; uygunluk yumuşak tercihtir (kaçınılır,
-- sıkışırsa ders yine konur ve işaretlenir). Bu fonksiyon yalnız gün ve
-- saati döndürür, öğretmenin notunu döndürmez. Yalnız kurum yöneticisi.

create function public.generator_unavailability(target_organization_id uuid)
returns table (
  membership_id uuid,
  day_of_week smallint,
  starts_at time,
  ends_at time
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Oluşturucuyu yalnız kurum yöneticisi kullanabilir.' using errcode = '42501';
  end if;

  return query
    select a.membership_id, a.day_of_week, a.starts_at, a.ends_at
    from public.teacher_unavailability as a
    join public.organization_memberships as uyelik
      on uyelik.id = a.membership_id and uyelik.status = 'active'
    where a.organization_id = target_organization_id
    order by a.membership_id, a.day_of_week, a.starts_at;
end;
$$;

revoke all on function public.generator_unavailability(uuid) from public, anon;
grant execute on function public.generator_unavailability(uuid) to authenticated;
