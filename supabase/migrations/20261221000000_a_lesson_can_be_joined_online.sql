-- U1: çevrim içi ders — "Derse katıl" (karar 2026-12-06, kurum sahibi).
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; tek `delete from`, kullanıcı bir dersin
-- bağlantısını kaldırdığında çalışan set_online_lesson_link fonksiyonunun gövdesindedir
-- ve yalnız o dersin bağlantı satırını siler.
--
--   * Bağlantı ders programının her satırına ayrıdır (ör. 12-A Pazartesi
--     09:00 Matematik). Yönetici ya da o dersin öğretmeni girer; girildikten
--     sonra hiçbir ekranda görünmez, yalnız "bağlantı var" bilgisi döner.
--   * Kabul edilen adresler: Zoom, Google Meet, Microsoft Teams (https).
--     Başka bir adres reddedilir; sahte bir site bağlantısı girilemesin.
--   * "Derse katıl" sunucuda denetlenir: o sınıfa kayıtlı etkin öğrenci, ya
--     da dersin öğretmeni ya da o gün vekili; yalnız ders saatinde
--     (başlangıçtan 10 dk önce – bitiş; bitişi yazılmamış derste 1 saat,
--     Türkiye saati — QR yoklamayla aynı pencere). Ancak o zaman adres
--     döner ve giriş kaydedilir.
--   * Giriş yoklamaya yazılmaz; öğretmen yoklama ekranında "Zoom'a girdi
--     19:02" ipucunu görür, işareti yine kendisi koyar.
--
-- Saklama (karar): kilitli tablo — RLS açık, politika yok, yetki geri
-- alındı (QR imza anahtarıyla aynı kalıp). Kullanıcıdan korur; veritabanının
-- tam kopyasını ele geçireni korumaz (yedekler ayrıca şifreli). Gerçek
-- şifreleme ve panel sırrı bilinçli olarak seçilmedi (DECISION_LOG "U1").
--
-- Zoom'un kendi API'si kullanılmaz; yalnız düz bağlantı (taşınabilirlik ve
-- ücretsiz-önce). Derse giren Zoom içinde toplantı numarasını görebilir;
-- bekleme odası ve şifre kurumun Zoom hesabında açılır.

