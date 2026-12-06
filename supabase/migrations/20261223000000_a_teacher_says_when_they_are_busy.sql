-- U2: öğretmenin uygunluğu ve ders formunda kaydetmeden önce uyarı
-- (karar 2026-12-06, kurum sahibi; dört soruda da önerilen seçildi).
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; tek `delete from`, bir "uygun
-- değilim" aralığı kaldırıldığında çalışan remove_teacher_unavailability
-- fonksiyonunun gövdesindedir ve yalnız o aralığı siler.
--
--   * Öğretmen haftalık "uygun değilim" aralıklarını girer: gün + saat
--     aralığı, isteğe bağlı kısa not. Öğretmen kendisininkini, yönetici
--     herkesinkini girer ve kaldırır.
--   * Uygunluk dışı saate ders konabilir: ders formunda uyarı çıkar, son söz
--     yöneticinindir (kesin engel yok — tetikleyici eklenmez).
--   * Öğretmen kendi uygunluğuna, var olan bir dersiyle çakışan bir aralık
--     eklerse kurumun yöneticilerine uygulama içi bildirim gider. Program
--     kendiliğinden değişmez. Yöneticinin kendi girdiği aralık bildirim
--     üretmez (uyarıyı ekranda zaten görür).
--   * Ders formu kaydetmeden önce `schedule_entry_warnings` ile sınıf,
--     öğretmen ve derslik çakışmasını ve öğretmenin uygunluğunu sorar.
--     Çakışma kuralları yine tetikleyicilerdedir (20261029000000,
--     20261030000000); bu fonksiyon yalnız aynı cümleleri önceden söyler.
--
-- Kişisel veri değildir: aralık ve not ders programı kuralıdır. Not en çok
-- 120 karakter; yalnız öğretmenin kendisi ve yönetici görür.

create table public.teacher_unavailability (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  membership_id uuid not null references public.organization_memberships (id) on delete cascade,
  day_of_week smallint not null
    constraint teacher_unavailability_day_check check (day_of_week between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  note text
    constraint teacher_unavailability_note_length_check check (char_length(note) <= 120),
  created_by_membership_id uuid,
  created_at timestamptz not null default now(),
  constraint teacher_unavailability_range_check check (ends_at > starts_at)
);

comment on table public.teacher_unavailability is
  'U2: öğretmenin haftalık "uygun değilim" aralıkları. Yalnız RPC ile okunur ve yazılır (öğretmenin kendisi ya da yönetici).';

create index teacher_unavailability_organization_id_idx
  on public.teacher_unavailability (organization_id);
create index teacher_unavailability_membership_day_idx
  on public.teacher_unavailability (membership_id, day_of_week);

alter table public.teacher_unavailability enable row level security;
revoke all on public.teacher_unavailability from anon, authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in (
    'message', 'announcement', 'homework', 'exam_result', 'attendance', 'exam',
    'weekly_report', 'question', 'answer', 'payment', 'schedule'
  ));

-- Uygunluğu girebilir ya da görebilir mi: kurum yöneticisi ya da kişinin
-- kendisi; hedef etkin öğretmen ya da yönetici üyeliğidir.
create function public.internal_can_edit_availability(target_membership_id uuid)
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

revoke all on function public.internal_can_edit_availability(uuid) from public, anon, authenticated;

-- "Salı 13:00–18:00"
create function public.internal_day_range_text(target_day smallint, target_starts time, target_ends time)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'])[target_day]
         || ' ' || to_char(target_starts, 'HH24:MI') || '–' || to_char(target_ends, 'HH24:MI');
$$;

revoke all on function public.internal_day_range_text(smallint, time, time) from public, anon, authenticated;

