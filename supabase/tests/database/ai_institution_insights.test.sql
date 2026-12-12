-- Yapay zekâ kurum analizi (6.6 / YZ2, 2026-12-13).
--
--   Y yönetici · T öğretmen (aynı kurum) · Y2 başka kurumun yöneticisi
--   S1, S2 öğrenci (12-A)
--
-- 1      Özellik kapalıyken yönetici analizi görmez.
-- 2–4    Özellik açıkken yönetici görür; öğretmen ve başka kurumun yöneticisi görmez.
-- 5      Analizi istemci yazamaz (yalnız sunucu fonksiyonu).
-- 6–7    Kurum sayılarını öğretmen ve başka kurumun yöneticisi isteyemez.
-- 8–13   Kurum sayıları: sınıf adı ve öğrenci sayısı, devam yüzdesi, deneme
--        ortalaması ve katılım, başka kurumun denemesi sayılmaz, dikkat sayısı.
-- 14     Sayılarda öğrenci adı ve kimliği yok.
-- 15     Harcama kaydı kurum analizini tanır.
-- 16     Kurum analizleri kurum içeriğidir.
-- 17     Şifresi kilitli yönetici kurum sayılarını isteyemez.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0e210000-0000-0000-0000-0000000e21' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'yz-kurum-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;

insert into public.organizations (id, name, slug, code)
values
  ('0e220000-0000-0000-0000-0000000e2201', 'YZ Kurum', 'yz-kurum', 7881),
  ('0e220000-0000-0000-0000-0000000e2202', 'YZ Diğer', 'yz-diger', 7882);
