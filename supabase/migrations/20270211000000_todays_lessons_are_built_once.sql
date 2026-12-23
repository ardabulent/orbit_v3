-- GERİ ALMA:
--   `public.today_lessons(uuid)`'yi 20261104000000'deki, `public.student_lessons_today(uuid)`'yi
--   20261003000000'deki, `public.my_lessons_today(uuid)`'yi 20261114000000'deki tanımıyla
--   (create or replace, aynı imza) yeniden kur; sonra
--   `drop function public.today_lessons_for_classes(uuid, uuid[]);`.
--   Tablo ve veri değişmez. `lesson_attendance_taken` değişmez.
--
-- Bugünkü dersler tek seferde kurulur (T3b-1, 2026-12-16).
--
-- T3 sekme taraması (ops/yuk/sonuc-2026-12-15.md, 2026-12-16 düzeltmesi; 50 kişi):
-- yönetici Sınıflar/Yoklama ekranında `today_lessons` 7 sn sürdü ve isteklerin
-- %80'i düştü; öğrenci ve veli panelinin en pahalı isteği `student_lessons_today`
-- (~1,1 sn), öğretmenin Yoklama'sında `my_lessons_today` 1,8 sn.
--
-- Sebep iki katlı:
--   1. `today_lessons` kurumun bugünkü HER program satırı için
--      `class_staff_names(array[sınıf])` çağırıyordu; her çağrı kişinin yetki
--      kümelerini (beş yardımcı) baştan hesaplıyordu. Yoklama durumu da satır
--      başına `lesson_attendance_taken` ile program satırını yeniden okuyordu.
--   2. `student_lessons_today` ve `my_lessons_today`, kurumun bütün bugünkü
--      programını kurdurup SONRA kendi sınıflarına süzüyordu: 40 sınıflı bir
--      kurumda öğrenci başına ~240 satırın adı ve yoklaması hesaplanıp 6'sı
--      kullanılıyordu. (`SET search_path` taşıyan fonksiyon içeri açılmaz;
--      dıştaki süzgeç içeri inemez.)
--
-- Yeni düzen:
--   today_lessons_for_classes(kurum, sınıflar)  asıl gövde; sınıflar NULL ise
--     bütün kurum. Öğretmen adları `class_staff_names`'e TEK çağrıda (bütün
--     sınıflar dizisiyle) sorulur; sınıf başına görünürlük kuralı aynıdır
--     (fonksiyon her sınıfı ayrı süzer). Yoklama durumu
--     `lesson_attendance_taken`'ın aynı koşuluyla satır içinde hesaplanır.
--     Çağıranın yetkisiyle koşar (SECURITY INVOKER): satır güvenliği eskisi gibi
--     işler; doğrudan çağrılması `today_lessons`'tan fazlasını göstermez.
--   today_lessons(kurum)           = today_lessons_for_classes(kurum, NULL)
--   student_lessons_today(öğrenci) = öğrencinin arşivsiz kayıtlı sınıfları.
--     Kaydı yoksa BOŞ dizi gider (NULL "bütün kurum" demektir; eşdeğerlik
--     testi bunu kilitler).
--   my_lessons_today(kurum)        = yalnız benim ve bugün yerine geçtiğim
--     öğretmenin ders verdiği sınıflar; dış süzgeç aynen durur.
--
-- `lesson_attendance_taken` ile buradaki yoklama koşulu birlikte değişmelidir.
-- Eşdeğerlik: supabase/tests/database/todays_lessons_equivalence.test.sql.

create or replace function public.today_lessons_for_classes(
  target_organization_id uuid,
  target_class_ids uuid[]
)
returns table (
  entry_id uuid,
  starts_at time,
  ends_at time,
  class_id uuid,
  class_name text,
  subject_name text,
  title text,
  room text,
  teacher_name text,
  attendance_taken boolean
)
language sql
stable
set search_path = ''
as $$
  with bugun as materialized (
    select public.orbit_today() as gun
  ),
  dersler as materialized (
    select
      entry.id,
      entry.starts_at,
      entry.ends_at,
      entry.class_id,
      entry.subject_id,
      entry.title,
      entry.room_id,
      entry.membership_id,
      klass.name as class_name
    from public.schedule_entries as entry
    join public.classes as klass
      on klass.id = entry.class_id
    cross join bugun
    where entry.organization_id = target_organization_id
      and (target_class_ids is null or entry.class_id = any (target_class_ids))
      and entry.archived_at is null
      and klass.archived_at is null
      and entry.day_of_week = extract(isodow from bugun.gun)::smallint
  ),
  -- Ad `profiles`'tan doğrudan okunmaz (#228); tek yol `class_staff_names`.
  adlar as materialized (
    select names.class_id, names.membership_id, names.display_name
    from public.class_staff_names(
      (select coalesce(array_agg(distinct dersler.class_id), '{}') from dersler)
    ) as names
  )
  select
    ders.id as entry_id,
    ders.starts_at,
    ders.ends_at,
    ders.class_id,
    ders.class_name,
    subject.name as subject_name,
    ders.title,
    derslik.name as room,
    (
      select adlar.display_name
      from adlar
      where adlar.class_id = ders.class_id
        and adlar.membership_id = ders.membership_id
      limit 1
    ) as teacher_name,
    -- `lesson_attendance_taken` fonksiyonunun koşulunun aynısı.
    exists (
      select 1
      from public.attendance_sessions as session
      cross join bugun
      where session.class_id = ders.class_id
        and session.organization_id = target_organization_id
        and session.session_date = bugun.gun
        and session.archived_at is null
        and (
          (
            session.starts_at = ders.starts_at
            and session.subject_id is not distinct from ders.subject_id
          )
          or (session.subject_id is null and session.starts_at is null)
        )
        and exists (
          select 1
          from public.attendance_records as record
          where record.session_id = session.id
        )
    ) as attendance_taken
  from dersler as ders
  left join public.subjects as subject
    on subject.id = ders.subject_id
  left join public.rooms as derslik
    on derslik.id = ders.room_id
  order by ders.starts_at, ders.class_name;
