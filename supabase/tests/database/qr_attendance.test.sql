-- U8 QR yoklama (2026-12-06).
--
-- Sınıf S (öğretmeni Ö, ders Matematik, bugün şu an süren ders). Öğrenciler
-- A ve B S'ye kayıtlı, C kayıtlı değil. Öğretmen D başka sınıfın öğretmeni.
-- İkinci oturum: aynı sınıfın bugün programda olmayan dersi (ders saati dışı).

begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('fd1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'qr-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;
-- 1 Ö (öğretmen) · 2 A · 3 B · 4 C (kayıtsız öğrenci) · 5 D (başka öğretmen)
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fd1%';

insert into public.organizations (id, name, slug, code)
values ('fd200000-0000-0000-0000-000000000000', 'QR Dershanesi', 'qr-dershanesi', 7995);
insert into public.branches (id, organization_id, name, is_default)
values ('fd300000-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'QR Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('fd400001-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', null, 'fd100001-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fd400002-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', null, 'fd100002-0000-0000-0000-000000000000', 'student', 'active'),
  ('fd400003-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', null, 'fd100003-0000-0000-0000-000000000000', 'student', 'active'),
  ('fd400004-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', null, 'fd100004-0000-0000-0000-000000000000', 'student', 'active'),
  ('fd400005-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', null, 'fd100005-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.classes (id, organization_id, name) values
  ('fd500001-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'QR 12-A'),
  ('fd500002-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'QR 11-B');
insert into public.subjects (id, organization_id, name) values
  ('fd600001-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'QR Matematik'),
  ('fd600002-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'QR Fizik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('fd200000-0000-0000-0000-000000000000', 'fd500001-0000-0000-0000-000000000000', 'fd400001-0000-0000-0000-000000000000', 'fd600001-0000-0000-0000-000000000000'),
  ('fd200000-0000-0000-0000-000000000000', 'fd500002-0000-0000-0000-000000000000', 'fd400005-0000-0000-0000-000000000000', 'fd600001-0000-0000-0000-000000000000');

insert into public.students (id, organization_id, auth_user_id, full_name, student_number) values
  ('fd700002-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'fd100002-0000-0000-0000-000000000000', 'Ada QR', '9502'),
  ('fd700003-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'fd100003-0000-0000-0000-000000000000', 'Bora QR', '9503'),
  ('fd700004-0000-0000-0000-000000000000', 'fd200000-0000-0000-0000-000000000000', 'fd100004-0000-0000-0000-000000000000', 'Cem QR', '9504');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('fd200000-0000-0000-0000-000000000000', 'fd500001-0000-0000-0000-000000000000', 'fd700002-0000-0000-0000-000000000000'),
  ('fd200000-0000-0000-0000-000000000000', 'fd500001-0000-0000-0000-000000000000', 'fd700003-0000-0000-0000-000000000000'),
  ('fd200000-0000-0000-0000-000000000000', 'fd500002-0000-0000-0000-000000000000', 'fd700004-0000-0000-0000-000000000000');

-- Şu an süren ders: 5 dk önce başladı (gece yarısından hemen sonra 00:00),
-- gün sonuna kadar sürer. Fizik bugün programda yok.
-- Bitiş 24:00:00: 23:59:59 olunca 23:59:59,x'te koşan test dersi bitmiş
-- sayıyordu (CI, 2026-12-15 23:59:59 İstanbul; T3 U8).
create temp table saat on commit drop as
select case when (now() at time zone 'Europe/Istanbul')::time < '00:10'
            then '00:00'::time
            else date_trunc('minute', (now() at time zone 'Europe/Istanbul')::time - interval '5 minutes')::time
       end as baslar;
grant select on saat to authenticated, anon;

insert into public.schedule_entries (organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
select 'fd200000-0000-0000-0000-000000000000', 'fd500001-0000-0000-0000-000000000000',
       'fd600001-0000-0000-0000-000000000000', 'fd400001-0000-0000-0000-000000000000',
       extract(isodow from public.orbit_today())::int, baslar, '24:00:00'
from saat;

insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, starts_at)
select 'fd800001-0000-0000-0000-000000000000'::uuid, 'fd200000-0000-0000-0000-000000000000'::uuid,
       'fd500001-0000-0000-0000-000000000000'::uuid, 'fd600001-0000-0000-0000-000000000000'::uuid,
       public.orbit_today(), baslar
from saat
union all
select 'fd800002-0000-0000-0000-000000000000'::uuid, 'fd200000-0000-0000-0000-000000000000'::uuid,
       'fd500001-0000-0000-0000-000000000000'::uuid, 'fd600002-0000-0000-0000-000000000000'::uuid,
       public.orbit_today(), baslar
from saat;

-- Öğretmen B'yi önceden "yok" işaretledi.
insert into public.attendance_records (organization_id, session_id, student_id, status)
values ('fd200000-0000-0000-0000-000000000000', 'fd800001-0000-0000-0000-000000000000',
        'fd700003-0000-0000-0000-000000000000', 'absent');

-- `iat`: oturumun açıldığı an (giriş jetonu). Varsayılan: bir saat önce
-- açılmış oturum (telefonu zaten girişli öğrenci).
create function pg_temp.olarak(kisi uuid, iat bigint default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', kisi, 'role', 'authenticated',
    'iat', coalesce(iat, extract(epoch from now())::bigint - 3600))::text, true);
  execute 'set local role authenticated';
end $$;

create temp table kod (tur text primary key, deger text) on commit drop;
grant all on kod to authenticated, anon;

-- Açma ---------------------------------------------------------------------

-- 1 · ⛔ Öğrenci QR açamaz
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000');
select throws_ok($$select public.start_qr_attendance('fd800001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot open QR attendance');
reset role;

-- 2 · ⛔ Sınıfın öğretmeni olmayan öğretmen açamaz
select pg_temp.olarak('fd100005-0000-0000-0000-000000000000');
select throws_ok($$select public.start_qr_attendance('fd800001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher of another class cannot open it');
reset role;

-- 3 · ⛔ Programda o saatte olmayan ders için açılmaz
select pg_temp.olarak('fd100001-0000-0000-0000-000000000000');
select throws_ok($$select public.start_qr_attendance('fd800002-0000-0000-0000-000000000000')$$,
  'P0001', null, 'QR attendance opens only while the lesson is on');

-- 4 · Dersin öğretmeni açar ve kod alır
select lives_ok($$select public.start_qr_attendance('fd800001-0000-0000-0000-000000000000')$$,
  'the class teacher opens QR attendance');
insert into kod values ('q', public.qr_attendance_code('fd800001-0000-0000-0000-000000000000'));
select matches((select deger from kod where tur = 'q'), '^q\.[0-9a-f]{32}\.[0-9]+\.[A-Za-z0-9_-]{22}$',
  'the board shows a signed code');
reset role;

-- 6 · ⛔ Öğrenci tahtadaki kodu üretemez
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000');
select throws_ok($$select public.qr_attendance_code('fd800001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot produce the board code');
reset role;

-- 7 · ⛔ İmza tablosu kimseye okunmaz
select ok(not has_table_privilege('authenticated', 'public.attendance_qr_rounds', 'SELECT')
          and not has_table_privilege('anon', 'public.attendance_qr_rounds', 'SELECT'),
  'nobody can read the signing keys');

-- Okutma -------------------------------------------------------------------

-- 8 · ⛔ Oturumsuz hiçbir QR fonksiyonu çağrılamaz
select ok(
  not has_function_privilege('anon', 'public.check_in_with_qr(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.qr_attendance_code(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.start_qr_attendance(uuid)', 'EXECUTE'),
  'nothing in QR attendance can be called without a session');

-- Eski kodlar: 30 sn (3 pencere) ve 130 sn (13 pencere) önce tahtadaydı.
insert into kod
select 'eski', public.internal_qr_sign('q', session_id, public.internal_qr_window() - 3, secret)
from public.attendance_qr_rounds where session_id = 'fd800001-0000-0000-0000-000000000000'
union all
select 'cokeski', public.internal_qr_sign('q', session_id, public.internal_qr_window() - 13, secret)
from public.attendance_qr_rounds where session_id = 'fd800001-0000-0000-0000-000000000000';

-- 9 · ⛔ Zaten girişli telefonda 20 sn'den eski kod (fotoğrafı iletilmiş kod)
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000');
select throws_ok($$select * from public.check_in_with_qr((select deger from kod where tur = 'eski'))$$,
  'P0001', null, 'a code older than about 20 seconds is refused on a phone already signed in');
reset role;

-- 10 · ⛔ Kod göründükten sonra giriş yapılsa da 2 dakikadan eski kod
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000', extract(epoch from now())::bigint);
select throws_ok($$select * from public.check_in_with_qr((select deger from kod where tur = 'cokeski'))$$,
  'P0001', null, 'a code older than 2 minutes is refused even after signing in');

-- 11 · ⛔ İmzası bozulmuş kod. Son harf her zaman DEĞİŞİR: imza base64url,
-- son harf zaten `x` olabiliyordu (1/64) ve "bozulmuş" kod aslında geçerliydi
-- (2026-12-12, `canli` push'unda yakalandı).
select throws_ok($$select * from public.check_in_with_qr(
    left((select deger from kod where tur = 'q'), -1)
    || case when right((select deger from kod where tur = 'q'), 1) = 'x' then 'y' else 'x' end)$$,
  'P0001', null, 'a tampered code is refused');
reset role;

-- 12 · Öğrenci A okuttu, sonra giriş yaptı: 30 sn'lik kod kabul → "geldi"
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000', extract(epoch from now())::bigint);
select results_eq($$select lesson, class_name, already from public.check_in_with_qr((select deger from kod where tur = 'eski'))$$,
  $$values ('QR Matematik'::text, 'QR 12-A'::text, false)$$,
  'an enrolled student checks in and sees the lesson');
reset role;
select is((select status::text from public.attendance_records
            where session_id = 'fd800001-0000-0000-0000-000000000000'
              and student_id = 'fd700002-0000-0000-0000-000000000000'),
  'present', 'the student is written as present');

-- 14 · İkinci okutma bir şey yazmaz
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000');
select is((select already from public.check_in_with_qr((select deger from kod where tur = 'q'))), true,
  'scanning twice changes nothing');
reset role;
select is((select count(*)::int from public.attendance_records
            where session_id = 'fd800001-0000-0000-0000-000000000000'
              and student_id = 'fd700002-0000-0000-0000-000000000000'),
  1, 'still one record for the student');

-- 16 · Öğretmenin işaretine dokunulmaz
select pg_temp.olarak('fd100003-0000-0000-0000-000000000000');
select is((select already from public.check_in_with_qr((select deger from kod where tur = 'q'))), true,
  'a student the teacher already marked is told so');
reset role;
select is((select status::text from public.attendance_records
            where session_id = 'fd800001-0000-0000-0000-000000000000'
              and student_id = 'fd700003-0000-0000-0000-000000000000'),
  'absent', 'the teacher''s mark is not overwritten by a scan');

-- 18 · ⛔ Sınıfa kayıtlı olmayan öğrenci katılamaz
select pg_temp.olarak('fd100004-0000-0000-0000-000000000000');
select throws_ok($$select * from public.check_in_with_qr((select deger from kod where tur = 'q'))$$,
  '42501', null, 'a student not enrolled in the class cannot check in');
reset role;

-- 19 · Öğretmen bitirince kodlar ölür
select pg_temp.olarak('fd100001-0000-0000-0000-000000000000');
select lives_ok($$select public.finish_qr_attendance('fd800001-0000-0000-0000-000000000000')$$,
  'the teacher finishes QR attendance');
select pg_temp.olarak('fd100002-0000-0000-0000-000000000000');
select throws_ok($$select * from public.check_in_with_qr((select deger from kod where tur = 'q'))$$,
  'P0001', null, 'after the teacher finishes, the code no longer works');
reset role;

-- 21 · Öğretmen yeni bir tur açabilir
select pg_temp.olarak('fd100001-0000-0000-0000-000000000000');
select lives_ok($$select public.start_qr_attendance('fd800001-0000-0000-0000-000000000000')$$,
  'the teacher can open a new round');
reset role;

select * from finish();
rollback;
