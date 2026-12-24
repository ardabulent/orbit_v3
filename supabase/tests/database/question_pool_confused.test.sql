-- "Anlamadım" düğmesi (C3, 2026-12-24).
--
--   S1, S2 öğrenci · S3 soruyu görmemiş öğrenci · T öğretmen · Y2 başka
--   kurumun yöneticisi
--
-- 1      Soruyu çözen öğrenci "anlamadım" der; açıklama yok, bugün 0.
-- 2      İkinci basış ilk anı değiştirmez.
-- 3      Soruyu görmeyen öğrenci basamaz.
-- 4      Öğretmen basamaz (öğrencinin düğmesi).
-- 5      Kayıtlı açıklama döner; üreten öğrencinin bugünkü sayısı artar.
-- 6      Açıklamayı soruyu gören öğrenci okur, görmeyen okuyamaz.
-- 7      Açıklama tablosuna istemci yazamaz.
-- 8      Öğretmen listesi: en çok "anlamadım" denen soru üstte, sayıyla,
--        açıklamasıyla.
-- 9      Öğrenci listeyi göremez.
-- 10     Başka kurumun yöneticisi listeyi göremez.
-- 11     Arşivlenen soru listeden çıkar.
-- 12     Özellik kapalıysa basılamaz.
-- 13     Harcama kaydı yeni türü tanır.
-- 14     Yer tutucu açıklama işaretlenir (gerçek sağlayıcı üzerine yazar).

begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0f610000-0000-0000-0000-0000000f61' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'anlamadim-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values
  ('0f620000-0000-0000-0000-0000000f6201', 'Anlamadım Bir', 'anlamadim-bir', 7897),
  ('0f620000-0000-0000-0000-0000000f6202', 'Anlamadım İki', 'anlamadim-iki', 7898);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0f640000-0000-0000-0000-0000000f6401', '0f620000-0000-0000-0000-0000000f6201', null, '0f610000-0000-0000-0000-0000000f6101', 'student', 'active'),
  ('0f640000-0000-0000-0000-0000000f6402', '0f620000-0000-0000-0000-0000000f6201', null, '0f610000-0000-0000-0000-0000000f6102', 'student', 'active'),
  ('0f640000-0000-0000-0000-0000000f6403', '0f620000-0000-0000-0000-0000000f6201', null, '0f610000-0000-0000-0000-0000000f6103', 'student', 'active'),
  ('0f640000-0000-0000-0000-0000000f6404', '0f620000-0000-0000-0000-0000000f6201', null, '0f610000-0000-0000-0000-0000000f6104', 'teacher', 'active'),
  ('0f640000-0000-0000-0000-0000000f6405', '0f620000-0000-0000-0000-0000000f6202', null, '0f610000-0000-0000-0000-0000000f6105', 'admin', 'active');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('0f620000-0000-0000-0000-0000000f6201', 'ai_insights', true),
  ('0f620000-0000-0000-0000-0000000f6202', 'ai_insights', true);

insert into public.question_pool_items (id, organization_id, topic_code, step, content, model, verify_status)
values
  ('0f660000-0000-0000-0000-0000000f6601', '0f620000-0000-0000-0000-0000000f6201', 'TYT.MAT.08.02', 'ikiz',
   '{"basamak": "ikiz", "soru": "A1", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed'),
  ('0f660000-0000-0000-0000-0000000f6602', '0f620000-0000-0000-0000-0000000f6201', 'TYT.MAT.08.02', 'baglam',
   '{"basamak": "baglam", "soru": "A2", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed');
-- S1 ve S2 iki soruyu da gördü; S3 hiçbirini.
insert into public.question_pool_views (item_id, user_id)
values
  ('0f660000-0000-0000-0000-0000000f6601', '0f610000-0000-0000-0000-0000000f6101'),
  ('0f660000-0000-0000-0000-0000000f6601', '0f610000-0000-0000-0000-0000000f6102'),
  ('0f660000-0000-0000-0000-0000000f6602', '0f610000-0000-0000-0000-0000000f6101'),
  ('0f660000-0000-0000-0000-0000000f6602', '0f610000-0000-0000-0000-0000000f6102');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- 1
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select is(
  public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') - 'organization_id',
  '{"aciklama": null, "bugun": 0, "yer_tutucu": false}'::jsonb,
  'öğrenci "anlamadım" der; açıklama yok, bugün 0'
);

-- 2
select pg_temp.kok();
update public.question_pool_feedback set confused_at = '2026-01-01T00:00:00Z'
where user_id = '0f610000-0000-0000-0000-0000000f6101';
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601');
select is(
  (select confused_at from public.question_pool_feedback
   where user_id = '0f610000-0000-0000-0000-0000000f6101'),
  '2026-01-01T00:00:00Z'::timestamptz,
  'ikinci basış ilk anı değiştirmez'
);

