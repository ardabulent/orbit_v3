-- Y2: "tüm sınıfları görür" görevi okuma yetkisi verir, yazma vermez
-- (2026-12-11; DECISION_LOG "Y görevlendirme yetkiye bağlanır", madde 3).
--
-- Kurum K (7943): şube A ve B. 01 yönetici; 02 öğretmen (tüm sınıflar, bütün
-- kurum); 03 öğretmen (tüm sınıflar, yalnız A); 04 öğretmen (görevsiz);
-- 05 süresi geçmiş görev; 06 geri alınmış görev; 07 yalnız ödeme görevi;
-- 08 görevli ama ilk giriş şifresini değiştirmemiş. Kurum L (7944): 09 yönetici.
-- Sınıflar: CA (A), CB (B), CN (şubesiz), CX (arşivli) K'de; CL L'de.
-- Öğrenciler: SA∈CA, SB∈CB, SN∈CN, SX (A şubesi, sınıfsız) K'de; SL∈CL L'de.

begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cee1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sinif-gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 9) as n;
update public.profiles set must_change_password = (id = 'cee10008-0000-0000-0000-000000000000'),
                           password_expires_at = null
where id::text like 'cee1%';

insert into public.organizations (id, name, slug, code) values
  ('cee20001-0000-0000-0000-000000000000', 'Sınıf Görevi Dershanesi', 'sinif-gorevi', 7943),
  ('cee20002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-sinif', 7944);
