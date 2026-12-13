-- Ödeme planı ve soru kendi kimliğini taşır: çift kayıt engeli (R1b-2b,
-- 2026-12-13, göç 20270201000000).
--
--   1     Yönetici yeni planı istemcinin kimliğiyle açar; o kimlik döner.
--   2     Aynı kimlikle tekrar: aynı kimlik döner, tek plan ve iki taksit kalır.
--   3     ⛔ Başka kurumun yöneticisi aynı kimliği kendi kurumu için deneyince
--         reddedilir (23505) ve kendi kurumunda plan açılmaz.
--   4     Öğrenci soruyu istemcinin kimliğiyle sorar; o kimlik döner.
--   5     Aynı kimlikle tekrar: tek soru ve alıcıya tek bildirim.
--   6     Tekrar günlük hakkı yemez: 5 hak dolduktan sonra ilk sorunun
--         tekrarı yine başarı döner.
--   7     ⛔ Başka biri o kimlikle soru soramaz (23505).
--   8     Kimliksiz eski çağrılar aynen çalışır (3 ve 6 parametre).

begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('e1100000-0000-0000-0000-0000000e1100', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rk-yonetici@example.test', '', now(), now()),
  ('e1200000-0000-0000-0000-0000000e1200', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rk-ogrenci@example.test', '', now(), now()),
  ('e1300000-0000-0000-0000-0000000e1300', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rk-veli@example.test', '', now(), now()),
  ('e1400000-0000-0000-0000-0000000e1400', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rk-baska@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
 where id::text like 'e1%';

insert into public.organizations (id, name, slug, code)
values ('e2100000-0000-0000-0000-0000000e2100', 'Tekrar Dershanesi', 'tekrar-dershanesi', 8936),
       ('e2200000-0000-0000-0000-0000000e2200', 'Öteki Dershane', 'oteki-dershane-rk', 8937);

insert into public.organization_memberships (id, organization_id, user_id, role, status)
values
  ('e3100000-0000-0000-0000-0000000e3100', 'e2100000-0000-0000-0000-0000000e2100',
   'e1100000-0000-0000-0000-0000000e1100', 'admin', 'active'),
  ('e3200000-0000-0000-0000-0000000e3200', 'e2100000-0000-0000-0000-0000000e2100',
   'e1200000-0000-0000-0000-0000000e1200', 'student', 'active'),
  ('e3300000-0000-0000-0000-0000000e3300', 'e2100000-0000-0000-0000-0000000e2100',
   'e1300000-0000-0000-0000-0000000e1300', 'parent', 'active'),
  ('e3400000-0000-0000-0000-0000000e3400', 'e2200000-0000-0000-0000-0000000e2200',
   'e1400000-0000-0000-0000-0000000e1400', 'admin', 'active');

insert into public.students (id, organization_id, full_name)
values ('e7100000-0000-0000-0000-0000000e7100', 'e2100000-0000-0000-0000-0000000e2100', 'Plan Öğrencisi'),
       ('e7200000-0000-0000-0000-0000000e7200', 'e2200000-0000-0000-0000-0000000e2200', 'Öteki Öğrenci');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'e1100000-0000-0000-0000-0000000e1100', true);

-- 1
select is(
  public.save_payment_plan(
    'e2100000-0000-0000-0000-0000000e2100', null, 'e7100000-0000-0000-0000-0000000e7100', 'Paket', 2000,
    '[{"due_date":"2026-12-20","amount":1000},{"due_date":"2027-01-20","amount":1000}]',
    'e5100000-0000-0000-0000-0000000e5100'),
  'e5100000-0000-0000-0000-0000000e5100'::uuid,
  'a new plan opens with the id the client chose');

-- 2
select is(
  public.save_payment_plan(
    'e2100000-0000-0000-0000-0000000e2100', null, 'e7100000-0000-0000-0000-0000000e7100', 'Paket', 2000,
    '[{"due_date":"2026-12-20","amount":1000},{"due_date":"2027-01-20","amount":1000}]',
    'e5100000-0000-0000-0000-0000000e5100')
  || ' ' || (select count(*) from public.payment_plans
              where organization_id = 'e2100000-0000-0000-0000-0000000e2100')
  || ' ' || (select count(*) from public.installments
              where plan_id = 'e5100000-0000-0000-0000-0000000e5100'),
  'e5100000-0000-0000-0000-0000000e5100 1 2',
  'sending the same plan again returns it and writes nothing new');

-- 3
select set_config('request.jwt.claim.sub', 'e1400000-0000-0000-0000-0000000e1400', true);
select throws_ok(
  $$select public.save_payment_plan(
      'e2200000-0000-0000-0000-0000000e2200', null, 'e7200000-0000-0000-0000-0000000e7200', 'Ele Geçir', 1000,
      '[{"due_date":"2026-12-20","amount":1000}]',
      'e5100000-0000-0000-0000-0000000e5100')$$,
  '23505', null,
  'another institution cannot claim an existing plan id');

-- 4
select set_config('request.jwt.claim.sub', 'e1200000-0000-0000-0000-0000000e1200', true);
select is(
  public.ask_question('institution', null, 'Telafi var mı?',
                      'e6100000-0000-0000-0000-0000000e6100'),
  'e6100000-0000-0000-0000-0000000e6100'::uuid,
  'a question is asked with the id the client chose');

-- 5
select public.ask_question('institution', null, 'Telafi var mı?',
                           'e6100000-0000-0000-0000-0000000e6100');
reset role;
select is(
  (select count(*) from public.faq_questions
    where asker_membership_id = 'e3200000-0000-0000-0000-0000000e3200')
  || ' ' || (select count(*) from public.notifications
              where entity_id = 'e6100000-0000-0000-0000-0000000e6100'),
  '1 1',
  'asking again with the same id leaves one question and one notification');
set local role authenticated;

-- 6
select public.ask_question('institution', null, 'Soru ' || n)
  from generate_series(2, 5) as n;
select is(
  public.ask_question('institution', null, 'Telafi var mı?',
                      'e6100000-0000-0000-0000-0000000e6100'),
  'e6100000-0000-0000-0000-0000000e6100'::uuid,
  'a retry is not a new question: it does not count against the daily five');

-- 7
select set_config('request.jwt.claim.sub', 'e1300000-0000-0000-0000-0000000e1300', true);
select throws_ok(
  $$select public.ask_question('institution', null, 'Benim sorum',
                               'e6100000-0000-0000-0000-0000000e6100')$$,
  '23505', null,
  'someone else cannot reuse a question id');

-- 8
select lives_ok(
  $$select public.ask_question('institution', null, 'Kimliksiz soru')$$,
  'the old call without an id still works');

select * from finish();
rollback;
