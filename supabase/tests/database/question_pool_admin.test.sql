-- Yöneticinin Soru Havuzu sekmesi (2026-12-24).
--
--   Y yönetici · T öğretmen · S öğrenci · Y2 başka kurumun yöneticisi
--
-- 1      Önizleme (dry_run) doğru satırı sayar, yazmaz.
-- 2      Konu kodu ve konu adı çözülür; bulunamayan konu satır hatası.
-- 3      Eksik seçenek, aynı seçenek, yanlış cevap harfi satır hatası.
-- 4      Dosyada iki kez geçen soru hata.
-- 5      Hata varken yazma çağrısı hiçbir satır yazmaz.
-- 6      Hatasız dosya yazılır: onay bekler, model 'kurum', ekleyen kayıtlı,
--        seviye basamağa çevrilir.
-- 7      Havuzda zaten olan soru hata.
-- 8      Onay bekleyen soru öğrenciye dağıtılmaz.
-- 9      Öğretmen toplu ekleyemez.
-- 10     Başka kurumun yöneticisi ekleyemez.
-- 11     Yönetici onaylar; soru dağıtıma girer.
-- 12     Öğretmen onaylayamaz.
-- 13     İki kurumun sorusu tek çağrıda yönetilemez.
-- 14     Arşivleme ve yayına alma; açık bildirim incelendi sayılır.
-- 15     200'den fazla satır reddedilir.

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0f510000-0000-0000-0000-0000000f51' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'yhavuz-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;

insert into public.organizations (id, name, slug, code)
values
  ('0f520000-0000-0000-0000-0000000f5201', 'Yhavuz Bir', 'yhavuz-bir', 7895),
  ('0f520000-0000-0000-0000-0000000f5202', 'Yhavuz İki', 'yhavuz-iki', 7896);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0f540000-0000-0000-0000-0000000f5401', '0f520000-0000-0000-0000-0000000f5201', null, '0f510000-0000-0000-0000-0000000f5101', 'admin', 'active'),
  ('0f540000-0000-0000-0000-0000000f5402', '0f520000-0000-0000-0000-0000000f5201', null, '0f510000-0000-0000-0000-0000000f5102', 'teacher', 'active'),
  ('0f540000-0000-0000-0000-0000000f5403', '0f520000-0000-0000-0000-0000000f5201', null, '0f510000-0000-0000-0000-0000000f5103', 'student', 'active'),
  ('0f540000-0000-0000-0000-0000000f5404', '0f520000-0000-0000-0000-0000000f5202', null, '0f510000-0000-0000-0000-0000000f5104', 'admin', 'active');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('0f520000-0000-0000-0000-0000000f5201', 'ai_insights', true),
  ('0f520000-0000-0000-0000-0000000f5202', 'ai_insights', true);

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- Bir satır üretir.
create function pg_temp.satir(no int, konu text, soru text, secenekler jsonb, dogru text, seviye text default 'orta')
returns jsonb language sql as $$
  select jsonb_build_object('satir', no, 'konu', konu, 'seviye', seviye, 'soru', soru,
                            'secenekler', secenekler, 'dogru', dogru, 'cozum', 'Kısa çözüm.')
$$;

create temp table iyi as
select jsonb_build_array(
  pg_temp.satir(2, 'TYT.MAT.08.02', 'Kurum sorusu bir: 2^x = 4 ise x?', '["1","2","3","4","5"]', 'b', 'Kolay'),
  pg_temp.satir(3, 'Üslü denklemler', 'Kurum sorusu iki: 3^x = 27 ise x?', '["1","2","3","4","5"]', 'C', 'zor')
) as satirlar;
grant select on iyi to authenticated;

-- 1
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select is(
  public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', (select satirlar from iyi), true),
  '{"eklenebilir": 2, "hatalar": [], "eklenen": 0}'::jsonb,
  'önizleme doğru satırları sayar, yazmaz'
);

-- 2–4
create temp table kotu as
select public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', jsonb_build_array(
  pg_temp.satir(2, 'Olmayan konu', 'Soru metni burada uzun', '["1","2","3","4","5"]', 'A'),
  pg_temp.satir(3, 'TYT.MAT.08.02', 'Soru metni burada uzun', '["1","2","3","4"]', 'A'),
  pg_temp.satir(4, 'TYT.MAT.08.02', 'Başka bir soru metni', '["1","1","3","4","5"]', 'A'),
  pg_temp.satir(5, 'TYT.MAT.08.02', 'Üçüncü bir soru metni', '["1","2","3","4","5"]', 'F'),
  pg_temp.satir(6, 'TYT.MAT.08.02', 'Dördüncü soru metni', '["1","2","3","4","5"]', 'A'),
  pg_temp.satir(7, 'TYT.MAT.08.02', 'Dördüncü soru metni', '["1","2","3","4","5"]', 'A')
), false) as sonuc;
select is(
  (select array_agg((hata ->> 'satir')::int order by (hata ->> 'satir')::int)
   from kotu, jsonb_array_elements(sonuc -> 'hatalar') as hata),
  array[2, 3, 4, 5, 7],
  'bulunamayan konu, eksik/aynı seçenek, yanlış harf ve tekrar eden soru satır hatası'
);
select is((select (sonuc ->> 'eklenebilir')::int from kotu), 1, 'yalnız doğru satır eklenebilir sayılır');
select is((select (sonuc ->> 'eklenen')::int from kotu), 0, 'hata varken hiçbir soru eklenmez');

