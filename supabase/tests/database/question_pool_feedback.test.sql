-- Soru havuzu geri bildirimi (C2, 2026-12-24).
--
--   S1, S2, S3 öğrenci · T öğretmen (Matematik branşı) · T2 öğretmen
--   (Kimya branşı) · Y yönetici · Y2 başka kurumun yöneticisi
--
-- 1      Soruyu gören öğrenci favoriye ekler; kendi satırını görür.
-- 2      Öğretmen soruyu görmeden de favoriye ekleyebilir.
-- 3      Soruyu görmeyen öğrenci favoriye ekleyemez.
-- 4      Başka kurumun yöneticisi favoriye ekleyemez.
-- 5      Zorluk yalnız kolay/uygun/zor.
-- 6      Öğretmen zorluk işaretleyemez (soruyu çözen öğrenci işaretler).
-- 7      Tek öğrencinin bildirimi soruyu gizlemez.
-- 8      Aynı öğrencinin ikinci bildirimi sayıyı artırmaz.
-- 9      İkinci farklı öğrenci bildirince soru gizlenir.
-- 10     Bildirim yöneticiye ve branşı uyan öğretmene gider, öbür
--        öğretmene ve öğrencilere gitmez; öğrenci adı yazmaz.
-- 11     Öğrenci başkasının geri bildirimini görmez; öğretmen hepsini görür.
-- 12     Geri bildirim tablosuna istemci yazamaz.
-- 13     Öğrenci bildirilen soruyu inceleyemez.
-- 14     Öğretmen yeniden yayına alır; eski bildirimler sayılmaz, yeni tek
--        bildirim tekrar gizlemez.
-- 15     Yönetici arşivler.
-- 16     Özellik kapalıysa geri bildirim yazılmaz.
-- 17     Şifresini değiştirmesi gereken kişi geri bildirim yazamaz.
-- 18     Bildirim türü yeni değeri tanır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0f410000-0000-0000-0000-0000000f41' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'geri-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;

