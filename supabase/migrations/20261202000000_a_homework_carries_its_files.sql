-- Ödeve dosya eki (ana plan 4.19, karar 2026-12-01 / 2026-12-02).
--
-- Kararlar:
--   * Yalnız öğretmen ve yönetici ekler; öğrenci teslim dosyası yok (Supabase
--     ücretsiz planı 1 GB dosya alanı veriyor).
--   * Dosya başına en çok 10 MB; PDF, JPG, PNG, DOCX.
--   * Depo gizli; dosya süreli imzalı bağlantıyla açılır.
--   * Eki, ödevi görebilen herkes görür (öğrenci, veli, öğretmen, yönetici):
--     okuma kuralı ödevin kendi okuma kuralına bırakılır.
--   * Kurum silinince dosyalar da silinir: `delete-organization` Edge Function'ı
--     veritabanı silmesinden sonra kurumun klasörünü Storage API ile boşaltır
--     (Supabase depo satırlarının SQL ile silinmesine izin vermez).
--
-- Dosya yolu: `<kurum>/<ödev>/<rastgele>-<ad>` — depo kuralları yolu okur.
--
-- Taşınabilirlik (AGENTS.md kısıt 6): dosya içeriği S3 uyumlu depoda, kayıt
-- düz bir Postgres tablosunda; yetki SQL'de.

-- 1 · Depo ------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'homework-files',
  'homework-files',
  false,
  10485760,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2 · Kayıt tablosu -----------------------------------------------------------

create table public.homework_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  homework_id uuid not null references public.homework_assignments (id) on delete cascade,
  object_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in (
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_by_membership_id uuid references public.organization_memberships (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Yol, satırın kurumu ve ödeviyle başlamak zorunda: depo kuralları yolu
  -- okuyor, satır başka bir ödevin dosyasını gösteremez.
  constraint homework_attachments_path_matches check (
    object_path like organization_id::text || '/' || homework_id::text || '/%'
  )
);

create index homework_attachments_homework_idx
  on public.homework_attachments (homework_id);
create index homework_attachments_organization_idx
  on public.homework_attachments (organization_id);
create index homework_attachments_uploader_idx
  on public.homework_attachments (uploaded_by_membership_id);

comment on table public.homework_attachments is
  'Ödev ekleri (4.19). Dosya `homework-files` deposunda; bu satır onun kaydı. Okuma ödevin okuma kuralına bağlı; ekleme ve silme yalnız yönetici ve sınıfın öğretmeni.';

alter table public.homework_attachments enable row level security;

-- Ödevi görebilen eki görür: alt sorgu ödevin kendi okuma kuralıyla süzülür
-- (yetki fonksiyonu satır değeriyle çağrılmaz — `reads_authorized_once`).
create policy homework_attachments_select
  on public.homework_attachments
  for select
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.homework_assignments as odev
      where odev.id = homework_attachments.homework_id
    )
  );

create policy homework_attachments_insert_authorized
  on public.homework_attachments
  for insert
  to authenticated
  with check (
    not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.homework_assignments as odev
      where odev.id = homework_attachments.homework_id
        and odev.organization_id = homework_attachments.organization_id
        and (
          public.current_user_has_membership(odev.organization_id, null, array['admin']::public.app_role[])
          or public.current_user_teaches_class(odev.class_id)
        )
    )
  );

create policy homework_attachments_delete_authorized
  on public.homework_attachments
  for delete
  to authenticated
  using (
    not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.homework_assignments as odev
      where odev.id = homework_attachments.homework_id
        and (
          public.current_user_has_membership(odev.organization_id, null, array['admin']::public.app_role[])
          or public.current_user_teaches_class(odev.class_id)
        )
    )
  );

