-- Bugünkü dersler tek seferde kurulur (T3b-1, göç 20270211000000).
--
-- today_lessons her program satırı için öğretmen adını ve yoklama durumunu
-- ayrı soruyordu; student_lessons_today ve my_lessons_today kurumun bütün
-- programını kurdurup sonra süzüyordu. Yeni gövdeler aynı sonucu vermelidir.
-- Eski üç gövde pg_temp'te referans olarak kurulur ve her kullanıcının
-- gözüyle karşılaştırılır. Fazla satır = başka sınıfın dersini görme, eksik =
-- kendi dersini görememe, yanlış bayrak = alınmış yoklamayı "alınmadı" sanma.
--
--   1  13 kullanıcıda, iki kurumda ve dört öğrenci kaydında üç fonksiyonun
--      yenisi eskisiyle aynı (bütün sütunlar).
--   2  Kaydı olmayan öğrenci boş liste alır (NULL dizi "bütün kurum" demektir;
--      tuzak). Öğrencinin arşivli sınıf kaydı listeye girmez.
--   3  Yoklama bayrakları: kayıtlı oturum → alındı; kayıtsız oturum ve aynı
--      saatte BAŞKA dersin kayıtlı oturumu → alınmadı; gün boyu oturum (ders ve saat boş) → alındı.
--   4  Kilitli öğretmen, üyeliksiz kullanıcı ve başka kurumun öğretmeni A
--      kurumunun programını görmez; bugünkü vekil yerine geçtiği dersi görür,
--      dünkü vekil görmez.
--   5  Yeni gövdeler satır başına ad ve yoklama sormuyor.
--   6  ⛔ anon yeni fonksiyonu çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski gövdeler (20261104000000, 20261003000000, 20261114000000), referans.
create function pg_temp.eski_bugun(target_organization_id uuid)
returns table (entry_id uuid, starts_at time, ends_at time, class_id uuid, class_name text,
               subject_name text, title text, room text, teacher_name text, attendance_taken boolean)
language sql stable as $$
  select entry.id, entry.starts_at, entry.ends_at, entry.class_id, klass.name, subject.name,
         entry.title, derslik.name, staff.display_name,
         public.lesson_attendance_taken(entry.id, public.orbit_today())
  from public.schedule_entries as entry
  join public.classes as klass on klass.id = entry.class_id
  left join public.subjects as subject on subject.id = entry.subject_id
  left join public.rooms as derslik on derslik.id = entry.room_id
  left join lateral (
    select names.display_name
    from public.class_staff_names(array[entry.class_id]) as names
    where names.membership_id = entry.membership_id
    limit 1
  ) as staff on true
  where entry.organization_id = target_organization_id
    and entry.archived_at is null
    and klass.archived_at is null
    and entry.day_of_week = extract(isodow from public.orbit_today())::smallint
  order by entry.starts_at, klass.name;
$$;

create function pg_temp.eski_ogrenci(target_student_id uuid)
returns table (entry_id uuid, starts_at time, ends_at time, class_id uuid, class_name text,
               subject_name text, title text, room text, teacher_name text, attendance_taken boolean)
language sql stable as $$
  select lesson.*
  from public.students as student
  cross join lateral pg_temp.eski_bugun(student.organization_id) as lesson
  where student.id = target_student_id
    and student.archived_at is null
    and exists (
      select 1 from public.class_enrollments as enrollment
      where enrollment.student_id = student.id
        and enrollment.class_id = lesson.class_id
        and enrollment.archived_at is null
    )
  order by lesson.starts_at, lesson.class_name;
$$;

create function pg_temp.eski_benim(target_organization_id uuid)
returns table (entry_id uuid, starts_at time, ends_at time, class_id uuid, class_name text,
               subject_name text, title text, room text, teacher_name text, attendance_taken boolean,
               is_substitute boolean, substitute_until date)
language sql stable as $$
  with me as (
    select membership.id from public.organization_memberships as membership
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
  )
  select lesson.entry_id, lesson.starts_at, lesson.ends_at, lesson.class_id, lesson.class_name,
         lesson.subject_name, lesson.title, lesson.room, lesson.teacher_name,
         case when public.current_user_teaches_class(lesson.class_id) then lesson.attendance_taken end,
         entry.membership_id not in (select me.id from me),
         case when entry.membership_id not in (select me.id from me)
           then (select covering.ends_on from covering where covering.id = entry.membership_id) end
  from pg_temp.eski_bugun(target_organization_id) as lesson
  join public.schedule_entries as entry on entry.id = lesson.entry_id
  where entry.membership_id in (select me.id from me)
     or entry.membership_id in (select covering.id from covering)
  order by lesson.starts_at, lesson.class_name;
