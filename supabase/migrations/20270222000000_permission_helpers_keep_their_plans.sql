-- GERİ ALMA:
--   1. `public.class_staff_names(uuid[])`'yi 20270207000000'deki tanımıyla (create or
--      replace, aynı imza) yeniden kur.
--   2. Bu dosyadaki 55 yardımcının her birini AYNI gövdeyle `language sql` olarak
--      yeniden kur: `return query <sorgu>;` → `<sorgu>`, `return (select q.* from
--      (<sorgu>) as q limit 1);` → `<sorgu>`; `#variable_conflict` satırı ve
--      begin/end düşer. Gövdeler bu dosyaya, bir önceki tanımlardan (her birinin
--      son göçü) karakteri karakterine kopyalandı.
--   Yetkiler ve açıklamalar create or replace ile korunur; tablo ve veri değişmez.
--
-- Yetki yardımcıları planlarını saklar (T3 sorgu turu 1a, 2026-12-17).
--
-- Bulgu (ops/yuk/sonuc-2026-12-17.md §9): Postgres 17, `security definer` ya da
-- `set search_path` taşıyan bir SQL fonksiyonunu çağırana içeri açamaz ve onu
-- HER ÇAĞRIDA yeniden planlar. ORBIT'in bütün yetki yardımcıları (`current_user_*`,
-- kilit zinciri) böyle yazılmıştı. Bir istekte bunlar onlarca kez, iç içe çağrılır:
-- boş makinede `class_staff_names` tek çağrıda ~18 ms sürüyordu ve bunun ~15 ms'si
-- yardımcıların planlanmasıydı. "Oturum kilitli mi" sorusu (`current_user_must_change_password`)
-- tek istekte 3–4 kez, her seferinde ~1,1 ms tutuyordu.
--
-- plpgsql fonksiyonunun sorgu planı bağlantı boyunca saklanır (PostgREST
-- bağlantıları havuzda yaşar). Gövdeler AYNEN taşındı; yalnız dil değişti:
--   * Küme döndüren: `return query <sorgu>;`
--   * Tek değer döndüren: `return (select q.* from (<sorgu>) as q limit 1);` —
--     SQL fonksiyonu da sorgunun ilk satırını döndürür; bu sarmalayıcı, birden çok
--     satırda plpgsql'in hata vermesi yerine aynı davranışı korur.
--   * `#variable_conflict use_column`: SQL fonksiyonunda aynı adlı sütun parametreden
--     önce gelir; plpgsql'de de öyle olsun.
--   * Oynaklık (stable/immutable), security definer ve `search_path = ''` aynı.
--
-- Ayrıca `class_staff_names` iki fazla işi bırakır:
--   * İki görev kümesi (`all_classes`, `schedule_edit`) tek çağrıda sorulur:
--     `current_user_duty_class_ids(a) || current_user_duty_class_ids(b)` ile
--     `current_user_duty_class_ids(array[a, b])` aynı kümedir (görev türüne göre
--     süzülen tek sorgu); her çağrı kilit sorusunu yeniden soruyordu.
--   * `current_user_teaching_class_ids()` düşer: `current_user_visible_class_ids()`
--     aynı `ogretmenlik` dalını aynı kurum süzgeciyle zaten içerir (göç 20270205000000).
--
-- Ölçüm (test sunucusu, 6 çekirdek, 1.620 öğrencili veri; ops/yuk/sonuc-2026-12-17.md §9):
--   tek çağrı, boş makine     class_staff_names 18 → 4 ms (yönetici 21 → 9 ms),
--                             kilit sorusu 1,1 → 0,15 ms
--   merdiven, okuma p95/hata  100 kişi 142 → 79 ms; 300 kişi 4.873 → 2.514 ms,
--                             %0,45 → %0,08; 500 kişi 10.855 → 5.536 ms, %5,80 → %0,05
--   güvenlik taraması         çevrilmiş hâlde 2.983 deneme, kurumlar arası sızıntı yok
--   eşdeğerlik                26 argümansız yardımcı, 46 hesap (4 rol): fark yok
--
-- Kural (DECISION_LOG — "Yetki yardımcıları plpgsql yazılır"): yeni ya da yeniden
-- yazılan bir `current_user_*` yardımcısı plpgsql olur;
-- supabase/tests/database/permission_helpers_keep_plans.test.sql zorlar.

