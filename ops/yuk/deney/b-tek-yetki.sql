-- T3 deneyi B (YALNIZ test kurulumu, göç DEĞİL): "istek başına bir kez
-- yetkilendirme". Üç pahalı okuma fonksiyonu yetkiyi satır satır soruyordu
-- (her ödev, her sınıf, her ders satırı için ayrı yetki fonksiyonu). Burada
-- yetki kümesi sorgu başına bir kez hesaplanır, satırlar o kümeye bakar.
--
-- Anlam aynı kalmalı; eşdeğerlik ops/yuk/deney/b.sh'ta eski tanımlarla
-- (zz_eski_*) sınanır. Önkoşul: T3a-1 göçü (current_user_visible_class_ids
-- küme hâli) uygulanmış olmalı.

-- 0. Okuttuğum sınıflar (current_user_teaches_class'ın küme hâli, vekillik
--    dahil). Eski tanım kapsam kurumlarındaki her sınıf için
--    current_user_teaches_class çağırıyordu.
create or replace function public.current_user_teaching_class_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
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
    select sinif.id from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select ben.id from ben)
    union
    select atama.class_id from public.class_teachers as atama
    where atama.archived_at is null
      and atama.membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
    union
    select sinif.id from public.classes as sinif
    where sinif.archived_at is null
      and sinif.mentor_membership_id in (select yerine_gectiklerim.id from yerine_gectiklerim)
  )
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and sinif.id in (select ogretmenlik.id from ogretmenlik);
$$;

-- 1. Ödev tamamlama sayıları. Eski: her ödev için current_user_has_membership
--    + current_user_reads_class (o da current_user_teaches_class + görev listesi).
create or replace function public.homework_completion_counts(target_homework_ids uuid[])
returns table (homework_id uuid, submitted_count bigint, total_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_teaching_class_ids())
             || (select public.current_user_duty_class_ids(array['all_classes'])) as okunan_siniflar,
           (select public.current_user_must_change_password()) as kilitli
  ),
  gorunur as (
    select odev.id, odev.class_id, odev.organization_id
    from public.homework_assignments as odev, yetki
    where odev.id = any (target_homework_ids)
      and odev.archived_at is null
      and odev.class_id is not null
      and not yetki.kilitli
      and (
        odev.organization_id = any (yetki.yonetici_kurumlar)
        or odev.class_id = any (yetki.okunan_siniflar)
      )
  ),
  teslim as (
    select gorunur.id as homework_id, kayit.student_id
    from gorunur
    join public.homework_submissions as kayit
      on kayit.homework_id = gorunur.id
     and kayit.archived_at is null
  ),
  ogrenci as (
    select gorunur.id as homework_id, kayit.student_id
    from gorunur
    join public.class_enrollments as kayit
      on kayit.class_id = gorunur.class_id
     and kayit.organization_id = gorunur.organization_id
     and kayit.archived_at is null
    union
    select teslim.homework_id, teslim.student_id from teslim
  ),
  teslim_sayisi as (
    select teslim.homework_id, count(distinct teslim.student_id) as sayi
    from teslim group by teslim.homework_id
  ),
  ogrenci_sayisi as (
    select ogrenci.homework_id, count(*) as sayi
    from ogrenci group by ogrenci.homework_id
  )
  select gorunur.id,
         coalesce(teslim_sayisi.sayi, 0),
         coalesce(ogrenci_sayisi.sayi, 0)
  from gorunur
  left join teslim_sayisi on teslim_sayisi.homework_id = gorunur.id
  left join ogrenci_sayisi on ogrenci_sayisi.homework_id = gorunur.id;
$$;

