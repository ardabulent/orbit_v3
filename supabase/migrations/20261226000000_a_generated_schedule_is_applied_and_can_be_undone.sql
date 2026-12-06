-- U3c: oluşturucunun seçilen önerisi programa yazılır ve son uygulama geri
-- alınabilir (karar 2026-12-06, kurum sahibi).
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez. Tek `delete from`,
-- apply_generated_schedule gövdesindedir: yönetici "haftalık saati yerleşen
-- kadar azalt" derse, hiç yerleşemeyen sınıf × ders satırı haftalık saat
-- tablosundan kalkar (önceki değer uygulama kaydında saklanır, geri al
-- onu geri yazar). Program satırları hiç silinmez, arşivlenir.
--
--   * Uygula tek işlemdir: seçilen sınıfların etkin dersleri arşivlenir,
--     önerinin dersleri yazılır. Sınıf, öğretmen ve derslik çakışmasını var
--     olan tetikleyiciler denetler; tek satır tutmazsa hiçbir şey yazılmaz.
--   * Yerleşemeyen ders için yönetici iki yoldan birini seçer: boş bırak
--     (sonra elle eklenir) ya da haftalık saati yerleşen kadar azalt.
--   * Yalnız son uygulama geri alınır: yazılan dersler arşivlenir, arşivlenen
--     dersler geri gelir, azaltılan haftalık saatler eski haline döner. Arada
--     elle eklenen bir ders geri gelen bir dersle çakışırsa geri alma durur
--     ve çakışmayı söyler.
--   * Aynı kurumda iki uygulama aynı anda çalışamaz (işlem kilidi).
--
-- Yalnız kurum yöneticisi. Kişisel veri yoktur.

create table public.schedule_generator_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  scenario text not null
    constraint schedule_generator_runs_scenario_check
      check (scenario in ('balanced', 'teacher', 'morning')),
  class_ids uuid[] not null,
  archived_entry_ids uuid[] not null default '{}',
  created_entry_ids uuid[] not null default '{}',
  -- Azaltılan haftalık saatlerin önceki değerleri: [{class_id, subject_id, hours}].
  previous_hours jsonb not null default '[]',
  created_by_membership_id uuid,
  -- clock_timestamp: aynı işlemdeki iki uygulama da sıralanabilsin.
  created_at timestamptz not null default clock_timestamp(),
  undone_at timestamptz
);

comment on table public.schedule_generator_runs is
  'U3c: oluşturucunun her uygulaması; son uygulama geri alınabilir. Yalnız RPC ile okunur ve yazılır (yönetici).';

create index schedule_generator_runs_organization_created_idx
  on public.schedule_generator_runs (organization_id, created_at desc);

alter table public.schedule_generator_runs enable row level security;
revoke all on public.schedule_generator_runs from anon, authenticated;