insert into public.branches (id, organization_id, name, is_default)
values
  ('0e230000-0000-0000-0000-0000000e2301', '0e220000-0000-0000-0000-0000000e2201', 'Merkez', true),
  ('0e230000-0000-0000-0000-0000000e2302', '0e220000-0000-0000-0000-0000000e2202', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0e240000-0000-0000-0000-0000000e2401', '0e220000-0000-0000-0000-0000000e2201', null, '0e210000-0000-0000-0000-0000000e2101', 'admin', 'active'),
  ('0e240000-0000-0000-0000-0000000e2402', '0e220000-0000-0000-0000-0000000e2201', null, '0e210000-0000-0000-0000-0000000e2102', 'teacher', 'active'),
  ('0e240000-0000-0000-0000-0000000e2403', '0e220000-0000-0000-0000-0000000e2202', null, '0e210000-0000-0000-0000-0000000e2103', 'admin', 'active');

insert into public.classes (id, organization_id, branch_id, name)
values
  ('0e260000-0000-0000-0000-0000000e2601', '0e220000-0000-0000-0000-0000000e2201', '0e230000-0000-0000-0000-0000000e2301', '12-A'),
  ('0e260000-0000-0000-0000-0000000e2602', '0e220000-0000-0000-0000-0000000e2202', '0e230000-0000-0000-0000-0000000e2302', 'Diğer 12');

insert into public.students (id, organization_id, branch_id, full_name, student_number)
values
  ('0e270000-0000-0000-0000-0000000e2701', '0e220000-0000-0000-0000-0000000e2201', '0e230000-0000-0000-0000-0000000e2301', 'Zeynep Adsızoğlu', '901'),
  ('0e270000-0000-0000-0000-0000000e2702', '0e220000-0000-0000-0000-0000000e2201', '0e230000-0000-0000-0000-0000000e2301', 'Kerem Gizlioğlu', '902'),
  ('0e270000-0000-0000-0000-0000000e2703', '0e220000-0000-0000-0000-0000000e2202', '0e230000-0000-0000-0000-0000000e2302', 'Başka Öğrenci', '903');
insert into public.class_enrollments (organization_id, class_id, student_id)
values
  ('0e220000-0000-0000-0000-0000000e2201', '0e260000-0000-0000-0000-0000000e2601', '0e270000-0000-0000-0000-0000000e2701'),
  ('0e220000-0000-0000-0000-0000000e2201', '0e260000-0000-0000-0000-0000000e2601', '0e270000-0000-0000-0000-0000000e2702'),
  ('0e220000-0000-0000-0000-0000000e2202', '0e260000-0000-0000-0000-0000000e2602', '0e270000-0000-0000-0000-0000000e2703');

-- Devam: iki ders, üç kayıt (2 geldi, 1 gelmedi) → %67.
insert into public.attendance_sessions (id, organization_id, class_id, session_date)
values
  ('0e280000-0000-0000-0000-0000000e2801', '0e220000-0000-0000-0000-0000000e2201', '0e260000-0000-0000-0000-0000000e2601', public.orbit_today()),
  ('0e280000-0000-0000-0000-0000000e2802', '0e220000-0000-0000-0000-0000000e2201', '0e260000-0000-0000-0000-0000000e2601', public.orbit_today() - 1);
insert into public.attendance_records (organization_id, session_id, student_id, status)
values
  ('0e220000-0000-0000-0000-0000000e2201', '0e280000-0000-0000-0000-0000000e2801', '0e270000-0000-0000-0000-0000000e2701', 'present'),
  ('0e220000-0000-0000-0000-0000000e2201', '0e280000-0000-0000-0000-0000000e2801', '0e270000-0000-0000-0000-0000000e2702', 'absent'),
  ('0e220000-0000-0000-0000-0000000e2201', '0e280000-0000-0000-0000-0000000e2802', '0e270000-0000-0000-0000-0000000e2701', 'present');

-- Deneme: 40 ve 50 net → 45. Başka kurumun denemesi sayılmamalı.
insert into public.exams (id, organization_id, class_id, name, exam_date, net_penalty)
values
  ('0e290000-0000-0000-0000-0000000e2901', '0e220000-0000-0000-0000-0000000e2201', '0e260000-0000-0000-0000-0000000e2601', 'TYT 1', public.orbit_today() - 3, 0.25),
  ('0e290000-0000-0000-0000-0000000e2902', '0e220000-0000-0000-0000-0000000e2202', '0e260000-0000-0000-0000-0000000e2602', 'Diğer TYT', public.orbit_today() - 3, 0.25);
insert into public.exam_sections (id, organization_id, exam_id, name, question_count)
values
  ('0e2a0000-0000-0000-0000-0000000e2a01', '0e220000-0000-0000-0000-0000000e2201', '0e290000-0000-0000-0000-0000000e2901', 'Türkçe', 80),
  ('0e2a0000-0000-0000-0000-0000000e2a02', '0e220000-0000-0000-0000-0000000e2202', '0e290000-0000-0000-0000-0000000e2902', 'Türkçe', 120);
insert into public.exam_section_results (organization_id, exam_id, section_id, student_id, correct, wrong)
values
  ('0e220000-0000-0000-0000-0000000e2201', '0e290000-0000-0000-0000-0000000e2901', '0e2a0000-0000-0000-0000-0000000e2a01', '0e270000-0000-0000-0000-0000000e2701', 40, 0),
  ('0e220000-0000-0000-0000-0000000e2201', '0e290000-0000-0000-0000-0000000e2901', '0e2a0000-0000-0000-0000-0000000e2a01', '0e270000-0000-0000-0000-0000000e2702', 50, 0),
  ('0e220000-0000-0000-0000-0000000e2202', '0e290000-0000-0000-0000-0000000e2902', '0e2a0000-0000-0000-0000-0000000e2a02', '0e270000-0000-0000-0000-0000000e2703', 90, 0);

-- Sunucu fonksiyonunun yazdığı analiz (testte doğrudan).
insert into public.ai_institution_insights (organization_id, content, model)
values ('0e220000-0000-0000-0000-0000000e2201',
        '{"ozet": "x", "gucluYanlar": [], "oncelikler": [], "oneriler": ["y"]}', 'yer-tutucu');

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
  select count(*) into adet from public.ai_institution_insights;
  reset role;
  return adet;
end;
$$;

create function pg_temp.sayilar(kisi uuid) returns jsonb language plpgsql as $$
declare
  sonuc jsonb;
begin
  perform pg_temp.olarak(kisi);
  sonuc := public.ai_institution_facts('0e220000-0000-0000-0000-0000000e2201');
  reset role;
  return sonuc;
end;
$$;

-- 1
select is(pg_temp.gorur('0e210000-0000-0000-0000-0000000e2101'), 0::bigint,
  'özellik kapalıyken yönetici analizi görmez');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('0e220000-0000-0000-0000-0000000e2201', 'ai_insights', true),
  ('0e220000-0000-0000-0000-0000000e2202', 'ai_insights', true);

-- 2–4
select is(pg_temp.gorur('0e210000-0000-0000-0000-0000000e2101'), 1::bigint, 'yönetici görür');
select is(pg_temp.gorur('0e210000-0000-0000-0000-0000000e2102'), 0::bigint, 'öğretmen görmez');
select is(pg_temp.gorur('0e210000-0000-0000-0000-0000000e2103'), 0::bigint, 'başka kurumun yöneticisi görmez');

-- 5
select pg_temp.olarak('0e210000-0000-0000-0000-0000000e2101');
select throws_ok(
  $$insert into public.ai_institution_insights (organization_id, content, model)
    values ('0e220000-0000-0000-0000-0000000e2201', '{}', 'x')$$,
  '42501', null, 'istemci analiz yazamaz');
reset role;

-- 6–7
select throws_ok(
  $$select pg_temp.sayilar('0e210000-0000-0000-0000-0000000e2102')$$,
  '42501', null, 'öğretmen kurum sayılarını isteyemez');
reset role;
select throws_ok(
  $$select pg_temp.sayilar('0e210000-0000-0000-0000-0000000e2103')$$,
  '42501', null, 'başka kurumun yöneticisi isteyemez');
reset role;

-- 8–13
create temp table sayi as
select pg_temp.sayilar('0e210000-0000-0000-0000-0000000e2101') as v;

select is((select v -> 'siniflar' -> 0 ->> 'ad' from sayi), '12-A', 'sınıf adı gider');
select is((select (v -> 'siniflar' -> 0 ->> 'ogrenci')::int from sayi), 2, 'sınıfın öğrenci sayısı');
select is((select (v -> 'siniflar' -> 0 ->> 'devamYuzde')::numeric from sayi), 67::numeric,
  'devam yüzdesi (2 geldi / 3 kayıt)');
select is((select (v -> 'denemeler' -> 0 ->> 'ortalamaNet')::numeric from sayi), 45.0::numeric,
  'deneme ortalaması');
select is((select jsonb_array_length(v -> 'denemeler') from sayi), 1,
  'başka kurumun denemesi sayılmaz');
select is((select (v -> 'dikkat' ->> 'ogrenci')::int from sayi), 2, 'dikkat yalnız sayı taşır');

-- 14
select ok(
  (select v::text not like '%Zeynep%' and v::text not like '%Kerem%'
          and v::text not like '%0e270000%' and v::text not like '%901%'
   from sayi),
  'sayılarda öğrenci adı, numarası ve kimliği yok');

-- 15
select lives_ok(
  $$insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
    values ('0e220000-0000-0000-0000-0000000e2201', 'institution_insight', 'claude-haiku-5-5', 1, 1, 1)$$,
  'harcama kaydı kurum analizini tanır');

-- 16
select ok('ai_institution_insights' in (select * from public.internal_organization_content_tables()),
  'kurum analizleri kurum içeriğidir');

-- 17
update public.profiles set must_change_password = true
where id = '0e210000-0000-0000-0000-0000000e2101';
select throws_ok(
  $$select pg_temp.sayilar('0e210000-0000-0000-0000-0000000e2101')$$,
  '42501', null, 'şifresi kilitli yönetici kurum sayılarını isteyemez');

select * from finish();
rollback;