-- 2. Sınıfın öğretmen adları. Eski: her sınıf için beş ayrı yetki fonksiyonu.
create or replace function public.class_staff_names(target_class_ids uuid[])
returns table (class_id uuid, membership_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_teaching_class_ids())
             || (select public.current_user_duty_class_ids(array['all_classes']))
             || (select public.current_user_duty_class_ids(array['schedule_edit']))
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
    select visible.id as class_id, visible.mentor_membership_id as membership_id
    from visible
    where visible.mentor_membership_id is not null
    union
    select assignment.class_id, assignment.membership_id
    from public.class_teachers as assignment
    join visible on visible.id = assignment.class_id
    where assignment.archived_at is null
    union
    select entry.class_id, entry.membership_id
    from public.schedule_entries as entry
    join visible on visible.id = entry.class_id
    where entry.membership_id is not null
      and entry.archived_at is null
  )
  select staff.class_id, staff.membership_id, profile.display_name
  from staff
  join public.organization_memberships as membership on membership.id = staff.membership_id
  join public.profiles as profile on profile.id = membership.user_id;
$$;

-- 3. Çevrim içi dersler. Eski: her ders satırı için internal_online_lesson_url,
--    internal_can_join_online_lesson (o da internal_online_student) ve
--    internal_can_edit_online_link; ikisi WHERE'de bir daha.
create or replace function public.online_lessons(target_entry_ids uuid[])
returns table (entry_id uuid, has_link boolean, has_own_link boolean, can_join boolean, can_edit boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with yetki as materialized (
    select (select public.current_user_admin_org_ids()) as yonetici_kurumlar,
           (select public.current_user_active_membership_ids()) as uyeliklerim,
           (select public.current_user_must_change_password()) as kilitli,
           (select public.orbit_today()) as bugun
  ),
  -- internal_online_student: öğrenci hesabım, etkin öğrenci üyeliğiyle,
  -- arşivsiz kaydımın olduğu sınıflar.
  ogrenci_siniflarim as materialized (
    select distinct kayit.class_id, kisi.organization_id
    from public.students as kisi
    join public.class_enrollments as kayit
      on kayit.student_id = kisi.id
     and kayit.archived_at is null
    join public.organization_memberships as uyelik
      on uyelik.user_id = kisi.auth_user_id
     and uyelik.organization_id = kisi.organization_id
     and uyelik.role = 'student'
     and uyelik.status = 'active'
    where kisi.auth_user_id = (select auth.uid())
      and kisi.archived_at is null
  ),
  satirlar as (
    select satir.*
    from public.schedule_entries as satir
    where satir.id = any ((coalesce(target_entry_ids, '{}'::uuid[]))[1:500])
      and satir.archived_at is null
  ),
  hesap as (
    select satir.id,
           baglanti.entry_id is not null as kendi_baglantisi,
           coalesce(
             baglanti.url,
             (select oda.url
                from public.substitute_assignments as vekil
                join public.online_teacher_rooms as oda
                  on oda.membership_id = vekil.substitute_membership_id
               where vekil.organization_id = satir.organization_id
                 and vekil.absent_membership_id = satir.membership_id
                 and vekil.archived_at is null
                 and yetki.bugun between vekil.starts_on and vekil.ends_on
               order by vekil.starts_on desc
               limit 1),
             (select oda.url from public.online_teacher_rooms as oda
               where oda.membership_id = satir.membership_id)
           ) as url,
           not yetki.kilitli and (
             exists (select 1 from ogrenci_siniflarim as o
                      where o.class_id = satir.class_id
                        and o.organization_id = satir.organization_id)
             or satir.membership_id = any (yetki.uyeliklerim)
             or exists (
               select 1 from public.substitute_assignments as vekil
               where vekil.organization_id = satir.organization_id
                 and vekil.absent_membership_id = satir.membership_id
                 and vekil.archived_at is null
                 and vekil.substitute_membership_id = any (yetki.uyeliklerim)
                 and yetki.bugun between vekil.starts_on and vekil.ends_on)
           ) as katilabilir,
           not yetki.kilitli and (
             satir.organization_id = any (yetki.yonetici_kurumlar)
             or satir.membership_id = any (yetki.uyeliklerim)
           ) as duzenleyebilir
    from satirlar as satir
    cross join yetki
    left join public.online_lesson_links as baglanti on baglanti.entry_id = satir.id
  )
  select hesap.id,
         hesap.url is not null,
         hesap.kendi_baglantisi,
         hesap.url is not null and hesap.katilabilir,
         hesap.duzenleyebilir
  from hesap
  where (hesap.url is not null and hesap.katilabilir) or hesap.duzenleyebilir;
$$;
