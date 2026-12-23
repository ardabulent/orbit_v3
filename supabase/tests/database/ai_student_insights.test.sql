-- Yapay zekâ öğrenci analizi (6.6 / YZ1, 2026-12-12).
--
--   T1 12-A öğretmeni · T2 12-B öğretmeni · S1 öğrenci · S3 sınıf arkadaşı
--   V1 S1'in velisi · Y yönetici
--
-- 1      Özellik kurumda kapalıyken kimse analizi görmez.
-- 2–6    Özellik açıkken T1, S1, V1 ve Y görür; S3 ve T2 görmez.
-- 7      Analizi istemci yazamaz (yalnız sunucu fonksiyonu).
-- 8–9    T2 ve S1 gizleyemez.
-- 10–13  T1 gizler: S1 ve V1 görmez, T1 ve Y görmeye devam eder.
-- 14     T1 geri açar: S1 yeniden görür.
-- 15–18  Bütçe: varsayılan 10 $, bu ayın harcaması düşer, geçen ay düşmez,
--        kurum tavanı uygulanır.
-- 19–20  Bütçe fonksiyonu yalnız service_role'ün; istemci çağıramaz.
-- 21–22  Tavan yapısaldır (içerik sayımına girmez), analiz içeriktir.

begin;

create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('e8100000-0000-0000-0000-0000000e81' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'yz-analiz-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;

insert into public.organizations (id, name, slug, code)
values ('e8200000-0000-0000-0000-0000000e8201', 'YZ Analiz', 'yz-analiz', 7996);
insert into public.branches (id, organization_id, name, is_default)
values ('e8300000-0000-0000-0000-0000000e8301', 'e8200000-0000-0000-0000-0000000e8201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('e8400000-0000-0000-0000-0000000e8401', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8101', 'teacher', 'active'),
  ('e8400000-0000-0000-0000-0000000e8402', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8102', 'teacher', 'active'),
  ('e8400000-0000-0000-0000-0000000e8403', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8103', 'student', 'active'),
  ('e8400000-0000-0000-0000-0000000e8404', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8104', 'student', 'active'),
  ('e8400000-0000-0000-0000-0000000e8405', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8105', 'parent', 'active'),
  ('e8400000-0000-0000-0000-0000000e8406', 'e8200000-0000-0000-0000-0000000e8201', null, 'e8100000-0000-0000-0000-0000000e8106', 'admin', 'active');

insert into public.subjects (id, organization_id, name)
values ('e8500000-0000-0000-0000-0000000e8501', 'e8200000-0000-0000-0000-0000000e8201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('e8600000-0000-0000-0000-0000000e8601', 'e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8301', '12-A'),
  ('e8600000-0000-0000-0000-0000000e8602', 'e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8301', '12-B');

insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values
  ('e8200000-0000-0000-0000-0000000e8201', 'e8600000-0000-0000-0000-0000000e8601', 'e8400000-0000-0000-0000-0000000e8401', 'e8500000-0000-0000-0000-0000000e8501'),
  ('e8200000-0000-0000-0000-0000000e8201', 'e8600000-0000-0000-0000-0000000e8602', 'e8400000-0000-0000-0000-0000000e8402', 'e8500000-0000-0000-0000-0000000e8501');

insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('e8700000-0000-0000-0000-0000000e8701', 'e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8301', 'e8100000-0000-0000-0000-0000000e8103', 'S1', '801'),
  ('e8700000-0000-0000-0000-0000000e8703', 'e8200000-0000-0000-0000-0000000e8201', 'e8300000-0000-0000-0000-0000000e8301', 'e8100000-0000-0000-0000-0000000e8104', 'S3', '803');
insert into public.class_enrollments (organization_id, class_id, student_id)
values
  ('e8200000-0000-0000-0000-0000000e8201', 'e8600000-0000-0000-0000-0000000e8601', 'e8700000-0000-0000-0000-0000000e8701'),
  ('e8200000-0000-0000-0000-0000000e8201', 'e8600000-0000-0000-0000-0000000e8601', 'e8700000-0000-0000-0000-0000000e8703');

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('e8800000-0000-0000-0000-0000000e8801', 'e8200000-0000-0000-0000-0000000e8201', 'Veli', 'e8100000-0000-0000-0000-0000000e8105');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('e8200000-0000-0000-0000-0000000e8201', 'e8700000-0000-0000-0000-0000000e8701', 'e8800000-0000-0000-0000-0000000e8801');

-- Sunucu fonksiyonunun yazdığı analiz (testte doğrudan).
insert into public.ai_student_insights (id, organization_id, student_id, content, model)
values ('e8900000-0000-0000-0000-0000000e8901', 'e8200000-0000-0000-0000-0000000e8201',
        'e8700000-0000-0000-0000-0000000e8701',
        '{"ozet": "x", "gucluYanlar": [], "calisilacaklar": [], "haftalikPlan": ["y"]}', 'yer-tutucu');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.gorur(kisi uuid) returns bigint language plpgsql as $$
declare
  adet bigint;
begin
  perform pg_temp.olarak(kisi);
  select count(*) into adet from public.ai_student_insights
  where student_id = 'e8700000-0000-0000-0000-0000000e8701';
  reset role;
  return adet;
end;
$$;

-- 1
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8103'), 0::bigint,
  'özellik kapalıyken öğrenci analizi görmez');

insert into public.organization_features (organization_id, feature_key, enabled)
values ('e8200000-0000-0000-0000-0000000e8201', 'ai_insights', true);

-- 2–6
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8101'), 1::bigint, 'sınıfın öğretmeni görür');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8103'), 1::bigint, 'öğrenci kendisininkini görür');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8105'), 1::bigint, 'veli çocuğununkini görür');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8104'), 0::bigint, 'sınıf arkadaşı görmez');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8102'), 0::bigint, 'başka sınıfın öğretmeni görmez');

-- 7
select pg_temp.olarak('e8100000-0000-0000-0000-0000000e8101');
select throws_ok(
  $$insert into public.ai_student_insights (organization_id, student_id, content, model)
    values ('e8200000-0000-0000-0000-0000000e8201', 'e8700000-0000-0000-0000-0000000e8701', '{}', 'x')$$,
  '42501', null, 'istemci analiz yazamaz');

-- 8–9
select pg_temp.olarak('e8100000-0000-0000-0000-0000000e8102');
select throws_ok(
  $$select public.set_student_ai_insight_hidden('e8900000-0000-0000-0000-0000000e8901', true)$$,
  '42501', null, 'başka sınıfın öğretmeni gizleyemez');
select pg_temp.olarak('e8100000-0000-0000-0000-0000000e8103');
select throws_ok(
  $$select public.set_student_ai_insight_hidden('e8900000-0000-0000-0000-0000000e8901', true)$$,
  '42501', null, 'öğrenci gizleyemez');

-- 10–13
select pg_temp.olarak('e8100000-0000-0000-0000-0000000e8101');
select public.set_student_ai_insight_hidden('e8900000-0000-0000-0000-0000000e8901', true);
reset role;
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8103'), 0::bigint, 'gizlenince öğrenci görmez');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8105'), 0::bigint, 'gizlenince veli görmez');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8101'), 1::bigint, 'gizleyen öğretmen görmeye devam eder');
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8106'), 1::bigint, 'yönetici gizleneni görür');