-- Öğretmenin bu saat aralığına düşen "uygun değilim" aralığı (yoksa null).
create function public.internal_unavailability_text(
  target_membership_id uuid,
  target_day smallint,
  target_starts time,
  target_ends time
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select format(
           '%s bu saatte uygun değil: %s%s.',
           coalesce(nullif(btrim(profil.display_name), ''), 'Öğretmen'),
           public.internal_day_range_text(aralik.day_of_week, aralik.starts_at, aralik.ends_at),
           coalesce(' (' || nullif(btrim(aralik.note), '') || ')', '')
         )
  from public.teacher_unavailability as aralik
  join public.organization_memberships as uyelik on uyelik.id = aralik.membership_id
  left join public.profiles as profil on profil.id = uyelik.user_id
  where aralik.membership_id = target_membership_id
    and aralik.day_of_week = target_day
    and public.internal_lesson_minutes(aralik.starts_at, aralik.ends_at)
        && public.internal_lesson_minutes(target_starts, target_ends)
  order by aralik.starts_at
  limit 1;
$$;

revoke all on function public.internal_unavailability_text(uuid, smallint, time, time) from public, anon, authenticated;

-- Öğretmenin uygun olmadığı saate düşen etkin ders sayısı.
create function public.internal_lessons_outside_availability(target_membership_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct ders.id)::integer
  from public.schedule_entries as ders
  join public.teacher_unavailability as aralik
    on aralik.membership_id = ders.membership_id
   and aralik.day_of_week = ders.day_of_week
   and public.internal_lesson_minutes(aralik.starts_at, aralik.ends_at)
       && public.internal_lesson_minutes(ders.starts_at, ders.ends_at)
  where ders.membership_id = target_membership_id
    and ders.archived_at is null;
$$;

revoke all on function public.internal_lessons_outside_availability(uuid) from public, anon, authenticated;

-- Yönetici listesi: kurumun öğretmenleri (ve programda dersi olan
-- yöneticiler), aralık sayısı ve uygunluk dışı ders sayısıyla. Öğretmen
-- yalnız kendisini görür.
create function public.availability_teachers(target_organization_id uuid)
returns table (membership_id uuid, display_name text, block_count integer, lessons_outside integer)
language sql
stable
security definer
set search_path = ''
as $$
  select uyelik.id,
         coalesce(nullif(btrim(profil.display_name), ''), 'Adsız üye'),
         (select count(*)::integer from public.teacher_unavailability as aralik
           where aralik.membership_id = uyelik.id),
         public.internal_lessons_outside_availability(uyelik.id)
  from public.organization_memberships as uyelik
  left join public.profiles as profil on profil.id = uyelik.user_id
  where uyelik.organization_id = target_organization_id
    and uyelik.status = 'active'
    and (
      uyelik.role = 'teacher'
      or (uyelik.role = 'admin' and exists (
            select 1 from public.schedule_entries as satir
            where satir.membership_id = uyelik.id and satir.archived_at is null))
    )
    and public.internal_can_edit_availability(uyelik.id)
  order by 2;
$$;

revoke all on function public.availability_teachers(uuid) from public, anon;
grant execute on function public.availability_teachers(uuid) to authenticated;

-- Bir öğretmenin aralıkları (ve her aralığa düşen ders sayısı).
create function public.teacher_unavailability(target_membership_id uuid)
returns table (id uuid, day_of_week smallint, starts_at time, ends_at time, note text, lesson_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select aralik.id, aralik.day_of_week, aralik.starts_at, aralik.ends_at, aralik.note,
         (select count(*)::integer from public.schedule_entries as ders
           where ders.membership_id = aralik.membership_id
             and ders.day_of_week = aralik.day_of_week
             and ders.archived_at is null
             and public.internal_lesson_minutes(ders.starts_at, ders.ends_at)
                 && public.internal_lesson_minutes(aralik.starts_at, aralik.ends_at))
  from public.teacher_unavailability as aralik
  where aralik.membership_id = target_membership_id
    and public.internal_can_edit_availability(target_membership_id)
  order by aralik.day_of_week, aralik.starts_at;
$$;

revoke all on function public.teacher_unavailability(uuid) from public, anon;
grant execute on function public.teacher_unavailability(uuid) to authenticated;

-- Aralık ekler. Öğretmen kendi aralığını eklerken var olan dersleriyle
-- çakışırsa kurumun yöneticilerine bildirim gider.
create function public.add_teacher_unavailability(
  target_membership_id uuid,
  target_day smallint,
  target_starts time,
  target_ends time,
  target_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  hedef public.organization_memberships;
  not_temiz text := nullif(btrim(coalesce(target_note, '')), '');
  kimlik uuid;
  ders_sayisi integer;
  yoneticiler uuid[];
begin
  if not public.internal_can_edit_availability(target_membership_id) then
    raise exception 'Bu öğretmenin uygunluğunu yalnız kurum yöneticisi ya da öğretmenin kendisi değiştirebilir.'
      using errcode = '42501';
  end if;
  if target_day is null or target_day not between 1 and 7 then
    raise exception 'Gün seçin.' using errcode = 'P0001';
  end if;
  if target_starts is null or target_ends is null or target_ends <= target_starts then
    raise exception 'Bitiş saati başlangıçtan sonra olmalı.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(not_temiz, '')) > 120 then
    raise exception 'Not en fazla 120 karakter olabilir.' using errcode = 'P0001';
  end if;

  select * into hedef from public.organization_memberships as u where u.id = target_membership_id;

  -- Aynı öğretmene aynı anda iki ekleme birbirini görmeden geçmesin.
  perform pg_advisory_xact_lock(hashtextextended('orbit-availability:' || target_membership_id::text, 0));
  if exists (
    select 1 from public.teacher_unavailability as aralik
    where aralik.membership_id = target_membership_id
      and aralik.day_of_week = target_day
      and public.internal_lesson_minutes(aralik.starts_at, aralik.ends_at)
          && public.internal_lesson_minutes(target_starts, target_ends)
  ) then
    raise exception 'Bu aralık aynı günkü başka bir "uygun değilim" aralığıyla kesişiyor; önce onu kaldırın.'
      using errcode = 'P0001';
  end if;

  if (select count(*) from public.teacher_unavailability as aralik
       where aralik.membership_id = target_membership_id) >= 50 then
    raise exception 'Bir öğretmen için en fazla 50 aralık girilebilir.' using errcode = 'P0001';
  end if;

  insert into public.teacher_unavailability
    (organization_id, membership_id, day_of_week, starts_at, ends_at, note, created_by_membership_id)
  values (hedef.organization_id, target_membership_id, target_day, target_starts, target_ends,
          not_temiz, public.current_user_membership_id())
  returning id into kimlik;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (hedef.organization_id, (select auth.uid()), 'teacher_unavailability.added',
          'organization_membership', target_membership_id,
          jsonb_build_object('day_of_week', target_day,
                             'starts_at', to_char(target_starts, 'HH24:MI'),
                             'ends_at', to_char(target_ends, 'HH24:MI')));

  select count(*)::integer into ders_sayisi
  from public.schedule_entries as ders
  where ders.membership_id = target_membership_id
    and ders.day_of_week = target_day
    and ders.archived_at is null
    and public.internal_lesson_minutes(ders.starts_at, ders.ends_at)
        && public.internal_lesson_minutes(target_starts, target_ends);

  -- Yöneticiye bildirim yalnız öğretmen kendi uygunluğunu değiştirdiğinde;
  -- yönetici kendi girdiğinin uyarısını ekranda görür.
  if ders_sayisi > 0
     and not public.current_user_has_membership(hedef.organization_id, null, array['admin'::public.app_role]) then
    select array_agg(distinct yonetici.user_id) into yoneticiler
    from public.organization_memberships as yonetici
    where yonetici.organization_id = hedef.organization_id
      and yonetici.role = 'admin'
      and yonetici.status = 'active';

    perform public.internal_notify(
      yoneticiler, hedef.organization_id, 'schedule',
      public.internal_member_display_name(target_membership_id) || ' uygunluğunu değiştirdi',
      ders_sayisi || ' dersi artık uygun olmadığı saatte: '
        || public.internal_day_range_text(target_day, target_starts, target_ends),
      'Ders Programı', kimlik, (select auth.uid()));
  end if;

  return kimlik;
end;
$$;

revoke all on function public.add_teacher_unavailability(uuid, smallint, time, time, text) from public, anon;
grant execute on function public.add_teacher_unavailability(uuid, smallint, time, time, text) to authenticated;

create function public.remove_teacher_unavailability(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  aralik public.teacher_unavailability;
begin
  select * into aralik from public.teacher_unavailability as a where a.id = target_id;
  if aralik.id is null or not public.internal_can_edit_availability(aralik.membership_id) then
    raise exception 'Bu aralığı yalnız kurum yöneticisi ya da öğretmenin kendisi kaldırabilir.'
      using errcode = '42501';
  end if;

  delete from public.teacher_unavailability where id = target_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (aralik.organization_id, (select auth.uid()), 'teacher_unavailability.removed',
          'organization_membership', aralik.membership_id,
          jsonb_build_object('day_of_week', aralik.day_of_week,
                             'starts_at', to_char(aralik.starts_at, 'HH24:MI'),
                             'ends_at', to_char(aralik.ends_at, 'HH24:MI')));
end;
$$;

revoke all on function public.remove_teacher_unavailability(uuid) from public, anon;
grant execute on function public.remove_teacher_unavailability(uuid) to authenticated;

-- Ders formu kaydetmeden önce sorar: sınıf/öğretmen çakışması ve derslik
-- (kayıt bunlarla zaten reddedilir) ile öğretmenin uygunluğu (yalnız
-- uyarı). Yalnız ders programını yazabilen (kurum yöneticisi) çağırır.
create function public.schedule_entry_warnings(
  target_class_id uuid,
  target_membership_id uuid,
  target_room_id uuid,
  target_day smallint,
  target_starts time,
  target_ends time,
  except_entry_id uuid default null
)
returns table (kind text, message text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  select sinif.organization_id into kurum from public.classes as sinif where sinif.id = target_class_id;
  if kurum is null
     or (select public.current_user_must_change_password())
     or not public.current_user_has_membership(kurum, null, array['admin'::public.app_role]) then
    raise exception 'Ders programını yalnız kurum yöneticisi düzenleyebilir.' using errcode = '42501';
  end if;
  if target_membership_id is not null and not exists (
    select 1 from public.organization_memberships as u
    where u.id = target_membership_id and u.organization_id = kurum
  ) then
    raise exception 'Öğretmen bu kurumda değil.' using errcode = '42501';
  end if;
  if target_room_id is not null and not exists (
    select 1 from public.rooms as r where r.id = target_room_id and r.organization_id = kurum
  ) then
    raise exception 'Derslik bu kurumda değil.' using errcode = '42501';
  end if;
  if target_day is null or target_starts is null then
    return;
  end if;

  kind := 'conflict';
  message := public.internal_lesson_overlap_text(
    target_class_id, target_membership_id, target_day, target_starts, target_ends, except_entry_id);
  if message is not null then return next; end if;

  if target_room_id is not null then
    kind := 'room';
    message := public.internal_room_conflict_text(
      target_room_id, target_day, target_starts, target_ends, except_entry_id);
    if message is not null then return next; end if;
  end if;

  if target_membership_id is not null then
    kind := 'unavailable';
    message := public.internal_unavailability_text(
      target_membership_id, target_day, target_starts, target_ends);
    if message is not null then return next; end if;
  end if;
end;
$$;

revoke all on function public.schedule_entry_warnings(uuid, uuid, uuid, smallint, time, time, uuid) from public, anon;
grant execute on function public.schedule_entry_warnings(uuid, uuid, uuid, smallint, time, time, uuid) to authenticated;