create or replace function public.class_staff_names(target_class_ids uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_duty_class_ids(array['all_classes', 'schedule_edit']))
             || (select public.current_user_visible_class_ids()) as siniflar,
           (select public.current_user_must_change_password()) as kilitli
  ),
  visible as (
    select class_row.id, class_row.organization_id, class_row.mentor_membership_id
    from public.classes as class_row, yetki
    where class_row.id = any (target_class_ids)
      and class_row.archived_at is null
      and not yetki.kilitli
      and (
        class_row.organization_id = any (yetki.yonetici_kurumlar)
        or class_row.id = any (yetki.siniflar)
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
  select staff.class_id, staff.membership_id, profile.display_name
  from staff
  join public.organization_memberships as membership
    on membership.id = staff.membership_id
  join public.profiles as profile
    on profile.id = membership.user_id;
$$;

-- ---------------------------------------------------------------------------
-- 55 yardımcı: gövde aynen, dil plpgsql (alfabetik).
-- ---------------------------------------------------------------------------

create or replace function public.current_user_active_membership_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(uyelik.id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_admin_branch_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- şubeye bağlı yönetici üyeliklerinin şubeleri
  select coalesce(array_agg(uyelik.branch_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active' and uyelik.role = 'admin'
    and uyelik.branch_id is not null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_admin_org_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
    and uyelik.role = 'admin'
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_administered_user_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct uye.user_id), '{}'::uuid[])
  from public.organization_memberships as uye
  where uye.organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_administers_person(person_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.organization_memberships as member
    join public.organization_memberships as administrator
      on administrator.organization_id = member.organization_id
    where member.user_id = person_user_id
      and administrator.user_id = (select auth.uid())
      and administrator.role = 'admin'
      and administrator.status = 'active'
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_attended_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_attends_class`
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and public.current_user_attends_class(sinif.id)
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_attends_class(target_class_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.class_enrollments as enrollment
    join public.students as student
      on student.id = enrollment.student_id
    where enrollment.class_id = target_class_id
      and enrollment.archived_at is null
      and student.auth_user_id = (select auth.uid())
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_can_record_attendance(target_session_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.attendance_sessions as session_row
    where session_row.id = target_session_id
      and session_row.archived_at is null
      and (
        public.current_user_has_membership(
          session_row.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_teaches_class(session_row.class_id)
      )
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_can_record_homework(target_homework_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.homework_assignments as odev
    where odev.id = target_homework_id
      and odev.archived_at is null
      and (
        public.current_user_has_membership(
          odev.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_teaches_class(odev.class_id)
      )
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_can_see_payment_plan(target_plan_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.payment_plans as plan
    where plan.id = target_plan_id
      and (
        public.current_user_has_membership(
          plan.organization_id, null, array['admin']::public.app_role[]
        )
        or public.current_user_guards_student(plan.student_id)
      )
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_duty_any_org_ids(target_duties text[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct g.organization_id), '{}'::uuid[])
  from public.current_user_valid_duties(target_duties) as g
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_duty_class_ids(target_duties text[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  with gorev as materialized (
    select * from public.current_user_valid_duties(target_duties)
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.archived_at is null
    and exists (
      select 1 from gorev as g
      where g.organization_id = sinif.organization_id
        and (g.branch_id is null or sinif.branch_id is null or g.branch_id = sinif.branch_id)
    )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_duty_class_student_ids(target_duties text[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  where kayit.archived_at is null
    and kayit.class_id = any (public.current_user_duty_class_ids(target_duties))
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_duty_org_ids(target_duties text[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct g.organization_id), '{}'::uuid[])
  from public.current_user_valid_duties(target_duties) as g
  where g.branch_id is null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_duty_student_ids(target_duties text[])
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  with gorev as materialized (
    select * from public.current_user_valid_duties(target_duties)
  )
  select coalesce(array_agg(s.id), '{}'::uuid[])
  from public.students as s
  where exists (
    select 1 from gorev as g
    where g.organization_id = s.organization_id
      and (g.branch_id is null or s.branch_id is null or g.branch_id = s.branch_id)
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_full_admin_org_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- şubesiz (bütün kurum) yönetici üyelikleri
  select coalesce(array_agg(uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active' and uyelik.role = 'admin'
    and uyelik.branch_id is null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_guarded_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_guards_student`: etkin bağ, arşivlenmemiş veli kaydı
  select coalesce(array_agg(distinct bag.student_id), '{}'::uuid[])
  from public.student_guardians as bag
  join public.guardians as veli on veli.id = bag.guardian_id
  where bag.archived_at is null
    and veli.archived_at is null
    and veli.auth_user_id = (select auth.uid())
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_guardian_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `student_guardians_select_guardian`'ın alt sorgusu
  select coalesce(array_agg(veli.id), '{}'::uuid[])
  from public.guardians as veli
  where veli.auth_user_id = (select auth.uid())
    and veli.archived_at is null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_guards_class(target_class_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.class_enrollments as enrollment
    where enrollment.class_id = target_class_id
      and enrollment.archived_at is null
      and public.current_user_guards_student(enrollment.student_id)
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_guards_student(target_student_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.student_guardians as link
    join public.guardians as guardian
      on guardian.id = link.guardian_id
    where link.student_id = target_student_id
      and link.archived_at is null
      and guardian.archived_at is null
      and guardian.auth_user_id = (select auth.uid())
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_has_membership(target_organization_id uuid, target_branch_id uuid DEFAULT NULL::uuid, allowed_roles app_role[] DEFAULT NULL::app_role[])
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.organization_memberships as membership
    where membership.user_id = (select auth.uid())
      and membership.organization_id = target_organization_id
      and membership.status = 'active'
      and (
        target_branch_id is null
        or membership.branch_id is null
        or membership.branch_id = target_branch_id
      )
      and (allowed_roles is null or membership.role = any(allowed_roles))
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_has_recovery_channel()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(
    (
      select profile.recovery_email is not null
      from public.profiles as profile
      where profile.id = (select auth.uid())
    ),
    false
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_is_platform_operator()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.platform_operators as operator
    where operator.user_id = (select auth.uid())
      and operator.status = 'active'
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_linked_profile_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(digeri.id), '{}'::uuid[])
  from public.profiles as ben
  join public.profiles as digeri
    on digeri.person_id = ben.person_id
  where ben.id = (select auth.uid())
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_managed_payment_plan_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(plan.id), '{}'::uuid[])
  from public.payment_plans as plan
  where plan.archived_at is null
    and plan.student_id = any (public.current_user_duty_student_ids(array['payments_manage']))
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_member_branch_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct uyelik.branch_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
    and uyelik.branch_id is not null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_member_org_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_membership_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select uyelik.id
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid()) and uyelik.status = 'active'
  order by uyelik.created_at
  limit 1
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_must_change_password()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(
    (
      select
        profile.must_change_password
        or (
          profile.password_expires_at is not null
          and profile.password_expires_at <= now()
        )
      from public.profiles as profile
      where profile.id = (select auth.uid())
    ),
    true
  )
  -- 2026-10-25 (ana plan 2.5): kapatılmış kurumun kullanıcısı da kilitlidir.
  or public.internal_user_in_closed_organization((select auth.uid()))
  -- 2026-12-11 (C2a): iki adımlı girişi açmış ama kodu girmemiş oturum.
  or public.internal_session_lacks_second_factor()
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_org_wide_member_org_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
    and uyelik.branch_id is null
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_own_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_owns_student_record`
  select coalesce(array_agg(ogrenci.id), '{}'::uuid[])
  from public.students as ogrenci
  where ogrenci.auth_user_id = (select auth.uid())
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_owns_membership(target_membership_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.organization_memberships as membership
    where membership.id = target_membership_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_owns_student_record(target_student_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.students as student
    where student.id = target_student_id
      and student.auth_user_id = (select auth.uid())
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_read_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select public.current_user_teaching_class_ids()
         || public.current_user_duty_class_ids(array['all_classes'])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_read_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select public.current_user_taught_student_ids()
         || public.current_user_duty_class_student_ids(array['all_classes'])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_reads_class(target_class_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select public.current_user_teaches_class(target_class_id)
      or target_class_id = any (public.current_user_duty_class_ids(array['all_classes']))
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_reads_student(target_student_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select public.current_user_teaches_student(target_student_id)
      or target_student_id = any (public.current_user_duty_class_student_ids(array['all_classes']))
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_role_org_ids(target_role app_role)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(uyelik.organization_id), '{}'::uuid[])
  from public.organization_memberships as uyelik
  where uyelik.user_id = (select auth.uid())
    and uyelik.status = 'active'
    and uyelik.role = target_role
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_scope_org_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce(array_agg(distinct kurum), '{}'::uuid[])
  from (
    select uyelik.organization_id as kurum
    from public.organization_memberships as uyelik
    where uyelik.user_id = (select auth.uid())
      and uyelik.status = 'active'
    union
    select ogrenci.organization_id
    from public.students as ogrenci
    where ogrenci.auth_user_id = (select auth.uid())
    union
    select veli.organization_id
    from public.guardians as veli
    where veli.auth_user_id = (select auth.uid())
  ) as kaynak
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_sees_exam(target_exam_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.exams as sinav
    where sinav.id = target_exam_id
      and sinav.archived_at is null
      and not public.current_user_must_change_password()
      and (
        public.current_user_has_membership(sinav.organization_id, null, array['admin']::public.app_role[])
        or (
          sinav.class_id is null
          and public.current_user_has_membership(sinav.organization_id)
        )
        or (
          sinav.class_id is not null
          and (
            public.current_user_reads_class(sinav.class_id)
            or public.current_user_attends_class(sinav.class_id)
            or public.current_user_guards_class(sinav.class_id)
          )
        )
      )
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_shares_person(target_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.profiles as ben
    join public.profiles as digeri
      on digeri.person_id = ben.person_id
    where ben.id = (select auth.uid())
      and digeri.id = target_user_id
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_taught_guardian_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_teaches_guardian`: etkin bağ + okuttuğu öğrenci
  select coalesce(array_agg(distinct bag.guardian_id), '{}'::uuid[])
  from public.student_guardians as bag
  where bag.archived_at is null
    and bag.student_id = any ((select public.current_user_taught_student_ids())::uuid[])
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_taught_student_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- `current_user_teaches_student`: etkin kayıt, arşivlenmemiş sınıf,
  -- `current_user_teaches_class`
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  join public.classes as sinif on sinif.id = kayit.class_id
  where kayit.archived_at is null
    and sinif.archived_at is null
    and sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and public.current_user_teaches_class(sinif.id)
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_teaches_class(target_class_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.class_teachers as assignment
    join public.organization_memberships as membership
      on membership.id = assignment.membership_id
    where assignment.class_id = target_class_id
      and assignment.archived_at is null
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  )
  or exists (
    select 1
    from public.classes as class_row
    join public.organization_memberships as membership
      on membership.id = class_row.mentor_membership_id
    where class_row.id = target_class_id
      and class_row.archived_at is null
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  )
  -- Vekillik: bugün süren bir vekilliğim var ve yerine geçtiğim öğretmen bu
  -- sınıfa ders veriyor ya da rehberi. İzinli öğretmenin üyelik durumu
  -- sorulmaz — izinli olması askıya alınmış olmasını gerektirmez, alınmışsa
  -- da sınıf vekilsiz kalmamalı.
  or exists (
    select 1
    from public.substitute_assignments as cover
    join public.organization_memberships as membership
      on membership.id = cover.substitute_membership_id
    where cover.archived_at is null
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and (select public.orbit_today()) between cover.starts_on and cover.ends_on
      and (
        exists (
          select 1
          from public.class_teachers as absent_assignment
          where absent_assignment.class_id = target_class_id
            and absent_assignment.membership_id = cover.absent_membership_id
            and absent_assignment.archived_at is null
        )
        or exists (
          select 1
          from public.classes as absent_class
          where absent_class.id = target_class_id
            and absent_class.archived_at is null
            and absent_class.mentor_membership_id = cover.absent_membership_id
        )
      )
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_teaches_guardian(target_guardian_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.student_guardians as link
    where link.guardian_id = target_guardian_id
      and link.archived_at is null
      and public.current_user_teaches_student(link.student_id)
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_teaches_student(target_student_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from public.class_enrollments as enrollment
    join public.classes as class_row
      on class_row.id = enrollment.class_id
    where enrollment.student_id = target_student_id
      and enrollment.archived_at is null
      and class_row.archived_at is null
      and public.current_user_teaches_class(class_row.id)
  )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_teaching_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  with ben as (
    select uyelik.id
    from public.organization_memberships as uyelik
    where uyelik.user_id = (select auth.uid())
      and uyelik.status = 'active'
  ),
  yerine_gectiklerim as (
    select vekil.absent_membership_id as id
    from public.substitute_assignments as vekil
    where vekil.archived_at is null
      and vekil.substitute_membership_id in (select ben.id from ben)
      and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  ),
  ogretmenlik as (
    select atama.class_id as id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select ben.id from ben)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select ben.id from ben)
    union
    select atama.class_id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (select ogretmenlik.id from ogretmenlik)
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_valid_duties(target_duties text[])
returns TABLE(organization_id uuid, branch_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return query

  select g.organization_id, g.branch_id
  from public.staff_duties as g
  join public.organization_memberships as m
    on m.id = g.membership_id and m.organization_id = g.organization_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and m.role = 'teacher'
    and g.archived_at is null
    and (g.ends_on is null or g.ends_on >= public.orbit_today())
    and g.duty = any (target_duties)
    and not public.current_user_must_change_password()
;
end;
$fn$;

create or replace function public.current_user_visible_class_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  with ben as (
    select uyelik.id
    from public.organization_memberships as uyelik
    where uyelik.user_id = (select auth.uid())
      and uyelik.status = 'active'
  ),
  yerine_gectiklerim as (
    select vekil.absent_membership_id as id
    from public.substitute_assignments as vekil
    where vekil.archived_at is null
      and vekil.substitute_membership_id in (select ben.id from ben)
      and (select public.orbit_today()) between vekil.starts_on and vekil.ends_on
  ),
  ogretmenlik as (
    select atama.class_id as id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select ben.id from ben)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select ben.id from ben)
    union
    select atama.class_id
    from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
    union
    select sinif.id
    from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
  ),
  ogrencilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.students as ogrenci on ogrenci.id = kayit.student_id
    where kayit.archived_at is null
      and ogrenci.auth_user_id = (select auth.uid())
  ),
  velilik as (
    select kayit.class_id as id
    from public.class_enrollments as kayit
    join public.student_guardians as bag
      on bag.student_id = kayit.student_id
     and bag.archived_at is null
    join public.guardians as veli
      on veli.id = bag.guardian_id
     and veli.archived_at is null
    where kayit.archived_at is null
      and veli.auth_user_id = (select auth.uid())
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (
      select ogretmenlik.id from ogretmenlik
      union select ogrencilik.id from ogrencilik
      union select velilik.id from velilik
    )
) as q limit 1);
end;
$fn$;

create or replace function public.current_user_visible_payment_plan_ids()
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- yönetici, velisi ya da (Y1) ödeme görevlisi
  select coalesce(array_agg(plan.id), '{}'::uuid[])
  from public.payment_plans as plan
  where plan.organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
     or plan.student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
     or plan.student_id = any ((select public.current_user_duty_student_ids(array['payments_view', 'payments_manage']))::uuid[])
) as q limit 1);
end;
$fn$;

