-- U3a: ders programı oluşturucunun hazırlığı (karar 2026-12-06, kurum sahibi).
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez; tek `delete from`,
-- set_class_weekly_hours fonksiyonunun gövdesindedir ve yalnız haftalık saati
-- 0'a çekilen tek bir sınıf × ders satırını kaldırır.
--
--   * Ders saatleri çizelgesi kurum için bir kez girilir: günler, ilk ders,
--     ders süresi, teneffüs, günde kaç ders, isteğe bağlı öğle arası.
--     Satır yoksa varsayılan çizelge döner (kaydedilmemiş olarak işaretli).
--   * Her sınıfın her dersten haftada kaç saat alacağı tutulur. Dersi kimin
--     verdiği yine sınıf–öğretmen atamasından (class_teachers) gelir.
--   * Her sınıfın bir varsayılan dersliği olabilir; oluşturucu dersleri oraya
--     yazar.
--   * Oluşturucunun kendisi (senaryolar, uygulama) sonraki iki PR'dadır
--     (U3b, U3c). Bu göç yalnız girdileri saklar; programa dokunmaz.
--
-- Hepsi yalnız kurum yöneticisinindir. Kişisel veri yoktur.

create table public.lesson_timetables (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  days smallint[] not null default '{1,2,3,4,5,6}'
    constraint lesson_timetables_days_check
      check (cardinality(days) between 1 and 7 and days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  first_starts_at time not null default '09:00',
  lesson_minutes smallint not null default 40
    constraint lesson_timetables_lesson_minutes_check check (lesson_minutes between 20 and 120),
  break_minutes smallint not null default 10
    constraint lesson_timetables_break_minutes_check check (break_minutes between 0 and 60),
  lessons_per_day smallint not null default 8
    constraint lesson_timetables_lessons_per_day_check check (lessons_per_day between 1 and 14),
  lunch_after smallint
    constraint lesson_timetables_lunch_after_check check (lunch_after is null or lunch_after >= 1),
  lunch_minutes smallint not null default 0
    constraint lesson_timetables_lunch_minutes_check check (lunch_minutes between 0 and 180),
  updated_by_membership_id uuid,
  updated_at timestamptz not null default now(),
  constraint lesson_timetables_lunch_inside_check
    check (lunch_after is null or lunch_after < lessons_per_day)
);

comment on table public.lesson_timetables is
  'U3a: kurumun ders saatleri çizelgesi (tek satır). Yalnız RPC ile okunur ve yazılır (yönetici).';

alter table public.lesson_timetables enable row level security;
revoke all on public.lesson_timetables from anon, authenticated;

create table public.class_weekly_hours (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  class_id uuid not null,
  subject_id uuid not null,
  hours smallint not null
    constraint class_weekly_hours_hours_check check (hours between 1 and 20),
  updated_at timestamptz not null default now(),
  constraint class_weekly_hours_class_fkey
    foreign key (class_id, organization_id) references public.classes (id, organization_id) on delete cascade,
  constraint class_weekly_hours_subject_fkey
    foreign key (subject_id, organization_id) references public.subjects (id, organization_id) on delete cascade,
  constraint class_weekly_hours_class_subject_key unique (class_id, subject_id)
);

comment on table public.class_weekly_hours is
  'U3a: bir sınıfın bir dersten haftada kaç saat alacağı. Yalnız RPC ile okunur ve yazılır (yönetici).';

create index class_weekly_hours_organization_id_idx on public.class_weekly_hours (organization_id);
create index class_weekly_hours_subject_id_idx on public.class_weekly_hours (subject_id, organization_id);

alter table public.class_weekly_hours enable row level security;
revoke all on public.class_weekly_hours from anon, authenticated;

alter table public.classes add column default_room_id uuid;
alter table public.classes add constraint classes_default_room_fkey
  foreign key (default_room_id, organization_id)
  references public.rooms (id, organization_id) on delete set null (default_room_id);
create index classes_default_room_id_idx on public.classes (default_room_id, organization_id);
comment on column public.classes.default_room_id is
  'U3a: sınıfın varsayılan dersliği; ders programı oluşturucu dersleri buraya yazar.';

-- Yönetici mi (şifresini değiştirmesi beklenen hesap değil).
create function public.internal_is_org_admin(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role])
     and not (select public.current_user_must_change_password());
$$;

revoke all on function public.internal_is_org_admin(uuid) from public, anon, authenticated;