$$;

-- Kullanıcılar (f1NN): 01 öğretmen (A1, A2) · 03 A3 rehberi · 05 bugün 01'in
-- vekili · 06 dün 01'in vekiliydi · 07 öğrenci S1 · 08 S1'in velisi
-- 09 kaydı olmayan öğrenci S2 · 11 iki kurumlu (A'da öğretmen, B'de veli)
-- 13 üyeliksiz · 14 B öğretmeni · 15 A yöneticisi · 16 "tüm sınıflar"
-- görevli öğretmen · 17 kilitli öğretmen (A1)
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'tl-' || n || '@example.test', '', now(), now()
from unnest(array[1, 3, 5, 6, 7, 8, 9, 11, 13, 14, 15, 16, 17]) as n;
update public.profiles set display_name = 'Öğretmen ' || substr(id::text, 3, 2)
 where id::text like 'f1%';

-- Program ve yoklama tetikleyicileri (çakışma, saat, yayın, denetim) bu
-- fikstürün konusu değil; satırlar olduğu gibi yazılır.
set local session_replication_role = replica;

insert into public.organizations (id, name, slug, code) values
  ('f2a00000-0000-0000-0000-000000000000', 'Bugün A', 'bugun-a', 8951),
  ('f2b00000-0000-0000-0000-000000000000', 'Bugün B', 'bugun-b', 8952);

insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('f3010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1010000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3050000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1050000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1060000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3070000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1070000-0000-0000-0000-000000000000', 'student', 'active'),
  ('f3080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f3090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1090000-0000-0000-0000-000000000000', 'student', 'active'),
  ('f3110000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1110000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f4140000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f1140000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3150000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1150000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('f3160000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1160000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f3170000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f1170000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('f5a00000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('f5b00000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Fizik'),
  ('f5c00000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Türkçe');
insert into public.rooms (id, organization_id, name, shareable) values
  ('fb010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Derslik 1', false);

-- Sınıflar: A1 (01 ve kilitli 17 okutur), A2 (01 okutur), A3 (03 rehber,
-- 11 okutur), A4 arşivli (01 okutur), B1 (14 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('f6a10000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('f6a20000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('f6a30000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A3', 'f3030000-0000-0000-0000-000000000000'),
  ('f6a40000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'A4', null),
  ('f6b10000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'B1', null);
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f3170000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f3110000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f2a00000-0000-0000-0000-000000000000', 'f6a40000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000'),
  ('f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f4140000-0000-0000-0000-000000000000', 'f5b00000-0000-0000-0000-000000000000');

insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3050000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today() + 2),
  ('f2a00000-0000-0000-0000-000000000000', 'f3010000-0000-0000-0000-000000000000', 'f3060000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

insert into public.staff_duties (organization_id, membership_id, duty, created_by_membership_id) values
  ('f2a00000-0000-0000-0000-000000000000', 'f3160000-0000-0000-0000-000000000000', 'all_classes', 'f3150000-0000-0000-0000-000000000000');

-- Öğrenciler: S1 (07) A1'de etkin, A2'de arşivli kayıt · S2 (09) kaydı yok ·
-- S3 (hesapsız) A2'de · SB (hesapsız) B1'de.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('f8010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'f1070000-0000-0000-0000-000000000000'),
  ('f8020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', 'f1090000-0000-0000-0000-000000000000'),
  ('f8030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Öğrenci Üç', null),
  ('f8040000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);
insert into public.class_enrollments (id, organization_id, class_id, student_id, archived_at) values
  ('f9010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', null),
  ('f9020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', now()),
  ('f9030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000', null),
  ('f9040000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f8040000-0000-0000-0000-000000000000', null);
insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('fa080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'f1080000-0000-0000-0000-000000000000'),
  ('fa110000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'Veli Onbir', 'f1110000-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id) values
  ('f2a00000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'fa080000-0000-0000-0000-000000000000'),
  ('f2b00000-0000-0000-0000-000000000000', 'f8040000-0000-0000-0000-000000000000', 'fa110000-0000-0000-0000-000000000000');

-- Program satırları (fdNN), bugün = isodow(orbit_today()):
--   01 A1 01'in matematiği 09:00 (kayıtlı oturum → alındı)
--   02 A1 01'in matematiği 10:00 (oturum var, kayıt yok → alınmadı)
--   03 A2 01'in matematiği 11:00 (gün boyu oturum → alındı)
--   04 A3 öğretmensiz etüt 12:00 · 05 A4 (arşivli sınıf) 13:00
--   06 A1 arşivli satır 14:00 · 07 B1 14'ün fiziği 15:00
--   08 A1 01'in dersi YARIN 09:00 · 09 A3 11'in dersi 16:00, Derslik 1
insert into public.schedule_entries
  (id, organization_id, class_id, subject_id, title, membership_id, room_id, day_of_week, starts_at, ends_at, archived_at)
select v.id::uuid, v.org::uuid, v.klass::uuid, v.ders::uuid, v.baslik, v.uye::uuid, v.oda::uuid,
       case when v.yarin then (extract(isodow from public.orbit_today())::int % 7) + 1
            else extract(isodow from public.orbit_today())::int end::smallint,
       v.bas::time, v.bit::time, case when v.arsiv then now() end
from (values
  ('fd010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, false, '09:00', '09:40', false),
  ('fd020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, false, '10:00', '10:40', false),
  ('fd030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, false, '11:00', null, false),
  ('fd040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', null, 'Etüt', null, null, false, '12:00', null, false),
  ('fd050000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a40000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, false, '13:00', null, false),
  ('fd060000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, false, '14:00', null, true),
  ('fd070000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000', 'f6b10000-0000-0000-0000-000000000000', 'f5b00000-0000-0000-0000-000000000000', null, 'f4140000-0000-0000-0000-000000000000', null, false, '15:00', null, false),
  ('fd080000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3010000-0000-0000-0000-000000000000', null, true, '09:00', null, false),
  ('fd090000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a30000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', null, 'f3110000-0000-0000-0000-000000000000', 'fb010000-0000-0000-0000-000000000000', false, '16:00', null, false)
) as v(id, org, klass, ders, baslik, uye, oda, yarin, bas, bit, arsiv);

-- Yoklama: A1 09:00 matematik kayıtlı · A1 10:00 matematik kayıtsız ·
-- A2 gün boyu (ders ve saat boş) kayıtlı · A1 09:00 DÜN kayıtlı (sayılmaz) ·
-- A1 10:00 TÜRKÇE kayıtlı (aynı saat, başka ders: 10:00 matematiği alınmış saymaz).
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, starts_at) values
  ('fe010000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', public.orbit_today(), '09:00'),
  ('fe020000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', public.orbit_today(), '10:00'),
  ('fe030000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a20000-0000-0000-0000-000000000000', null, public.orbit_today(), null),
  ('fe040000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5a00000-0000-0000-0000-000000000000', public.orbit_today() - 1, '09:00'),
  ('fe050000-0000-0000-0000-000000000000', 'f2a00000-0000-0000-0000-000000000000', 'f6a10000-0000-0000-0000-000000000000', 'f5c00000-0000-0000-0000-000000000000', public.orbit_today(), '10:00');
insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('f2a00000-0000-0000-0000-000000000000', 'fe010000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'present'),
  ('f2a00000-0000-0000-0000-000000000000', 'fe030000-0000-0000-0000-000000000000', 'f8030000-0000-0000-0000-000000000000', 'present'),
  ('f2a00000-0000-0000-0000-000000000000', 'fe040000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'present'),
  ('f2a00000-0000-0000-0000-000000000000', 'fe050000-0000-0000-0000-000000000000', 'f8010000-0000-0000-0000-000000000000', 'present');

update public.classes set archived_at = now() where id = 'f6a40000-0000-0000-0000-000000000000';
reset session_replication_role;
update public.profiles set must_change_password = true where id = 'f1170000-0000-0000-0000-000000000000';

-- Kişinin gözüyle üç fonksiyonun yenisi ve eskisi. Fonksiyonlar çağıranın
-- yetkisiyle koşar (satır güvenliği): karşılaştırma `authenticated` rolüyle
-- yapılır, test sahibine dönülür.
create function pg_temp.karsilastir(kisi uuid, out fark int, out ozet jsonb)
language plpgsql as $$
declare
  kurum uuid;
  ogrenci uuid;
  yeni text[];
  eski text[];
begin
  fark := 0;
  ozet := '{}'::jsonb;
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('role', 'authenticated', true);
  foreach kurum in array array['f2a00000-0000-0000-0000-000000000000', 'f2b00000-0000-0000-0000-000000000000']::uuid[] loop
    select array_agg(x::text order by x::text) into yeni from public.today_lessons(kurum) as x;
    select array_agg(x::text order by x::text) into eski from pg_temp.eski_bugun(kurum) as x;
    if yeni is distinct from eski then fark := fark + 1; end if;
    ozet := ozet || jsonb_build_object('bugun-' || left(kurum::text, 3), coalesce(cardinality(yeni), 0));

    select array_agg(x::text order by x::text) into yeni from public.my_lessons_today(kurum) as x;
    select array_agg(x::text order by x::text) into eski from pg_temp.eski_benim(kurum) as x;
    if yeni is distinct from eski then fark := fark + 1; end if;
    ozet := ozet || jsonb_build_object('benim-' || left(kurum::text, 3), coalesce(cardinality(yeni), 0));
  end loop;
  foreach ogrenci in array array['f8010000-0000-0000-0000-000000000000', 'f8020000-0000-0000-0000-000000000000',
                                 'f8030000-0000-0000-0000-000000000000', 'f8040000-0000-0000-0000-000000000000']::uuid[] loop
    select array_agg(x::text order by x::text) into yeni from public.student_lessons_today(ogrenci) as x;
    select array_agg(x::text order by x::text) into eski from pg_temp.eski_ogrenci(ogrenci) as x;
    if yeni is distinct from eski then fark := fark + 1; end if;
    ozet := ozet || jsonb_build_object('ogrenci-' || left(ogrenci::text, 4), coalesce(cardinality(yeni), 0));
  end loop;
  perform set_config('role', 'postgres', true);
end $$;

create temp table sonuc as
select u.id as kisi, k.*
from auth.users as u, lateral pg_temp.karsilastir(u.id) as k
where u.email like 'tl-%@example.test';

select is(
  (select sum(fark) from sonuc),
  0::bigint,
  '1: 13 kullanıcıda üç fonksiyonun yenisi eskisiyle aynı satırları ve sütunları döndürüyor');

-- S1'in kendi gözüyle yalnız A1'in bugünkü iki dersi; S2 (kaydı yok) boş.
select ok(
  (select (ozet ->> 'ogrenci-f801')::int = 2 and (ozet ->> 'ogrenci-f802')::int = 0
   from sonuc where kisi = 'f1070000-0000-0000-0000-000000000000')
  and (select (ozet ->> 'ogrenci-f802')::int = 0 and (ozet ->> 'ogrenci-f801')::int = 0
       from sonuc where kisi = 'f1090000-0000-0000-0000-000000000000')
  and (select (ozet ->> 'ogrenci-f802')::int = 0
       from sonuc where kisi = 'f1150000-0000-0000-0000-000000000000'),
  '2: kaydı olmayan öğrenci boş liste alıyor; arşivli sınıf kaydı listeye girmiyor');

-- Yöneticinin gözüyle bayraklar.
select set_config('request.jwt.claim.sub', 'f1150000-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;
create temp table bayraklar on commit drop as
select string_agg(left(entry_id::text, 4) || '=' || attendance_taken, ' ' order by starts_at) as metin
from public.today_lessons('f2a00000-0000-0000-0000-000000000000');
reset role;
select is(
  (select metin from bayraklar),
  'fd01=true fd02=false fd03=true fd04=false fd09=false',
  '3: yoklama bayrakları — kayıtlı oturum alındı, kayıtsız alınmadı, gün boyu oturum alındı');

-- Kilitli 17, üyeliksiz 13, B öğretmeni 14: A programı boş. Vekil 05 01'in
-- bugünkü üç dersini görür; dünkü vekil 06 hiçbirini.
select ok(
  (select bool_and((ozet ->> 'bugun-f2a')::int = 0) from sonuc
   where kisi in ('f1170000-0000-0000-0000-000000000000', 'f1130000-0000-0000-0000-000000000000',
                  'f1140000-0000-0000-0000-000000000000'))
  and (select (ozet ->> 'benim-f2a')::int = 3 from sonuc where kisi = 'f1050000-0000-0000-0000-000000000000')
  and (select (ozet ->> 'benim-f2a')::int = 0 from sonuc where kisi = 'f1060000-0000-0000-0000-000000000000'),
  '4: kilitli, üyeliksiz ve başka kurumun öğretmeni A programını görmüyor; bugünkü vekil görüyor, dünkü görmüyor');

select ok(
  pg_get_functiondef('public.today_lessons_for_classes(uuid, uuid[])'::regprocedure)
    !~ '(lesson_attendance_taken\(|class_staff_names\(array\[)'
  and pg_get_functiondef('public.student_lessons_today(uuid)'::regprocedure) !~ 'today_lessons\('
  and pg_get_functiondef('public.my_lessons_today(uuid)'::regprocedure) !~ 'today_lessons\(',
  '5: yeni gövdeler satır başına ad ve yoklama sormuyor, bütün kurumu kurdurmuyor');

select ok(
  not has_function_privilege('anon', 'public.today_lessons_for_classes(uuid, uuid[])', 'execute'),
  '6: ⛔ anon yeni fonksiyonu çağıramıyor');

select * from finish();
rollback;
