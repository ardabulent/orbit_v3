-- Y3b — "Ders programını düzenler" görevi yetki verir (2026-12-11).
-- Karar: DECISION_LOG "Y görevlendirme yetkiye bağlanır" (#642), madde 5.
--
-- Görevli öğretmen kapsamındaki sınıfların (bütün kurum ya da şube + şubesiz
-- sınıflar; `current_user_duty_class_ids`) programını görür, ders ekler,
-- düzenler, kaldırır, sınıfın programını temizler ve kurumun şablonunu bu
-- sınıflara uygular. Şablon yazmak, dersler, derslikler, vekiller, kurum
-- çizelgesi yöneticide kalır. Program oluşturucu Y3c'de (yalnız bütün kurum
-- görevinde).
--
-- Görev öğrenci, yoklama, sınav gibi sınıf verisini AÇMAZ: yalnız sınıf adı,
-- program satırları ve dersi verenlerin adları görünür.

-- Herhangi bir kapsamda geçerli görevi olan kurumlar (şablon okuma için) ------------
create function public.current_user_duty_any_org_ids(target_duties text[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct g.organization_id), '{}'::uuid[])
  from public.current_user_valid_duties(target_duties) as g;
$$;
comment on function public.current_user_duty_any_org_ids(text[]) is
  'Y3b: verilen türde (bütün kurum ya da şube) geçerli görevi olan kurumlar. Kurallarda `(select …)` ile sorgu başına bir kez.';
revoke all on function public.current_user_duty_any_org_ids(text[]) from public, anon;
grant execute on function public.current_user_duty_any_org_ids(text[]) to authenticated;

-- classes_select: tüm sınıflar (Y2) ya da ders programı (Y3b) görevi ----------------------
drop policy classes_select on public.classes;
create policy classes_select
  on public.classes
  for select
  to authenticated
  using (((NOT ( SELECT current_user_must_change_password() AS current_user_must_change_password)) AND ((organization_id = ANY (( SELECT current_user_full_admin_org_ids() AS current_user_full_admin_org_ids)::uuid[])) OR ((branch_id IS NULL) AND (organization_id = ANY (( SELECT current_user_admin_org_ids() AS current_user_admin_org_ids)::uuid[]))) OR (branch_id = ANY (( SELECT current_user_admin_branch_ids() AS current_user_admin_branch_ids)::uuid[])) OR (id = ANY (( SELECT current_user_visible_class_ids() AS current_user_visible_class_ids)::uuid[])) OR (id = ANY (( SELECT current_user_duty_class_ids(ARRAY['all_classes'::text, 'schedule_edit'::text]) AS current_user_duty_class_ids)::uuid[])))));

-- schedule_entries_select: tüm sınıflar (Y2) ya da ders programı (Y3b) görevi ----------------------
drop policy schedule_entries_select on public.schedule_entries;
create policy schedule_entries_select
  on public.schedule_entries
  for select
  to authenticated
  using (((NOT ( SELECT current_user_must_change_password() AS current_user_must_change_password)) AND ((organization_id = ANY (( SELECT current_user_admin_org_ids() AS current_user_admin_org_ids)::uuid[])) OR (class_id = ANY (( SELECT current_user_visible_class_ids() AS current_user_visible_class_ids)::uuid[])) OR (class_id = ANY (( SELECT current_user_duty_class_ids(ARRAY['all_classes'::text, 'schedule_edit'::text]) AS current_user_duty_class_ids)::uuid[])) OR (membership_id = ANY (( SELECT current_user_active_membership_ids() AS current_user_active_membership_ids)::uuid[])))));

-- schedule_templates_select_admin: şablonu yönetici ve program görevlisi okur (yazmak yöneticide) -----------
drop policy schedule_templates_select_admin on public.schedule_templates;
create policy schedule_templates_select_admin
  on public.schedule_templates
  for select
  to authenticated
  using ((((organization_id = ANY (( SELECT current_user_admin_org_ids() AS current_user_admin_org_ids)::uuid[])) OR (organization_id = ANY (( SELECT current_user_duty_any_org_ids(ARRAY['schedule_edit'::text]) AS current_user_duty_any_org_ids)::uuid[]))) AND (NOT ( SELECT current_user_must_change_password() AS current_user_must_change_password))));

