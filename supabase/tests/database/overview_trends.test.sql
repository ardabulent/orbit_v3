-- GH2: yönetici Genel Bakış eğilimi (2026-12-07).
--
-- Kurum K (7927): 01 yönetici, 02 öğretmen. Kurum L (7928): 03 yönetici.
-- Bir deneme (ceza 4): iki öğrenci, iki bölüm.

begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c8d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'egilim-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c8d1%';
insert into public.organizations (id, name, slug, code) values
  ('c8d20001-0000-0000-0000-000000000000', 'Eğilim Dershanesi', 'egilim-dershanesi', 7927),
  ('c8d20002-0000-0000-0000-000000000000', 'Başka Dershane', 'baska-dershane-egilim', 7928);
insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('c8d20001-0000-0000-0000-000000000000', 'c8d10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c8d20001-0000-0000-0000-000000000000', 'c8d10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('c8d20002-0000-0000-0000-000000000000', 'c8d10003-0000-0000-0000-000000000000', 'admin', 'active');
insert into public.students (id, organization_id, full_name) values
  ('c8d30001-0000-0000-0000-000000000000', 'c8d20001-0000-0000-0000-000000000000', 'Öğrenci Bir'),
  ('c8d30002-0000-0000-0000-000000000000', 'c8d20001-0000-0000-0000-000000000000', 'Öğrenci İki');
insert into public.exams (id, organization_id, name, exam_date, net_penalty) values
  ('c8d40001-0000-0000-0000-000000000000', 'c8d20001-0000-0000-0000-000000000000', 'TYT Deneme 1', public.orbit_today() - 3, 4);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count, position) values
  ('c8d50001-0000-0000-0000-000000000000', 'c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'Türkçe', 40, 0),
  ('c8d50002-0000-0000-0000-000000000000', 'c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'Matematik', 40, 1);
-- Öğrenci 1: (30 − 8/4) + (20 − 4/4) = 28 + 19 = 47 · Öğrenci 2: (20 − 0) + (10 − 8/4) = 20 + 8 = 28 → ortalama 37,5
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong) values
  ('c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'c8d50001-0000-0000-0000-000000000000', 'c8d30001-0000-0000-0000-000000000000', 30, 8),
  ('c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'c8d50002-0000-0000-0000-000000000000', 'c8d30001-0000-0000-0000-000000000000', 20, 4),
  ('c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'c8d50001-0000-0000-0000-000000000000', 'c8d30002-0000-0000-0000-000000000000', 20, 0),
  ('c8d20001-0000-0000-0000-000000000000', 'c8d40001-0000-0000-0000-000000000000', 'c8d50002-0000-0000-0000-000000000000', 'c8d30002-0000-0000-0000-000000000000', 10, 8);

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'c8d1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'c8d1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- 1
select ok(not has_function_privilege('anon', 'public.admin_overview_trends(uuid)', 'EXECUTE'),
  'anonymous callers cannot read the trends');

select pg_temp.olarak(1);
create temp table sonuc as select public.admin_overview_trends('c8d20001-0000-0000-0000-000000000000') as j;
-- 2
select is((select jsonb_array_length(j -> 'attendance') from sonuc), 8, 'eight weeks of attendance');
-- 3
select is((select jsonb_array_length(j -> 'payments') from sonuc), 6, 'six months of payments');
-- 4 · Ceza 4: net = doğru − yanlış/4, öğrenci toplamlarının ortalaması
select is((select (j -> 'exams' -> 0 ->> 'average_net')::numeric from sonuc), 37.5::numeric,
  'the exam average is the mean of each student''s total net');
-- 5
select is((select (j -> 'exams' -> 0 ->> 'students')::int from sonuc), 2, 'the exam counts its students');
-- 6 · Kayıt olmayan hafta oranı boş (sıfır değil)
select ok((select bool_and(h ->> 'rate' is null) from sonuc, jsonb_array_elements(j -> 'attendance') as h),
  'a week without records has no rate rather than zero');

reset role;
select pg_temp.olarak(2);
-- 7 ⛔
select throws_ok($$select public.admin_overview_trends('c8d20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot read the institution trends');

reset role;
select pg_temp.olarak(3);
-- 8 ⛔
select throws_ok($$select public.admin_overview_trends('c8d20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'another institution''s administrator cannot read them');

select * from finish();
rollback;
