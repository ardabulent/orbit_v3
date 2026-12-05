-- U1b: öğretmenin kalıcı çevrim içi odası (karar 2026-12-06, kurum sahibi).
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; tek `delete from`, bir öğretmenin
-- odası kaldırıldığında çalışan set_online_teacher_room fonksiyonunun
-- gövdesindedir ve yalnız o öğretmenin oda satırını siler.
--
--   * Ayarlar → "Çevrim içi ders": her öğretmenin kalıcı Zoom/Meet/Teams
--     odası bir kez girilir; 30 dersi tek tek doldurmak gerekmez. Yönetici
--     bütün öğretmenlerinkini, öğretmen yalnız kendisininkini girer.
--   * Hangi adres açılır: dersin kendi bağlantısı → yoksa bugün o dersin
--     vekilinin odası (dersi o gün vekil verir) → yoksa dersin öğretmeninin
--     odası.
--   * Saklama ve denetim U1 ile aynı: kilitli tablo, adres hiçbir listede
--     dönmez, yalnız `join_online_lesson` ders saatinde verir.
--
-- Bir öğretmen aynı anda tek ders verdiği için kişisel oda çakışmaz. Tek
-- kurum bağlantısı seçeneği bu yüzden seçilmedi (aynı saatteki iki ders aynı
-- odaya düşerdi).

create table public.online_teacher_rooms (
  membership_id uuid primary key references public.organization_memberships (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  url text not null constraint online_teacher_rooms_url_length_check check (char_length(url) <= 500),
  updated_by_membership_id uuid,
  updated_at timestamptz not null default now()
);

comment on table public.online_teacher_rooms is
  'U1b: öğretmenin kalıcı çevrim içi ders odası. Kimse okuyamaz; adres yalnız join_online_lesson ile ders saatinde döner.';

create index online_teacher_rooms_organization_id_idx
  on public.online_teacher_rooms (organization_id);

alter table public.online_teacher_rooms enable row level security;
revoke all on public.online_teacher_rooms from anon, authenticated;

-- Dersin bugün açılacak adresi (yoksa null). Yalnız iç kullanım.
create function public.internal_online_lesson_url(target_entry_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select baglanti.url from public.online_lesson_links as baglanti
      where baglanti.entry_id = satir.id),
    (select oda.url
       from public.substitute_assignments as vekil
       join public.online_teacher_rooms as oda
         on oda.membership_id = vekil.substitute_membership_id
      where vekil.organization_id = satir.organization_id
        and vekil.absent_membership_id = satir.membership_id
        and vekil.archived_at is null
        and public.orbit_today() between vekil.starts_on and vekil.ends_on
      order by vekil.starts_on desc
      limit 1),
    (select oda.url from public.online_teacher_rooms as oda
      where oda.membership_id = satir.membership_id)
  )
  from public.schedule_entries as satir
  where satir.id = target_entry_id
    and satir.archived_at is null;
$$;

revoke all on function public.internal_online_lesson_url(uuid) from public, anon, authenticated;

-- Ekran bilgisi: `has_own_link` dersin kendi bağlantısı var mı (yoksa adres
-- öğretmenin odasından gelir). Dönüş biçimi değiştiği için yeniden kurulur.
drop function public.online_lessons(uuid[]);