$$;

comment on function public.today_lessons_for_classes(uuid, uuid[]) is
  'Bugünkü dersler, istenen sınıflarla sınırlı (NULL: bütün kurum). today_lessons, student_lessons_today ve my_lessons_today bunu kullanır (T3b-1).';

revoke all on function public.today_lessons_for_classes(uuid, uuid[]) from public, anon;
grant execute on function public.today_lessons_for_classes(uuid, uuid[]) to authenticated, service_role;

create or replace function public.today_lessons(target_organization_id uuid)
returns table (
  entry_id uuid,
  starts_at time,
  ends_at time,
  class_id uuid,
  class_name text,
  subject_name text,
  title text,
  room text,
  teacher_name text,
  attendance_taken boolean
)
language sql
stable
set search_path = ''
as $$
  select lesson.*
  from public.today_lessons_for_classes(target_organization_id, null) as lesson;
$$;

create or replace function public.student_lessons_today(target_student_id uuid)
returns table (
  entry_id uuid,
  starts_at time,
  ends_at time,
  class_id uuid,
  class_name text,
  subject_name text,
  title text,
  room text,
  teacher_name text,
  attendance_taken boolean
)
language sql
stable
set search_path = ''
as $$
  select lesson.*
  from public.students as student
  cross join lateral public.today_lessons_for_classes(
    student.organization_id,
    coalesce(
      (
        select array_agg(enrollment.class_id)
        from public.class_enrollments as enrollment
        where enrollment.student_id = student.id
          and enrollment.archived_at is null
      ),
      '{}'
    )
  ) as lesson
  where student.id = target_student_id
    and student.archived_at is null
  order by lesson.starts_at, lesson.class_name;
$$;

create or replace function public.my_lessons_today(target_organization_id uuid)
returns table (
  entry_id uuid,
  starts_at time,
  ends_at time,
  class_id uuid,
  class_name text,
  subject_name text,
  title text,
  room text,
  teacher_name text,
  attendance_taken boolean,
  is_substitute boolean,
  substitute_until date
)
language sql
stable
set search_path = ''
as $$
  with me as (
    select membership.id
    from public.organization_memberships as membership
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  ),
  covering as (
    select cover.absent_membership_id as id, max(cover.ends_on) as ends_on
    from public.substitute_assignments as cover
    where cover.organization_id = target_organization_id
      and cover.archived_at is null
      and cover.substitute_membership_id in (select me.id from me)
      and public.orbit_today() between cover.starts_on and cover.ends_on
    group by cover.absent_membership_id
  ),
  -- Yalnız benim ya da yerine geçtiğim öğretmenin ders verdiği sınıflar;
  -- aşağıdaki süzgeç satırı yine program satırının sahibine göre seçer.
  siniflarim as (
    select coalesce(array_agg(distinct entry.class_id), '{}') as idler
    from public.schedule_entries as entry
    where entry.organization_id = target_organization_id
      and entry.archived_at is null
      and (
        entry.membership_id in (select me.id from me)
        or entry.membership_id in (select covering.id from covering)
      )
  )
  select
    lesson.entry_id,
    lesson.starts_at,
    lesson.ends_at,
    lesson.class_id,
    lesson.class_name,
    lesson.subject_name,
    lesson.title,
    lesson.room,
    lesson.teacher_name,
    case
      when public.current_user_teaches_class(lesson.class_id)
        then lesson.attendance_taken
    end as attendance_taken,
    entry.membership_id not in (select me.id from me) as is_substitute,
    case
      when entry.membership_id not in (select me.id from me)
        then (select covering.ends_on from covering where covering.id = entry.membership_id)
    end as substitute_until
  from public.today_lessons_for_classes(
    target_organization_id,
    (select siniflarim.idler from siniflarim)
  ) as lesson
  join public.schedule_entries as entry
    on entry.id = lesson.entry_id
  where entry.membership_id in (select me.id from me)
     or entry.membership_id in (select covering.id from covering)
  order by lesson.starts_at, lesson.class_name;
$$;