-- schedule_template_slots_select_admin: şablonu yönetici ve program görevlisi okur (yazmak yöneticide) -----------
drop policy schedule_template_slots_select_admin on public.schedule_template_slots;
create policy schedule_template_slots_select_admin
  on public.schedule_template_slots
  for select
  to authenticated
  using ((((organization_id = ANY (( SELECT current_user_admin_org_ids() AS current_user_admin_org_ids)::uuid[])) OR (organization_id = ANY (( SELECT current_user_duty_any_org_ids(ARRAY['schedule_edit'::text]) AS current_user_duty_any_org_ids)::uuid[]))) AND (NOT ( SELECT current_user_must_change_password() AS current_user_must_change_password))));

-- Program satırı yazma: görev kapsamındaki sınıf ----------------------------------------
-- Çakışma, derslik ve öğretmen uygunluğu tetikleyicileri tam yetkiyle çalışır;
-- görevli başka sınıfları görmese de çakışma yakalanır. Öğretmen ve derslik
-- kurumu bileşik yabancı anahtarla aynı kuruma bağlı.
create policy schedule_entries_insert_duty
  on public.schedule_entries
  for insert
  to authenticated
  with check (
    class_id = any ((select public.current_user_duty_class_ids(array['schedule_edit']))::uuid[])
    and not (select public.current_user_must_change_password())
  );

create policy schedule_entries_update_duty
  on public.schedule_entries
  for update
  to authenticated
  using (
    class_id = any ((select public.current_user_duty_class_ids(array['schedule_edit']))::uuid[])
    and not (select public.current_user_must_change_password())
  )
  with check (
    class_id = any ((select public.current_user_duty_class_ids(array['schedule_edit']))::uuid[])
    and not (select public.current_user_must_change_password())
  );