create function public.online_lessons(target_entry_ids uuid[])
returns table (entry_id uuid, has_link boolean, has_own_link boolean, can_join boolean, can_edit boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select satir.id,
         adres.url is not null,
         baglanti.entry_id is not null,
         adres.url is not null and public.internal_can_join_online_lesson(satir.id),
         public.internal_can_edit_online_link(satir.id)
  from public.schedule_entries as satir
  cross join lateral (select public.internal_online_lesson_url(satir.id) as url) as adres
  left join public.online_lesson_links as baglanti on baglanti.entry_id = satir.id
  where satir.id = any ((coalesce(target_entry_ids, '{}'::uuid[]))[1:500])
    and satir.archived_at is null
    and (
      (adres.url is not null and public.internal_can_join_online_lesson(satir.id))
      or public.internal_can_edit_online_link(satir.id)
    );
$$;

revoke all on function public.online_lessons(uuid[]) from public, anon;
grant execute on function public.online_lessons(uuid[]) to authenticated;

-- "Derse katıl": U1 ile aynı denetimler; adres artık oda yedeğini de içerir.
create or replace function public.join_online_lesson(target_entry_id uuid)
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
  adres := public.internal_online_lesson_url(target_entry_id);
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

-- Odayı girebilir mi: kurum yöneticisi ya da kişinin kendisi. Oda yalnız
-- etkin öğretmen ya da yönetici üyeliğine girilir (programda ders veren).
create function public.internal_can_edit_online_room(target_membership_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships as uyelik
    where uyelik.id = target_membership_id
      and uyelik.status = 'active'
      and uyelik.role in ('teacher', 'admin')
      and not (select public.current_user_must_change_password())
      and (
        public.current_user_has_membership(uyelik.organization_id, null, array['admin'::public.app_role])
        or uyelik.id = any ((select public.current_user_active_membership_ids())::uuid[])
      )
  );
$$;

revoke all on function public.internal_can_edit_online_room(uuid) from public, anon, authenticated;

-- Ayarlar listesi: yönetici kurumun öğretmenlerini (ve programda ders veren
-- yöneticileri), öğretmen yalnız kendisini görür. Adres dönmez.
create function public.online_teacher_rooms(target_organization_id uuid)
returns table (membership_id uuid, display_name text, has_room boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select uyelik.id,
         coalesce(nullif(btrim(profil.display_name), ''), 'Adsız üye'),
         oda.membership_id is not null
  from public.organization_memberships as uyelik
  left join public.profiles as profil on profil.id = uyelik.user_id
  left join public.online_teacher_rooms as oda on oda.membership_id = uyelik.id
  where uyelik.organization_id = target_organization_id
    and uyelik.status = 'active'
    and (
      uyelik.role = 'teacher'
      or (uyelik.role = 'admin' and exists (
            select 1 from public.schedule_entries as satir
            where satir.membership_id = uyelik.id and satir.archived_at is null))
    )
    and public.internal_can_edit_online_room(uyelik.id)
  order by 2;
$$;

revoke all on function public.online_teacher_rooms(uuid) from public, anon;
grant execute on function public.online_teacher_rooms(uuid) to authenticated;

-- Odayı girer, değiştirir ya da (boş/null) kaldırır. Denetim izi adresi
-- yazmaz.
create function public.set_online_teacher_room(target_membership_id uuid, url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
  temiz text := nullif(btrim(url), '');
begin
  if not public.internal_can_edit_online_room(target_membership_id) then
    raise exception 'Bu odayı yalnız kurum yöneticisi ya da öğretmenin kendisi değiştirebilir.' using errcode = '42501';
  end if;
  select uyelik.organization_id into kurum
  from public.organization_memberships as uyelik where uyelik.id = target_membership_id;

  if temiz is null then
    delete from public.online_teacher_rooms where membership_id = target_membership_id;
    if found then
      insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
      values (kurum, (select auth.uid()), 'online_teacher_room.removed', 'organization_membership', target_membership_id, '{}'::jsonb);
    end if;
    return;
  end if;

  if not public.internal_online_url_is_allowed(temiz) then
    raise exception 'Yalnız Zoom, Google Meet ya da Microsoft Teams bağlantısı girilebilir (https:// ile başlayan).' using errcode = 'P0001';
  end if;

  insert into public.online_teacher_rooms (membership_id, organization_id, url, updated_by_membership_id, updated_at)
  values (target_membership_id, kurum, temiz, public.current_user_membership_id(), now())
  on conflict (membership_id) do update
    set url = excluded.url,
        updated_by_membership_id = excluded.updated_by_membership_id,
        updated_at = now();

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kurum, (select auth.uid()), 'online_teacher_room.updated', 'organization_membership', target_membership_id, '{}'::jsonb);
end;
$$;

revoke all on function public.set_online_teacher_room(uuid, text) from public, anon;
grant execute on function public.set_online_teacher_room(uuid, text) to authenticated;
