-- ALLOW-DESTRUCTIVE: göç hiçbir satır silmez; "drop" yalnız GERİ ALMA yorumunda geçer.
-- Öğretmenler sekmesi: yönetici bütün öğretmenleri tek listede görür
-- (2026-12-26, kurum sahibi).
--
-- Kurum sahibinin şikâyeti: öğretmenleri toplu görecek ya da yalnız
-- öğretmen işlerini yönetecek bir yer yoktu; bilgi Ayarlar'ın üye listesine,
-- Ders Programı'na ve Çevrim İçi Ders'e dağılmıştı. Bu fonksiyon her
-- öğretmen için branş, sınıf, haftalık ders yükü, uygunluk kısıtı, çevrim
-- içi oda, görev ve bugünkü vekillik durumunu TEK okumada verir (sınıf
-- başına ayrı istek yok; T3'te 1.500 öğrencili kurum ölçüsüyle).
--
-- Yalnız tam yönetici okur (`internal_is_org_admin`); telefon numarası bu
-- yüzden dönebilir (kişisel veri, yalnız kurum yöneticisine). Oda bağlantısı
-- dönmez, yalnız "var mı".
--
-- GERİ ALMA: yalnız bir fonksiyon eklenir.
--   drop function public.teacher_directory(uuid);

create function public.teacher_directory(target_organization_id uuid)
returns table (
  membership_id uuid,
  display_name text,
  person_code integer,
  phone text,
  status text,
  first_login_pending boolean,
  branch_name text,
  subject_names text[],
  class_names text[],
  weekly_lessons integer,
  weekly_minutes integer,
  unavailable_slots integer,
  has_online_room boolean,
  duties text[],
  on_leave_today boolean,
  substituting_today boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Öğretmen listesini yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  return query
  select
    uye.id,
    profil.display_name,
    uye.person_code,
    profil.phone,
    uye.status::text,
    coalesce(profil.must_change_password, false),
    sube.name,
    coalesce((
      select array_agg(ders.name order by ders.name)
      from public.teacher_subjects as ts
      join public.subjects as ders on ders.id = ts.subject_id and ders.archived_at is null
      where ts.membership_id = uye.id
    ), '{}'),
    coalesce((
      select array_agg(distinct sinif.name order by sinif.name)
      from public.class_teachers as ct
      join public.classes as sinif on sinif.id = ct.class_id and sinif.archived_at is null
      where ct.membership_id = uye.id and ct.archived_at is null
    ), '{}'),
    (select count(*)::int from public.schedule_entries as p
     where p.membership_id = uye.id and p.archived_at is null),
    (select coalesce(sum(extract(epoch from (p.ends_at - p.starts_at)) / 60), 0)::int
     from public.schedule_entries as p
     where p.membership_id = uye.id and p.archived_at is null and p.ends_at is not null),
    (select count(*)::int from public.teacher_unavailability as u where u.membership_id = uye.id),
    exists (select 1 from public.online_teacher_rooms as o where o.membership_id = uye.id),
    coalesce((
      select array_agg(distinct g.duty order by g.duty)
      from public.staff_duties as g
      where g.membership_id = uye.id and g.archived_at is null
        and (g.ends_on is null or g.ends_on >= bugun)
    ), '{}'),
    exists (
      select 1 from public.substitute_assignments as v
      where v.absent_membership_id = uye.id and v.archived_at is null
        and bugun between v.starts_on and coalesce(v.ends_on, v.starts_on)
    ),
    exists (
      select 1 from public.substitute_assignments as v
      where v.substitute_membership_id = uye.id and v.archived_at is null
        and bugun between v.starts_on and coalesce(v.ends_on, v.starts_on)
    )
  from public.organization_memberships as uye
  left join public.profiles as profil on profil.id = uye.user_id
  left join public.branches as sube on sube.id = uye.branch_id
  where uye.organization_id = target_organization_id
    and uye.role = 'teacher'
    and uye.erased_at is null
    and uye.status <> 'suspended'
  order by profil.display_name nulls last, uye.id
  limit 2000;
end;
$$;

revoke all on function public.teacher_directory(uuid) from public, anon;
grant execute on function public.teacher_directory(uuid) to authenticated;