-- 5
select pg_temp.kok();
select is(
  (select count(*)::int from public.question_pool_items where organization_id = '0f520000-0000-0000-0000-0000000f5201'),
  0,
  'hata varken hiçbir satır yazılmaz'
);

-- 6
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', (select satirlar from iyi), false);
select pg_temp.kok();
select results_eq(
  $$ select step, verify_status, model, created_by::text, content ->> 'dogru'
     from public.question_pool_items
     where organization_id = '0f520000-0000-0000-0000-0000000f5201'
     order by step $$,
  $$ values ('ikiz', 'pending', 'kurum', '0f510000-0000-0000-0000-0000000f5101', 'B'),
            ('zor', 'pending', 'kurum', '0f510000-0000-0000-0000-0000000f5101', 'C') $$,
  'sorular onay bekler, kurum sorusu olarak ve ekleyeniyle yazılır'
);

-- 7
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select is(
  public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', (select satirlar from iyi), true) -> 'hatalar' -> 0 ->> 'neden',
  'Bu soru havuzda zaten var.',
  'havuzda olan soru hata'
);

-- 8: üç basamak tamamlansın diye bir de 'baglam' sorusu (onaylı) ekle
select pg_temp.kok();
insert into public.question_pool_items (organization_id, topic_code, step, content, model, verify_status)
values ('0f520000-0000-0000-0000-0000000f5201', 'TYT.MAT.08.02', 'baglam',
        '{"basamak":"baglam","soru":"Bağlam sorusu","secenekler":["1","2","3","4","5"],"dogru":"A","cozum":"x"}', 'test', 'passed');
select is(
  public.internal_pick_pool_questions('0f520000-0000-0000-0000-0000000f5201', 'TYT.MAT.08.02', '0f510000-0000-0000-0000-0000000f5103'),
  null,
  'onay bekleyen soru öğrenciye dağıtılmaz'
);

-- 9
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5102');
select throws_ok(
  $$ select public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', (select satirlar from iyi), true) $$,
  '42501', null,
  'öğretmen toplu ekleyemez'
);

-- 10
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5104');
select throws_ok(
  $$ select public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201', (select satirlar from iyi), true) $$,
  '42501', null,
  'başka kurumun yöneticisi ekleyemez'
);

-- 11
select pg_temp.kok();
create temp table bekleyen as
select array_agg(id) as idler from public.question_pool_items
where organization_id = '0f520000-0000-0000-0000-0000000f5201' and verify_status = 'pending';
grant select on bekleyen to authenticated;
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select public.manage_pool_questions((select idler from bekleyen), 'approve');
select pg_temp.kok();
select is(
  jsonb_array_length(public.internal_pick_pool_questions('0f520000-0000-0000-0000-0000000f5201', 'TYT.MAT.08.02', '0f510000-0000-0000-0000-0000000f5103')),
  3,
  'yönetici onaylayınca soru dağıtıma girer'
);

-- 12
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5102');
select throws_ok(
  $$ select public.manage_pool_questions((select idler from bekleyen), 'archive') $$,
  '42501', null,
  'öğretmen havuzu yönetemez'
);

-- 13
select pg_temp.kok();
insert into public.question_pool_items (id, organization_id, topic_code, step, content, model, verify_status)
values ('0f560000-0000-0000-0000-0000000f5601', '0f520000-0000-0000-0000-0000000f5202', 'TYT.MAT.08.02', 'ikiz',
        '{"basamak":"ikiz","soru":"Öbür kurum","secenekler":["1","2","3","4","5"],"dogru":"A","cozum":"x"}', 'test', 'passed');
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select throws_ok(
  $$ select public.manage_pool_questions((select idler from bekleyen) || '0f560000-0000-0000-0000-0000000f5601'::uuid, 'archive') $$,
  '42501', null,
  'iki kurumun sorusu tek çağrıda yönetilemez'
);

-- 14
select pg_temp.kok();
insert into public.question_pool_views (item_id, user_id)
select (select idler[1] from bekleyen), '0f510000-0000-0000-0000-0000000f5103';
insert into public.question_pool_feedback (item_id, user_id, organization_id, reported_at)
values ((select idler[1] from bekleyen), '0f510000-0000-0000-0000-0000000f5103', '0f520000-0000-0000-0000-0000000f5201', now());
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
create temp table kararlar as
select public.manage_pool_questions((select idler from bekleyen), 'archive') as arsiv;
select pg_temp.kok();
select is(
  array[
    (select arsiv from kararlar),
    (select count(*)::int from public.question_pool_items where id = any ((select idler from bekleyen)::uuid[]) and status = 'archived'),
    (select count(*)::int from public.question_pool_feedback where report_resolved_at is not null)
  ],
  array[2, 2, 1],
  'arşivlenir ve açık bildirim incelendi sayılır'
);

-- 15
select pg_temp.olarak('0f510000-0000-0000-0000-0000000f5101');
select throws_ok(
  $$ select public.import_pool_questions('0f520000-0000-0000-0000-0000000f5201',
       (select jsonb_agg(satirlar -> 0) from iyi, generate_series(1, 201)), true) $$,
  '22023', null,
  '200''den fazla satır reddedilir'
);

select * from finish();
rollback;