create function public.lesson_timetable(target_organization_id uuid)
returns table (
  days smallint[],
  first_starts_at time,
  lesson_minutes smallint,
  break_minutes smallint,
  lessons_per_day smallint,
  lunch_after smallint,
  lunch_minutes smallint,
  is_saved boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Ders saatleri çizelgesini yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  return query
    select c.days, c.first_starts_at, c.lesson_minutes, c.break_minutes,
           c.lessons_per_day, c.lunch_after, c.lunch_minutes, true
    from public.lesson_timetables as c
    where c.organization_id = target_organization_id;
  if not found then
    return query
      select '{1,2,3,4,5,6}'::smallint[], '09:00'::time, 40::smallint, 10::smallint,
             8::smallint, null::smallint, 0::smallint, false;
  end if;
end;
$$;

revoke all on function public.lesson_timetable(uuid) from public, anon;
grant execute on function public.lesson_timetable(uuid) to authenticated;

create function public.set_lesson_timetable(
  target_organization_id uuid,
  target_days smallint[],
  target_first_starts_at time,
  target_lesson_minutes smallint,
  target_break_minutes smallint,
  target_lessons_per_day smallint,
  target_lunch_after smallint default null,
  target_lunch_minutes smallint default 0
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  gunler smallint[];
  toplam integer;
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Ders saatleri çizelgesini yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct g order by g), '{}') into gunler
  from unnest(coalesce(target_days, '{}')) as g;
  if cardinality(gunler) = 0 or not gunler <@ '{1,2,3,4,5,6,7}'::smallint[] then
    raise exception 'En az bir gün seçin.' using errcode = 'P0001';
  end if;
  if target_lesson_minutes is null or target_lesson_minutes not between 20 and 120 then
    raise exception 'Ders süresi 20 ile 120 dakika arasında olmalı.' using errcode = 'P0001';
  end if;
  if target_break_minutes is null or target_break_minutes not between 0 and 60 then
    raise exception 'Teneffüs 0 ile 60 dakika arasında olmalı.' using errcode = 'P0001';
  end if;
  if target_lessons_per_day is null or target_lessons_per_day not between 1 and 14 then
    raise exception 'Günde 1 ile 14 arasında ders olabilir.' using errcode = 'P0001';
  end if;
  if target_lunch_after is not null and target_lunch_after not between 1 and target_lessons_per_day - 1 then
    raise exception 'Öğle arası iki ders arasında olmalı.' using errcode = 'P0001';
  end if;
  if target_lunch_after is not null
     and (target_lunch_minutes is null or target_lunch_minutes not between target_break_minutes and 180) then
    raise exception 'Öğle arası teneffüsten kısa ya da 180 dakikadan uzun olamaz.' using errcode = 'P0001';
  end if;
  if target_first_starts_at is null then
    raise exception 'İlk dersin saatini yazın.' using errcode = 'P0001';
  end if;

  toplam := extract(hour from target_first_starts_at)::integer * 60
          + extract(minute from target_first_starts_at)::integer
          + target_lessons_per_day * target_lesson_minutes
          + (target_lessons_per_day - 1) * target_break_minutes
          + case when target_lunch_after is null then 0
                 else target_lunch_minutes - target_break_minutes end;
  if toplam > 24 * 60 - 1 then
    raise exception 'Son ders gece yarısını geçiyor; ders sayısını ya da süreleri azaltın.' using errcode = 'P0001';
  end if;

  insert into public.lesson_timetables as c (
    organization_id, days, first_starts_at, lesson_minutes, break_minutes,
    lessons_per_day, lunch_after, lunch_minutes, updated_by_membership_id, updated_at)
  values (
    target_organization_id, gunler, target_first_starts_at, target_lesson_minutes,
    target_break_minutes, target_lessons_per_day, target_lunch_after,
    case when target_lunch_after is null then 0 else target_lunch_minutes end,
    (select public.current_user_membership_id()), now())
  on conflict (organization_id) do update set
    days = excluded.days,
    first_starts_at = excluded.first_starts_at,
    lesson_minutes = excluded.lesson_minutes,
    break_minutes = excluded.break_minutes,
    lessons_per_day = excluded.lessons_per_day,
    lunch_after = excluded.lunch_after,
    lunch_minutes = excluded.lunch_minutes,
    updated_by_membership_id = excluded.updated_by_membership_id,
    updated_at = now();

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, (select auth.uid()), 'lesson_timetable.saved',
          'organization', target_organization_id,
          jsonb_build_object('days', gunler,
                             'first_starts_at', to_char(target_first_starts_at, 'HH24:MI'),
                             'lesson_minutes', target_lesson_minutes,
                             'break_minutes', target_break_minutes,
                             'lessons_per_day', target_lessons_per_day,
                             'lunch_after', target_lunch_after));
end;
$$;

revoke all on function public.set_lesson_timetable(uuid, smallint[], time, smallint, smallint, smallint, smallint, smallint) from public, anon;
grant execute on function public.set_lesson_timetable(uuid, smallint[], time, smallint, smallint, smallint, smallint, smallint) to authenticated;

