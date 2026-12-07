-- U4b: sınıf kaynağı olarak yüklenen belge (2026-12-07; DECISION_LOG
-- "Kaynaklar: kuruma özel erişim", 2. madde).
--
-- Hassas belgeler (deneme kitapçığı, cevap anahtarı, PDF notlar) bağlantı
-- olarak değil, ORBIT'in KAPALI deposuna yüklenir: dosya `class-files`
-- kovasında, yolu `<kurum>/<sınıf>/<rastgele>.<uzantı>`. Yalnız sınıfın
-- öğrencileri, öğretmenleri ve yöneticiler okuyabilir (depo kuralı); okuma
-- kısa süreli imzalı bağlantıyla olur, bağlantı dakikalar içinde ölür.
-- Veli göremez. Sınır (kurum sahibi): dosya başına 10 MB, sınıf başına 100
-- dosya; PDF ve görsel.
--
-- `class_resources` bağlantıları ve dosyaları birlikte tutar: dosyada
-- `kind = 'file'`, `storage_path` dolu, `external_id` boş.
--
-- Taşınabilirlik (AGENTS.md kısıt 6): içerik S3 uyumlu depoda, kayıt düz
-- Postgres'te, yetki SQL'de.

-- 1 · Depo ----------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('class-files', 'class-files', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2 · Tablo: dosya türü ----------------------------------------------------------

alter table public.class_resources alter column external_id drop not null;
alter table public.class_resources drop constraint class_resources_kind_check;
alter table public.class_resources add constraint class_resources_kind_check
  check (kind in ('youtube', 'drive_file', 'google_doc', 'google_slides', 'google_sheet', 'file'));
alter table public.class_resources add column storage_path text unique;
alter table public.class_resources add column file_name text check (char_length(file_name) <= 200);
alter table public.class_resources add column mime_type text;
alter table public.class_resources add column size_bytes integer check (size_bytes between 1 and 10485760);
alter table public.class_resources add constraint class_resources_file_or_link check (
  (kind = 'file' and storage_path is not null and external_id is null)
  or (kind <> 'file' and external_id is not null and storage_path is null)
);

-- 3 · Yol yardımcıları ve depo kuralları ------------------------------------------

-- `<kurum>/<sınıf>/<dosya>` yolundan sınıf; biçim tutmazsa null.
create function public.internal_class_from_object_path(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
declare
  parca text[] := string_to_array(coalesce(object_name, ''), '/');
begin
  if array_length(parca, 1) <> 3
     or parca[1] !~ '^[0-9a-f-]{36}$'
     or parca[2] !~ '^[0-9a-f-]{36}$'
     or parca[3] !~ '^[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$' then
    return null;
  end if;
  return parca[2]::uuid;
end;
$$;

revoke all on function public.internal_class_from_object_path(text) from public, anon;
grant execute on function public.internal_class_from_object_path(text) to authenticated;

-- Depoda bir sınıfın klasöründeki dosya sayısı (yalnız sayı).
create function public.internal_class_file_count(target_class_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from storage.objects as dosya
  join public.classes as sinif on sinif.id = target_class_id
  where dosya.bucket_id = 'class-files'
    and dosya.name like sinif.organization_id::text || '/' || sinif.id::text || '/%';
$$;

revoke all on function public.internal_class_file_count(uuid) from public, anon;
grant execute on function public.internal_class_file_count(uuid) to authenticated;

-- Depo kuralları `authenticated` olarak çalışır; iki yardımcı yalnız
-- çağıranın kendisi hakkında evet/hayır döner.
grant execute on function public.internal_can_edit_class_resources(uuid) to authenticated;
grant execute on function public.internal_can_view_class_resources(uuid) to authenticated;

-- Kaydı arşivlenmemiş ve çağıranın görebildiği bir sınıf dosyası mı. Depo
-- kuralı `authenticated` olarak çalışır ve `class_resources` kilitlidir;
-- tabloyu bu yardımcı okur, yalnız evet/hayır döner.
create function public.internal_class_file_is_readable(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_resources as k
    where k.storage_path = object_name
      and k.archived_at is null
      and public.internal_can_view_class_resources(k.class_id)
  );
$$;

revoke all on function public.internal_class_file_is_readable(text) from public, anon;
grant execute on function public.internal_class_file_is_readable(text) to authenticated;

-- Okuma: kaydı arşivlenmemiş dosyayı sınıfın öğrencisi/öğretmeni/yönetici;
-- ya da sınıfı yönetebilenin kendi sınıf klasöründeki dosya (depo silmeden
-- önce okuma kuralıyla arar — ödev eki kalıbı, 2026-12-02).
create policy class_files_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'class-files'
    and (
      public.internal_class_file_is_readable(storage.objects.name)
      or exists (
        select 1 from public.classes as sinif
        where sinif.id = public.internal_class_from_object_path(storage.objects.name)
          and storage.objects.name like sinif.organization_id::text || '/' || sinif.id::text || '/%'
          and public.internal_can_edit_class_resources(sinif.id)
      )
    )
  );

-- Yükleme: sınıfı yönetebilen, doğru klasöre, sınıf başına en çok 100 dosya.
create policy class_files_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'class-files'
    and exists (
      select 1 from public.classes as sinif
      where sinif.id = public.internal_class_from_object_path(storage.objects.name)
        and storage.objects.name like sinif.organization_id::text || '/' || sinif.id::text || '/%'
        and public.internal_can_edit_class_resources(sinif.id)
        and public.internal_class_file_count(sinif.id) < 100
    )
  );

create policy class_files_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'class-files'
    and exists (
      select 1 from public.classes as sinif
      where sinif.id = public.internal_class_from_object_path(storage.objects.name)
        and storage.objects.name like sinif.organization_id::text || '/' || sinif.id::text || '/%'
        and public.internal_can_edit_class_resources(sinif.id)
    )
  );

