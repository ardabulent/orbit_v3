-- Yanlış defterine soru fotoğrafı (ana plan 4.21, B parçası, 2026-12-03).
--
-- Kurum sahibinin kararı: öğrenci sorunun fotoğrafını ekleyebilir, ama
-- sıkıştırılmış ve sınırlı. 4.19'da depo maliyeti yüzünden yüklemeyi yalnız
-- öğretmene açmıştık (ücretsiz plan 1 GB); bu defter o kararın bilinçli
-- istisnası ve şu sınırlarla:
--   * fotoğraf tarayıcıda küçültülür (JPG, ~300 KB); depo 512 KB üstünü ve
--     JPG dışını reddeder;
--   * kayıt başına bir fotoğraf; öğrenci başına en çok 200 (veritabanı
--     zorlar);
--   * sağlık kontrolü depo boyutunu (alarm 700 MB) ve sahipsiz dosyayı izler.
--
-- Yol: `<kurum>/<öğrenci>/<rastgele>.jpg`. Yalnız öğrencinin kendisi kendi
-- klasörüne yükler ve siler. Fotoğrafı, kaydını görebilen herkes görür
-- (öğrenci, velisi, okutan öğretmen, yönetici — kaydın okuma kuralı).
-- Kurum silinince `delete-organization` bu deponun klasörünü de siler.

-- 1 · Depo --------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mistake-photos', 'mistake-photos', false, 524288, array['image/jpeg']);

-- 2 · Kayıt ----------------------------------------------------------------------

alter table public.mistake_entries
  add constraint mistake_entries_photo_path_check
  check (
    photo_path is null
    or photo_path like organization_id::text || '/' || student_id::text || '/%'
  );

grant update (photo_path) on public.mistake_entries to authenticated;

create or replace function public.enforce_mistake_photo_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.photo_path is not null
     and new.photo_path is distinct from old.photo_path
     and (
       select count(*) from public.mistake_entries as kayit
       where kayit.student_id = new.student_id
         and kayit.photo_path is not null
         and kayit.id <> new.id
     ) >= 200 then
    raise exception 'Fotoğraf sınırına ulaşıldı (öğrenci başına 200). Eski bir kaydın fotoğrafını kaldırıp yeniden deneyin.'
      using errcode = '54000';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_mistake_photo_limit() from public, anon, authenticated;

create trigger mistake_entries_photo_limit
  before update of photo_path on public.mistake_entries
  for each row execute function public.enforce_mistake_photo_limit();

-- İz: fotoğrafın değiştiği yazılır, yolu yazılmaz.
drop trigger mistake_entries_audit_update on public.mistake_entries;
create trigger mistake_entries_audit_update
  after update on public.mistake_entries
  for each row execute function public.audit_row_change(
    'mistake_entry', 'subject_id', '~topic', '~note', 'status', '~photo_path');

-- 3 · Depo kuralları -------------------------------------------------------------

-- Yoldan öğrenci kimliği; yol beklenen biçimde değilse NULL.
create or replace function public.internal_student_from_photo_path(object_name text)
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

revoke all on function public.internal_student_from_photo_path(text) from public, anon;
grant execute on function public.internal_student_from_photo_path(text) to authenticated;

-- Okuma: fotoğrafı taşıyan kayıt görülebiliyorsa (kaydın kuralıyla süzülür)
-- ya da öğrencinin kendi klasörü (kayıt güncellenmeden önce silme/okuma
-- için; 4.19'da depo silmeden önce dosyayı okuma kuralıyla arıyordu).
create policy mistake_photos_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'mistake-photos'
    and (
      exists (
        select 1 from public.mistake_entries as kayit
        where kayit.photo_path = storage.objects.name
      )
      or (
        not (select public.current_user_must_change_password())
        and exists (
          select 1 from public.students as ogrenci
          where ogrenci.id = public.internal_student_from_photo_path(storage.objects.name)
            and ogrenci.id = any ((select public.current_user_own_student_ids())::uuid[])
            and storage.objects.name like ogrenci.organization_id::text || '/' || ogrenci.id::text || '/%'
        )
      )
    )
  );

create policy mistake_photos_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'mistake-photos'
    and not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.students as ogrenci
      where ogrenci.id = public.internal_student_from_photo_path(storage.objects.name)
        and ogrenci.id = any ((select public.current_user_own_student_ids())::uuid[])
        and storage.objects.name like ogrenci.organization_id::text || '/' || ogrenci.id::text || '/%'
    )
  );

create policy mistake_photos_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'mistake-photos'
    and not (select public.current_user_must_change_password())
    and exists (
      select 1 from public.students as ogrenci
      where ogrenci.id = public.internal_student_from_photo_path(storage.objects.name)
        and ogrenci.id = any ((select public.current_user_own_student_ids())::uuid[])
        and storage.objects.name like ogrenci.organization_id::text || '/' || ogrenci.id::text || '/%'
    )
  );

-- 4 · Gözetim --------------------------------------------------------------------

create or replace function public.mistake_photo_orphan_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from storage.objects as nesne
  where nesne.bucket_id = 'mistake-photos'
    and not exists (
      select 1 from public.mistake_entries as kayit
      where kayit.photo_path = nesne.name
    );
$$;

comment on function public.mistake_photo_orphan_count() is
  'Kaydı olmayan yanlış defteri fotoğrafı sayısı (4.21 B). Yalnız sağlık kontrolü (servis bağlantısı) okur.';

revoke all on function public.mistake_photo_orphan_count() from public, anon, authenticated;