-- 14
select pg_temp.olarak('e8100000-0000-0000-0000-0000000e8101');
select public.set_student_ai_insight_hidden('e8900000-0000-0000-0000-0000000e8901', false);
reset role;
select is(pg_temp.gorur('e8100000-0000-0000-0000-0000000e8103'), 1::bigint, 'geri açılınca öğrenci yeniden görür');

-- 15–18
select is(public.internal_ai_budget_left('e8200000-0000-0000-0000-0000000e8201'), 10000000::bigint,
  'tavan satırı yokken bütçe 10 $');
insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
values ('e8200000-0000-0000-0000-0000000e8201', 'student_insight', 'claude-haiku-5-5', 1, 1, 2500000);
select is(public.internal_ai_budget_left('e8200000-0000-0000-0000-0000000e8201'), 7500000::bigint,
  'bu ayın harcaması düşer');
insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd, created_at)
values ('e8200000-0000-0000-0000-0000000e8201', 'student_insight', 'claude-haiku-5-5', 1, 1, 9000000, now() - interval '40 days');
select is(public.internal_ai_budget_left('e8200000-0000-0000-0000-0000000e8201'), 7500000::bigint,
  'geçen ayın harcaması düşmez');
insert into public.organization_ai_budgets (organization_id, monthly_cap_micro_usd)
values ('e8200000-0000-0000-0000-0000000e8201', 3000000);
select is(public.internal_ai_budget_left('e8200000-0000-0000-0000-0000000e8201'), 500000::bigint,
  'kurumun kendi tavanı uygulanır');

-- 19–20
select ok(has_function_privilege('service_role', 'public.internal_ai_budget_left(uuid)', 'execute'),
  'sunucu fonksiyonu bütçeyi sorabilir');
select ok(not has_function_privilege('authenticated', 'public.internal_ai_budget_left(uuid)', 'execute'),
  'istemci bütçe fonksiyonunu çağıramaz');

-- 21–22
select ok(not ('organization_ai_budgets' in (select * from public.internal_organization_content_tables())),
  'tavan yapısaldır, içerik sayılmaz');
select ok('ai_student_insights' in (select * from public.internal_organization_content_tables()),
  'analizler kurum içeriğidir');

select * from finish();
rollback;