create function public.apply_generated_schedule(
  target_organization_id uuid,
  target_scenario text,
  target_class_ids uuid[],
  target_entries jsonb,
  target_reduce_hours boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  siniflar uuid[];
  arsivlenen uuid[];
  yazilan uuid[];
  onceki jsonb := '[]';
  kayit uuid;
begin
  if not public.internal_is_org_admin(target_organization_id) then
    raise exception 'Programı yalnız kurum yöneticisi uygulayabilir.' using errcode = '42501';
  end if;
  if target_scenario is null or target_scenario not in ('balanced', 'teacher', 'morning') then
    raise exception 'Öneri türü tanınmadı.' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(distinct s), '{}') into siniflar
  from unnest(coalesce(target_class_ids, '{}')) as s;
  if cardinality(siniflar) = 0 then
    raise exception 'En az bir sınıf seçin.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.classes as c
      where c.id = any(siniflar) and c.organization_id = target_organization_id
        and c.archived_at is null) <> cardinality(siniflar) then
    raise exception 'Seçilen sınıflardan biri bulunamadı.' using errcode = 'P0001';
  end if;

  if target_entries is null or jsonb_typeof(target_entries) <> 'array' then
    raise exception 'Önerinin dersleri okunamadı.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(target_entries) > 3000 then
    raise exception 'Bir uygulamada en çok 3000 ders yazılabilir.' using errcode = 'P0001';
  end if;

  -- Aynı işlemde ikinci çağrı için (on commit drop yalnız işlem sonunda siler).
  if to_regclass('pg_temp.yeni_dersler') is not null then
    drop table pg_temp.yeni_dersler;
  end if;
  create temporary table yeni_dersler on commit drop as
    select *
    from jsonb_to_recordset(target_entries) as e(
      class_id uuid, subject_id uuid, membership_id uuid, room_id uuid,
      day_of_week smallint, starts_at time, ends_at time);

  if exists (
    select 1 from pg_temp.yeni_dersler as e
    where e.class_id is null or not (e.class_id = any(siniflar))
       or e.subject_id is null or e.day_of_week is null or e.day_of_week not between 1 and 7
       or e.starts_at is null or e.ends_at is null or e.ends_at <= e.starts_at
  ) then
    raise exception 'Önerideki bir ders eksik ya da seçilen sınıflardan değil.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from pg_temp.yeni_dersler as e
    where not exists (select 1 from public.subjects as d
                      where d.id = e.subject_id and d.organization_id = target_organization_id
                        and d.archived_at is null)
       or (e.room_id is not null and not exists (
             select 1 from public.rooms as r
             where r.id = e.room_id and r.organization_id = target_organization_id
               and r.archived_at is null))
  ) then
    raise exception 'Önerideki bir ders ya da derslik artık yok; önerileri yeniden hazırlayın.' using errcode = 'P0001';
  end if;
  -- Kurumdan çıkarılan öğretmenin üyeliği silinmez, askıya alınır; rolü
  -- öğretmen kaldığı için program tetikleyicisi onu durdurmaz.
  if exists (
    select 1 from pg_temp.yeni_dersler as e
    where e.membership_id is not null
      and not exists (select 1 from public.organization_memberships as m
                      where m.id = e.membership_id and m.organization_id = target_organization_id
                        and m.status = 'active' and m.role in ('admin', 'teacher'))
  ) then
    raise exception 'Önerideki bir öğretmen artık kurumda değil; önerileri yeniden hazırlayın.' using errcode = 'P0001';
  end if;

  -- Aynı kurumda iki uygulama aynı anda çalışmasın.
  perform pg_advisory_xact_lock(hashtextextended('schedule_generator:' || target_organization_id::text, 0));

  with arsiv as (
    update public.schedule_entries
    set archived_at = now()
    where class_id = any(siniflar) and archived_at is null
    returning id
  )
  select coalesce(array_agg(id), '{}') into arsivlenen from arsiv;

  -- Sınıf, öğretmen ve derslik çakışmasını var olan tetikleyiciler denetler
  -- (uygunluk yumuşak tercih, burada denetlenmez); tutmayan ilk satır bütün
  -- işlemi geri alır.
  with eklenen as (
    insert into public.schedule_entries (
      organization_id, class_id, subject_id, membership_id, room_id,
      day_of_week, starts_at, ends_at)
    select target_organization_id, e.class_id, e.subject_id, e.membership_id, e.room_id,
           e.day_of_week, e.starts_at, e.ends_at
    from pg_temp.yeni_dersler as e
    returning id
  )
  select coalesce(array_agg(id), '{}') into yazilan from eklenen;

  if coalesce(target_reduce_hours, false) then
    with yerlesen as (
      select e.class_id, e.subject_id, count(*)::smallint as saat
      from pg_temp.yeni_dersler as e
      group by e.class_id, e.subject_id
    ),
    eksik as (
      select h.class_id, h.subject_id, h.hours, coalesce(y.saat, 0::smallint) as saat
      from public.class_weekly_hours as h
      left join yerlesen as y on y.class_id = h.class_id and y.subject_id = h.subject_id
      where h.class_id = any(siniflar) and coalesce(y.saat, 0) < h.hours
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'class_id', class_id, 'subject_id', subject_id, 'hours', hours)), '[]')
    into onceki from eksik;

    update public.class_weekly_hours as h
    set hours = y.saat, updated_at = now()
    from (select e.class_id, e.subject_id, count(*)::smallint as saat
          from pg_temp.yeni_dersler as e group by e.class_id, e.subject_id) as y
    where h.class_id = y.class_id and h.subject_id = y.subject_id and y.saat < h.hours;

    delete from public.class_weekly_hours as h
    where h.class_id = any(siniflar)
      and not exists (select 1 from pg_temp.yeni_dersler as e
                      where e.class_id = h.class_id and e.subject_id = h.subject_id);
  end if;

  insert into public.schedule_generator_runs (
    organization_id, scenario, class_ids, archived_entry_ids, created_entry_ids,
    previous_hours, created_by_membership_id)
  values (
    target_organization_id, target_scenario, siniflar, arsivlenen, yazilan,
    onceki, (select public.current_user_membership_id()))
  returning id into kayit;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, (select auth.uid()), 'schedule_generator.applied',
          'schedule_generator_run', kayit,
          jsonb_build_object('scenario', target_scenario,
                             'class_count', cardinality(siniflar),
                             'archived', cardinality(arsivlenen),
                             'created', cardinality(yazilan),
                             'reduced_hours', jsonb_array_length(onceki)));

  return kayit;
end;
$$;

revoke all on function public.apply_generated_schedule(uuid, text, uuid[], jsonb, boolean) from public, anon;
grant execute on function public.apply_generated_schedule(uuid, text, uuid[], jsonb, boolean) to authenticated;

