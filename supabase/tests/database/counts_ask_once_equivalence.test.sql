-- Sayımlar yetkiyi ve "bugün"ü bir kez sorar (T3 sorgu 2, göç 20270223000000).
--
-- Dört fonksiyonun gövdesi satır başına çağrı yerine kümeyle yazıldı; anlam
-- değişmemelidir. Bu dosya eski gövdeleri pg_temp'te referans olarak kurar ve
-- her dalı içeren iki kurumda her kullanıcının gözüyle karşılaştırır.
-- Fazla satır = sızıntı, eksik satır = görünmeyen veri; ikisi de düşer.
--
--   1  payment_overview_counts: 12 kullanıcıda yeni = eski.
--   2  current_user_taught_student_ids: yeni = eski.
--   3  current_user_attended_class_ids: yeni = eski.
--   4  student_attendance_counts, 3 öğrenci (tek tek okuma yolu): yeni = eski.
--   5  student_attendance_counts, 12 öğrenci (toplu yol): yeni = eski.
--   6  Gün sınırları: ay başının Türkiye gece yarısı dahil, bir saniye öncesi
--      hariç; yarının gece yarısı hariç, bir saniye öncesi dahil.
--   7  Örnek boş geçmiyor: öğretmen, rehber, vekil, öğrenci, veli dolu.
--   8  Yeni gövdeler satır başına yetki/gün fonksiyonu çağırmıyor.
--   9  ⛔ anon çağıramaz (yetki değişmedi).

begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

-- Eski gövdeler (referans) -------------------------------------------------

-- 20260925000000
create function pg_temp.eski_odeme()
returns table (collected_this_month numeric, upcoming_count bigint, overdue_count bigint)
language sql stable as $$
  with admin_kurum as materialized (
    select unnest(public.current_user_admin_org_ids()) as org
  ),
  gorunur_plan as materialized (
    select plan.id
    from public.payment_plans as plan
    where plan.archived_at is null
      and not (select public.current_user_must_change_password())
      and (
        plan.organization_id in (select org from admin_kurum)
        or public.current_user_guards_student(plan.student_id)
      )
  )
  select
    coalesce(sum(taksit.amount) filter (
        where taksit.paid_at is not null
          and public.orbit_local_date(taksit.paid_at)
                >= date_trunc('month', public.orbit_today())::date
          and public.orbit_local_date(taksit.paid_at) <= public.orbit_today()), 0),
    count(*) filter (
      where taksit.paid_at is null
        and taksit.due_date >= public.orbit_today()
        and taksit.due_date <= public.orbit_today() + 7),
    count(*) filter (
      where taksit.paid_at is null
        and taksit.due_date < public.orbit_today())
  from public.installments as taksit
  join gorunur_plan on gorunur_plan.id = taksit.plan_id
  where taksit.archived_at is null
  having count(*) > 0;
$$;

-- 20270222000000 (gövde aynı, dil SQL)
create function pg_temp.eski_okutulan()
returns uuid[] language sql stable as $$
  select coalesce(array_agg(distinct kayit.student_id), '{}'::uuid[])
  from public.class_enrollments as kayit
  join public.classes as sinif on sinif.id = kayit.class_id
  where kayit.archived_at is null
    and sinif.archived_at is null
    and sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and public.current_user_teaches_class(sinif.id);
$$;

create function pg_temp.eski_devam_edilen()
returns uuid[] language sql stable as $$
  select coalesce(array_agg(sinif.id), '{}'::uuid[])
  from public.classes as sinif
  where sinif.organization_id = any ((select public.current_user_scope_org_ids())::uuid[])
    and public.current_user_attends_class(sinif.id);
$$;