-- Şablon uygulama -----------------------------------------------------------------------
create or replace function public.apply_schedule_template(p_template_id uuid, p_class_ids uuid[], p_mode text, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  kurum uuid;
  sinif record;
  kutu record;
  ogretmen uuid;
  eklenen integer;
  arsivlenen integer;
  atlanan integer;
  ozet jsonb := '[]'::jsonb;
  acikta jsonb := '[]'::jsonb;
begin
  select t.organization_id into kurum
    from public.schedule_templates as t
   where t.id = p_template_id and t.archived_at is null
     -- Tam yetkiyle çalıştığı için şablonun varlığı yalnız görebilene söylenir
     -- (görmeyen eskisi gibi "bulunamadı" alır).
     and (public.current_user_has_membership(t.organization_id, null, array['admin']::public.app_role[])
          or t.organization_id = any (public.current_user_duty_any_org_ids(array['schedule_edit'])));
  if kurum is null then
    raise exception 'Şablon bulunamadı' using errcode = 'P0002';
  end if;
  -- Y3b: yönetici ya da seçilen BÜTÜN sınıflar program görevinin kapsamında.
  -- Fonksiyon tam yetkiyle çalışır (öğretmenin başka sınıftaki dersi
  -- görülmeden "öğretmen dolu" denetimi yapılamazdı); kapsam burada denetlenir.
  if public.current_user_must_change_password() or not (
    public.current_user_has_membership(kurum, null, array['admin']::public.app_role[])
    or (p_class_ids is not null
        and p_class_ids <@ public.current_user_duty_class_ids(array['schedule_edit']))
  ) then
    raise exception 'Şablonu yalnız kurum yöneticisi ya da ders programı görevlisi atayabilir' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('replace', 'fill') then
    raise exception 'Atama biçimi replace ya da fill olmalı' using errcode = '22023';
  end if;
  if p_class_ids is null or cardinality(p_class_ids) = 0 then
    raise exception 'En az bir sınıf seçilmeli' using errcode = '22023';
  end if;

  begin
    for sinif in
      select s.id, s.name
        from public.classes as s
       where s.id = any(p_class_ids)
         and s.organization_id = kurum
         and s.archived_at is null
       order by s.name
    loop
      eklenen := 0;
      arsivlenen := 0;
      atlanan := 0;

      if p_mode = 'replace' then
        update public.schedule_entries
           set archived_at = now()
         where class_id = sinif.id and archived_at is null;
        get diagnostics arsivlenen = row_count;
      end if;

      for kutu in
        select k.day_of_week, k.starts_at, k.ends_at, k.subject_id, d.name as ders
          from public.schedule_template_slots as k
          join public.subjects as d on d.id = k.subject_id
         where k.template_id = p_template_id and k.archived_at is null
         order by k.day_of_week, k.starts_at
      loop
        if exists (
          select 1 from public.schedule_entries as e
           where e.class_id = sinif.id
             and e.day_of_week = kutu.day_of_week
             and e.starts_at = kutu.starts_at
             and e.archived_at is null
        ) then
          atlanan := atlanan + 1;
          continue;
        end if;

        select ct.membership_id into ogretmen
          from public.class_teachers as ct
         where ct.class_id = sinif.id
           and ct.subject_id = kutu.subject_id
           and ct.archived_at is null
         order by ct.created_at
         limit 1;

        if ogretmen is null then
          acikta := acikta || jsonb_build_object(
            'class_name', sinif.name, 'day_of_week', kutu.day_of_week,
            'starts_at', to_char(kutu.starts_at, 'HH24:MI'),
            'subject_name', kutu.ders, 'reason', 'no_teacher');
        elsif exists (
          select 1 from public.schedule_entries as e
           where e.membership_id = ogretmen
             and e.day_of_week = kutu.day_of_week
             and e.starts_at = kutu.starts_at
             and e.archived_at is null
        ) then
          acikta := acikta || jsonb_build_object(
            'class_name', sinif.name, 'day_of_week', kutu.day_of_week,
            'starts_at', to_char(kutu.starts_at, 'HH24:MI'),
            'subject_name', kutu.ders, 'reason', 'teacher_busy');
          ogretmen := null;
        end if;

        insert into public.schedule_entries (
          organization_id, class_id, subject_id, membership_id,
          day_of_week, starts_at, ends_at
        )
        values (
          kurum, sinif.id, kutu.subject_id, ogretmen,
          kutu.day_of_week, kutu.starts_at, kutu.ends_at
        );
        eklenen := eklenen + 1;
      end loop;

      ozet := ozet || jsonb_build_object(
        'class_id', sinif.id, 'class_name', sinif.name,
        'added', eklenen, 'archived', arsivlenen, 'skipped', atlanan);
    end loop;

    if p_dry_run then
      -- Ön izleme: hesaplanan özet döner, yazılanların hepsi geri alınır.
      raise exception using errcode = 'P0001', message = 'orbit_dry_run';
    end if;
  exception
    when raise_exception then
      if sqlerrm <> 'orbit_dry_run' then
        raise;
      end if;
  end;

  return jsonb_build_object(
    'saved', not p_dry_run,
    'classes', ozet,
    'unassigned', acikta
  );
end;
$function$;
revoke all on function public.apply_schedule_template(uuid, uuid[], text, boolean) from public, anon;
grant execute on function public.apply_schedule_template(uuid, uuid[], text, boolean) to authenticated;

-- Kaydetmeden önceki uyarılar ----------------------------------------------------------
create or replace function public.schedule_entry_warnings(target_class_id uuid, target_membership_id uuid, target_room_id uuid, target_day smallint, target_starts time without time zone, target_ends time without time zone, except_entry_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(kind text, message text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  kurum uuid;
begin
  select sinif.organization_id into kurum from public.classes as sinif where sinif.id = target_class_id;
  if kurum is null
     or (select public.current_user_must_change_password())
     or not (public.current_user_has_membership(kurum, null, array['admin'::public.app_role])
             or target_class_id = any (public.current_user_duty_class_ids(array['schedule_edit']))) then
    raise exception 'Ders programını yalnız kurum yöneticisi ya da ders programı görevlisi düzenleyebilir.' using errcode = '42501';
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
$function$;

-- Programdaki öğretmen adları ----------------------------------------------------------
create or replace function public.class_staff_names(target_class_ids uuid[])
 RETURNS TABLE(class_id uuid, membership_id uuid, display_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with visible as (
    select
      class_row.id,
      class_row.organization_id,
      class_row.mentor_membership_id
    from public.classes as class_row
    where class_row.id = any(target_class_ids)
      and class_row.archived_at is null
      and (
        public.current_user_has_membership(
          class_row.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_reads_class(class_row.id)
        or class_row.id = any (public.current_user_duty_class_ids(array['schedule_edit']))
        or public.current_user_attends_class(class_row.id)
        or public.current_user_guards_class(class_row.id)
      )
  ),
  staff as (
    -- 1. Sınıfın mentoru
    select visible.id as class_id, visible.mentor_membership_id as membership_id
    from visible
    where visible.mentor_membership_id is not null
    union
    -- 2. Sınıfa atanmış öğretmenler
    select assignment.class_id, assignment.membership_id
    from public.class_teachers as assignment
    join visible on visible.id = assignment.class_id
    where assignment.archived_at is null
    union
    -- 3. Programda dersi veren üyelik — ATAMASI OLMAYABİLİR (vekil).
    select entry.class_id, entry.membership_id
    from public.schedule_entries as entry
    join visible on visible.id = entry.class_id
    where entry.membership_id is not null
      and entry.archived_at is null
  )
  select
    staff.class_id,
    staff.membership_id,
    profile.display_name
  from staff
  join public.organization_memberships as membership
    on membership.id = staff.membership_id
  join public.profiles as profile
    on profile.id = membership.user_id
  where not (select public.current_user_must_change_password());
$function$;

-- Program formunun öğretmen listesi ----------------------------------------------------
-- Öğretmen başka üyelikleri okuyamaz; görevliye yalnız ders verebilecek etkin
-- üyelerin kimliği, adı ve rolü döner (telefon, giriş numarası yok).
create function public.schedule_teacher_options(target_organization_id uuid)
returns table (membership_id uuid, display_name text, role public.app_role)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, p.display_name, m.role
  from public.organization_memberships as m
  join public.profiles as p on p.id = m.user_id
  where m.organization_id = target_organization_id
    and m.status = 'active'
    and m.role in ('admin', 'teacher')
    and not (select public.current_user_must_change_password())
    and (
      public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role])
      or target_organization_id = any (public.current_user_duty_any_org_ids(array['schedule_edit']))
    )
  order by p.display_name;
$$;
comment on function public.schedule_teacher_options(uuid) is
  'Y3b: program formunun öğretmen listesi (kimlik, ad, rol). Yönetici ya da ders programı görevlisi.';
revoke all on function public.schedule_teacher_options(uuid) from public, anon;
grant execute on function public.schedule_teacher_options(uuid) to authenticated;

-- Arayüze görevlinin programını yazabildiği sınıflar -------------------------------------
create function public.my_schedule_scope(target_organization_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(sinif.id order by sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = target_organization_id
    and sinif.id = any (public.current_user_duty_class_ids(array['schedule_edit']));
$$;
comment on function public.my_schedule_scope(uuid) is
  'Y3b: çağıranın ders programı görevinin kapsadığı sınıflar (arayüz düğmeleri için; karar kurallarda).';
revoke all on function public.my_schedule_scope(uuid) from public, anon;
grant execute on function public.my_schedule_scope(uuid) to authenticated;
