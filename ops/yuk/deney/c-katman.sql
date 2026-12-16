-- T3 deneyi C (YALNIZ test kurulumu, göç DEĞİL): API katmanının SQL tarafı.
-- Önkoşul: B (b-tek-yetki.sql) uygulanmış olmalı.
--
-- Kural: yetki kararı SQL'de kalır. Katman (ops/yuk/deney/katman/) iki şey
-- çağırır:
--   1. katman_izinli(tur, kimlikler) — KULLANICININ kimliğiyle (PostgREST
--      üzerinden, kendi kartıyla). Verilen kimliklerden hangilerine izni
--      olduğunu döner. Süzgeç, B'deki fonksiyonların yetki koşulunun aynısıdır.
--   2. katman_*_veri(kimlikler) — katmanın servis kimliğiyle. Yetkisiz ham
--      veri; yalnız izinli kimlikler için çağrılır, sonuç önbelleğe girer.
--      authenticated ve anon çağıramaz.
-- Değişiklikte tetikleyiciler pg_notify('orbit_onbellek', ...) gönderir;
-- katman dinler ve ilgili kaydı siler.

-- 1. Yetki süzgeci -------------------------------------------------------------
create or replace function public.katman_izinli(tur text, kimlikler uuid[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_teaching_class_ids())
             || (select public.current_user_duty_class_ids(array['all_classes'])) as okunan,
           (select public.current_user_duty_class_ids(array['schedule_edit'])) as program_gorevi,
           (select public.current_user_visible_class_ids()) as gorulen,
           (select public.current_user_must_change_password()) as kilitli
  )
  select coalesce(array_agg(x.id), '{}'::uuid[])
  from yetki,
  lateral (
    -- class_staff_names (B) ile aynı koşul
    select sinif.id
    from public.classes as sinif
    where tur = 'ogretmen_adlari'
      and sinif.id = any (kimlikler)
      and sinif.archived_at is null
      and not yetki.kilitli
      and (
        sinif.organization_id = any (yetki.yonetici_kurumlar)
        or sinif.id = any (yetki.okunan || yetki.program_gorevi || yetki.gorulen)
      )
    union all
    -- homework_completion_counts (B) ile aynı koşul
    select odev.id
    from public.homework_assignments as odev
    where tur = 'odev_sayilari'
      and odev.id = any (kimlikler)
      and odev.archived_at is null
      and odev.class_id is not null
      and not yetki.kilitli
      and (
        odev.organization_id = any (yetki.yonetici_kurumlar)
        or odev.class_id = any (yetki.okunan)
      )
  ) as x;
$$;
revoke all on function public.katman_izinli(text, uuid[]) from public, anon;
grant execute on function public.katman_izinli(text, uuid[]) to authenticated;