insert into public.organizations (id, name, slug, code)
values
  ('0f420000-0000-0000-0000-0000000f4201', 'Geri Bir', 'geri-bir', 7893),
  ('0f420000-0000-0000-0000-0000000f4202', 'Geri İki', 'geri-iki', 7894);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0f440000-0000-0000-0000-0000000f4401', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4101', 'student', 'active'),
  ('0f440000-0000-0000-0000-0000000f4402', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4102', 'student', 'active'),
  ('0f440000-0000-0000-0000-0000000f4403', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4103', 'student', 'active'),
  ('0f440000-0000-0000-0000-0000000f4404', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4104', 'teacher', 'active'),
  ('0f440000-0000-0000-0000-0000000f4405', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4105', 'teacher', 'active'),
  ('0f440000-0000-0000-0000-0000000f4406', '0f420000-0000-0000-0000-0000000f4201', null, '0f410000-0000-0000-0000-0000000f4106', 'admin', 'active'),
  ('0f440000-0000-0000-0000-0000000f4407', '0f420000-0000-0000-0000-0000000f4202', null, '0f410000-0000-0000-0000-0000000f4107', 'admin', 'active');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('0f420000-0000-0000-0000-0000000f4201', 'ai_insights', true),
  ('0f420000-0000-0000-0000-0000000f4202', 'ai_insights', true);

insert into public.subjects (id, organization_id, name)
values
  ('0f450000-0000-0000-0000-0000000f4501', '0f420000-0000-0000-0000-0000000f4201', 'Matematik'),
  ('0f450000-0000-0000-0000-0000000f4502', '0f420000-0000-0000-0000-0000000f4201', 'Kimya');
insert into public.teacher_subjects (organization_id, membership_id, subject_id)
values
  ('0f420000-0000-0000-0000-0000000f4201', '0f440000-0000-0000-0000-0000000f4404', '0f450000-0000-0000-0000-0000000f4501'),
  ('0f420000-0000-0000-0000-0000000f4201', '0f440000-0000-0000-0000-0000000f4405', '0f450000-0000-0000-0000-0000000f4502');

-- Havuz soruları (TYT.MAT.08.02: Matematik / Üslü denklemler)
insert into public.question_pool_items (id, organization_id, topic_code, step, content, model, verify_status)
values
  ('0f460000-0000-0000-0000-0000000f4601', '0f420000-0000-0000-0000-0000000f4201', 'TYT.MAT.08.02', 'ikiz',
   '{"basamak": "ikiz", "soru": "G1", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed'),
  ('0f460000-0000-0000-0000-0000000f4602', '0f420000-0000-0000-0000-0000000f4201', 'TYT.MAT.08.02', 'baglam',
   '{"basamak": "baglam", "soru": "G2", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed');
-- S1, S2, S3 birinci soruyu gördü; S1 ikinciyi de.
insert into public.question_pool_views (item_id, user_id)
values
  ('0f460000-0000-0000-0000-0000000f4601', '0f410000-0000-0000-0000-0000000f4101'),
  ('0f460000-0000-0000-0000-0000000f4601', '0f410000-0000-0000-0000-0000000f4102'),
  ('0f460000-0000-0000-0000-0000000f4601', '0f410000-0000-0000-0000-0000000f4103'),
  ('0f460000-0000-0000-0000-0000000f4602', '0f410000-0000-0000-0000-0000000f4101');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- 1
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select public.set_question_favorite('0f460000-0000-0000-0000-0000000f4601', true);
select is(
  (select favorite from public.question_pool_feedback where item_id = '0f460000-0000-0000-0000-0000000f4601'),
  true,
  'soruyu gören öğrenci favoriye ekler ve kendi satırını görür'
);

-- 2
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4104');
select ok(
  public.set_question_favorite('0f460000-0000-0000-0000-0000000f4602', true),
  'öğretmen soruyu görmeden de favoriye ekler'
);

-- 3
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4102');
select throws_ok(
  $$ select public.set_question_favorite('0f460000-0000-0000-0000-0000000f4602', true) $$,
  'P0002', null,
  'soruyu görmeyen öğrenci favoriye ekleyemez'
);

-- 4
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4107');
select throws_ok(
  $$ select public.set_question_favorite('0f460000-0000-0000-0000-0000000f4601', true) $$,
  'P0002', null,
  'başka kurumun yöneticisi favoriye ekleyemez'
);

-- 5
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select throws_ok(
  $$ select public.set_question_difficulty('0f460000-0000-0000-0000-0000000f4601', 'çok zor') $$,
  '22023', null,
  'zorluk yalnız kolay/uygun/zor'
);

-- 6
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4104');
select throws_ok(
  $$ select public.set_question_difficulty('0f460000-0000-0000-0000-0000000f4601', 'zor') $$,
  '42501', null,
  'öğretmen zorluk işaretleyemez'
);

-- 7
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select public.set_question_difficulty('0f460000-0000-0000-0000-0000000f4601', 'zor');
select is(
  public.report_question('0f460000-0000-0000-0000-0000000f4601', 'Cevap anahtarı yanlış'),
  false,
  'tek öğrencinin bildirimi soruyu gizlemez'
);

-- 8
select is(
  public.report_question('0f460000-0000-0000-0000-0000000f4601', 'Yine yanlış'),
  false,
  'aynı öğrencinin ikinci bildirimi sayıyı artırmaz'
);

-- 9
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4102');
select is(
  public.report_question('0f460000-0000-0000-0000-0000000f4601', null),
  true,
  'ikinci farklı öğrenci bildirince soru gizlenir'
);

-- 10
select pg_temp.kok();
select is(
  (select array_agg(user_id::text order by user_id)
   from public.notifications
   where kind = 'pool_report' and entity_id = '0f460000-0000-0000-0000-0000000f4601'
     and position('S1' in coalesce(body, '') || title) = 0),
  array['0f410000-0000-0000-0000-0000000f4104', '0f410000-0000-0000-0000-0000000f4106'],
  'bildirim yöneticiye ve branşı uyan öğretmene gider'
);

-- 11
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4102');
select is(
  (select count(*)::int from public.question_pool_feedback),
  1,
  'öğrenci yalnız kendi geri bildirimini görür'
);
-- 11'in ikinci yarısı 15'te: öğretmen kurumun üç satırını da görür.
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4105');
create temp table ogretmen_gorur as select count(*)::int as n from public.question_pool_feedback;

-- 12
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select throws_ok(
  $$ update public.question_pool_feedback set favorite = false $$,
  '42501', null,
  'geri bildirim tablosuna istemci yazamaz'
);

-- 13
select throws_ok(
  $$ select public.review_reported_question('0f460000-0000-0000-0000-0000000f4601', 'restore') $$,
  '42501', null,
  'öğrenci bildirilen soruyu inceleyemez'
);

-- 14
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4104');
select public.review_reported_question('0f460000-0000-0000-0000-0000000f4601', 'restore');
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4103');
create temp table ucuncu as
select public.report_question('0f460000-0000-0000-0000-0000000f4601', null) as gizlendi;
select is(
  array[
    (select gizlendi::text from ucuncu),
    (select status from public.question_pool_items where id = '0f460000-0000-0000-0000-0000000f4601')
  ],
  array['false', 'active'],
  'yeniden yayına alınan soru eski bildirimlerle tekrar gizlenmez'
);

-- 15
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4106');
select public.review_reported_question('0f460000-0000-0000-0000-0000000f4601', 'archive');
select pg_temp.kok();
select is(
  (select array[status, (select n::text from ogretmen_gorur)]
   from public.question_pool_items where id = '0f460000-0000-0000-0000-0000000f4601'),
  array['archived', '3'],
  'yönetici arşivler; öğretmen kurumun bütün geri bildirimini görür'
);

-- 16
update public.organization_features set enabled = false
where organization_id = '0f420000-0000-0000-0000-0000000f4201';
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select throws_ok(
  $$ select public.set_question_favorite('0f460000-0000-0000-0000-0000000f4602', false) $$,
  'P0002', null,
  'özellik kapalıysa geri bildirim yazılmaz'
);

-- 17
select pg_temp.kok();
update public.organization_features set enabled = true
where organization_id = '0f420000-0000-0000-0000-0000000f4201';
update public.profiles set must_change_password = true
where id = '0f410000-0000-0000-0000-0000000f4101';
select pg_temp.olarak('0f410000-0000-0000-0000-0000000f4101');
select throws_ok(
  $$ select public.set_question_favorite('0f460000-0000-0000-0000-0000000f4602', false) $$,
  '42501', null,
  'şifresini değiştirmesi gereken kişi geri bildirim yazamaz'
);

-- 18
select pg_temp.kok();
select lives_ok(
  $$ insert into public.notifications (organization_id, user_id, kind, title)
     values ('0f420000-0000-0000-0000-0000000f4201', '0f410000-0000-0000-0000-0000000f4106', 'pool_report', 'deneme') $$,
  'bildirim türü yeni değeri tanır'
);

select * from finish();
rollback;
