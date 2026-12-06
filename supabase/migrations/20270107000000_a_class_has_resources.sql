-- U4a: sınıf kaynakları — YouTube ve Google Drive bağlantıları (2026-12-07;
-- DECISION_LOG "Kaynaklar: kuruma özel erişim").
--
-- Kurum sahibinin şartı: "drive dosyalarına erişimi sadece kuruma özel
-- şekilde kurgulayacağız". Drive ve YouTube gömme "bağlantıya sahip herkes"
-- ister; bu yüzden bağlantılar KİLİTLİ tabloda durur ve listelerde hiç
-- görünmez: yalnız yetkili kişi "Aç" deyince sunucu oynatma adresini o an
-- verir (U1 "Derse katıl" kalıbı). Ham bağlantı saklanmaz: yalnız video ya
-- da dosya kimliği ayıklanır, oynatma adresini sunucu kurar (YouTube'un
-- gizlilik kipi, Drive önizlemesi). Ekranda açık uyarı: bağlantıyı alan
-- dışarı verebilir; hassas belge ORBIT'e yüklenir (U4b).
--
-- Görür: sınıfın öğrencileri, sınıfın öğretmenleri (atama, rehberlik, bugün
-- geçerli vekillik) ve yöneticiler. Veli görmez (kurum sahibi). Ekler ve
-- kaldırır: sınıfın öğretmenleri ve yöneticiler.

create table public.class_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  kind text not null check (kind in ('youtube', 'drive_file', 'google_doc', 'google_slides', 'google_sheet')),
  external_id text not null check (external_id ~ '^[A-Za-z0-9_-]{6,100}$'),
  created_by_membership_id uuid references public.organization_memberships (id) on delete set null,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create index class_resources_class_idx on public.class_resources (class_id, archived_at);
create index class_resources_organization_idx on public.class_resources (organization_id);
-- Her yabancı anahtarın indeksi (`scan_wave_fixes.test.sql`).
create index class_resources_subject_idx on public.class_resources (subject_id);
create index class_resources_created_by_idx on public.class_resources (created_by_membership_id);

alter table public.class_resources enable row level security;
revoke all on table public.class_resources from public, anon, authenticated;

