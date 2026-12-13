-- Geçen eğitim yılının yoklama ayrıntısı aylık özete döner (D1b, 2026-12-13,
-- göç 20270204000000).
--
--   1–4  Eşik: eğitim yılı 1 Eylül'de başlar; ayrıntı geçen yıla aitse VE
--        26 haftadan eskiyse özetlenir (eylülde ağustos ayrıntısı kalır).
--   5    ⛔ Devam yüzdesinin girdisi özetlemeden önce ve sonra AYNI.
--   6–7  Özet öğrenci × sınıf × ders × ay; aynı ay önceden yazılmışsa üstüne
--        eklenir; izinli de sayılır.
--   8    Ayrıntı ve oturum silinir (arşivli dahil); eşikten yenisi kalır.
--   9    Makbuzda sayılar.
--   10   Yaklaşan silmelerde yoklama ayrıntısı görünür (uyarı).
--   11   ⛔ Öğretmen yalnız kendi sınıfının öğrencisinin özetini görür.
--   12   ⛔ Özetleyen fonksiyonu kimse doğrudan çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(13);

-- 1–4
select is(public.internal_attendance_detail_cutoff('2026-12-13', interval '182 days'),
  '2026-06-14'::date, 'in December last June''s detail starts to fold');
select is(public.internal_attendance_detail_cutoff('2026-09-10', interval '182 days'),
  '2026-03-12'::date, 'in September the summer course detail stays');
select is(public.internal_attendance_detail_cutoff('2027-03-15', interval '182 days'),
  '2026-09-01'::date, 'never past the start of the current school year');
select is(public.internal_education_year_start('2026-08-31'),
  '2025-09-01'::date, 'August belongs to the school year that started last September');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('b1100000-0000-0000-0000-0000000b1100', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ozet-yonetici@example.test', '', now(), now()),
  ('b1200000-0000-0000-0000-0000000b1200', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ozet-ogretmen@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
 where id in ('b1100000-0000-0000-0000-0000000b1100', 'b1200000-0000-0000-0000-0000000b1200');

insert into public.organizations (id, name, slug, code)
values ('b2000000-0000-0000-0000-0000000b2000', 'Özet Dershanesi', 'ozet-dershanesi-d1b', 8951);
insert into public.branches (id, organization_id, name, is_default)
values ('b3000000-0000-0000-0000-0000000b3000', 'b2000000-0000-0000-0000-0000000b2000', 'Merkez', true);
insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('b4100000-0000-0000-0000-0000000b4100', 'b2000000-0000-0000-0000-0000000b2000', null,
   'b1100000-0000-0000-0000-0000000b1100', 'admin', 'active'),
  ('b4200000-0000-0000-0000-0000000b4200', 'b2000000-0000-0000-0000-0000000b2000',
   'b3000000-0000-0000-0000-0000000b3000', 'b1200000-0000-0000-0000-0000000b1200', 'teacher', 'active');
insert into public.subjects (id, organization_id, name)
values ('b5000000-0000-0000-0000-0000000b5000', 'b2000000-0000-0000-0000-0000000b2000', 'Matematik');
insert into public.classes (id, organization_id, branch_id, name)
values
  ('b6100000-0000-0000-0000-0000000b6100', 'b2000000-0000-0000-0000-0000000b2000',
   'b3000000-0000-0000-0000-0000000b3000', '11-A'),
  ('b6200000-0000-0000-0000-0000000b6200', 'b2000000-0000-0000-0000-0000000b2000',
   'b3000000-0000-0000-0000-0000000b3000', '11-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('b2000000-0000-0000-0000-0000000b2000', 'b6100000-0000-0000-0000-0000000b6100',
        'b4200000-0000-0000-0000-0000000b4200', 'b5000000-0000-0000-0000-0000000b5000');
insert into public.students (id, organization_id, branch_id, full_name)
values
  ('b7100000-0000-0000-0000-0000000b7100', 'b2000000-0000-0000-0000-0000000b2000',
   'b3000000-0000-0000-0000-0000000b3000', 'A Sınıfı Öğrencisi'),
  ('b7200000-0000-0000-0000-0000000b7200', 'b2000000-0000-0000-0000-0000000b2000',
   'b3000000-0000-0000-0000-0000000b3000', 'B Sınıfı Öğrencisi');
insert into public.class_enrollments (organization_id, class_id, student_id)
values
  ('b2000000-0000-0000-0000-0000000b2000', 'b6100000-0000-0000-0000-0000000b6100',
   'b7100000-0000-0000-0000-0000000b7100'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b6200000-0000-0000-0000-0000000b6200',
   'b7200000-0000-0000-0000-0000000b7200');

-- Eşik bugüne göre; "eski ay" eşikten iki ay önceki ayın 2. ve 3. günü.
create temp table tarih on commit drop as
select esik,
       (date_trunc('month', esik - 60) + interval '1 day')::date as eski1,
       (date_trunc('month', esik - 60) + interval '2 days')::date as eski2,
       date_trunc('month', esik - 60)::date as eski_ay
from (select public.internal_attendance_detail_cutoff(public.orbit_today(), interval '182 days') as esik) as e;

insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, archived_at)
select v.id, 'b2000000-0000-0000-0000-0000000b2000', v.sinif, 'b5000000-0000-0000-0000-0000000b5000', v.gun, v.arsiv
from tarih, lateral (values
  ('b8100000-0000-0000-0000-0000000b8100'::uuid, 'b6100000-0000-0000-0000-0000000b6100'::uuid, tarih.eski1, null::timestamptz),
  ('b8200000-0000-0000-0000-0000000b8200', 'b6100000-0000-0000-0000-0000000b6100', tarih.eski2, null),
  ('b8300000-0000-0000-0000-0000000b8300', 'b6100000-0000-0000-0000-0000000b6100', tarih.eski2, now()),
  ('b8400000-0000-0000-0000-0000000b8400', 'b6100000-0000-0000-0000-0000000b6100', tarih.esik, null),
  ('b8500000-0000-0000-0000-0000000b8500', 'b6200000-0000-0000-0000-0000000b6200', tarih.eski1, null),
  ('b8600000-0000-0000-0000-0000000b8600', 'b6200000-0000-0000-0000-0000000b6200', tarih.eski2, null)
) as v (id, sinif, gun, arsiv);

insert into public.attendance_records (organization_id, session_id, student_id, status)
values
  ('b2000000-0000-0000-0000-0000000b2000', 'b8100000-0000-0000-0000-0000000b8100', 'b7100000-0000-0000-0000-0000000b7100', 'present'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b8200000-0000-0000-0000-0000000b8200', 'b7100000-0000-0000-0000-0000000b7100', 'late'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b8300000-0000-0000-0000-0000000b8300', 'b7100000-0000-0000-0000-0000000b7100', 'absent'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b8400000-0000-0000-0000-0000000b8400', 'b7100000-0000-0000-0000-0000000b7100', 'present'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b8500000-0000-0000-0000-0000000b8500', 'b7200000-0000-0000-0000-0000000b7200', 'absent'),
  ('b2000000-0000-0000-0000-0000000b2000', 'b8600000-0000-0000-0000-0000000b8600', 'b7200000-0000-0000-0000-0000000b7200', 'excused');

-- Aynı ay için daha önce yazılmış bir özet (geçmiş tarihli oturum sonradan açılmış gibi).
insert into public.attendance_monthly_summaries
  (organization_id, student_id, class_id, subject_id, month, present_count)
select 'b2000000-0000-0000-0000-0000000b2000', 'b7100000-0000-0000-0000-0000000b7100',
       'b6100000-0000-0000-0000-0000000b6100', 'b5000000-0000-0000-0000-0000000b5000', eski_ay, 1
from tarih;

-- 10 (özetlemeden önce)
create temp table yaklasan on commit drop as
select row_count from public.internal_upcoming_deletions('b2000000-0000-0000-0000-0000000b2000', interval '35 days')
where key = 'attendance_details';

create temp table sayac (asama text, student_id uuid, p bigint, l bigint, a bigint) on commit drop;
grant all on sayac to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'b1100000-0000-0000-0000-0000000b1100', true);
insert into sayac
select 'once', s.student_id, s.present_count, s.late_count, s.absent_count
from public.student_attendance_counts(array['b7100000-0000-0000-0000-0000000b7100', 'b7200000-0000-0000-0000-0000000b7200']::uuid[]) as s;
reset role;