create table public.online_lesson_links (
  entry_id uuid primary key references public.schedule_entries (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  url text not null constraint online_lesson_links_url_length_check check (char_length(url) <= 500),
  updated_by_membership_id uuid,
  updated_at timestamptz not null default now()
);

comment on table public.online_lesson_links is
  'U1: ders programı satırının çevrim içi ders bağlantısı. Kimse okuyamaz; adres yalnız join_online_lesson ile ders saatinde döner.';

create index online_lesson_links_organization_id_idx
  on public.online_lesson_links (organization_id);

alter table public.online_lesson_links enable row level security;
revoke all on public.online_lesson_links from anon, authenticated;

-- Her kişinin o dersteki İLK girişi (tekrar basmak yeni satır yazmaz).
create table public.online_lesson_joins (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  entry_id uuid not null references public.schedule_entries (id) on delete cascade,
  lesson_date date not null,
  user_id uuid not null,
  student_id uuid,
  joined_at timestamptz not null default now(),
  constraint online_lesson_joins_once unique (entry_id, lesson_date, user_id)
);

comment on table public.online_lesson_joins is
  'U1: "Derse katıl" izi — kişi başına derste ilk giriş. Yoklamaya yazılmaz; öğretmene ipucu olarak gösterilir.';

create index online_lesson_joins_organization_id_idx
  on public.online_lesson_joins (organization_id);

alter table public.online_lesson_joins enable row level security;
revoke all on public.online_lesson_joins from anon, authenticated;

-- Yalnız https ve yalnız üç uygulamanın alan adı (alt alan adları dahil:
-- kurum.zoom.us). Boşluk, kullanıcı adı (`@`) ve başka port reddedilir.
create function public.internal_online_url_is_allowed(url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select url is not null
     and char_length(url) <= 500
     and url !~ '[\s@\\]'
     and lower(url) ~ '^https://([a-z0-9-]+\.)*(zoom\.us|zoom\.com|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com)(/|\?|#|$)';
$$;

revoke all on function public.internal_online_url_is_allowed(text) from public, anon, authenticated;

-- Bağlantıyı girebilir mi: yönetici (program yazma kuralıyla aynı) ya da
-- satırın öğretmeni.
create function public.internal_can_edit_online_link(target_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.schedule_entries as satir
    where satir.id = target_entry_id
      and satir.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        public.current_user_has_membership(satir.organization_id, null, array['admin'::public.app_role])
        or satir.membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
      )
  );
$$;

revoke all on function public.internal_can_edit_online_link(uuid) from public, anon, authenticated;

-- Derse katılabilen öğrencinin kaydı (yoksa null).
create function public.internal_online_student(target_entry_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select kisi.id
  from public.schedule_entries as satir
  join public.class_enrollments as kayit
    on kayit.class_id = satir.class_id
   and kayit.archived_at is null
  join public.students as kisi
    on kisi.id = kayit.student_id
   and kisi.organization_id = satir.organization_id
   and kisi.archived_at is null
  join public.organization_memberships as uyelik
    on uyelik.user_id = kisi.auth_user_id
   and uyelik.organization_id = satir.organization_id
   and uyelik.role = 'student'
   and uyelik.status = 'active'
  where satir.id = target_entry_id
    and kisi.auth_user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.internal_online_student(uuid) from public, anon, authenticated;

-- Derse katılabilir mi: kayıtlı öğrenci, satırın öğretmeni ya da bugün
-- o öğretmenin vekili.
create function public.internal_can_join_online_lesson(target_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not (select public.current_user_must_change_password())
     and (
       public.internal_online_student(target_entry_id) is not null
       or exists (
         select 1
         from public.schedule_entries as satir
         where satir.id = target_entry_id
           and satir.archived_at is null
           and (
             satir.membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
             or exists (
               select 1
               from public.substitute_assignments as vekil
               where vekil.organization_id = satir.organization_id
                 and vekil.absent_membership_id = satir.membership_id
                 and vekil.archived_at is null
                 and vekil.substitute_membership_id = any ((select public.current_user_active_membership_ids())::uuid[])
                 and public.orbit_today() between vekil.starts_on and vekil.ends_on
             )
           )
       )
     );
$$;

revoke all on function public.internal_can_join_online_lesson(uuid) from public, anon, authenticated;

-- Ders şu an sürüyor mu (bugünün günü, 10 dk önce – bitiş).
create function public.internal_online_lesson_is_on(target_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.schedule_entries as satir
    where satir.id = target_entry_id
      and satir.archived_at is null
      and satir.day_of_week = extract(isodow from public.orbit_today())::int
      and (now() at time zone 'Europe/Istanbul')::time
          between satir.starts_at - interval '10 minutes'
              and coalesce(satir.ends_at, satir.starts_at + interval '1 hour')
  );
$$;

revoke all on function public.internal_online_lesson_is_on(uuid) from public, anon, authenticated;

-- Ekranlar için: verilen satırlardan bağlantısı olanlar ya da çağıranın
-- bağlantı girebildikleri. Adres ASLA dönmez.
create function public.online_lessons(target_entry_ids uuid[])
returns table (entry_id uuid, has_link boolean, can_join boolean, can_edit boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select satir.id,
         baglanti.entry_id is not null,
         baglanti.entry_id is not null and public.internal_can_join_online_lesson(satir.id),
         public.internal_can_edit_online_link(satir.id)
  from public.schedule_entries as satir
  left join public.online_lesson_links as baglanti on baglanti.entry_id = satir.id
  where satir.id = any ((coalesce(target_entry_ids, '{}'::uuid[]))[1:500])
    and satir.archived_at is null
    and (
      (baglanti.entry_id is not null and public.internal_can_join_online_lesson(satir.id))
      or public.internal_can_edit_online_link(satir.id)
    );
$$;

revoke all on function public.online_lessons(uuid[]) from public, anon;
grant execute on function public.online_lessons(uuid[]) to authenticated;

-- Bağlantıyı girer, değiştirir ya da (boş/null) kaldırır. Denetim izi
-- adresi yazmaz.
create function public.set_online_lesson_link(target_entry_id uuid, url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir public.schedule_entries;
  temiz text := nullif(btrim(url), '');
begin
  if not public.internal_can_edit_online_link(target_entry_id) then
    raise exception 'Bu dersin bağlantısını yalnız yönetici ya da dersin öğretmeni değiştirebilir.' using errcode = '42501';
  end if;
  select * into satir from public.schedule_entries as s where s.id = target_entry_id;

  if temiz is null then
    delete from public.online_lesson_links where entry_id = target_entry_id;
    if found then
      insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
      values (satir.organization_id, (select auth.uid()), 'online_lesson_link.removed', 'schedule_entry', target_entry_id, '{}'::jsonb);
    end if;
    return;
  end if;

  if not public.internal_online_url_is_allowed(temiz) then
    raise exception 'Yalnız Zoom, Google Meet ya da Microsoft Teams bağlantısı girilebilir (https:// ile başlayan).' using errcode = 'P0001';
  end if;

  insert into public.online_lesson_links (entry_id, organization_id, url, updated_by_membership_id, updated_at)
  values (target_entry_id, satir.organization_id, temiz, public.current_user_membership_id(), now())
  on conflict (entry_id) do update
    set url = excluded.url,
        updated_by_membership_id = excluded.updated_by_membership_id,
        updated_at = now();

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (satir.organization_id, (select auth.uid()), 'online_lesson_link.updated', 'schedule_entry', target_entry_id, '{}'::jsonb);
end;
$$;

revoke all on function public.set_online_lesson_link(uuid, text) from public, anon;
grant execute on function public.set_online_lesson_link(uuid, text) to authenticated;

-- "Derse katıl": denetler, ilk girişi kaydeder, adresi döndürür.
create function public.join_online_lesson(target_entry_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir public.schedule_entries;
  adres text;
begin
  if not public.internal_can_join_online_lesson(target_entry_id) then
    raise exception 'Bu derse katılamazsınız.' using errcode = '42501';
  end if;
  select * into satir from public.schedule_entries as s where s.id = target_entry_id;
  select baglanti.url into adres from public.online_lesson_links as baglanti where baglanti.entry_id = target_entry_id;
  if adres is null then
    raise exception 'Bu dersin çevrim içi bağlantısı yok.' using errcode = 'P0001';
  end if;
  if not public.internal_online_lesson_is_on(target_entry_id) then
    raise exception 'Derse katılma ders saatinde açılır (başlangıçtan 10 dakika önce ile ders bitişi arası).' using errcode = 'P0001';
  end if;

  insert into public.online_lesson_joins (organization_id, entry_id, lesson_date, user_id, student_id)
  values (satir.organization_id, target_entry_id, public.orbit_today(), (select auth.uid()),
          public.internal_online_student(target_entry_id))
  on conflict (entry_id, lesson_date, user_id) do nothing;

  return adres;
end;
$$;

revoke all on function public.join_online_lesson(uuid) from public, anon;
grant execute on function public.join_online_lesson(uuid) to authenticated;

-- Yoklama ekranı için ipucu: bu oturumun dersine "Derse katıl" ile giren
-- öğrenciler ve ilk giriş saatleri. Yalnız yoklamayı alabilen görür.
create function public.online_lesson_joins_for_session(target_session_id uuid)
returns table (student_id uuid, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_can_record_attendance(target_session_id) then
    raise exception 'Bu dersin yoklamasını göremezsiniz.' using errcode = '42501';
  end if;

  return query
  select giris.student_id, min(giris.joined_at)
  from public.attendance_sessions as oturum
  join public.schedule_entries as satir
    on satir.class_id = oturum.class_id
   and satir.organization_id = oturum.organization_id
   and satir.starts_at = oturum.starts_at
   and satir.subject_id is not distinct from oturum.subject_id
   and satir.day_of_week = extract(isodow from oturum.session_date)::int
  join public.online_lesson_joins as giris
    on giris.entry_id = satir.id
   and giris.lesson_date = oturum.session_date
   and giris.student_id is not null
  where oturum.id = target_session_id
  group by giris.student_id;
end;
$$;

revoke all on function public.online_lesson_joins_for_session(uuid) from public, anon;
grant execute on function public.online_lesson_joins_for_session(uuid) to authenticated;