-- 3
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6103');
select throws_ok(
  $$ select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') $$,
  'P0002', null,
  'soruyu görmeyen öğrenci basamaz'
);

-- 4
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6104');
select throws_ok(
  $$ select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') $$,
  '42501', null,
  'öğretmen basamaz'
);

-- 5: açıklamayı S1 üretti (sunucu fonksiyonu yerine elle)
select pg_temp.kok();
insert into public.question_pool_explanations (item_id, organization_id, content, model, created_by)
values ('0f660000-0000-0000-0000-0000000f6601', '0f620000-0000-0000-0000-0000000f6201',
        '{"adimlar": ["Bir", "İki"], "ipucu": "x"}', 'test', '0f610000-0000-0000-0000-0000000f6101');
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select is(
  public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') - 'organization_id',
  '{"aciklama": {"adimlar": ["Bir", "İki"], "ipucu": "x"}, "bugun": 1, "yer_tutucu": false}'::jsonb,
  'kayıtlı açıklama döner; üretenin bugünkü sayısı 1'
);

-- 6
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6102');
create temp table okuma as
select (select count(*)::int from public.question_pool_explanations) as gorenden;
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6103');
insert into okuma select count(*)::int from public.question_pool_explanations;
select pg_temp.kok();
select is(
  (select array_agg(gorenden) from okuma),
  array[1, 0],
  'açıklamayı soruyu gören okur, görmeyen okuyamaz'
);

-- 7
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6102');
select throws_ok(
  $$ insert into public.question_pool_explanations (item_id, organization_id, content, model)
     values ('0f660000-0000-0000-0000-0000000f6602', '0f620000-0000-0000-0000-0000000f6201', '{}', 'x') $$,
  '42501', null,
  'açıklama tablosuna istemci yazamaz'
);

-- 8: ikinci soruya iki öğrenci, birinciye bir öğrenci daha (S2)
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6102');
select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6602');
select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601');
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6602');
-- birinci: S1 + S2 = 2, ikinci: S2 + S1 = 2; birinciye eklenmiş açıklama var
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6104');
select results_eq(
  $$ select item_id::text, confused, topic, explanation is not null
     from public.confusing_questions('0f620000-0000-0000-0000-0000000f6201')
     order by item_id $$,
  $$ values ('0f660000-0000-0000-0000-0000000f6601', 2, 'Üslü denklemler', true),
            ('0f660000-0000-0000-0000-0000000f6602', 2, 'Üslü denklemler', false) $$,
  'öğretmen listesi: sayı, konu ve açıklama'
);

-- 9
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select throws_ok(
  $$ select * from public.confusing_questions('0f620000-0000-0000-0000-0000000f6201') $$,
  '42501', null,
  'öğrenci listeyi göremez'
);

-- 10
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6105');
select throws_ok(
  $$ select * from public.confusing_questions('0f620000-0000-0000-0000-0000000f6201') $$,
  '42501', null,
  'başka kurumun yöneticisi listeyi göremez'
);

-- 11
select pg_temp.kok();
update public.question_pool_items set status = 'archived' where id = '0f660000-0000-0000-0000-0000000f6602';
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6104');
select is(
  (select array_agg(item_id::text) from public.confusing_questions('0f620000-0000-0000-0000-0000000f6201')),
  array['0f660000-0000-0000-0000-0000000f6601'],
  'arşivlenen soru listeden çıkar'
);

-- 12
select pg_temp.kok();
update public.organization_features set enabled = false
where organization_id = '0f620000-0000-0000-0000-0000000f6201';
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select throws_ok(
  $$ select public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') $$,
  'P0002', null,
  'özellik kapalıyken basılamaz'
);

-- 13
select pg_temp.kok();
select lives_ok(
  $$ insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
     values ('0f620000-0000-0000-0000-0000000f6201', 'question_explain', 'test', 1, 1, 0) $$,
  'harcama kaydı question_explain türünü tanır'
);

-- 14
update public.organization_features set enabled = true
where organization_id = '0f620000-0000-0000-0000-0000000f6201';
update public.question_pool_explanations set model = 'yer-tutucu'
where item_id = '0f660000-0000-0000-0000-0000000f6601';
select pg_temp.olarak('0f610000-0000-0000-0000-0000000f6101');
select is(
  public.mark_question_confused('0f660000-0000-0000-0000-0000000f6601') -> 'yer_tutucu',
  'true'::jsonb,
  'yer tutucu açıklama işaretlenir'
);

select * from finish();
rollback;