create temp table makbuz on commit drop as select public.internal_purge_expired_records() as veri;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1100000-0000-0000-0000-0000000b1100', true);
insert into sayac
select 'sonra', s.student_id, s.present_count, s.late_count, s.absent_count
from public.student_attendance_counts(array['b7100000-0000-0000-0000-0000000b7100', 'b7200000-0000-0000-0000-0000000b7200']::uuid[]) as s;
reset role;

-- 5
select set_eq(
  $$select student_id, p, l, a from sayac where asama = 'sonra'$$,
  $$select student_id, p, l, a from sayac where asama = 'once'$$,
  'the attendance percentage input is the same before and after folding'
);
select is(
  (select array_agg(p + l + a order by student_id) from sayac where asama = 'once'),
  array[4, 1]::bigint[],
  'and it is not empty: earlier summary, old and current details; archived and excused left out'
);

-- 6
select is(
  (select array[present_count, late_count, absent_count, excused_count]
     from public.attendance_monthly_summaries, tarih
    where student_id = 'b7100000-0000-0000-0000-0000000b7100'
      and class_id = 'b6100000-0000-0000-0000-0000000b6100' and month = tarih.eski_ay),
  array[2, 1, 0, 0],
  'one row per student, class, subject and month; added to an earlier summary; archived session left out'
);
-- 7
select is(
  (select array[absent_count, excused_count]
     from public.attendance_monthly_summaries
    where class_id = 'b6200000-0000-0000-0000-0000000b6200'),
  array[1, 1],
  'excused is kept as its own count'
);

-- 8
select is(
  (select array_agg(id order by id) from public.attendance_sessions
    where organization_id = 'b2000000-0000-0000-0000-0000000b2000'),
  array['b8400000-0000-0000-0000-0000000b8400'::uuid],
  'old sessions go, archived ones too; the one on the threshold stays'
);

-- 9
select is(
  (select array[(veri ->> 'attendance_records')::int >= 5, (veri ->> 'attendance_sessions')::int >= 5] from makbuz),
  array[true, true],
  'the nightly receipt counts the folded records and sessions'
);

-- 10
select ok(
  (select row_count from yaklasan) >= 5,
  'upcoming deletions show the attendance detail before it is folded'
);

-- 11
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1200000-0000-0000-0000-0000000b1200', true);
select is(
  (select array_agg(distinct student_id) from public.attendance_monthly_summaries),
  array['b7100000-0000-0000-0000-0000000b7100'::uuid],
  'a teacher sees the summary of their own class''s student only'
);
reset role;

-- 12
select ok(
  not has_function_privilege('authenticated', 'public.internal_summarize_attendance(date)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.internal_summarize_attendance(date)', 'EXECUTE')
  and not has_table_privilege('authenticated', 'public.attendance_monthly_summaries', 'INSERT'),
  'nobody folds attendance or writes the summary directly'
);

select * from finish();
rollback;
