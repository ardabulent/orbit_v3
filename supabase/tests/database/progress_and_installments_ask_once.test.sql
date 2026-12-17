-- Gelişim özeti ve taksit okuma kuralı bir kez sorar (T3 sorgu 3, göç 20270224000000).
--
-- `student_progress_facts` gövdesi ve `installments_select_authorized` kuralı
-- hız için yeniden yazıldı; anlam değişmemelidir. Eski gövde pg_temp'te,
-- eski kural ifadesi süzgeç olarak kurulur ve her kullanıcının gözüyle
-- karşılaştırılır. Fazla satır = sızıntı, eksik satır = görünmeyen veri.
--
--   1  student_progress_facts: 12 kullanıcı × 3 öğrenci, yeni = eski.
--   2  Yoklama penceresi: pencere başı dahil, bir gün öncesi hariç; arşivli
--      oturum sayılmaz.
--   3  Taksitler, 12 kullanıcı: yeni kuralla görünen = eski kural ifadesiyle
--      görünen (kiracı süzgeci dahil).
--   4  Örnek boş geçmiyor: yönetici, veli ve B yöneticisi taksit görüyor;
--      öğretmen, öğrenci ve üyeliksiz hiç görmüyor.
--   5  Şifresini değiştirmesi gereken yönetici taksit görmüyor.
--   6  ⛔ anon gelişim özetini çağıramaz, taksitleri okuyamaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

-- Eski gövde (20270126000000) ----------------------------------------------
create function pg_temp.eski_gelisim(target_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ogrenci public.students;
  bugun date := public.orbit_today();
  pencere_basi date;
  hafta_sonu date;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    return null;
  end if;

  select * into ogrenci
  from public.students as satir
  where satir.id = target_student_id
    and satir.archived_at is null;

  if not found then
    return null;
  end if;

  if not (
    ogrenci.organization_id = any (public.current_user_admin_org_ids())
    or ogrenci.id = any (public.current_user_own_student_ids())
    or ogrenci.id = any (public.current_user_guarded_student_ids())
    or ogrenci.id = any (public.current_user_read_student_ids())
  ) then
    return null;
  end if;

  pencere_basi := date_trunc('week', bugun)::date - 3 * 7;
  hafta_sonu := date_trunc('week', bugun)::date + 7;

  with son_denemeler as (
    select sinav.id, sinav.name, sinav.exam_date, sinav.class_id, sinav.branch_id,
           sonuc.score
    from public.exam_results as sonuc
    join public.exams as sinav
      on sinav.id = sonuc.exam_id
     and sinav.archived_at is null
     and sinav.net_penalty is not null
     and sinav.exam_date <= bugun
    where sonuc.student_id = ogrenci.id
      and sonuc.score is not null
    order by sinav.exam_date desc, sinav.id desc
    limit 6
  ),
  ortalama as (
    select sonuc.exam_id, count(*) as adet, avg(sonuc.score) as deger
    from public.exam_results as sonuc
    where sonuc.exam_id in (select id from son_denemeler)
      and sonuc.score is not null
    group by sonuc.exam_id
  ),
  devam as (
    select
      count(*) filter (where kayit.status in ('present', 'late', 'absent')) as ders,
      count(*) filter (where kayit.status = 'present') as geldi,
      count(*) filter (where kayit.status = 'late') as gec,
      count(*) filter (where kayit.status = 'absent') as gelmedi
    from public.attendance_records as kayit
    join public.attendance_sessions as oturum
      on oturum.id = kayit.session_id
     and oturum.archived_at is null
     and oturum.session_date >= pencere_basi
     and oturum.session_date <= bugun
    where kayit.student_id = ogrenci.id
  ),
  odev as (
    select count(*) as beklenen, count(teslim.id) as teslim
    from public.homework_assignments as gorev
    join public.class_enrollments as kayit
      on kayit.class_id = gorev.class_id
     and kayit.student_id = ogrenci.id
     and kayit.archived_at is null
    left join public.homework_submissions as teslim
      on teslim.homework_id = gorev.id
     and teslim.student_id = ogrenci.id
     and teslim.archived_at is null
    where gorev.archived_at is null
      and gorev.submissions_recorded_at is not null
      and gorev.due_date >= pencere_basi
      and gorev.due_date < hafta_sonu
  )
  select jsonb_build_object(
    'window_start', pencere_basi,
    'nets', coalesce(
      (select jsonb_agg(
                jsonb_build_object(
                  'exam_id', d.id,
                  'name', d.name,
                  'date', d.exam_date,
                  'net', round(d.score, 2),
                  'average', case when o.adet >= 3 then round(o.deger, 2) end,
                  'scope', case
                             when d.class_id is not null then 'class'
                             when d.branch_id is not null then 'branch'
                             else 'organization'
                           end
                )
                order by d.exam_date, d.id
              )
       from son_denemeler as d
       left join ortalama as o on o.exam_id = d.id),
      '[]'::jsonb
    ),
    'attendance', (select jsonb_build_object(
                     'lessons', devam.ders, 'present', devam.geldi,
                     'late', devam.gec, 'absent', devam.gelmedi)
                   from devam),
    'homework', (select jsonb_build_object(
                   'expected', odev.beklenen, 'submitted', odev.teslim)
                 from odev),
    'target_net', (select hedef.target_net
                   from public.student_targets as hedef
                   where hedef.student_id = ogrenci.id
                     and hedef.subject_id is null
                     and hedef.target_net is not null
                   limit 1)
  )
  into sonuc;

  return sonuc;
end;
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

-- Gelişim penceresi: pencere başı (dahil), bir gün öncesi (hariç). Geleceğe
-- oturum açılamadığı için (tetikleyici) üst sınır bugünle sınanır.
insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date) values
  ('cd070000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', date_trunc('week', public.orbit_today())::date - 21),
  ('cd080000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c6a10000-0000-0000-0000-000000000000', 'c5a00000-0000-0000-0000-000000000000', date_trunc('week', public.orbit_today())::date - 22);
insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('c2a00000-0000-0000-0000-000000000000', 'cd070000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'present'),
  ('c2a00000-0000-0000-0000-000000000000', 'cd080000-0000-0000-0000-000000000000', 'c8010000-0000-0000-0000-000000000000', 'absent');

-- 13: şifresini değiştirmesi gereken A yöneticisi.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('c1130000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'sb-13@example.test', '', now(), now());
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('c3130000-0000-0000-0000-000000000000', 'c2a00000-0000-0000-0000-000000000000', 'c1130000-0000-0000-0000-000000000000', 'admin', 'active');
update public.profiles set must_change_password = true where id = 'c1130000-0000-0000-0000-000000000000';

-- Karşılaştırma ------------------------------------------------------------
create function pg_temp.metin(sorgu text) returns text language plpgsql as $$
declare sonuc text;
begin
  execute format('select string_agg(t::text, %L order by t::text) from (%s) as t', '|', sorgu) into sonuc;
  return coalesce(sonuc, '');
end $$;

create temp table sonuc (kisi uuid, ad text, yeni text, eski text);
grant all on sonuc to authenticated;

-- Eski kural ifadesi süzgeç olarak (test sahibi RLS'yi atlar) ve yeni kural
-- gerçek rolle (authenticated) okunur; ikisi de aynı kimlikle.
create function pg_temp.karsilastir(kisi uuid) returns void language plpgsql as $$
declare eski_taksit text; yeni_taksit text;
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into sonuc
  select kisi, 'gelisim', pg_temp.metin('select public.student_progress_facts(' || quote_literal(o) || '::uuid)'),
                          pg_temp.metin('select pg_temp.eski_gelisim(' || quote_literal(o) || '::uuid)')
  from unnest(array['c8010000-0000-0000-0000-000000000000', 'c8020000-0000-0000-0000-000000000000',
                    'c8030000-0000-0000-0000-000000000000']) as o;
  eski_taksit := pg_temp.metin($q$
    select id from public.installments
    where plan_id = any ((select public.current_user_visible_payment_plan_ids())::uuid[])
      and not (select public.current_user_must_change_password())
      and organization_id = any ((select public.current_user_scope_org_ids())::uuid[])$q$);
  set local role authenticated;
  yeni_taksit := pg_temp.metin('select id from public.installments');
  reset role;
  insert into sonuc values (kisi, 'taksit', yeni_taksit, eski_taksit);
end $$;

select pg_temp.karsilastir(u.id) from auth.users as u where u.email like 'sb-%@example.test';

select is((select count(*) from sonuc where ad = 'gelisim' and yeni is distinct from eski), 0::bigint,
  '1: student_progress_facts 13 kullanıcı × 3 öğrencide eskisiyle aynı');

-- S1, yönetici gözüyle: geldi = dün (A1), 4 gün önce (A2: sınıf arşivli ama
-- oturum değil) ve pencere başı; gelmedi = 3 gün önce. Arşivli oturumdaki
-- "geç" ve pencereden bir gün önceki "gelmedi" sayılmaz.
select is(
  (select public.student_progress_facts('c8010000-0000-0000-0000-000000000000') -> 'attendance'
   from (select set_config('request.jwt.claim.sub', 'c1010000-0000-0000-0000-000000000000', true)) as kimlik),
  '{"late": 0, "absent": 1, "lessons": 4, "present": 3}'::jsonb,
  '2: yoklama penceresi: başı dahil, bir gün öncesi ve arşivli oturum hariç');

select is((select count(*) from sonuc where ad = 'taksit' and yeni is distinct from eski), 0::bigint,
  '3: taksitler 13 kullanıcıda eski kural ifadesiyle aynı');

select is(
  (select string_agg(right(left(kisi::text, 4), 2) || '=' || (case when yeni = '' then 0 else array_length(string_to_array(yeni, '|'), 1) end)::text, ' ' order by kisi)
   from sonuc where ad = 'taksit'),
  '01=13 02=0 03=0 04=0 05=0 06=13 07=0 08=2 09=0 10=0 11=2 12=0 13=0',
  '4: yönetici, veli ve B yöneticisi görüyor; öğretmen, öğrenci, üyeliksiz görmüyor');

select is((select yeni from sonuc where kisi = 'c1130000-0000-0000-0000-000000000000' and ad = 'taksit'), '',
  '5: şifresini değiştirmesi gereken yönetici taksit görmüyor');

select ok(
  not has_function_privilege('anon', 'public.student_progress_facts(uuid)', 'execute')
  and not has_table_privilege('anon', 'public.installments', 'select'),
  '6: ⛔ anon gelişim özetini çağıramıyor, taksitleri okuyamıyor');

select * from finish();
rollback;