insert into public.branches (id, organization_id, name, is_default) values
  ('cee30001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'A Şubesi', true),
  ('cee30002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'B Şubesi', false),
  ('cee30003-0000-0000-0000-000000000000', 'cee20002-0000-0000-0000-000000000000', 'Merkez', true);
insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('cee7000' || n || '-0000-0000-0000-000000000000')::uuid,
       case when n = 9 then 'cee20002-0000-0000-0000-000000000000'::uuid else 'cee20001-0000-0000-0000-000000000000'::uuid end,
       ('cee1000' || n || '-0000-0000-0000-000000000000')::uuid,
       (case when n in (1, 9) then 'admin' else 'teacher' end)::public.app_role,
       'active'
from generate_series(1, 9) as n;

insert into public.classes (id, organization_id, branch_id, name, archived_at) values
  ('cee50001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee30001-0000-0000-0000-000000000000', 'CA', null),
  ('cee50002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee30002-0000-0000-0000-000000000000', 'CB', null),
  ('cee50003-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', null, 'CN', null),
  ('cee50004-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', null, 'CX', now()),
  ('cee50005-0000-0000-0000-000000000000', 'cee20002-0000-0000-0000-000000000000', 'cee30003-0000-0000-0000-000000000000', 'CL', null);
insert into public.students (id, organization_id, branch_id, full_name) values
  ('cee40001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee30001-0000-0000-0000-000000000000', 'SA'),
  ('cee40002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee30002-0000-0000-0000-000000000000', 'SB'),
  ('cee40003-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', null, 'SN'),
  ('cee40004-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee30001-0000-0000-0000-000000000000', 'SX'),
  ('cee40005-0000-0000-0000-000000000000', 'cee20002-0000-0000-0000-000000000000', 'cee30003-0000-0000-0000-000000000000', 'SL');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000'),
  ('cee20001-0000-0000-0000-000000000000', 'cee50002-0000-0000-0000-000000000000', 'cee40002-0000-0000-0000-000000000000'),
  ('cee20001-0000-0000-0000-000000000000', 'cee50003-0000-0000-0000-000000000000', 'cee40003-0000-0000-0000-000000000000'),
  ('cee20002-0000-0000-0000-000000000000', 'cee50005-0000-0000-0000-000000000000', 'cee40005-0000-0000-0000-000000000000');

insert into public.attendance_sessions (id, organization_id, class_id, session_date) values
  ('cee60001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', public.orbit_today()),
  ('cee60002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee50002-0000-0000-0000-000000000000', public.orbit_today());
insert into public.attendance_records (organization_id, session_id, student_id, status) values
  ('cee20001-0000-0000-0000-000000000000', 'cee60001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 'present'),
  ('cee20001-0000-0000-0000-000000000000', 'cee60002-0000-0000-0000-000000000000', 'cee40002-0000-0000-0000-000000000000', 'absent');
insert into public.homework_assignments (id, organization_id, class_id, title, assigned_on, due_date) values
  ('cee80001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', 'Ödev A', public.orbit_today(), public.orbit_today() + 3),
  ('cee80002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee50002-0000-0000-0000-000000000000', 'Ödev B', public.orbit_today(), public.orbit_today() + 3);
-- Teslim, kaydedeni tetikleyiciyle çağıranın üyeliğinden yazar; yönetici olarak eklenir.
select set_config('request.jwt.claim.sub', 'cee10001-0000-0000-0000-000000000000', true);
insert into public.homework_submissions (organization_id, homework_id, student_id, recorded_by_membership_id) values
  ('cee20001-0000-0000-0000-000000000000', 'cee80001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 'cee70001-0000-0000-0000-000000000000'),
  ('cee20001-0000-0000-0000-000000000000', 'cee80002-0000-0000-0000-000000000000', 'cee40002-0000-0000-0000-000000000000', 'cee70001-0000-0000-0000-000000000000');
select set_config('request.jwt.claim.sub', '', true);
insert into public.exams (id, organization_id, name, exam_date, class_id) values
  ('cee90001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'Deneme A', public.orbit_today(), 'cee50001-0000-0000-0000-000000000000'),
  ('cee90002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'Deneme B', public.orbit_today(), 'cee50002-0000-0000-0000-000000000000');
insert into public.exam_results (id, organization_id, exam_id, student_id, score) values
  ('ceea0001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee90001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 60),
  ('ceea0002-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'cee90002-0000-0000-0000-000000000000', 'cee40002-0000-0000-0000-000000000000', 70);
insert into public.schedule_entries (organization_id, class_id, title, day_of_week, starts_at, ends_at) values
  ('cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', 'Etüt', 1, '09:00', '09:40'),
  ('cee20001-0000-0000-0000-000000000000', 'cee50002-0000-0000-0000-000000000000', 'Etüt', 1, '09:00', '09:40'),
  ('cee20001-0000-0000-0000-000000000000', 'cee50003-0000-0000-0000-000000000000', 'Etüt', 1, '10:00', '10:40');
insert into public.student_followup_notes (organization_id, student_id, kind, occurred_on, body, author_membership_id) values
  ('cee20001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 'guardian_meeting', public.orbit_today(), 'Veliyle konuşuldu.', 'cee70001-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, full_name) values
  ('ceeb0001-0000-0000-0000-000000000000', 'cee20001-0000-0000-0000-000000000000', 'SA Velisi');
insert into public.student_guardians (organization_id, student_id, guardian_id) values
  ('cee20001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 'ceeb0001-0000-0000-0000-000000000000');

-- Görevler doğrudan yazılır (assign_staff_duty geçmiş tarihli bitişi reddeder; 05 ve 06 için gerekli).
insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id, archived_at) values
  ('cee20001-0000-0000-0000-000000000000', 'cee70002-0000-0000-0000-000000000000', 'all_classes', null, null, 'cee70001-0000-0000-0000-000000000000', null),
  ('cee20001-0000-0000-0000-000000000000', 'cee70003-0000-0000-0000-000000000000', 'all_classes', 'cee30001-0000-0000-0000-000000000000', null, 'cee70001-0000-0000-0000-000000000000', null),
  ('cee20001-0000-0000-0000-000000000000', 'cee70005-0000-0000-0000-000000000000', 'all_classes', null, public.orbit_today() - 1, 'cee70001-0000-0000-0000-000000000000', null),
  ('cee20001-0000-0000-0000-000000000000', 'cee70006-0000-0000-0000-000000000000', 'all_classes', null, null, 'cee70001-0000-0000-0000-000000000000', now()),
  ('cee20001-0000-0000-0000-000000000000', 'cee70007-0000-0000-0000-000000000000', 'payments_view', null, null, 'cee70001-0000-0000-0000-000000000000', null),
  ('cee20001-0000-0000-0000-000000000000', 'cee70008-0000-0000-0000-000000000000', 'all_classes', null, null, 'cee70001-0000-0000-0000-000000000000', null);

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'cee1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'cee1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- ---- Bütün kurum: görür ------------------------------------------------------
select pg_temp.olarak(2);
-- 1 · arşivsiz bütün sınıflar; arşivli ve başka kurumun sınıfı yok
select results_eq($$select name from public.classes order by name$$, $$values ('CA'), ('CB'), ('CN')$$,
  'a whole-institution duty sees every unarchived class of the institution');
-- 2 · öğrenciler = sınıflarda kayıtlı olanlar (sınıfsız SX ve başka kurum yok)
select results_eq($$select full_name from public.students order by full_name$$, $$values ('SA'), ('SB'), ('SN')$$,
  'and the students enrolled in them, nobody else');
-- 3 · sınıf kayıtları
select is((select count(*)::int from public.class_enrollments), 3, 'and the enrollments');
-- 4 · yoklama oturumu ve kaydı
select ok((select count(*) from public.attendance_sessions) = 2 and (select count(*) from public.attendance_records) = 2,
  'and the attendance');
-- 5 · ödevler ve teslimler
select ok((select count(*) from public.homework_assignments) = 2 and (select count(*) from public.homework_submissions) = 2,
  'and the homework with its submissions');
-- 6 · sınav sonuçları
select is((select count(*)::int from public.exam_results), 2, 'and the exam results');
-- 7 · ders programı
select is((select count(*)::int from public.schedule_entries), 3, 'and the timetable');
-- 8 · takip notu görünür, düzenlenemez
select results_eq($$select body, can_edit from public.student_followup_notes_list('cee40001-0000-0000-0000-000000000000')$$,
  $$values ('Veliyle konuşuldu.'::text, false)$$,
  'a duty reads the follow-up notes but cannot edit them');
-- 9 · rapor fonksiyonu da kapsamı sayar
select is((select count(*)::int from public.student_attendance_counts(array['cee40001-0000-0000-0000-000000000000', 'cee40002-0000-0000-0000-000000000000']::uuid[])), 2,
  'the report functions count the duty classes too');
-- 9b · yazabildiği kapsam boş: görev yalnız gösterir
select results_eq($$select cardinality(class_ids), cardinality(student_ids) from public.my_teaching_scope('cee20001-0000-0000-0000-000000000000')$$,
  $$values (0, 0)$$, 'the writable scope of a duty holder stays its own teaching (none here)');
-- 10 ⛔ veli kayıtları görevin kapsamı dışında
select ok((select count(*) from public.guardians) = 0 and (select count(*) from public.student_guardians) = 0,
  'guardians stay outside the duty');

-- ---- Bütün kurum: yazamaz ----------------------------------------------------
-- 11
select throws_ok($$insert into public.attendance_sessions (organization_id, class_id, session_date)
                   values ('cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', public.orbit_today() - 1)$$,
  '42501', null, 'a duty cannot take attendance in a class it does not teach');
-- 12
select throws_ok($$insert into public.homework_assignments (organization_id, class_id, title, assigned_on, due_date)
                   values ('cee20001-0000-0000-0000-000000000000', 'cee50001-0000-0000-0000-000000000000', 'Yeni', public.orbit_today(), public.orbit_today() + 1)$$,
  '42501', null, 'nor give homework');
-- 13
select throws_ok($$insert into public.student_followup_notes (organization_id, student_id, kind, occurred_on, body)
                   values ('cee20001-0000-0000-0000-000000000000', 'cee40001-0000-0000-0000-000000000000', 'guardian_meeting', public.orbit_today(), 'Not')$$,
  '42501', null, 'nor write a follow-up note');
-- 14 · sonuç değiştirilemez (satır güncellenmez)
update public.exam_results set score = 99 where id = 'ceea0001-0000-0000-0000-000000000000';
reset role;
select is((select score from public.exam_results where id = 'ceea0001-0000-0000-0000-000000000000'), 60::numeric,
  'nor change an exam result');

-- ---- Yalnız A şubesi ----------------------------------------------------------
select pg_temp.olarak(3);
-- 15 · A'nın sınıfı + şubesiz sınıf
select results_eq($$select name from public.classes order by name$$, $$values ('CA'), ('CN')$$,
  'a branch duty sees the branch classes and the unbranched ones');
-- 16
select results_eq($$select full_name from public.students order by full_name$$, $$values ('SA'), ('SN')$$,
  'and only their students');
-- 17 ⛔ B şubesinin yoklaması kapalı
select is((select count(*)::int from public.attendance_records), 1, 'another branch''s attendance stays closed');
reset role;

-- ---- Görev yok / geçersiz ---------------------------------------------------
select pg_temp.olarak(4);
-- 18 ⛔ görevsiz öğretmen
select ok((select count(*) from public.classes) = 0 and (select count(*) from public.students) = 0
  and (select count(*) from public.student_attendance_counts(array['cee40001-0000-0000-0000-000000000000']::uuid[])) = 0,
  'a teacher without a duty sees no class of others');
reset role;
select pg_temp.olarak(7);
-- 19 ⛔ başka görev (ödeme) sınıfları açmaz
select is((select count(*)::int from public.classes), 0, 'a payment duty does not open the classes');
reset role;
-- 20 ⛔ süresi geçmiş, geri alınmış, şifresi kilitli görev
select pg_temp.olarak(5);
select set_config('y2.c5', (select count(*) from public.classes)::text, true);
reset role;
select pg_temp.olarak(6);
select set_config('y2.c6', (select count(*) from public.classes)::text, true);
reset role;
select pg_temp.olarak(8);
select set_config('y2.c8', (select count(*) from public.classes)::text, true);
reset role;
select is(current_setting('y2.c5') || current_setting('y2.c6') || current_setting('y2.c8'), '000',
  'an expired, removed or password-locked duty opens nothing');

select * from finish();
rollback;
