-- Y1: ödeme görevleri yetki verir (2026-12-11; DECISION_LOG "Y görevlendirme yetkiye bağlanır").
--
-- Kurum K (7941): şube A ve B. 01 yönetici; 02 öğretmen (görüntüler, bütün kurum);
-- 03 öğretmen (yönetir, yalnız A şubesi); 04 öğretmen (görevsiz);
-- 05 öğretmen (yönetir, süresi geçmiş); 06 öğretmen (yönetir, geri alınmış).
-- Kurum L (7942): 07 yönetici; öğrenci ve planı var.
-- Öğrenciler: SA (şube A), SB (şube B), SN (şubesiz) K'de; SL L'de. Her birinin bir planı ve bir taksiti var.

begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ced1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'odeme-gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'ced1%';

insert into public.organizations (id, name, slug, code) values
  ('ced20001-0000-0000-0000-000000000000', 'Ödeme Görevi Dershanesi', 'odeme-gorevi', 7941),
  ('ced20002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-odeme', 7942);
insert into public.branches (id, organization_id, name, is_default) values
  ('ced30001-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'A Şubesi', true),
  ('ced30002-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'B Şubesi', false),
  ('ced30003-0000-0000-0000-000000000000', 'ced20002-0000-0000-0000-000000000000', 'Merkez', true);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('ced70001-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('ced70002-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ced70003-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10003-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ced70004-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10004-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ced70005-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10005-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ced70006-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced10006-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('ced70007-0000-0000-0000-000000000000', 'ced20002-0000-0000-0000-000000000000', 'ced10007-0000-0000-0000-000000000000', 'admin', 'active');

insert into public.students (id, organization_id, branch_id, full_name) values
  ('ced40001-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced30001-0000-0000-0000-000000000000', 'Öğrenci A'),
  ('ced40002-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced30002-0000-0000-0000-000000000000', 'Öğrenci B'),
  ('ced40003-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', null, 'Öğrenci Şubesiz'),
  ('ced40004-0000-0000-0000-000000000000', 'ced20002-0000-0000-0000-000000000000', 'ced30003-0000-0000-0000-000000000000', 'Öğrenci L');
insert into public.payment_plans (id, organization_id, student_id, name, total_amount) values
  ('ced50001-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced40001-0000-0000-0000-000000000000', 'Plan A', 1000),
  ('ced50002-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced40002-0000-0000-0000-000000000000', 'Plan B', 1000),
  ('ced50003-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced40003-0000-0000-0000-000000000000', 'Plan N', 1000),
  ('ced50004-0000-0000-0000-000000000000', 'ced20002-0000-0000-0000-000000000000', 'ced40004-0000-0000-0000-000000000000', 'Plan L', 1000);
insert into public.installments (id, organization_id, plan_id, sequence_no, due_date, amount) values
  ('ced60001-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced50001-0000-0000-0000-000000000000', 1, public.orbit_today() + 10, 1000),
  ('ced60002-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced50002-0000-0000-0000-000000000000', 1, public.orbit_today() + 10, 1000),
  ('ced60003-0000-0000-0000-000000000000', 'ced20001-0000-0000-0000-000000000000', 'ced50003-0000-0000-0000-000000000000', 1, public.orbit_today() + 10, 1000),
  ('ced60004-0000-0000-0000-000000000000', 'ced20002-0000-0000-0000-000000000000', 'ced50004-0000-0000-0000-000000000000', 1, public.orbit_today() + 10, 1000);

-- Görevler doğrudan yazılır (assign_staff_duty geçmiş tarihli bitişi reddeder; 05 ve 06 için gerekli).
insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id, archived_at) values
  ('ced20001-0000-0000-0000-000000000000', 'ced70002-0000-0000-0000-000000000000', 'payments_view',   null, null, 'ced70001-0000-0000-0000-000000000000', null),
  ('ced20001-0000-0000-0000-000000000000', 'ced70003-0000-0000-0000-000000000000', 'payments_manage', 'ced30001-0000-0000-0000-000000000000', null, 'ced70001-0000-0000-0000-000000000000', null),
  ('ced20001-0000-0000-0000-000000000000', 'ced70005-0000-0000-0000-000000000000', 'payments_manage', null, public.orbit_today() - 1, 'ced70001-0000-0000-0000-000000000000', null),
  ('ced20001-0000-0000-0000-000000000000', 'ced70006-0000-0000-0000-000000000000', 'payments_manage', null, null, 'ced70001-0000-0000-0000-000000000000', now());

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'ced1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'ced1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- ---- Çekirdek ----------------------------------------------------------------
select pg_temp.olarak(3);
-- 1
select results_eq($$select duty, branch_id from public.my_staff_duties('ced20001-0000-0000-0000-000000000000')$$,
  $$values ('payments_manage'::text, 'ced30001-0000-0000-0000-000000000000'::uuid)$$,
  'a teacher reads their own valid duties');
reset role;
select pg_temp.olarak(5);
-- 2
select is((select count(*)::int from public.my_staff_duties('ced20001-0000-0000-0000-000000000000')), 0,
  'an expired duty is not a duty');
reset role;
select pg_temp.olarak(6);
-- 3
select is((select count(*)::int from public.my_staff_duties('ced20001-0000-0000-0000-000000000000')), 0,
  'a removed duty is not a duty');
reset role;

-- ---- Görmek ----------------------------------------------------------------
select pg_temp.olarak(4);
-- 4 ⛔ görevsiz öğretmen
select is((select count(*)::int from public.payment_plans), 0, 'a teacher without a duty sees no payment plan');
reset role;
select pg_temp.olarak(2);
-- 5 · bütün kurum, görüntüler
select is((select count(*)::int from public.payment_plans), 3, 'a whole-institution viewer sees every plan of the institution');
-- 6 · taksitler de
select is((select count(*)::int from public.installments), 3, 'and their installments');
-- 7 · öğrenci adları yalnız ödeme fonksiyonundan; öğrenci tablosu açılmaz (Y2'nin işi)
select ok(
  (select count(*) from public.payment_duty_students('ced20001-0000-0000-0000-000000000000')) = 3
  and (select count(*) from public.students) = 0,
  'the viewer gets the names from the payment function, not the students table');
-- 8 ⛔ başka kurum
select is((select count(*)::int from public.payment_plans where organization_id = 'ced20002-0000-0000-0000-000000000000'), 0,
  'another institution stays closed');
-- 9 ⛔ görüntüleyen yazamaz
select throws_ok($$insert into public.payment_plans (organization_id, student_id, name, total_amount)
                   values ('ced20001-0000-0000-0000-000000000000', 'ced40001-0000-0000-0000-000000000000', 'Yeni', 500)$$,
  '42501', null, 'a viewer cannot open a plan');
-- 10 ⛔ görüntüleyen ödendi işaretleyemez (satır güncellenmez)
update public.installments set paid_at = now() where id = 'ced60001-0000-0000-0000-000000000000';
reset role;
select is((select paid_at from public.installments where id = 'ced60001-0000-0000-0000-000000000000'), null,
  'a viewer cannot mark an installment paid');

-- ---- Yönetmek (yalnız A şubesi) -------------------------------------------
select pg_temp.olarak(3);
-- 11 · şube kapsamı: A'nın planı + şubesiz öğrencinin planı
select is((select count(*)::int from public.payment_plans), 2, 'a branch manager sees the branch and unbranched students only');
-- 12 · plan açar
select lives_ok($$insert into public.payment_plans (organization_id, student_id, name, total_amount)
                  values ('ced20001-0000-0000-0000-000000000000', 'ced40001-0000-0000-0000-000000000000', 'Yaz Okulu', 500)$$,
  'a manager opens a plan for a student in scope');
-- 13 ⛔ başka şubenin öğrencisine açamaz
select throws_ok($$insert into public.payment_plans (organization_id, student_id, name, total_amount)
                   values ('ced20001-0000-0000-0000-000000000000', 'ced40002-0000-0000-0000-000000000000', 'Yaz Okulu', 500)$$,
  '42501', null, 'not for a student of another branch');
-- 14 · ödendi işaretler
update public.installments set paid_at = now() where id = 'ced60001-0000-0000-0000-000000000000';
select isnt((select paid_at from public.installments where id = 'ced60001-0000-0000-0000-000000000000'), null,
  'a manager marks an installment paid');
-- 15 · tek seferde kaydetme fonksiyonu da çalışır (security invoker → aynı kurallar)
select lives_ok($$select public.save_payment_plan('ced20001-0000-0000-0000-000000000000', 'ced50001-0000-0000-0000-000000000000',
                  'ced40001-0000-0000-0000-000000000000', 'Plan A (güncel)', 1500,
                  -- 14'te ödenen 1000 korunur; yeni taksitler kalan 500'ü böler
                  jsonb_build_array(jsonb_build_object('due_date', public.orbit_today() + 10, 'amount', 300),
                                    jsonb_build_object('due_date', public.orbit_today() + 40, 'amount', 200)))$$,
  'a manager edits a plan with its installments in one go');
-- 16 ⛔ arşivleyemez
select throws_ok($$update public.payment_plans set archived_at = now() where id = 'ced50001-0000-0000-0000-000000000000'$$,
  '42501', null, 'a manager cannot archive a plan');
-- 17 ⛔ başka şubenin taksiti değişmez
update public.installments set paid_at = now() where id = 'ced60002-0000-0000-0000-000000000000';
reset role;
select is((select paid_at from public.installments where id = 'ced60002-0000-0000-0000-000000000000'), null,
  'another branch''s installment does not change');

-- ---- Süresi geçmiş / geri alınmış ------------------------------------------
select pg_temp.olarak(5);
-- 18 ⛔
select is((select count(*)::int from public.payment_plans), 0, 'an expired duty opens nothing');
reset role;
select pg_temp.olarak(6);
-- 19 ⛔
select is((select count(*)::int from public.payment_plans), 0, 'a removed duty opens nothing');
reset role;

-- ---- Şifre kilidi ----------------------------------------------------------
update public.profiles set must_change_password = true where id = 'ced10002-0000-0000-0000-000000000000';
select pg_temp.olarak(2);
-- 20 ⛔
select is((select count(*)::int from public.payment_plans), 0, 'a locked password opens nothing');
reset role;

select * from finish();
rollback;