create or replace function public.internal_session_lacks_second_factor()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2'
     and public.internal_user_has_second_factor((select auth.uid()))
) as q limit 1);
end;
$fn$;

create or replace function public.internal_user_has_second_factor(target_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select exists (
    select 1
    from auth.mfa_factors as faktor
    where faktor.user_id = target_user_id
      and faktor.status = 'verified'
  )
) as q limit 1);
end;
$fn$;

create or replace function public.internal_user_in_closed_organization(target_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  -- Platform operatörü kapalı kurum yüzünden kilitlenmez: kurumu yeniden
  -- açacak ya da boşaltacak olan odur.
  select not exists (
      select 1 from public.platform_operators as op
      where op.user_id = target_user_id
    )
    and exists (
      select 1
      from public.organization_memberships as uyelik
      join public.organizations as kurum on kurum.id = uyelik.organization_id
      where uyelik.user_id = target_user_id
        and kurum.archived_at is not null
      union all
      -- Öğrenci ve veli hesapları kayda `auth_user_id` ile de bağlanır
      -- (`current_user_scope_org_ids`); üyelik dışındaki bu yol da kapanır.
      select 1
      from public.students as ogrenci
      join public.organizations as kurum on kurum.id = ogrenci.organization_id
      where ogrenci.auth_user_id = target_user_id
        and kurum.archived_at is not null
      union all
      select 1
      from public.guardians as veli
      join public.organizations as kurum on kurum.id = veli.organization_id
      where veli.auth_user_id = target_user_id
        and kurum.archived_at is not null
    )
) as q limit 1);
end;
$fn$;

create or replace function public.orbit_local_date(moment timestamp with time zone)
returns date
language plpgsql
immutable
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select (moment at time zone 'Europe/Istanbul')::date
) as q limit 1);
end;
$fn$;

create or replace function public.orbit_today()
returns date
language plpgsql
stable
set search_path = ''
as $fn$
#variable_conflict use_column
begin
return (select q.* from (
  select public.orbit_local_date(now())
) as q limit 1);
end;
$fn$;
