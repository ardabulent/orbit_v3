-- S0: yazı ve dosya sınırları sunucuda da tutulur (2026-12-06 analizi;
-- kurum sahibi "uygundur").
--
-- 1. Kullanıcının doğrudan yazabildiği (sütun yetkisi olan) ve sunucuda
--    uzunluk sınırı olmayan altı metin alanı vardı. Ekranda sınır olsa bile
--    doğrudan istekle megabaytlarca yazı yazılabiliyordu. Sınırlar formlara
--    da kondu (`maxLength`); asıl sınır burası:
--      duyuru metni 5000 · ödev açıklaması 5000 · görev ayrıntısı 2000 ·
--      takvim alt başlığı 200 · sınıf program adı 60 · profil resmi adresi 500
--    Canlıda ölçüldü (2026-12-06): en uzun değerler 4 karakterin altında;
--    sınır mevcut veriyi kırmaz.
-- 2. Bir ödeve en çok 10 dosya. Ek kaydı kilitli sayımla (aynı ödeve aynı
--    anda iki ekleme birbirini görmeden geçmesin) ve depoda klasör başına
--    sayımla: istemci önce dosyayı yükler, sonra kaydı yazar; kayıt
--    yazmadan doğrudan depoya yükleyen sınırı atlayamasın.
-- 3. Yanlış defteri fotoğrafı: öğrenci başına 200 sınırı kayıtta vardı
--    (20261208000000), depoya doğrudan yüklemede yoktu; depoya da kondu.
--
-- Depo sayımı tam eşzamanlı değildir: aynı klasöre aynı anda gönderilen
-- birkaç yükleme sınırı en çok o sayı kadar aşabilir. Kayıt sınırı
-- kesindir; fazla dosya kayıtsız kalır ve gece sağlık kontrolünde sahipsiz
-- dosya olarak sayılır (`homework_orphan_file_count`).

-- 1 · Metin sınırları ------------------------------------------------------

alter table public.daily_feed_posts
  add constraint daily_feed_posts_body_length_check check (char_length(body) <= 5000);
alter table public.homework_assignments
  add constraint homework_assignments_description_length_check check (char_length(description) <= 5000);
alter table public.tasks
  add constraint tasks_detail_length_check check (char_length(detail) <= 2000);
alter table public.calendar_events
  add constraint calendar_events_subtitle_length_check check (char_length(subtitle) <= 200);
alter table public.classes
  add constraint classes_program_length_check check (char_length(program) <= 60);
alter table public.profiles
  add constraint profiles_avatar_url_length_check check (char_length(avatar_url) <= 500);

-- 2 · Ödev başına en çok 10 dosya ---------------------------------------------

create function public.enforce_homework_attachment_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('orbit-homework-files:' || new.homework_id::text, 0));
  if (select count(*) from public.homework_attachments as ek
      where ek.homework_id = new.homework_id) >= 10 then
    raise exception 'Bir ödeve en çok 10 dosya eklenebilir; önce bir eki kaldırın.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_homework_attachment_limit() from public, anon, authenticated;

create trigger homework_attachments_limit
  before insert on public.homework_attachments
  for each row execute function public.enforce_homework_attachment_limit();

-- Depoda bir ödevin klasöründeki dosya sayısı. Depo kuralı `authenticated`
-- olarak çalıştığı için çağrılabilir olmalı; yalnız sayı döner, ad dönmez.
create function public.internal_homework_file_count(target_homework_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from storage.objects as dosya
  join public.homework_assignments as odev on odev.id = target_homework_id
  where dosya.bucket_id = 'homework-files'
    and dosya.name like odev.organization_id::text || '/' || odev.id::text || '/%';
$$;

revoke all on function public.internal_homework_file_count(uuid) from public, anon;
grant execute on function public.internal_homework_file_count(uuid) to authenticated;

drop policy homework_files_insert on storage.objects;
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
        and public.internal_homework_file_count(odev.id) < 10
    )
  );

-- 3 · Yanlış defteri fotoğrafı: depoda da öğrenci başına 200 ---------------------

create function public.internal_student_photo_count(target_student_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from storage.objects as dosya
  join public.students as ogrenci on ogrenci.id = target_student_id
  where dosya.bucket_id = 'mistake-photos'
    and dosya.name like ogrenci.organization_id::text || '/' || ogrenci.id::text || '/%';
$$;

revoke all on function public.internal_student_photo_count(uuid) from public, anon;
grant execute on function public.internal_student_photo_count(uuid) to authenticated;

drop policy mistake_photos_insert on storage.objects;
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
        and public.internal_student_photo_count(ogrenci.id) < 200
    )
  );