grant select, delete on public.homework_attachments to authenticated;
grant insert (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
  on public.homework_attachments to authenticated;

-- Ekleyen üyelik sunucuda yazılır; istemci başkası adına ekleyemez.
create or replace function public.set_homework_attachment_uploader()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select uyelik.id into new.uploaded_by_membership_id
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.organization_id = new.organization_id
    and uyelik.status = 'active'
  limit 1;
  return new;
end;
$$;

revoke all on function public.set_homework_attachment_uploader() from public, anon, authenticated;

create trigger homework_attachments_set_uploader
  before insert on public.homework_attachments
  for each row execute function public.set_homework_attachment_uploader();

-- Her yazma iz bırakır (`every_write_leaves_a_trace`). Ekleme ortak iz
-- fonksiyonuyla; `audit_row_change` silmeyi tanımadığı için kaldırma kendi
-- küçük fonksiyonuyla (`homework_attachment.removed`).
create trigger homework_attachments_audit_insert
  after insert on public.homework_attachments
  for each row execute function public.audit_row_change(
    'homework_attachment', 'homework_id', 'file_name', 'mime_type', 'size_bytes'
  );

create or replace function public.audit_homework_attachment_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    old.organization_id,
    auth.uid(),
    'homework_attachment.removed',
    'homework_attachment',
    old.id,
    jsonb_build_object('homework_id', old.homework_id, 'file_name', old.file_name)
  );
  return null;
end;
$$;

revoke all on function public.audit_homework_attachment_removed() from public, anon, authenticated;

create trigger homework_attachments_audit_delete
  after delete on public.homework_attachments
  for each row execute function public.audit_homework_attachment_removed();

-- 3 · Depo kuralları -----------------------------------------------------------

-- Yoldan ödev kimliği; yol beklenen biçimde değilse NULL (kural reddeder,
-- tür dönüşümü hatası fırlatmaz).
create or replace function public.internal_homework_from_object_path(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 2)::uuid
  end;
$$;

-- Önce kaldır, sonra ver: depo kuralları `authenticated` olarak çalışır.
revoke all on function public.internal_homework_from_object_path(text) from public, anon;
grant execute on function public.internal_homework_from_object_path(text) to authenticated;

-- Okuma: kaydı görülebilen dosya (kayıt ödevin okuma kuralıyla süzülür) ya
-- da ödevi yönetebilenin kendi ödev klasöründeki dosya. İkincisi gerekli:
-- depo bir dosyayı silmeden önce onu okuma kuralıyla arar; kayıt önce
-- silindiği için yalnız birinci koşul olsaydı silme sessizce hiçbir şey
-- yapmazdı (2026-12-02, yerelde ölçüldü).
create policy homework_files_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'homework-files'
    and (
      exists (
        select 1 from public.homework_attachments as ek
        where ek.object_path = storage.objects.name
      )
      or (
        not (select public.current_user_must_change_password())
        and exists (
          select 1 from public.homework_assignments as odev
          where odev.id = public.internal_homework_from_object_path(storage.objects.name)
            and storage.objects.name like odev.organization_id::text || '/' || odev.id::text || '/%'
            and (
              public.current_user_has_membership(odev.organization_id, null, array['admin']::public.app_role[])
              or public.current_user_teaches_class(odev.class_id)
            )
        )
      )
    )
  );

-- Yükleme ve silme: ödevi yönetebilen (yönetici ya da sınıfın öğretmeni),
-- yol kurumla ve ödevle başlıyorsa.
create policy homework_files_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'homework-files'
    and not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.homework_assignments as odev
      where odev.id = public.internal_homework_from_object_path(storage.objects.name)
        and storage.objects.name like odev.organization_id::text || '/' || odev.id::text || '/%'
        and (
          public.current_user_has_membership(odev.organization_id, null, array['admin']::public.app_role[])
          or public.current_user_teaches_class(odev.class_id)
        )
    )
  );

create policy homework_files_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'homework-files'
    and not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.homework_assignments as odev
      where odev.id = public.internal_homework_from_object_path(storage.objects.name)
        and storage.objects.name like odev.organization_id::text || '/' || odev.id::text || '/%'
        and (
          public.current_user_has_membership(odev.organization_id, null, array['admin']::public.app_role[])
          or public.current_user_teaches_class(odev.class_id)
        )
    )
  );

-- 4 · Sahipsiz dosya sayısı (sağlık kontrolü okur) ---------------------------

create or replace function public.homework_orphan_file_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from storage.objects as nesne
  where nesne.bucket_id = 'homework-files'
    and not exists (
      select 1 from public.homework_attachments as ek
      where ek.object_path = nesne.name
    );
$$;

comment on function public.homework_orphan_file_count() is
  'Kaydı olmayan ödev dosyası sayısı (4.19). Kurum boşaltılıp henüz silinmediyse ya da bir silme yarıda kaldıysa artar. Yalnız sağlık kontrolü (servis bağlantısı) okur.';

revoke all on function public.homework_orphan_file_count() from public, anon, authenticated;
