-- Öğrenci profil kartında velisinin adını görür (pilot planı Y2 eki,
-- 2026-12-04; kurum sahibinin kararı "evet görünsün").
--
-- `guardians_select` GENİŞLETİLMEDİ. Veli satırı `phone` ve `search_key`
-- (telefonu içerir) taşıyor ve RLS sütun gizleyemez: satırı açmak telefonu
-- da açardı. Bunun yerine #228'deki `class_staff_names` deseni: yalnız ad
-- döndüren, kapsamını içeride çözen bir `security definer` fonksiyon.
--
-- Kapsam: çağıranın KENDİ öğrenci kaydına (students.auth_user_id = auth.uid())
-- arşivlenmemiş bağla bağlı, arşivlenmemiş veliler. Başka öğrencinin velisi,
-- öğretmen, yönetici — hiçbiri bu fonksiyondan satır almaz; onların zaten
-- kendi okuma yolları var. Şifre değiştirme kilidi diğer okuma yollarıyla
-- aynı: kilitliyken boş.

create or replace function public.my_guardian_names()
returns table (guardian_id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select veli.id, veli.full_name
  from public.students as ogrenci
  join public.student_guardians as bag
    on bag.student_id = ogrenci.id
   and bag.organization_id = ogrenci.organization_id
   and bag.archived_at is null
  join public.guardians as veli
    on veli.id = bag.guardian_id
   and veli.organization_id = bag.organization_id
   and veli.archived_at is null
  where ogrenci.auth_user_id = (select auth.uid())
    and ogrenci.archived_at is null
    and not (select public.current_user_must_change_password())
  order by veli.full_name;
$$;

comment on function public.my_guardian_names() is
  'Çağıran öğrencinin kendi velilerinin adları (profil kartı, 2026-12-04). Yalnız `full_name` döner; `guardians` satırı açılmaz, çünkü aynı satır telefonu taşır ve RLS sütun gizleyemez. Öğrenci olmayan çağıran boş küme alır.';

revoke all on function public.my_guardian_names() from public, anon;
grant execute on function public.my_guardian_names() to authenticated;