-- 2. Ham veri (yalnız katman) ---------------------------------------------------
create or replace function public.katman_ogretmen_adlari_veri(sinif_kimlikleri uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with secili as (
    select sinif.id, sinif.mentor_membership_id
    from public.classes as sinif
    where sinif.id = any (sinif_kimlikleri)
      and sinif.archived_at is null
  ),
  staff as (
    select secili.id as class_id, secili.mentor_membership_id as membership_id
    from secili where secili.mentor_membership_id is not null
    union
    select atama.class_id, atama.membership_id
    from public.class_teachers as atama
    join secili on secili.id = atama.class_id
    where atama.archived_at is null
    union
    select satir.class_id, satir.membership_id
    from public.schedule_entries as satir
    join secili on secili.id = satir.class_id
    where satir.membership_id is not null and satir.archived_at is null
  )
  select staff.class_id, staff.membership_id, profil.display_name
  from staff
  join public.organization_memberships as uyelik on uyelik.id = staff.membership_id
  join public.profiles as profil on profil.id = uyelik.user_id;
$$;

create or replace function public.katman_odev_sayilari_veri(odev_kimlikleri uuid[])
returns table (homework_id uuid, class_id uuid, submitted_count bigint, total_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with secili as (
    select odev.id, odev.class_id, odev.organization_id
    from public.homework_assignments as odev
    where odev.id = any (odev_kimlikleri)
      and odev.archived_at is null
      and odev.class_id is not null
  ),
  teslim as (
    select secili.id as homework_id, kayit.student_id
    from secili
    join public.homework_submissions as kayit
      on kayit.homework_id = secili.id and kayit.archived_at is null
  ),
  ogrenci as (
    select secili.id as homework_id, kayit.student_id
    from secili
    join public.class_enrollments as kayit
      on kayit.class_id = secili.class_id
     and kayit.organization_id = secili.organization_id
     and kayit.archived_at is null
    union
    select teslim.homework_id, teslim.student_id from teslim
  )
  select secili.id, secili.class_id,
         (select count(distinct t.student_id) from teslim as t where t.homework_id = secili.id),
         (select count(*) from ogrenci as o where o.homework_id = secili.id)
  from secili;
$$;

revoke all on function public.katman_ogretmen_adlari_veri(uuid[]) from public, anon, authenticated;
revoke all on function public.katman_odev_sayilari_veri(uuid[]) from public, anon, authenticated;
grant execute on function public.katman_ogretmen_adlari_veri(uuid[]) to service_role;
grant execute on function public.katman_odev_sayilari_veri(uuid[]) to service_role;

-- Isıtma listesi (yalnız katman): açılışta önceden hesaplanacak kimlikler.
-- Bütün arşivsiz sınıflar; ödevlerden son 30 günde verilenler ya da teslim
-- tarihi geçmemiş olanlar.
create or replace function public.katman_isitma_kimlikleri(tur text)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(x.id), '{}'::uuid[])
  from (
    select sinif.id from public.classes as sinif
    where tur = 'ogretmen_adlari' and sinif.archived_at is null
    union all
    select odev.id from public.homework_assignments as odev
    where tur = 'odev_sayilari'
      and odev.archived_at is null
      and odev.class_id is not null
      and (odev.created_at > now() - interval '30 days'
           or odev.due_date >= (select public.orbit_today()))
  ) as x;
$$;
revoke all on function public.katman_isitma_kimlikleri(text) from public, anon, authenticated;
grant execute on function public.katman_isitma_kimlikleri(text) to service_role;

-- 3. Önbellek bildirimleri ------------------------------------------------------
-- Yük: "<önbellek>:<anahtar türü>:<kimlik>". Aynı işlemde aynı yük bir kez
-- gider (Postgres tekrarları birleştirir).
create or replace function public.katman_bildir()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir record := coalesce(new, old);
begin
  case tg_table_name
    when 'classes' then
      perform pg_notify('orbit_onbellek', 'ogretmen_adlari:sinif:' || satir.id);
    when 'class_teachers', 'schedule_entries' then
      perform pg_notify('orbit_onbellek', 'ogretmen_adlari:sinif:' || satir.class_id);
    when 'organization_memberships', 'profiles' then
      perform pg_notify('orbit_onbellek', 'ogretmen_adlari:hepsi:');
    when 'homework_assignments' then
      perform pg_notify('orbit_onbellek', 'odev_sayilari:odev:' || satir.id);
    when 'homework_submissions' then
      perform pg_notify('orbit_onbellek', 'odev_sayilari:odev:' || satir.homework_id);
    when 'class_enrollments' then
      perform pg_notify('orbit_onbellek', 'odev_sayilari:sinif:' || satir.class_id);
    else
      null;
  end case;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['classes', 'class_teachers', 'schedule_entries',
    'organization_memberships', 'profiles', 'homework_assignments',
    'homework_submissions', 'class_enrollments'] loop
    execute format('drop trigger if exists zz_katman_bildir on public.%I', t);
    execute format('create trigger zz_katman_bildir after insert or update or delete on public.%I
                    for each row execute function public.katman_bildir()', t);
  end loop;
end $$;