-- Oluşturucunun girdisi: etkin her sınıf için, sınıfa öğretmeni atanmış ya
-- da haftalık saati girilmiş her ders tek satır. Bir derse birden çok
-- öğretmen atanmışsa en eski atama alınır.
create function public.schedule_generator_lessons(target_organization_id uuid)
returns table (
  class_id uuid,
  class_name text,
  default_room_id uuid,
  subject_id uuid,
  subject_name text,
  membership_id uuid,
  teacher_name text,
  weekly_hours smallint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Oluşturucuyu yalnız kurum yöneticisi kullanabilir.' using errcode = '42501';
  end if;

  return query
    with ciftler as (
      select ct.class_id, ct.subject_id
      from public.class_teachers as ct
      where ct.organization_id = target_organization_id and ct.archived_at is null
      union
      select h.class_id, h.subject_id
      from public.class_weekly_hours as h
      where h.organization_id = target_organization_id
    )
    select s.id, s.name, s.default_room_id, d.id, d.name,
           ogretmen.membership_id,
           case when ogretmen.membership_id is null then null
                else public.internal_member_display_name(ogretmen.membership_id) end,
           coalesce(h.hours, 0::smallint)
    from ciftler
    join public.classes as s on s.id = ciftler.class_id and s.archived_at is null
    join public.subjects as d on d.id = ciftler.subject_id and d.archived_at is null
    left join public.class_weekly_hours as h
      on h.class_id = ciftler.class_id and h.subject_id = ciftler.subject_id
    left join lateral (
      select ct.membership_id
      from public.class_teachers as ct
      join public.organization_memberships as uyelik
        on uyelik.id = ct.membership_id and uyelik.status = 'active'
      where ct.class_id = ciftler.class_id and ct.subject_id = ciftler.subject_id
        and ct.archived_at is null
      order by ct.created_at, ct.id
      limit 1
    ) as ogretmen on true
    order by s.name, d.name;
end;
$$;

revoke all on function public.schedule_generator_lessons(uuid) from public, anon;
grant execute on function public.schedule_generator_lessons(uuid) to authenticated;

create function public.set_class_weekly_hours(
  target_class_id uuid,
  target_subject_id uuid,
  target_hours smallint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinif public.classes;
begin
  select * into sinif from public.classes as c where c.id = target_class_id and c.archived_at is null;
  if sinif.id is null or not public.internal_is_org_admin(sinif.organization_id) then
    raise exception 'Haftalık ders saatini yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.subjects as d
    where d.id = target_subject_id and d.organization_id = sinif.organization_id and d.archived_at is null
  ) then
    raise exception 'Ders bulunamadı.' using errcode = 'P0001';
  end if;
  if target_hours is null or target_hours not between 0 and 20 then
    raise exception 'Haftalık saat 0 ile 20 arasında olmalı.' using errcode = 'P0001';
  end if;

  if target_hours = 0 then
    delete from public.class_weekly_hours
    where class_id = target_class_id and subject_id = target_subject_id;
  else
    insert into public.class_weekly_hours (organization_id, class_id, subject_id, hours)
    values (sinif.organization_id, target_class_id, target_subject_id, target_hours)
    on conflict (class_id, subject_id) do update set hours = excluded.hours, updated_at = now();
  end if;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (sinif.organization_id, (select auth.uid()), 'class_weekly_hours.set',
          'class', target_class_id,
          jsonb_build_object('subject_id', target_subject_id, 'hours', target_hours));
end;
$$;

revoke all on function public.set_class_weekly_hours(uuid, uuid, smallint) from public, anon;
grant execute on function public.set_class_weekly_hours(uuid, uuid, smallint) to authenticated;

create function public.set_class_default_room(target_class_id uuid, target_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinif public.classes;
begin
  select * into sinif from public.classes as c where c.id = target_class_id and c.archived_at is null;
  if sinif.id is null or not public.internal_is_org_admin(sinif.organization_id) then
    raise exception 'Sınıfın dersliğini yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;
  if target_room_id is not null and not exists (
    select 1 from public.rooms as r
    where r.id = target_room_id and r.organization_id = sinif.organization_id and r.archived_at is null
  ) then
    raise exception 'Derslik bulunamadı.' using errcode = 'P0001';
  end if;

  update public.classes set default_room_id = target_room_id, updated_at = now()
  where id = target_class_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (sinif.organization_id, (select auth.uid()), 'class.default_room_set',
          'class', target_class_id, jsonb_build_object('room_id', target_room_id));
end;
$$;

revoke all on function public.set_class_default_room(uuid, uuid) from public, anon;
grant execute on function public.set_class_default_room(uuid, uuid) to authenticated;