-- 4 · Kayıt: yüklenen dosyayı kaynak olarak ekle -----------------------------------
create function public.add_class_file(
  target_class_id uuid,
  resource_title text,
  object_path text,
  original_name text,
  target_subject_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinif public.classes;
  nesne storage.objects;
  uyelik_id uuid;
  yeni_id uuid;
  ad text := regexp_replace(btrim(coalesce(resource_title, '')), '\s+', ' ', 'g');
  boyut bigint;
begin
  if not public.internal_can_edit_class_resources(target_class_id) then
    raise exception 'Bu sınıfa kaynak ekleyemezsiniz.' using errcode = '42501';
  end if;
  select * into sinif from public.classes where id = target_class_id;
  if char_length(ad) not between 1 and 120 then
    raise exception 'Kaynağa bir ad verin (en çok 120 karakter).' using errcode = 'P0001';
  end if;
  if public.internal_class_from_object_path(object_path) is distinct from target_class_id
     or object_path not like sinif.organization_id::text || '/' || sinif.id::text || '/%' then
    raise exception 'Dosya yolu bu sınıfa ait değil.' using errcode = '42501';
  end if;
  select * into nesne from storage.objects as o where o.bucket_id = 'class-files' and o.name = object_path;
  if nesne.id is null then
    raise exception 'Yüklenen dosya bulunamadı; yeniden yükleyin.' using errcode = 'P0001';
  end if;
  boyut := coalesce((nesne.metadata ->> 'size')::bigint, 0);
  if boyut < 1 or boyut > 10485760 then
    raise exception 'Dosya en çok 10 MB olabilir.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.class_resources as k
      where k.class_id = target_class_id and k.kind = 'file' and k.archived_at is null) >= 100 then
    raise exception 'Bir sınıfta en çok 100 dosya olabilir; eskileri kaldırın.' using errcode = 'P0001';
  end if;
  if target_subject_id is not null and not exists (
    select 1 from public.subjects as d
    where d.id = target_subject_id and d.organization_id = sinif.organization_id and d.archived_at is null
  ) then
    raise exception 'Ders bu kurumda bulunamadı.' using errcode = 'P0001';
  end if;

  select u.id into uyelik_id from public.organization_memberships as u
  where u.user_id = (select auth.uid()) and u.organization_id = sinif.organization_id and u.status = 'active'
  order by (u.role = 'teacher') desc
  limit 1;

  insert into public.class_resources (
    organization_id, class_id, subject_id, title, kind, storage_path, file_name, mime_type, size_bytes,
    created_by_membership_id
  )
  values (
    sinif.organization_id, target_class_id, target_subject_id, ad, 'file', object_path,
    left(btrim(coalesce(original_name, '')), 200), nesne.metadata ->> 'mimetype', boyut::integer, uyelik_id
  )
  returning id into yeni_id;

  insert into public.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (sinif.organization_id, sinif.branch_id, (select auth.uid()), 'class_resource.added', 'class_resource', yeni_id,
          jsonb_build_object('class_id', target_class_id, 'kind', 'file', 'title', ad));
  return yeni_id;
end;
$$;

revoke all on function public.add_class_file(uuid, text, text, text, uuid) from public, anon;
grant execute on function public.add_class_file(uuid, text, text, text, uuid) to authenticated;

-- 5 · Açma ve kaldırma: dosya yolunu yalnız yetkiliye ------------------------------
drop function public.open_class_resource(uuid);
create function public.open_class_resource(target_resource_id uuid)
returns table (kind text, embed_url text, title text, storage_path text, mime_type text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k public.class_resources;
begin
  select * into k from public.class_resources as r where r.id = target_resource_id and r.archived_at is null;
  if k.id is null or not public.internal_can_view_class_resources(k.class_id) then
    raise exception 'Kaynak bulunamadı.' using errcode = '42501';
  end if;
  kind := k.kind;
  embed_url := case when k.kind = 'file' then null else public.internal_resource_embed_url(k.kind, k.external_id) end;
  title := k.title;
  storage_path := k.storage_path;
  mime_type := k.mime_type;
  return next;
end;
$$;

revoke all on function public.open_class_resource(uuid) from public, anon;
grant execute on function public.open_class_resource(uuid) to authenticated;

-- Kaldırma artık dosya yolunu döndürür: istemci depodan da siler (yer açılsın).
drop function public.archive_class_resource(uuid);
create function public.archive_class_resource(target_resource_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.class_resources;
begin
  select * into k from public.class_resources as r where r.id = target_resource_id and r.archived_at is null;
  if k.id is null or not public.internal_can_edit_class_resources(k.class_id) then
    raise exception 'Bu kaynağı kaldıramazsınız.' using errcode = '42501';
  end if;
  update public.class_resources set archived_at = now() where id = k.id;
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (k.organization_id, (select auth.uid()), 'class_resource.removed', 'class_resource', k.id,
          jsonb_build_object('class_id', k.class_id, 'title', k.title));
  return k.storage_path;
end;
$$;

revoke all on function public.archive_class_resource(uuid) from public, anon;
grant execute on function public.archive_class_resource(uuid) to authenticated;
