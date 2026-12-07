-- U5b: başvuru sorgulama, öğrenciye çevirme, anket özeti (2026-12-07).
--
-- Kurum K (7926): 01 yönetici, 02 öğretmen. Bir ön kayıt formu, bir anket.

begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c7d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'basvuru-' || n || '@example.test', '', now(), now()
from generate_series(1, 2) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c7d1%';
insert into public.organizations (id, name, slug, code)
values ('c7d20001-0000-0000-0000-000000000000', 'Başvuru Dershanesi', 'basvuru-dershanesi', 7926);
insert into public.branches (id, organization_id, name, is_default)
values ('c7d30001-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'Merkez', true);
insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('c7d20001-0000-0000-0000-000000000000', 'c7d10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c7d20001-0000-0000-0000-000000000000', 'c7d10002-0000-0000-0000-000000000000', 'teacher', 'active');
-- Kurumda daha önce kayıtlı veli (aynı telefon → yenisi açılmaz)
insert into public.guardians (id, organization_id, full_name, phone)
values ('c7d40001-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'Ayten Kardeş', '0533 444 55 66');

insert into public.forms (id, organization_id, template, title, fields, status) values
  ('c7d50001-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'pre_registration', 'Ön kayıt',
   '[{"id":"ogrenci","label":"Öğrenci","type":"short_text","required":true},
     {"id":"veli","label":"Veli","type":"short_text","required":true},
     {"id":"veli_tel","label":"Veli telefonu","type":"phone","required":true}]', 'open'),
  ('c7d50002-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'survey', 'Anket',
   '[{"id":"genel","label":"Genel","type":"rating","required":true},
     {"id":"oneri","label":"Öneri","type":"long_text","required":false},
     {"id":"ogretmen","label":"Öğretmen","type":"rating","required":false}]', 'open');
insert into public.form_responses (id, organization_id, form_id, code, phone_last4, answers, consent_at) values
  ('c7d60001-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'c7d50001-0000-0000-0000-000000000000',
   'KR4PZ6VH', '5566', '{"ogrenci":"Deniz Başvuru","veli":"Ayten Başvuru","veli_tel":"5334445566"}', now()),
  ('c7d60002-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'c7d50002-0000-0000-0000-000000000000',
   'ANK2T3ST', null, '{"genel":"5","ogretmen":"4"}', now()),
  ('c7d60003-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'c7d50002-0000-0000-0000-000000000000',
   'ANK3T3ST', null, '{"genel":"3"}', now());

create function pg_temp.kaynak(n int) returns text language sql as $$ select lpad(to_hex(n), 64, '0') $$;
create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'c7d1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'c7d1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- Sorgulama --------------------------------------------------------------------------
-- 1
select results_eq($$select status, response_status, form_title, organization_name
                    from public.internal_lookup_form_response('kr4p-z6vh', '5566', pg_temp.kaynak(1), true)$$,
  $$values ('ok', 'received', 'Ön kayıt', 'Başvuru Dershanesi')$$,
  'the applicant sees the status with the code and the last four phone digits');
-- 2
select is((select status from public.internal_lookup_form_response('KR4PZ6VH', '0000', pg_temp.kaynak(1), true)),
  'not_found', 'wrong last four digits find nothing');
-- 3 · Yalnız durum döner; ad, telefon, yanıt sütunu yok
select is((select count(*)::int from information_schema.parameters as p
           join information_schema.routines as r on r.specific_name = p.specific_name
           where r.routine_name = 'internal_lookup_form_response' and p.parameter_mode = 'OUT'
             and p.parameter_name in ('answers', 'phone_last4', 'student_name', 'guardian_name')),
  0, 'the lookup returns no personal answers');
-- 4 · Kod başına saatte 10 (son 4 hane tahmin edilemesin)
insert into public.form_submit_attempts (source_hash, lookup_code)
select pg_temp.kaynak(100 + n), 'KR4PZ6VH' from generate_series(1, 8) as n;
select is((select status from public.internal_lookup_form_response('KR4PZ6VH', '5566', pg_temp.kaynak(2), true)),
  'rate_limited', 'a code is limited to 10 lookups an hour');
-- 5
select ok(not has_function_privilege('anon', 'public.internal_lookup_form_response(text,text,text,boolean)', 'EXECUTE')
          and not has_function_privilege('authenticated', 'public.internal_lookup_form_response(text,text,text,boolean)', 'EXECUTE'),
  'the lookup goes only through the server function');

-- Öğrenciye çevirme --------------------------------------------------------------------
select pg_temp.olarak(2);
-- 6 ⛔
select throws_ok($$select public.convert_form_response('c7d60001-0000-0000-0000-000000000000', 'X Y', null, null)$$,
  '42501', null, 'a teacher cannot convert an application');
select pg_temp.olarak(1);
create temp table ogrenci as
select public.convert_form_response('c7d60001-0000-0000-0000-000000000000', '  Deniz   Başvuru ', 'Ayten Başvuru', '0533 444 55 66') as id;
grant select on ogrenci to authenticated;
-- 7
select results_eq($$select full_name, branch_id::text from public.students where id = (select id from ogrenci)$$,
  $$values ('Deniz Başvuru', 'c7d30001-0000-0000-0000-000000000000')$$,
  'a student is opened in the default branch with the cleaned name');
reset role;
-- 8 · Aynı telefonlu veli: yenisi açılmaz, öğrenci ona bağlanır
select results_eq($$select g.id::text from public.student_guardians as bag join public.guardians as g on g.id = bag.guardian_id
                    where bag.student_id = (select id from ogrenci)$$,
  $$values ('c7d40001-0000-0000-0000-000000000000')$$, 'an existing guardian with the same phone is reused');
-- 9
select is((select count(*)::int from public.guardians where organization_id = 'c7d20001-0000-0000-0000-000000000000'), 1,
  'no duplicate guardian is created');
-- 10
select results_eq($$select status, converted_student_id from public.form_responses where id = 'c7d60001-0000-0000-0000-000000000000'$$,
  $$select 'accepted'::text, (select id from ogrenci)$$, 'the application is accepted and linked to the student');
select pg_temp.olarak(1);
-- 11 ⛔ ikinci kez
select throws_ok($$select public.convert_form_response('c7d60001-0000-0000-0000-000000000000', 'Deniz Başvuru', null, null)$$,
  'P0001', 'Bu yanıt zaten öğrenciye çevrildi.', 'an application converts only once');
-- 12 ⛔ anket
select throws_ok($$select public.convert_form_response('c7d60002-0000-0000-0000-000000000000', 'Kimse', null, null)$$,
  'P0001', null, 'a survey answer is not converted');
-- 13 ⛔ hatalı telefon
reset role;
insert into public.form_responses (id, organization_id, form_id, code, phone_last4, answers, consent_at)
values ('c7d60004-0000-0000-0000-000000000000', 'c7d20001-0000-0000-0000-000000000000', 'c7d50001-0000-0000-0000-000000000000',
        'XYZ23456', '1111', '{"ogrenci":"Ece"}', now());
select pg_temp.olarak(1);
select throws_ok($$select public.convert_form_response('c7d60004-0000-0000-0000-000000000000', 'Ece Üç', 'Veli', '123')$$,
  'P0001', 'Veli telefonu 10 haneli olmalı.', 'a malformed guardian phone is refused');
-- 14 · Liste çevrilen öğrenciyi gösterir
select is((select count(*)::int from public.form_responses_of('c7d50001-0000-0000-0000-000000000000') where converted_student_id is not null),
  1, 'the response list shows the converted student');

-- Anket özeti -------------------------------------------------------------------------
-- 15
select results_eq($$select field_id, answered, average, distribution from public.form_rating_summary('c7d50002-0000-0000-0000-000000000000')$$,
  $$values ('genel'::text, 2::bigint, 4.00::numeric, array[0,0,1,0,1]), ('ogretmen'::text, 1::bigint, 4.00::numeric, array[0,0,0,1,0])$$,
  'rating questions are summarised in form order with averages and distribution');
select pg_temp.olarak(2);
-- 16 ⛔
select throws_ok($$select * from public.form_rating_summary('c7d50002-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot see the survey summary');

reset role;
select * from finish();
rollback;