-- Bağlantıdan tür ve kimlik. Tanınmayan adres null döner (reddedilir).
create function public.internal_parse_resource_url(url text)
returns table (kind text, external_id text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  u text := btrim(coalesce(url, ''));
  m text[];
begin
  if char_length(u) > 500 or u ~ '[\s@\\]' or u !~* '^https://' then
    return;
  end if;
  -- YouTube: watch?v=, youtu.be/, shorts/, embed/, live/
  m := regexp_match(u, '^https://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#].*)?$', 'i');
  if m is null then
    m := regexp_match(u, '^https://(?:www\.|m\.)?youtube\.com/(?:shorts|embed|live)/([A-Za-z0-9_-]{11})(?:[/?#].*)?$', 'i');
  end if;
  if m is null then
    m := regexp_match(u, '^https://youtu\.be/([A-Za-z0-9_-]{11})(?:[/?#].*)?$', 'i');
  end if;
  if m is not null then
    kind := 'youtube'; external_id := m[1]; return next; return;
  end if;
  -- Drive dosyası
  m := regexp_match(u, '^https://drive\.google\.com/file/d/([A-Za-z0-9_-]{20,100})(?:[/?#].*)?$', 'i');
  if m is null then
    m := regexp_match(u, '^https://drive\.google\.com/open\?(?:[^#]*&)?id=([A-Za-z0-9_-]{20,100})(?:[&#].*)?$', 'i');
  end if;
  if m is not null then
    kind := 'drive_file'; external_id := m[1]; return next; return;
  end if;
  -- Dokümanlar, Slaytlar, E-Tablolar
  m := regexp_match(u, '^https://docs\.google\.com/(document|presentation|spreadsheets)/d/([A-Za-z0-9_-]{20,100})(?:[/?#].*)?$', 'i');
  if m is not null then
    kind := case lower(m[1]) when 'document' then 'google_doc' when 'presentation' then 'google_slides' else 'google_sheet' end;
    external_id := m[2];
    return next;
  end if;
end;
$$;

revoke all on function public.internal_parse_resource_url(text) from public, anon, authenticated;

-- Oynatma adresi: yalnız sunucu kurar.
create function public.internal_resource_embed_url(kind text, external_id text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case kind
    when 'youtube' then 'https://www.youtube-nocookie.com/embed/' || external_id || '?rel=0'
    when 'drive_file' then 'https://drive.google.com/file/d/' || external_id || '/preview'
    when 'google_doc' then 'https://docs.google.com/document/d/' || external_id || '/preview'
    when 'google_slides' then 'https://docs.google.com/presentation/d/' || external_id || '/preview'
    when 'google_sheet' then 'https://docs.google.com/spreadsheets/d/' || external_id || '/preview'
  end;
$$;

revoke all on function public.internal_resource_embed_url(text, text) from public, anon, authenticated;

-- Çağıran bu sınıfın kaynaklarını görebilir mi / düzenleyebilir mi.
create function public.internal_can_edit_class_resources(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.current_user_must_change_password() and exists (
    select 1
    from public.classes as sinif
    join public.organization_memberships as uye
      on uye.organization_id = sinif.organization_id
     and uye.user_id = (select auth.uid())
     and uye.status = 'active'
    where sinif.id = target_class_id
      and sinif.archived_at is null
      and (
        uye.role = 'admin'
        or (uye.role = 'teacher' and target_class_id = any(public.internal_membership_class_ids(uye.id)))
      )
  );
$$;

revoke all on function public.internal_can_edit_class_resources(uuid) from public, anon, authenticated;

create function public.internal_can_view_class_resources(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.internal_can_edit_class_resources(target_class_id)
      or (not public.current_user_must_change_password() and exists (
        select 1
        from public.class_enrollments as kayit
        join public.students as ogrenci on ogrenci.id = kayit.student_id and ogrenci.archived_at is null
        join public.organization_memberships as uye
          on uye.user_id = ogrenci.auth_user_id
         and uye.organization_id = ogrenci.organization_id
         and uye.role = 'student'
         and uye.status = 'active'
        where kayit.class_id = target_class_id
          and kayit.archived_at is null
          and ogrenci.auth_user_id = (select auth.uid())
      ));
$$;

revoke all on function public.internal_can_view_class_resources(uuid) from public, anon, authenticated;

-- Liste: bağlantı DÖNMEZ.
create function public.class_resources_of(target_class_id uuid)
returns table (
  id uuid,
  title text,
  kind text,
  subject_id uuid,
  subject_name text,
  added_by text,
  created_at timestamptz,
  can_edit boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.internal_can_view_class_resources(target_class_id) then
    raise exception 'Bu sınıfın kaynaklarını göremezsiniz.' using errcode = '42501';
  end if;
  return query
  select k.id, k.title, k.kind, k.subject_id, ders.name, profil.display_name, k.created_at,
         public.internal_can_edit_class_resources(target_class_id)
  from public.class_resources as k
  left join public.subjects as ders on ders.id = k.subject_id
  left join public.organization_memberships as ekleyen on ekleyen.id = k.created_by_membership_id
  left join public.profiles as profil on profil.id = ekleyen.user_id
  where k.class_id = target_class_id and k.archived_at is null
  order by k.created_at desc;
end;
$$;

revoke all on function public.class_resources_of(uuid) from public, anon;
grant execute on function public.class_resources_of(uuid) to authenticated;

-- Ekle: bağlantı doğrulanır, yalnız kimlik saklanır.
create function public.add_class_resource(
  target_class_id uuid,
  resource_title text,
  resource_url text,
  target_subject_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinif public.classes;
  cozum record;
  uyelik_id uuid;
  yeni_id uuid;
  ad text := regexp_replace(btrim(coalesce(resource_title, '')), '\s+', ' ', 'g');
begin
  if not public.internal_can_edit_class_resources(target_class_id) then
    raise exception 'Bu sınıfa kaynak ekleyemezsiniz.' using errcode = '42501';
  end if;
  select * into sinif from public.classes where id = target_class_id;
  if char_length(ad) not between 1 and 120 then
    raise exception 'Kaynağa bir ad verin (en çok 120 karakter).' using errcode = 'P0001';
  end if;
  select * into cozum from public.internal_parse_resource_url(resource_url);
  if cozum.kind is null then
    raise exception 'Bağlantı tanınmadı. YouTube videosu ya da Google Drive / Dokümanlar / Slaytlar / E-Tablolar bağlantısı yapıştırın.'
      using errcode = 'P0001';
  end if;
  if target_subject_id is not null and not exists (
    select 1 from public.subjects as d
    where d.id = target_subject_id and d.organization_id = sinif.organization_id and d.archived_at is null
  ) then
    raise exception 'Ders bu kurumda bulunamadı.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.class_resources as k
      where k.class_id = target_class_id and k.archived_at is null) >= 200 then
    raise exception 'Bir sınıfta en çok 200 kaynak bağlantısı olabilir; eskileri kaldırın.' using errcode = 'P0001';
  end if;

  select u.id into uyelik_id from public.organization_memberships as u
  where u.user_id = (select auth.uid()) and u.organization_id = sinif.organization_id and u.status = 'active'
  order by (u.role = 'teacher') desc
  limit 1;

  insert into public.class_resources (organization_id, class_id, subject_id, title, kind, external_id, created_by_membership_id)
  values (sinif.organization_id, target_class_id, target_subject_id, ad, cozum.kind, cozum.external_id, uyelik_id)
  returning id into yeni_id;

  insert into public.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (sinif.organization_id, sinif.branch_id, (select auth.uid()), 'class_resource.added', 'class_resource', yeni_id,
          jsonb_build_object('class_id', target_class_id, 'kind', cozum.kind, 'title', ad));
  return yeni_id;
end;
$$;

revoke all on function public.add_class_resource(uuid, text, text, uuid) from public, anon;
grant execute on function public.add_class_resource(uuid, text, text, uuid) to authenticated;

-- Aç: oynatma adresi yalnız yetkiliye, o an.
create function public.open_class_resource(target_resource_id uuid)
returns table (kind text, embed_url text, title text)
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
  embed_url := public.internal_resource_embed_url(k.kind, k.external_id);
  title := k.title;
  return next;
end;
$$;

revoke all on function public.open_class_resource(uuid) from public, anon;
grant execute on function public.open_class_resource(uuid) to authenticated;

-- Kaldır: arşivlenir.
create function public.archive_class_resource(target_resource_id uuid)
returns void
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
end;
$$;

revoke all on function public.archive_class_resource(uuid) from public, anon;
grant execute on function public.archive_class_resource(uuid) to authenticated;

-- Öğrencinin "Kaynaklar" bölümü: kayıtlı olduğu bütün sınıfların kaynakları
-- (öğrencinin Sınıflar bölümü yok). Bağlantı DÖNMEZ; açmak open_class_resource.
create function public.my_class_resources()
returns table (
  id uuid,
  title text,
  kind text,
  class_name text,
  subject_name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, k.title, k.kind, sinif.name, ders.name, k.created_at
  from public.class_resources as k
  join public.classes as sinif on sinif.id = k.class_id and sinif.archived_at is null
  left join public.subjects as ders on ders.id = k.subject_id
  where k.archived_at is null
    and not public.current_user_must_change_password()
    and exists (
      select 1
      from public.class_enrollments as kayit
      join public.students as ogrenci on ogrenci.id = kayit.student_id and ogrenci.archived_at is null
      join public.organization_memberships as uye
        on uye.user_id = ogrenci.auth_user_id
       and uye.organization_id = ogrenci.organization_id
       and uye.role = 'student'
       and uye.status = 'active'
      where kayit.class_id = k.class_id
        and kayit.archived_at is null
        and ogrenci.auth_user_id = (select auth.uid())
    )
  order by k.created_at desc
  limit 500;
$$;

revoke all on function public.my_class_resources() from public, anon;
grant execute on function public.my_class_resources() to authenticated;