-- Kurumun son uygulaması (geri alınmadıysa). Yoksa satır dönmez.
create function public.last_generated_schedule(target_organization_id uuid)
returns table (
  run_id uuid,
  scenario text,
  created_at timestamptz,
  class_names text[],
  archived_count integer,
  created_count integer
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
    select k.id, k.scenario, k.created_at,
           array(select c.name from public.classes as c
                 where c.id = any(k.class_ids) order by c.name),
           cardinality(k.archived_entry_ids),
           cardinality(k.created_entry_ids)
    from (
      select *
      from public.schedule_generator_runs as son
      where son.organization_id = target_organization_id
      order by son.created_at desc, son.id desc
      limit 1
    ) as k
    -- En son uygulama geri alındıysa geri alınacak bir şey kalmadı.
    where k.undone_at is null;
end;
$$;

revoke all on function public.last_generated_schedule(uuid) from public, anon;
grant execute on function public.last_generated_schedule(uuid) to authenticated;

create function public.undo_generated_schedule(target_run_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kayit public.schedule_generator_runs;
  engel text;
begin
  select * into kayit from public.schedule_generator_runs as k where k.id = target_run_id;
  if kayit.id is null or not public.internal_is_org_admin(kayit.organization_id) then
    raise exception 'Uygulamayı yalnız kurum yöneticisi geri alabilir.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('schedule_generator:' || kayit.organization_id::text, 0));

  -- Kilidi aldıktan sonra yeniden oku: arada geri alınmış olabilir.
  select * into kayit from public.schedule_generator_runs as k where k.id = target_run_id;
  if kayit.undone_at is not null then
    raise exception 'Bu uygulama zaten geri alındı.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.schedule_generator_runs as sonraki
    where sonraki.organization_id = kayit.organization_id
      and (sonraki.created_at, sonraki.id) > (kayit.created_at, kayit.id)
  ) then
    raise exception 'Yalnız son uygulama geri alınabilir.' using errcode = 'P0001';
  end if;

  -- Uygulamadan sonra eski dersler arşivde olduğu için sınıf, ders ya da
  -- derslik kapatılmış, öğretmen kurumdan ayrılmış olabilir. Kapalı bir şeye
  -- bağlı ders programa geri getirilmez; ne olduğu adıyla söylenir.
  select format('«%s» sınıfı arşivlendi', c.name) into engel
  from public.classes as c
  where c.id = any(kayit.class_ids) and c.archived_at is not null
  limit 1;
  if engel is null then
    select format('eski programdaki «%s» dersi kapatıldı', d.name) into engel
    from public.schedule_entries as e
    join public.subjects as d on d.id = e.subject_id
    where e.id = any(kayit.archived_entry_ids) and d.archived_at is not null
    limit 1;
  end if;
  if engel is null then
    select format('eski programdaki «%s» dersliği kapatıldı', r.name) into engel
    from public.schedule_entries as e
    join public.rooms as r on r.id = e.room_id
    where e.id = any(kayit.archived_entry_ids) and r.archived_at is not null
    limit 1;
  end if;
  if engel is null then
    select format('eski programdaki öğretmen %s artık ders veremiyor',
                  coalesce(p.display_name, 'bir öğretmen')) into engel
    from public.schedule_entries as e
    left join public.organization_memberships as m on m.id = e.membership_id
    left join public.profiles as p on p.id = m.user_id
    where e.id = any(kayit.archived_entry_ids) and e.membership_id is not null
      and (m.status is distinct from 'active' or not public.membership_may_teach(e.membership_id))
    limit 1;
  end if;
  if engel is not null then
    raise exception 'Geri alınamıyor: %. Programı elle düzenleyin.', engel
      using errcode = 'P0001';
  end if;

  update public.schedule_entries
  set archived_at = now()
  where id = any(kayit.created_entry_ids) and archived_at is null;

  -- Geri gelen dersleri çakışma tetikleyicileri yeniden denetler.
  update public.schedule_entries
  set archived_at = null
  where id = any(kayit.archived_entry_ids) and archived_at is not null;

  insert into public.class_weekly_hours (organization_id, class_id, subject_id, hours)
  select kayit.organization_id, (o ->> 'class_id')::uuid, (o ->> 'subject_id')::uuid,
         (o ->> 'hours')::smallint
  from jsonb_array_elements(kayit.previous_hours) as o
  where exists (select 1 from public.classes as c
                where c.id = (o ->> 'class_id')::uuid and c.organization_id = kayit.organization_id)
    and exists (select 1 from public.subjects as d
                where d.id = (o ->> 'subject_id')::uuid and d.organization_id = kayit.organization_id)
  on conflict (class_id, subject_id) do update set hours = excluded.hours, updated_at = now();

  update public.schedule_generator_runs set undone_at = now() where id = kayit.id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kayit.organization_id, (select auth.uid()), 'schedule_generator.undone',
          'schedule_generator_run', kayit.id,
          jsonb_build_object('restored', cardinality(kayit.archived_entry_ids),
                             'archived', cardinality(kayit.created_entry_ids)));
end;
$$;

revoke all on function public.undo_generated_schedule(uuid) from public, anon;
grant execute on function public.undo_generated_schedule(uuid) to authenticated;
