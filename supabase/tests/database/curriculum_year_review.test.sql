-- Yeni öğretim yılı: müfredat önerileri ve konusu değişen havuz soruları
-- (PR D, 2026-12-24).
--
--   Y yönetici · T öğretmen · Y2 başka kurumun yöneticisi
--   Deneme konuları: 99.01 kalktı → 99.02; 99.03 yerine gelen olmadan kalktı;
--   99.04 kapsamı değişecek.
--
-- 1      Yönetici dersin konularını alır: kalkanlar yok, kurum konusu kısa kodla.
-- 2      Öğretmen konuları alamaz.
-- 3      Özellik kapalıysa alınamaz.
-- 4      Sunucu önerileri yazar; listede olmayan kod atlanır.
-- 5      Yeni öneriler gelince eskiler "eskidi" olur.
-- 6      Öneriyi yalnız kurumun yöneticisi görür (RLS).
-- 7      İstemci öneri yazamaz.
-- 8      Başka kurumun yöneticisi karar veremez.
-- 9      Onay: yeni → kurum konusu, yok → kapsam dışı, degisti → sorular listeye.
-- 10     Karar verilmiş öneriye yeniden karar verilemez.
-- 11     Havuz listesi: taşındı, kalktı, değişti; hedef kodla.
-- 12     "Kalsın" yalnız kapsamı değişen soruya uyar.
-- 13     Taşı: soru yeni koda geçer, listeden çıkar.
-- 14     Kalsın ve arşivle: ikisi de listeden çıkar; arşivlenen soru arşivde.
-- 15     Öğretmen havuz listesini göremez.
-- 16     Kurum sorusu "kaynak: kurum" işaretini alır.
-- 17     Harcama kaydı yeni türü tanır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('d7a10000-0000-0000-0000-0000000d71' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'mufredat-yili-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;

insert into public.organizations (id, name, slug, code)
values
  ('d7a20000-0000-0000-0000-0000000d7201', 'Müfredat Yılı Bir', 'mufredat-yili-bir', 9601),
  ('d7a20000-0000-0000-0000-0000000d7202', 'Müfredat Yılı İki', 'mufredat-yili-iki', 9602);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('d7a40000-0000-0000-0000-0000000d7401', 'd7a20000-0000-0000-0000-0000000d7201', null, 'd7a10000-0000-0000-0000-0000000d7101', 'admin', 'active'),
  ('d7a40000-0000-0000-0000-0000000d7402', 'd7a20000-0000-0000-0000-0000000d7201', null, 'd7a10000-0000-0000-0000-0000000d7102', 'teacher', 'active'),
  ('d7a40000-0000-0000-0000-0000000d7403', 'd7a20000-0000-0000-0000-0000000d7202', null, 'd7a10000-0000-0000-0000-0000000d7103', 'admin', 'active');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('d7a20000-0000-0000-0000-0000000d7201', 'ai_insights', true),
  ('d7a20000-0000-0000-0000-0000000d7202', 'ai_insights', true);

insert into public.curriculum_topics (code, exam, subject, unit, topic, sort, added_year)
values
  ('TYT.MAT.99.02', 'TYT', 'Matematik', 'Deneme', 'Yeni ad', 9902, 2027),
  ('TYT.MAT.99.04', 'TYT', 'Matematik', 'Deneme', 'Değişen', 9904, 2026);
insert into public.curriculum_topics (code, exam, subject, unit, topic, sort, retired_year, replaced_by)
values
  ('TYT.MAT.99.01', 'TYT', 'Matematik', 'Deneme', 'Eski ad', 9901, 2027, 'TYT.MAT.99.02'),
  ('TYT.MAT.99.03', 'TYT', 'Matematik', 'Deneme', 'Kalkan', 9903, 2027, null);

insert into public.organization_custom_topics (id, organization_id, exam, subject, unit, topic)
values ('d7a50000-0000-0000-0000-0000000d7501', 'd7a20000-0000-0000-0000-0000000d7201',
        'TYT', 'Matematik', 'Kurum', 'Kurum konusu');

insert into public.question_pool_items (id, organization_id, topic_code, step, content, model, verify_status)
values
  ('d7a60000-0000-0000-0000-0000000d7601', 'd7a20000-0000-0000-0000-0000000d7201', 'TYT.MAT.99.01', 'ikiz',
   '{"basamak": "ikiz", "soru": "M1", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed'),
  ('d7a60000-0000-0000-0000-0000000d7602', 'd7a20000-0000-0000-0000-0000000d7201', 'TYT.MAT.99.03', 'ikiz',
   '{"basamak": "ikiz", "soru": "M2", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed'),
  ('d7a60000-0000-0000-0000-0000000d7603', 'd7a20000-0000-0000-0000-0000000d7201', 'TYT.MAT.99.04', 'ikiz',
   '{"basamak": "ikiz", "soru": "M3", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'kurum', 'passed'),
  ('d7a60000-0000-0000-0000-0000000d7604', 'd7a20000-0000-0000-0000-0000000d7201', 'TYT.MAT.99.04', 'baglam',
   '{"basamak": "baglam", "soru": "M4", "secenekler": ["1","2","3","4","5"], "dogru": "B", "cozum": "x"}', 'test', 'passed');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- 1
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
select is(
  (select jsonb_agg(satir ->> 'kod' order by satir ->> 'kod')
   from jsonb_array_elements(public.curriculum_review_topics(
          'd7a20000-0000-0000-0000-0000000d7201', 'TYT', 'matematik')) as satir
   where satir ->> 'kod' like 'TYT.MAT.99.%' or satir ->> 'kod' like 'K%'),
  '["K1", "TYT.MAT.99.02", "TYT.MAT.99.04"]'::jsonb,
  'yönetici dersin konularını alır: kalkanlar yok, kurum konusu kısa kodla'
);

-- 2
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7102');
select throws_ok(
  $$ select public.curriculum_review_topics('d7a20000-0000-0000-0000-0000000d7201', 'TYT', 'Matematik') $$,
  '42501', null, 'öğretmen konuları alamaz'
);

-- 3
select pg_temp.kok();
update public.organization_features set enabled = false
where organization_id = 'd7a20000-0000-0000-0000-0000000d7201';
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
select throws_ok(
  $$ select public.curriculum_review_topics('d7a20000-0000-0000-0000-0000000d7201', 'TYT', 'Matematik') $$,
  'PGRST', null, 'özellik kapalıysa alınamaz (P0002, 404)'
);
select pg_temp.kok();
update public.organization_features set enabled = true
where organization_id = 'd7a20000-0000-0000-0000-0000000d7201';

-- 4
select pg_temp.kok();
select public.internal_replace_curriculum_suggestions(
  'd7a20000-0000-0000-0000-0000000d7201', 'TYT', 'Matematik',
  '[{"tur": "yeni", "kod": null, "unite": "Deneme", "konu": "İlk sürüm", "gerekce": "a"}]', 'test');
select is(
  public.internal_replace_curriculum_suggestions(
    'd7a20000-0000-0000-0000-0000000d7201', 'TYT', 'Matematik',
    '[{"tur": "yeni", "kod": null, "unite": "Deneme", "konu": "Olasılık oyunları", "gerekce": "Programda yeni."},
      {"tur": "yok", "kod": "TYT.MAT.99.02", "gerekce": "Programda yok."},
      {"tur": "yok", "custom_id": "d7a50000-0000-0000-0000-0000000d7501", "gerekce": "Programda yok."},
      {"tur": "degisti", "kod": "TYT.MAT.99.04", "gerekce": "Kapsam genişledi."},
      {"tur": "yok", "kod": "TYT.MAT.99.03", "gerekce": "Kalkmış konu."},
      {"tur": "yok", "kod": "AYT.MAT.01.01", "gerekce": "Başka ders."}]',
    'test'),
  4,
  'sunucu önerileri yazar; listede olmayan kod atlanır'
);

-- 5
select is(
  (select array_agg(status order by status) from public.curriculum_suggestions
   where organization_id = 'd7a20000-0000-0000-0000-0000000d7201' and topic = 'İlk sürüm'),
  array['eskidi'],
  'yeni öneriler gelince eskiler "eskidi" olur'
);

-- 6
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
create temp table yonetici_gorur as
  select count(*)::int as adet from public.curriculum_suggestions where status = 'bekliyor';
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7102');
select is(
  array[(select adet from yonetici_gorur),
        (select count(*)::int from public.curriculum_suggestions)],
  array[4, 0],
  'öneriyi yalnız kurumun yöneticisi görür'
);

-- 7
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
select throws_ok(
  $$ insert into public.curriculum_suggestions (organization_id, exam, subject, kind, unit, topic, reason, model)
     values ('d7a20000-0000-0000-0000-0000000d7201', 'TYT', 'Matematik', 'yeni', 'a', 'b', 'c', 'x') $$,
  '42501', null, 'istemci öneri yazamaz'
);

-- 8
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7103');
select throws_ok(
  format($$ select public.decide_curriculum_suggestions(array[%L]::uuid[], 'approve') $$,
         (select id from public.curriculum_suggestions where kind = 'degisti' limit 1)),
  '42501', null, 'başka kurumun yöneticisi karar veremez'
);

-- 9
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
select public.decide_curriculum_suggestions(
  (select array_agg(id) from public.curriculum_suggestions where status = 'bekliyor'), 'approve');
select pg_temp.kok();
select is(
  array[
    (select count(*)::int from public.organization_custom_topics
     where organization_id = 'd7a20000-0000-0000-0000-0000000d7201'
       and topic = 'Olasılık oyunları' and archived_at is null),
    (select count(*)::int from public.organization_curriculum_settings
     where organization_id = 'd7a20000-0000-0000-0000-0000000d7201'
       and topic_code = 'TYT.MAT.99.02' and not in_scope),
    (select count(*)::int from public.organization_custom_topics
     where id = 'd7a50000-0000-0000-0000-0000000d7501' and archived_at is not null),
    (select count(*)::int from public.question_pool_items
     where topic_code = 'TYT.MAT.99.04' and review_requested_at is not null)
  ],
  array[1, 1, 1, 2],
  'onay: yeni → kurum konusu, yok → kapsam dışı / arşiv, degisti → sorular listeye'
);

-- 10
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7101');
select throws_ok(
  format($$ select public.decide_curriculum_suggestions(array[%L]::uuid[], 'reject') $$,
         (select id from public.curriculum_suggestions where kind = 'degisti' limit 1)),
  '22023', null, 'karar verilmiş öneriye yeniden karar verilemez'
);

-- 11
select is(
  (select jsonb_agg(jsonb_build_array(right(item_id::text, 2), reason, target_code) order by item_id)
   from public.pool_topic_review('d7a20000-0000-0000-0000-0000000d7201')),
  '[["01", "tasindi", "TYT.MAT.99.02"], ["02", "kalkti", null], ["03", "degisti", null], ["04", "degisti", null]]'::jsonb,
  'havuz listesi: taşındı, kalktı, değişti; hedef kodla'
);

-- 12
select throws_ok(
  $$ select public.resolve_pool_topic_review(array['d7a60000-0000-0000-0000-0000000d7602']::uuid[], 'keep') $$,
  '22023', null, '"kalsın" yalnız kapsamı değişen soruya uyar'
);

-- 13
select public.resolve_pool_topic_review(array['d7a60000-0000-0000-0000-0000000d7601']::uuid[], 'move');
select is(
  array[
    (select topic_code from public.question_pool_items where id = 'd7a60000-0000-0000-0000-0000000d7601'),
    (select count(*)::text from public.pool_topic_review('d7a20000-0000-0000-0000-0000000d7201')
     where item_id = 'd7a60000-0000-0000-0000-0000000d7601')
  ],
  array['TYT.MAT.99.02', '0'],
  'taşı: soru yeni koda geçer, listeden çıkar'
);

-- 14
select public.resolve_pool_topic_review(array['d7a60000-0000-0000-0000-0000000d7603']::uuid[], 'keep');
select public.resolve_pool_topic_review(
  array['d7a60000-0000-0000-0000-0000000d7602', 'd7a60000-0000-0000-0000-0000000d7604']::uuid[], 'archive');
select is(
  array[
    (select count(*)::int from public.pool_topic_review('d7a20000-0000-0000-0000-0000000d7201')),
    (select count(*)::int from public.question_pool_items
     where organization_id = 'd7a20000-0000-0000-0000-0000000d7201' and status = 'archived')
  ],
  array[0, 2],
  'kalsın ve arşivle: listeden çıkar; arşivlenenler arşivde'
);

-- 15
select pg_temp.olarak('d7a10000-0000-0000-0000-0000000d7102');
select throws_ok(
  $$ select * from public.pool_topic_review('d7a20000-0000-0000-0000-0000000d7201') $$,
  '42501', null, 'öğretmen havuz listesini göremez'
);

-- 16
select pg_temp.kok();
select is(
  (select content ->> 'kaynak' from public.question_pool_items where id = 'd7a60000-0000-0000-0000-0000000d7603'),
  'kurum',
  'kurum sorusu "kaynak: kurum" işaretini alır'
);

-- 17
select lives_ok(
  $$ insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
     values ('d7a20000-0000-0000-0000-0000000d7201', 'curriculum_review', 'test', 1, 1, 0) $$,
  'harcama kaydı yeni türü tanır'
);

select * from finish();
rollback;
