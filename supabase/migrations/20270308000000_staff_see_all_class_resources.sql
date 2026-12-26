-- ALLOW-DESTRUCTIVE: göç hiçbir satır silmez; "drop" yalnız GERİ ALMA yorumunda geçer.
-- Kaynaklar: öğretmen ve yönetici bütün sınıflarının kaynaklarını tek
-- sayfada görür, adını ve dersini düzenler (2026-12-26, kurum sahibi).
--
-- Kurum sahibinin şikâyeti: kaynak eklemek için sınıf sınıf gezmek
-- gerekiyordu; öğrencinin "Kaynaklar" bölümü vardı, personelin yoktu.
-- Kararlar:
--   * öğretmen kendi sınıflarının, yönetici bütün sınıfların kaynaklarını
--     görür (yetki U4a'nın `internal_can_edit_class_resources`'ı; yeni bir
--     yetki kuralı yok);
--   * bir kaynak aynı anda birden çok sınıfa eklenebilir: istemci her sınıf
--     için mevcut `add_class_resource` / `add_class_file`'ı çağırır (her
--     sınıfın sınırı ve yetkisi ayrı denetlenir);
--   * veli yine görmez.
-- Bağlantı ya da depo yolu bu listede de DÖNMEZ; açmak yine
-- `open_class_resource`.
--
-- GERİ ALMA: yalnız iki fonksiyon eklenir; tablo değişmez.
--   drop function public.update_class_resource(uuid, text, uuid);
--   drop function public.staff_class_resources(uuid);

create function public.staff_class_resources(target_organization_id uuid)
returns table (
  id uuid,
  title text,
  kind text,
  class_id uuid,
  class_name text,
  subject_id uuid,
  subject_name text,
  added_by text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with sinif as (
    select s.id, s.name
    from public.classes as s
    where s.organization_id = target_organization_id
      and s.archived_at is null
      and public.internal_can_edit_class_resources(s.id)
  )
  select k.id, k.title, k.kind, sinif.id, sinif.name, k.subject_id, ders.name,
         profil.display_name, k.created_at
  from public.class_resources as k
  join sinif on sinif.id = k.class_id
  left join public.subjects as ders on ders.id = k.subject_id
  left join public.organization_memberships as ekleyen on ekleyen.id = k.created_by_membership_id
  left join public.profiles as profil on profil.id = ekleyen.user_id
  where k.archived_at is null
  order by k.created_at desc
  limit 2000;
$$;

revoke all on function public.staff_class_resources(uuid) from public, anon;
grant execute on function public.staff_class_resources(uuid) to authenticated;

-- Düzenle: ad ve ders (bağlantı ya da dosya değişmez; değişecekse yenisi eklenir).
create function public.update_class_resource(
  target_resource_id uuid,
  resource_title text,
  target_subject_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.class_resources;
  ad text := regexp_replace(btrim(coalesce(resource_title, '')), '\s+', ' ', 'g');
begin
  select * into k from public.class_resources as r
  where r.id = target_resource_id and r.archived_at is null;
  if k.id is null or not public.internal_can_edit_class_resources(k.class_id) then
    raise exception 'Bu kaynağı düzenleyemezsiniz.' using errcode = '42501';
  end if;
  if char_length(ad) not between 1 and 120 then
    raise exception 'Kaynağa bir ad verin (en çok 120 karakter).' using errcode = 'P0001';
  end if;
  if target_subject_id is not null and not exists (
    select 1 from public.subjects as d
    where d.id = target_subject_id and d.organization_id = k.organization_id and d.archived_at is null
  ) then
    raise exception 'Ders bu kurumda bulunamadı.' using errcode = 'P0001';
  end if;

  update public.class_resources
  set title = ad, subject_id = target_subject_id
  where id = k.id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (k.organization_id, (select auth.uid()), 'class_resource.updated', 'class_resource', k.id,
          jsonb_build_object('class_id', k.class_id, 'title', ad, 'previous_title', k.title));
end;
$$;

revoke all on function public.update_class_resource(uuid, text, uuid) from public, anon;
grant execute on function public.update_class_resource(uuid, text, uuid) to authenticated;
