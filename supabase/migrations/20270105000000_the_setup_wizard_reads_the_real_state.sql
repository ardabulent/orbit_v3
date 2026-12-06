-- K2a: kurulum sihirbazı — gerçek durum (2026-12-07; DECISION_LOG "Kurum
-- kurulum erişimi", 4. madde: "her adım gerçek durumu okur").
--
-- Sihirbazda elle "tamamlandı" işareti yok: her adım bu fonksiyonun
-- döndürdüğü sayılardan hesaplanır (istemci, `setupWizard.ts`). Fonksiyon
-- yalnız sayar, hiçbir kişinin adını ya da kaydını döndürmez; yalnız kurumun
-- etkin yöneticisi (şifresini belirlemiş) çağırabilir.

create function public.organization_setup_status(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sonuc jsonb;
begin
  if not public.current_user_has_membership(p_organization_id, null, array['admin']::public.app_role[])
     or public.current_user_must_change_password() then
    raise exception 'Kurulum durumunu yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  with
  sinif as (
    select id from public.classes
    where organization_id = p_organization_id and archived_at is null
  ),
  ogrenci as (
    select id, auth_user_id from public.students
    where organization_id = p_organization_id and archived_at is null
  ),
  ogretmen as (
    select uye.id, uye.user_id from public.organization_memberships as uye
    where uye.organization_id = p_organization_id and uye.role = 'teacher' and uye.status = 'active'
  )
  select jsonb_build_object(
    'organization_named', exists (
      select 1 from public.organizations
      where id = p_organization_id and btrim(coalesce(name, '')) <> ''
    ),
    'branches', (
      select count(*) from public.branches
      where organization_id = p_organization_id and archived_at is null
    ),
    'timetable', exists (
      select 1 from public.lesson_timetables where organization_id = p_organization_id
    ),
    'subjects', (
      select count(*) from public.subjects
      where organization_id = p_organization_id and archived_at is null
    ),
    'teachers', (select count(*) from ogretmen),
    'teachers_with_subjects', (
      select count(*) from ogretmen
      where exists (select 1 from public.teacher_subjects as b where b.membership_id = ogretmen.id)
    ),
    'classes', (select count(*) from sinif),
    'students', (select count(*) from ogrenci),
    'students_with_guardian', (
      select count(*) from ogrenci
      where exists (
        select 1 from public.student_guardians as bag
        join public.guardians as veli on veli.id = bag.guardian_id and veli.archived_at is null
        where bag.student_id = ogrenci.id and bag.archived_at is null
      )
    ),
    'classes_with_teachers', (
      select count(*) from sinif
      where exists (
        select 1 from public.class_teachers as atama
        where atama.class_id = sinif.id and atama.archived_at is null
      )
    ),
    'classes_with_weekly_hours', (
      select count(*) from sinif
      where exists (
        select 1 from public.class_weekly_hours as saat
        where saat.class_id = sinif.id and saat.hours > 0
      )
    ),
    'classes_with_schedule', (
      select count(*) from sinif
      where exists (
        select 1 from public.schedule_entries as satir
        where satir.class_id = sinif.id and satir.archived_at is null
      )
    ),
    'students_with_payment_plan', (
      select count(*) from ogrenci
      where exists (
        select 1 from public.payment_plans as plan
        where plan.student_id = ogrenci.id and plan.archived_at is null
      )
    ),
    'people_with_account', (
      (select count(*) from ogretmen) + (select count(*) from ogrenci where auth_user_id is not null)
    ),
    'people_logged_in', (
      (select count(*) from ogretmen join public.profiles as p on p.id = ogretmen.user_id
        where not p.must_change_password)
      + (select count(*) from ogrenci join public.profiles as p on p.id = ogrenci.auth_user_id
          where not p.must_change_password)
    ),
    'first_login_code', exists (
      select 1 from public.organization_first_login_codes where organization_id = p_organization_id
    )
  ) into sonuc;

  return sonuc;
end;
$$;

revoke all on function public.organization_setup_status(uuid) from public, anon;
grant execute on function public.organization_setup_status(uuid) to authenticated;