-- 20270204000000; içindeki iki küme yardımcısı da eski gövdeyle.
create function pg_temp.eski_yoklama(target_student_ids uuid[])
returns table (student_id uuid, present_count bigint, late_count bigint, absent_count bigint)
language sql stable as $$
  with yetki as materialized (
    select
      coalesce((
        select array_agg(uyelik.organization_id)
        from public.organization_memberships as uyelik
        where uyelik.user_id = (select auth.uid())
          and uyelik.status = 'active'
          and uyelik.role = 'admin'
      ), '{}'::uuid[]) as yonetici_kurumlari,
      pg_temp.eski_okutulan()
        || public.current_user_duty_class_student_ids(array['all_classes']) as ogrettigi_ogrenciler,
      public.current_user_read_class_ids() as ogrettigi_siniflar,
      public.current_user_own_student_ids() as kendi_kaydi,
      pg_temp.eski_devam_edilen() as okudugu_siniflar,
      public.current_user_guarded_student_ids() as velisi_oldugu
    where not (select public.current_user_must_change_password())
  ),
  veli_siniflari as materialized (
    select coalesce(array_agg(distinct kayit.class_id), '{}'::uuid[]) as siniflar
    from public.class_enrollments as kayit, yetki
    where kayit.archived_at is null
      and kayit.student_id = any(yetki.velisi_oldugu)
  ),
  toplam as materialized (
    select kayit.student_id, oturum.class_id, oturum.organization_id,
           count(*) filter (where kayit.status = 'present') as present_count,
           count(*) filter (where kayit.status = 'late') as late_count,
           count(*) filter (where kayit.status = 'absent') as absent_count
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.organization_id = kayit.organization_id
    where kayit.student_id = any(target_student_ids)
      and oturum.archived_at is null
    group by kayit.student_id, oturum.class_id, oturum.organization_id
    union all
    select ozet.student_id, ozet.class_id, ozet.organization_id,
           sum(ozet.present_count), sum(ozet.late_count), sum(ozet.absent_count)
    from public.attendance_monthly_summaries as ozet
    where ozet.student_id = any(target_student_ids)
    group by ozet.student_id, ozet.class_id, ozet.organization_id
  )
  select toplam.student_id,
         sum(toplam.present_count)::bigint, sum(toplam.late_count)::bigint,
         sum(toplam.absent_count)::bigint
  from toplam, yetki, veli_siniflari
  where toplam.organization_id = any(yetki.yonetici_kurumlari)
     or (toplam.student_id = any(yetki.ogrettigi_ogrenciler)
         and toplam.class_id = any(yetki.ogrettigi_siniflar))
     or (toplam.student_id = any(yetki.kendi_kaydi)
         and toplam.class_id = any(yetki.okudugu_siniflar))
     or (toplam.student_id = any(yetki.velisi_oldugu)
         and toplam.class_id = any(veli_siniflari.siniflar))
  group by toplam.student_id;
$$;

-- Kurgu ---------------------------------------------------------------------
-- Kullanıcılar (c1NN): 01 A yöneticisi · 02 A1 öğretmeni (arşivli A2'de de
-- ataması var) · 03 A3 rehberi · 04 bugün 02'nin vekili · 05 öğrenci S1 ·
-- 06 veli (S1, S2) · 07 bağı arşivli veli (S1) · 08 B velisi (SB) ·
-- 09 B öğretmeni · 10 üyeliksiz · 11 B yöneticisi · 12 dünkü vekil
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c1' || lpad(n::text, 2, '0') || '0000-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sb-' || n || '@example.test', '', now(), now()
from generate_series(1, 12) as n;

insert into public.organizations (id, name, slug, code) values
  ('c2a00000-0000-0000-0000-000000000000', 'Sayım A', 'sayim-a', 8961),
  ('c2b00000-0000-0000-0000-000000000000', 'Sayım B', 'sayim-b', 8962);

insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('c3010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1010000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1020000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1030000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1040000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c3050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1050000-0000-0000-0000-000000000000', 'student', 'active'),
  ('c3060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1060000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c3070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1070000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c4080000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1080000-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c4090000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1090000-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c4110000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c1110000-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c3120000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1120000-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.subjects (id, organization_id, name) values
  ('c5a00000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Matematik'),
  ('c5b00000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Fizik');

-- A1 (02 okutur), A2 (02 okutur, sınıf arşivli), A3 (03 rehber), B1 (09 okutur).
insert into public.classes (id, organization_id, name, mentor_membership_id) values
  ('c6a10000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A1', null),
  ('c6a20000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A2', null),
  ('c6a30000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'A3', 'c3030000-0000-0000-0000-000000000000'),
  ('c6b10000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'B1', null);

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000'),
  ('c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c4090000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000');

insert into public.substitute_assignments
  (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on) values
  ('c2a00000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c3040000-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today()),
  ('c2a00000-0000-0000-0000-000000000000', 'c3020000-0000-0000-0000-000000000000', 'c3120000-0000-0000-0000-000000000000', public.orbit_today() - 1, public.orbit_today() - 1);

-- Öğrenciler: S1 (05'in hesabı), S2, SB.
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('c8010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci Bir', 'c1050000-0000-0000-0000-000000000000'),
  ('c8020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Öğrenci İki', null),
  ('c8030000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Öğrenci Be', null);

-- S1: A1, (arşivli sınıf) A2 ve A3'te arşivli kayıt; S2: A3, A1'de arşivli
-- kayıt; SB: B1.
insert into public.class_enrollments (id, organization_id, class_id, student_id) values
  ('c9010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000'),
  ('c9020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000'),
  ('c9030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000'),
  ('c9040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000'),
  ('c9050000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000'),
  ('c9060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000');
update public.class_enrollments set archived_at = now()
where id in ('c9040000-0000-0000-0000-000000000000', 'c9060000-0000-0000-0000-000000000000');

insert into public.guardians (id, organization_id, full_name, auth_user_id) values
  ('ca060000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Altı', 'c1060000-0000-0000-0000-000000000000'),
  ('ca070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'Veli Yedi', 'c1070000-0000-0000-0000-000000000000'),
  ('ca080000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'Veli Sekiz', 'c1080000-0000-0000-0000-000000000000');

insert into public.student_guardians (id, organization_id, student_id, guardian_id) values
  ('cb010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca060000-0000-0000-0000-000000000000'),
  ('cb020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'ca060000-0000-0000-0000-000000000000'),
  ('cb030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'ca070000-0000-0000-0000-000000000000'),
  ('cb040000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'ca080000-0000-0000-0000-000000000000');
update public.student_guardians set archived_at = now() where id = 'cb030000-0000-0000-0000-000000000000';

-- Ödemeler: P1 S1, P2 S2, P3 SB (B), P4 S1 arşivli plan.
insert into public.payment_plans (id, organization_id, student_id, name, total_amount, archived_at) values
  ('cc010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'P1', 99999, null),
  ('cc020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'P2', 99999, null),
  ('cc030000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'P3', 99999, null),
  ('cc040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'P4', 99999, now());

-- Gün sınırları Türkiye saatiyle: ay başı ve yarının gece yarısı (an).
create temp table sinir as
select date_trunc('month', public.orbit_today()::timestamp) at time zone 'Europe/Istanbul' as ay_basi,
       (public.orbit_today() + 1)::timestamp at time zone 'Europe/Istanbul' as yarin;

insert into public.installments (organization_id, plan_id, sequence_no, due_date, amount, paid_at, archived_at)
select v.kurum, v.plan, v.sira, public.orbit_today() + v.vade, v.tutar, v.odendi, v.arsiv
from sinir, lateral (values
  -- P1: ödenmişler (tutarlar ikinin kuvveti; hangisinin sayıldığı toplamdan okunur)
  ('c2a00000-0000-0000-0000-000000000000'::uuid, 'cc010000-0000-0000-0000-000000000000'::uuid, 1, -40, 1::numeric, sinir.ay_basi - interval '1 second', null::timestamptz),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 2, -30, 2, sinir.ay_basi, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 3, -20, 4, now(), null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 4, -10, 8, sinir.yarin - interval '1 second', null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 5, -5, 16, sinir.yarin, null),
  -- P1: ödenmemişler: bugün, +7, +8, −1 (gecikmiş), −2 arşivli
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 6, 0, 32, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 7, 7, 64, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 8, 8, 128, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 9, -1, 256, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc010000-0000-0000-0000-000000000000', 10, -2, 512, null, now()),
  -- P2: gecikmiş + bugün ödenmiş
  ('c2a00000-0000-0000-0000-000000000000', 'cc020000-0000-0000-0000-000000000000', 1, -3, 1024, null, null),
  ('c2a00000-0000-0000-0000-000000000000', 'cc020000-0000-0000-0000-000000000000', 2, -1, 2048, now(), null),
  -- P3 (B): bugün ödenmiş, yarın vadeli
  ('c2b00000-0000-0000-0000-000000000000', 'cc030000-0000-0000-0000-000000000000', 1, -1, 4096, now(), null),
  ('c2b00000-0000-0000-0000-000000000000', 'cc030000-0000-0000-0000-000000000000', 2, 1, 8192, null, null),
  -- P4 (arşivli plan): gecikmiş
  ('c2a00000-0000-0000-0000-000000000000', 'cc040000-0000-0000-0000-000000000000', 1, -1, 16384, null, null)
) as v(kurum, plan, sira, vade, tutar, odendi, arsiv);

-- Yoklama: A1'de üç oturum (biri arşivli), A2'de bir, A3'te bir, B1'de bir.
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, archived_at) values
  ('cd010000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null),
  ('cd020000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 2, now()),
  ('cd030000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 3, null),
  ('cd040000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a20000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 4, null),
  ('cd050000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a30000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null),
  ('cd060000-0000-0000-0000-000000000000', 'c2b00000-0000-0000-0000-000000000000', 'c6b10000-0000-0000-0000-000000000000', 'c5b00000-0000-0000-0000-000000000000', public.orbit_today() - 1, null);

insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('c2a00000-0000-0000-0000-000000000000', 'cd010000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'present'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd020000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'late'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd030000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'absent'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd030000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'late'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd040000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'present'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd050000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000', 'present'),
  ('c2b00000-0000-0000-0000-000000000000', 'cd060000-0000-0000-0000-000000000000', 'c8030000-0000-0000-0000-000000000000', 'late');

insert into public.attendance_monthly_summaries
  (organization_id, student_id, class_id, subject_id, month, present_count, absent_count)
values ('c2a00000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000',
        'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000',
        (date_trunc('month', public.orbit_today()::timestamp) - interval '13 months')::date, 3, 2);

-- Karşılaştırma ------------------------------------------------------------
-- Rol değiştirilmez: gerçek fonksiyonlar security definer, referans da test
-- sahibinin hakkıyla okur; kimliği auth.uid() taşır.
create function pg_temp.metin(sorgu text) returns text language plpgsql as $$
declare sonuc text;
begin
  execute format('select string_agg(t::text, %L order by t::text) from (%s) as t', '|', sorgu) into sonuc;
  return coalesce(sonuc, '');
end $$;

create temp table sonuc (kisi uuid, ad text, yeni text, eski text);

create function pg_temp.karsilastir(kisi uuid) returns void language plpgsql as $$
declare
  kucuk text := 'array[''c8010000-0000-0000-0000-000000000000'', ''c8020000-0000-0000-0000-000000000000'', ''c8030000-0000-0000-0000-000000000000'']::uuid[]';
  buyuk text := kucuk || ' || array(select (''ce'' || lpad(n::text, 6, ''0'') || ''-0000-0000-0000-000000000000'')::uuid from generate_series(1, 9) as n)';
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into sonuc values
    (kisi, 'odeme', pg_temp.metin('select * from public.payment_overview_counts()'),
                    pg_temp.metin('select * from pg_temp.eski_odeme()')),
    (kisi, 'okutulan', pg_temp.metin('select unnest(public.current_user_taught_student_ids())'),
                       pg_temp.metin('select unnest(pg_temp.eski_okutulan())')),
    (kisi, 'devam', pg_temp.metin('select unnest(public.current_user_attended_class_ids())'),
                    pg_temp.metin('select unnest(pg_temp.eski_devam_edilen())')),
    (kisi, 'yoklama_kucuk', pg_temp.metin('select * from public.student_attendance_counts(' || kucuk || ')'),
                            pg_temp.metin('select * from pg_temp.eski_yoklama(' || kucuk || ')')),
    (kisi, 'yoklama_buyuk', pg_temp.metin('select * from public.student_attendance_counts(' || buyuk || ')'),
                            pg_temp.metin('select * from pg_temp.eski_yoklama(' || buyuk || ')'));
end $$;

select pg_temp.karsilastir(u.id) from auth.users as u where u.email like 'sb-%@example.test';

select is((select count(*) from sonuc where ad = 'odeme' and yeni is distinct from eski), 0::bigint,
  '1: payment_overview_counts 12 kullanıcının hepsinde eskisiyle aynı');
select is((select count(*) from sonuc where ad = 'okutulan' and yeni is distinct from eski), 0::bigint,
  '2: current_user_taught_student_ids eskisiyle aynı');
select is((select count(*) from sonuc where ad = 'devam' and yeni is distinct from eski), 0::bigint,
  '3: current_user_attended_class_ids eskisiyle aynı');
select is((select count(*) from sonuc where ad = 'yoklama_kucuk' and yeni is distinct from eski), 0::bigint,
  '4: student_attendance_counts 3 öğrenciyle (tek tek okuma yolu) eskisiyle aynı');
select is((select count(*) from sonuc where ad = 'yoklama_buyuk' and yeni is distinct from eski), 0::bigint,
  '5: student_attendance_counts 12 öğrenciyle (toplu yol) eskisiyle aynı');

-- A yöneticisi: ödenmiş 2 + 4 + 8 (ay başı dahil, öncesi hariç; yarın hariç,
-- bir saniye öncesi dahil) + P2'nin 2048'i; yaklaşan bugün ve +7; gecikmiş
-- P1 −1 ve P2 −3 (arşivli taksit ve arşivli plan sayılmaz).
select is((select yeni from sonuc where kisi = 'c1010000-0000-0000-0000-000000000000' and ad = 'odeme'),
  '(2062.00,2,2)',
  '6: gün sınırları Türkiye saatiyle; arşivli taksit ve plan sayılmıyor');

select is(
  (select count(*) from sonuc
   where (kisi, ad) in (('c1020000-0000-0000-0000-000000000000'::uuid, 'okutulan'),
                        ('c1030000-0000-0000-0000-000000000000', 'okutulan'),
                        ('c1040000-0000-0000-0000-000000000000', 'okutulan'),
                        ('c1050000-0000-0000-0000-000000000000', 'devam'),
                        ('c1060000-0000-0000-0000-000000000000', 'yoklama_kucuk'),
                        ('c1060000-0000-0000-0000-000000000000', 'odeme'),
                        ('c1080000-0000-0000-0000-000000000000', 'odeme'),
                        ('c1110000-0000-0000-0000-000000000000', 'yoklama_buyuk'))
     and eski <> ''),
  8::bigint,
  '7: öğretmen, rehber, vekil, öğrenci, veli ve öbür kurum dalları dolu sonuç üretiyor');

select ok(
  pg_get_functiondef('public.payment_overview_counts()'::regprocedure)
      !~ 'public\.(current_user_guards_student|orbit_local_date)\('
  and pg_get_functiondef('public.current_user_taught_student_ids()'::regprocedure)
      !~ 'public\.current_user_teaches_class\('
  and pg_get_functiondef('public.current_user_attended_class_ids()'::regprocedure)
      !~ 'public\.current_user_attends_class\(',
  '8: yeni gövdeler satır başına yetki/gün fonksiyonu çağırmıyor');

select ok(
  not has_function_privilege('anon', 'public.payment_overview_counts()', 'execute')
  and not has_function_privilege('anon', 'public.student_attendance_counts(uuid[])', 'execute'),
  '9: ⛔ anon iki RPC''yi de çağıramıyor');

select * from finish();
rollback;
