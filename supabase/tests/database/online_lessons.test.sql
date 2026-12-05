-- U1 çevrim içi ders — "Derse katıl" (2026-12-06).
--
-- Sınıf C1 (öğretmeni T): E1 bugün şu an süren ders, E2 yarın aynı saatte.
-- Sınıf C2 (öğretmeni T2, bugün izinli; vekili V): E3 bugün şu an.
-- Öğrenciler: S1 C1'e kayıtlı · S2 yalnız C2'ye · S3 C1'e kayıtlı ama üyeliği
-- askıda. P, S1'in velisi. A kurum yöneticisi.

begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('fe1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'cevrimici-' || n || '@example.test', '', now(), now()
from generate_series(1, 8) as n;
-- 1 T · 2 S1 · 3 S2 · 4 A · 5 V · 6 T2 · 7 P · 8 S3 (askıda)
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fe1%';

insert into public.organizations (id, name, slug, code)
values ('fe200000-0000-0000-0000-000000000000', 'Çevrim İçi Dershane', 'cevrim-ici-dershane', 7996);
insert into public.branches (id, organization_id, name, is_default)
values ('fe300000-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'Ç Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status) values
  ('fe400001-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100001-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fe400002-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100002-0000-0000-0000-000000000000', 'student', 'active'),
  ('fe400003-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100003-0000-0000-0000-000000000000', 'student', 'active'),
  ('fe400004-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100004-0000-0000-0000-000000000000', 'admin', 'active'),
  ('fe400005-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100005-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fe400006-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100006-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('fe400007-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100007-0000-0000-0000-000000000000', 'parent', 'active'),
  ('fe400008-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', null, 'fe100008-0000-0000-0000-000000000000', 'student', 'suspended');

insert into public.classes (id, organization_id, name) values
  ('fe500001-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'Ç 12-A'),
  ('fe500002-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'Ç 11-B');
insert into public.subjects (id, organization_id, name) values
  ('fe600001-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'Ç Matematik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('fe200000-0000-0000-0000-000000000000', 'fe500001-0000-0000-0000-000000000000', 'fe400001-0000-0000-0000-000000000000', 'fe600001-0000-0000-0000-000000000000'),
  ('fe200000-0000-0000-0000-000000000000', 'fe500002-0000-0000-0000-000000000000', 'fe400006-0000-0000-0000-000000000000', 'fe600001-0000-0000-0000-000000000000');

insert into public.students (id, organization_id, auth_user_id, full_name, student_number) values
  ('fe700002-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'fe100002-0000-0000-0000-000000000000', 'Ada Çevrim', '9602'),
  ('fe700003-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'fe100003-0000-0000-0000-000000000000', 'Bora Çevrim', '9603'),
  ('fe700008-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'fe100008-0000-0000-0000-000000000000', 'Cem Çevrim', '9608');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('fe200000-0000-0000-0000-000000000000', 'fe500001-0000-0000-0000-000000000000', 'fe700002-0000-0000-0000-000000000000'),
  ('fe200000-0000-0000-0000-000000000000', 'fe500002-0000-0000-0000-000000000000', 'fe700003-0000-0000-0000-000000000000'),
  ('fe200000-0000-0000-0000-000000000000', 'fe500001-0000-0000-0000-000000000000', 'fe700008-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, auth_user_id, full_name)
values ('fea00007-0000-0000-0000-000000000000', 'fe200000-0000-0000-0000-000000000000', 'fe100007-0000-0000-0000-000000000000', 'Veli Çevrim');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('fe200000-0000-0000-0000-000000000000', 'fe700002-0000-0000-0000-000000000000', 'fea00007-0000-0000-0000-000000000000');

-- T2 bugün izinli, V vekil.
insert into public.substitute_assignments (organization_id, absent_membership_id, substitute_membership_id, starts_on, ends_on)
values ('fe200000-0000-0000-0000-000000000000', 'fe400006-0000-0000-0000-000000000000',
        'fe400005-0000-0000-0000-000000000000', public.orbit_today(), public.orbit_today());

-- Şu an süren ders: 5 dk önce başladı (gece yarısından hemen sonra 00:00),
-- gün sonuna kadar sürer.
create temp table saat on commit drop as
select case when (now() at time zone 'Europe/Istanbul')::time < '00:10'
            then '00:00'::time
            else date_trunc('minute', (now() at time zone 'Europe/Istanbul')::time - interval '5 minutes')::time
       end as baslar,
       extract(isodow from public.orbit_today())::int as bugun;

insert into public.schedule_entries (id, organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
select 'fe900001-0000-0000-0000-000000000000'::uuid, 'fe200000-0000-0000-0000-000000000000'::uuid,
       'fe500001-0000-0000-0000-000000000000'::uuid, 'fe600001-0000-0000-0000-000000000000'::uuid,
       'fe400001-0000-0000-0000-000000000000'::uuid, bugun, baslar, '23:59:59'::time
from saat
union all
select 'fe900002-0000-0000-0000-000000000000'::uuid, 'fe200000-0000-0000-0000-000000000000'::uuid,
       'fe500001-0000-0000-0000-000000000000'::uuid, 'fe600001-0000-0000-0000-000000000000'::uuid,
       'fe400001-0000-0000-0000-000000000000'::uuid, bugun % 7 + 1, baslar, '23:59:59'::time
from saat
union all
select 'fe900003-0000-0000-0000-000000000000'::uuid, 'fe200000-0000-0000-0000-000000000000'::uuid,
       'fe500002-0000-0000-0000-000000000000'::uuid, 'fe600001-0000-0000-0000-000000000000'::uuid,
       'fe400006-0000-0000-0000-000000000000'::uuid, bugun, baslar, '23:59:59'::time
from saat;

insert into public.attendance_sessions (id, organization_id, class_id, subject_id, session_date, starts_at)
select 'fe800001-0000-0000-0000-000000000000'::uuid, 'fe200000-0000-0000-0000-000000000000'::uuid,
       'fe500001-0000-0000-0000-000000000000'::uuid, 'fe600001-0000-0000-0000-000000000000'::uuid,
       public.orbit_today(), baslar
from saat;

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create temp table sonuc (ad text primary key, deger text) on commit drop;
grant all on sonuc to authenticated;

-- Bağlantı girme -------------------------------------------------------------

-- 1 · Yönetici girer
select pg_temp.olarak('fe100004-0000-0000-0000-000000000000');
select lives_ok($$select public.set_online_lesson_link('fe900001-0000-0000-0000-000000000000', ' https://us02web.zoom.us/j/123456789?pwd=abc ')$$,
  'an admin sets a Zoom link');

-- 2 · ⛔ Sahte alan adı
select throws_ok($$select public.set_online_lesson_link('fe900001-0000-0000-0000-000000000000', 'https://zoom.us.kotu-site.com/j/1')$$,
  'P0001', null, 'a look-alike domain is refused');

-- 3 · ⛔ https olmayan adres
select throws_ok($$select public.set_online_lesson_link('fe900001-0000-0000-0000-000000000000', 'http://zoom.us/j/1')$$,
  'P0001', null, 'a link without https is refused');

-- 4 · ⛔ Kullanıcı adı hilesi (`@`)
select throws_ok($$select public.set_online_lesson_link('fe900001-0000-0000-0000-000000000000', 'https://meet.google.com@kotu-site.com/x')$$,
  'P0001', null, 'a link hiding another host behind @ is refused');
reset role;

-- 5 · Dersin öğretmeni kendi dersine girer (Meet)
select pg_temp.olarak('fe100001-0000-0000-0000-000000000000');
select lives_ok($$select public.set_online_lesson_link('fe900002-0000-0000-0000-000000000000', 'https://meet.google.com/abc-defg-hij')$$,
  'the lesson''s teacher sets a Meet link on their own lesson');

-- 6 · ⛔ Başka öğretmenin dersine giremez
select throws_ok($$select public.set_online_lesson_link('fe900003-0000-0000-0000-000000000000', 'https://zoom.us/j/1')$$,
  '42501', null, 'a teacher cannot set the link of another teacher''s lesson');
reset role;

-- 7 · ⛔ Öğrenci giremez
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select throws_ok($$select public.set_online_lesson_link('fe900001-0000-0000-0000-000000000000', 'https://zoom.us/j/1')$$,
  '42501', null, 'a student cannot set a link');
reset role;

-- 8 · ⛔ Tablolar kimseye okunmaz
select ok(
  not has_table_privilege('authenticated', 'public.online_lesson_links', 'SELECT')
  and not has_table_privilege('anon', 'public.online_lesson_links', 'SELECT')
  and not has_table_privilege('authenticated', 'public.online_lesson_joins', 'SELECT'),
  'nobody can read the links or the join log directly');

-- 9 · Denetim izi adresi yazmaz
select is(
  (select array_agg(distinct metadata::text) from public.audit_events
    where action = 'online_lesson_link.updated' and organization_id = 'fe200000-0000-0000-0000-000000000000'),
  array['{}'],
  'the audit trail records the change but not the link');

-- Ekran bilgisi --------------------------------------------------------------

-- 10 · Öğrenci: iki dersinde bağlantı var, katılabilir, düzenleyemez; adres dönmez
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select set_eq(
  $$select entry_id::text || '|' || has_link || '|' || can_join || '|' || can_edit
    from public.online_lessons(array['fe900001-0000-0000-0000-000000000000', 'fe900002-0000-0000-0000-000000000000', 'fe900003-0000-0000-0000-000000000000']::uuid[])$$,
  $$values ('fe900001-0000-0000-0000-000000000000|true|true|false'),
           ('fe900002-0000-0000-0000-000000000000|true|true|false')$$,
  'a student sees which of their lessons are online, never the link');
reset role;

-- 11 · Öğretmen: kendi derslerini düzenleyebilir; bağlantısız E3 görünmez
select pg_temp.olarak('fe100001-0000-0000-0000-000000000000');
select set_eq(
  $$select entry_id::text || '|' || has_link || '|' || can_join || '|' || can_edit
    from public.online_lessons(array['fe900001-0000-0000-0000-000000000000', 'fe900002-0000-0000-0000-000000000000', 'fe900003-0000-0000-0000-000000000000']::uuid[])$$,
  $$values ('fe900001-0000-0000-0000-000000000000|true|true|true'),
           ('fe900002-0000-0000-0000-000000000000|true|true|true')$$,
  'the teacher can join and edit their own lessons');
reset role;

-- Derse katılma ---------------------------------------------------------------

-- 12 · Kayıtlı öğrenci ders saatinde adresi alır
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select is(public.join_online_lesson('fe900001-0000-0000-0000-000000000000'),
  'https://us02web.zoom.us/j/123456789?pwd=abc',
  'an enrolled student gets the link while the lesson is on');

-- 13 · Tekrar basmak ikinci iz yazmaz
select lives_ok($$select public.join_online_lesson('fe900001-0000-0000-0000-000000000000')$$,
  'joining again works');
reset role;
select is(
  (select count(*)::int from public.online_lesson_joins where user_id = 'fe100002-0000-0000-0000-000000000000'),
  1, 'joining twice leaves one trace');

-- 15 · ⛔ Ders saati dışında
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select throws_ok($$select public.join_online_lesson('fe900002-0000-0000-0000-000000000000')$$,
  'P0001', null, 'a lesson that is not on now cannot be joined');
reset role;

-- 16 · ⛔ Sınıfa kayıtlı olmayan öğrenci
select pg_temp.olarak('fe100003-0000-0000-0000-000000000000');
select throws_ok($$select public.join_online_lesson('fe900001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student of another class cannot join');
reset role;

-- 17 · ⛔ Veli
select pg_temp.olarak('fe100007-0000-0000-0000-000000000000');
select throws_ok($$select public.join_online_lesson('fe900001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a guardian cannot join');
reset role;

-- 18 · ⛔ Askıdaki öğrenci
select pg_temp.olarak('fe100008-0000-0000-0000-000000000000');
select throws_ok($$select public.join_online_lesson('fe900001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a suspended student cannot join');
reset role;

-- 19 · Vekil öğretmen bugün izinli öğretmenin dersine girer
select pg_temp.olarak('fe100004-0000-0000-0000-000000000000');
select public.set_online_lesson_link('fe900003-0000-0000-0000-000000000000', 'https://teams.microsoft.com/l/meetup-join/abc');
reset role;
select pg_temp.olarak('fe100005-0000-0000-0000-000000000000');
select lives_ok($$select public.join_online_lesson('fe900003-0000-0000-0000-000000000000')$$,
  'the substitute joins the absent teacher''s lesson');
reset role;

-- 20 · ⛔ Başka sınıfın öğretmeni
select pg_temp.olarak('fe100001-0000-0000-0000-000000000000');
select throws_ok($$select public.join_online_lesson('fe900003-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher of another class cannot join');

-- 21 · Öğretmen kendi dersine girer; öğretmen girişi ipucuna öğrenci diye düşmez
select lives_ok($$select public.join_online_lesson('fe900001-0000-0000-0000-000000000000')$$,
  'the teacher joins their own lesson');

-- 22 · Yoklama ipucu: yalnız giren öğrenci
select set_eq(
  $$select student_id::text from public.online_lesson_joins_for_session('fe800001-0000-0000-0000-000000000000')$$,
  $$values ('fe700002-0000-0000-0000-000000000000')$$,
  'the attendance sheet hint lists the students who joined');
reset role;

-- 23 · ⛔ Öğrenci ipucunu göremez
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select throws_ok($$select * from public.online_lesson_joins_for_session('fe800001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student cannot see who joined');
reset role;

-- 24 · Bağlantı kaldırılınca ders "çevrim içi" görünmez
select pg_temp.olarak('fe100001-0000-0000-0000-000000000000');
select public.set_online_lesson_link('fe900002-0000-0000-0000-000000000000', null);
reset role;
select pg_temp.olarak('fe100002-0000-0000-0000-000000000000');
select is(
  (select array_agg(entry_id::text) from public.online_lessons(array['fe900002-0000-0000-0000-000000000000']::uuid[])),
  null,
  'a removed link is no longer shown to the student');
reset role;

select * from finish();
rollback;
