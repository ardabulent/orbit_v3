-- Kurum içi soru havuzu (2026-12-24).
--
--   S1 öğrenci (kaydın sahibi) · S2 başka öğrenci · T öğretmen · Y yönetici
--   Y2 başka kurumun yöneticisi
--
-- 1      Kaynak bilgisi: defterdeki konu adı kurum listesinde tek eşleşirse
--        konu anahtarı döner.
-- 2      Konu adı eşleşmezse anahtar yok, dersin adaylar listesi dolu.
-- 3      Havuzdan getirme yapay zekâ üretim sayacına girmez, kendi sayacına girer.
-- 4      Önceki üretimin konusu bu kayıt için hatırlanır.
-- 5      Havuzdan seçim: her basamaktan bir, çapraz çözümden geçmiş soru.
-- 6      Görülen soru aynı kişiye bir daha gelmez (basamak eksikse null).
-- 7      Çapraz çözümden geçmeyen (failed) ve gizlenen soru dağıtılmaz.
-- 8      Başka kurumun havuzundan seçilmez.
-- 9      Seçim fonksiyonunu girişli kullanıcı çağıramaz.
-- 10     Öğretmen kurumun havuzunu görür.
-- 11     Öğrenci yalnız gördüğü soruları görür.
-- 12     Başka kurumun yöneticisi havuzu görmez.
-- 13     Havuza istemci yazamaz.
-- 14     Görüldü kaydına istemci yazamaz.
-- 15     Harcama kaydı çapraz çözümü tanır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0f310000-0000-0000-0000-0000000f31' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'havuz-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values
  ('0f320000-0000-0000-0000-0000000f3201', 'Havuz Bir', 'havuz-bir', 7891),
  ('0f320000-0000-0000-0000-0000000f3202', 'Havuz İki', 'havuz-iki', 7892);
insert into public.branches (id, organization_id, name, is_default)
values ('0f330000-0000-0000-0000-0000000f3301', '0f320000-0000-0000-0000-0000000f3201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0f340000-0000-0000-0000-0000000f3401', '0f320000-0000-0000-0000-0000000f3201', null, '0f310000-0000-0000-0000-0000000f3101', 'student', 'active'),
  ('0f340000-0000-0000-0000-0000000f3402', '0f320000-0000-0000-0000-0000000f3201', null, '0f310000-0000-0000-0000-0000000f3102', 'student', 'active'),
  ('0f340000-0000-0000-0000-0000000f3403', '0f320000-0000-0000-0000-0000000f3201', null, '0f310000-0000-0000-0000-0000000f3103', 'teacher', 'active'),
  ('0f340000-0000-0000-0000-0000000f3404', '0f320000-0000-0000-0000-0000000f3201', null, '0f310000-0000-0000-0000-0000000f3104', 'admin', 'active'),
  ('0f340000-0000-0000-0000-0000000f3405', '0f320000-0000-0000-0000-0000000f3202', null, '0f310000-0000-0000-0000-0000000f3105', 'admin', 'active');

insert into public.organization_features (organization_id, feature_key, enabled)
values
  ('0f320000-0000-0000-0000-0000000f3201', 'ai_insights', true),
  ('0f320000-0000-0000-0000-0000000f3202', 'ai_insights', true);

insert into public.subjects (id, organization_id, name)
values ('0f350000-0000-0000-0000-0000000f3501', '0f320000-0000-0000-0000-0000000f3201', 'Matematik');

insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('0f370000-0000-0000-0000-0000000f3701', '0f320000-0000-0000-0000-0000000f3201', '0f330000-0000-0000-0000-0000000f3301', '0f310000-0000-0000-0000-0000000f3101', 'S1', '8801'),
  ('0f370000-0000-0000-0000-0000000f3702', '0f320000-0000-0000-0000-0000000f3201', '0f330000-0000-0000-0000-0000000f3301', '0f310000-0000-0000-0000-0000000f3102', 'S2', '8802');

insert into public.mistake_entries (id, organization_id, student_id, subject_id, topic, note)
values
  -- Kurum listesinde birebir var (TYT.MAT.08.02 "Üslü denklemler").
  ('0f390000-0000-0000-0000-0000000f3901', '0f320000-0000-0000-0000-0000000f3201', '0f370000-0000-0000-0000-0000000f3701',
   '0f350000-0000-0000-0000-0000000f3501', '  üslü DENKLEMLER ', ''),
  -- Serbest yazılmış; eşleşmez.
  ('0f390000-0000-0000-0000-0000000f3902', '0f320000-0000-0000-0000-0000000f3201', '0f370000-0000-0000-0000-0000000f3701',
   '0f350000-0000-0000-0000-0000000f3501', 'üs alma işte', '');

-- Havuz (sunucu fonksiyonunun yazdığı biçim)
create function pg_temp.soru(kurum uuid, basamak text, dogrulama text, durum text default 'active')
returns uuid language sql as $$
  insert into public.question_pool_items (organization_id, topic_code, step, content, model, verify_status, status)
  values (kurum, 'TYT.MAT.08.02', basamak,
          jsonb_build_object('basamak', basamak, 'soru', 'S ' || basamak, 'secenekler', '["1","2","3","4","5"]'::jsonb,
                             'dogru', 'A', 'cozum', '= 1'),
          'test', dogrulama, durum)
  returning id;
$$;

create temp table havuz as
select 'ikiz1' as ad, pg_temp.soru('0f320000-0000-0000-0000-0000000f3201', 'ikiz', 'passed') as id
union all select 'baglam1', pg_temp.soru('0f320000-0000-0000-0000-0000000f3201', 'baglam', 'passed')
union all select 'zor1', pg_temp.soru('0f320000-0000-0000-0000-0000000f3201', 'zor', 'passed')
union all select 'ikiz_kotu', pg_temp.soru('0f320000-0000-0000-0000-0000000f3201', 'ikiz', 'failed')
union all select 'ikiz_gizli', pg_temp.soru('0f320000-0000-0000-0000-0000000f3201', 'ikiz', 'passed', 'hidden')
union all select 'baglam2', pg_temp.soru('0f320000-0000-0000-0000-0000000f3202', 'baglam', 'passed');
grant select on havuz to authenticated;

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- 1
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3101');
select is(
  public.ai_similar_question_source('0f390000-0000-0000-0000-0000000f3901') ->> 'konu_anahtari',
  'TYT.MAT.08.02',
  'defterdeki konu adı kurum listesinde tek eşleşirse konu anahtarı döner'
);

-- 2
select ok(
  (select kaynak ->> 'konu_anahtari' is null
      and jsonb_array_length(kaynak -> 'adaylar') > 10
      and (kaynak -> 'adaylar') @> '[{"a": "TYT.MAT.08.02"}]'
   from (select public.ai_similar_question_source('0f390000-0000-0000-0000-0000000f3902') as kaynak) as k),
  'eşleşme yoksa anahtar yok, dersin adayları dolu'
);

-- 3–4
select pg_temp.kok();
insert into public.ai_similar_questions (organization_id, student_id, mistake_entry_id, content, model, from_pool, topic_code)
values
  ('0f320000-0000-0000-0000-0000000f3201', '0f370000-0000-0000-0000-0000000f3701', '0f390000-0000-0000-0000-0000000f3902',
   '{"sorular": []}', 'havuz', true, 'TYT.MAT.08.03');
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3101');
select is(
  (select array[(kaynak ->> 'bugun')::int, (kaynak ->> 'bugun_havuz')::int]
   from (select public.ai_similar_question_source('0f390000-0000-0000-0000-0000000f3902') as kaynak) as k),
  array[0, 1],
  'havuzdan getirme üretim sayacına girmez, kendi sayacına girer'
);
select is(
  public.ai_similar_question_source('0f390000-0000-0000-0000-0000000f3902') ->> 'konu_anahtari',
  'TYT.MAT.08.03',
  'önceki üretimin konusu bu kayıt için hatırlanır'
);

-- 5
select pg_temp.kok();
create function pg_temp.secim(kurum uuid, kisi uuid) returns text[] language sql as $$
  select array_agg(eleman ->> 'id' order by sira)
  from jsonb_array_elements(public.internal_pick_pool_questions(kurum, 'TYT.MAT.08.02', kisi))
       with ordinality as e(eleman, sira);
$$;
select is(
  pg_temp.secim('0f320000-0000-0000-0000-0000000f3201', '0f310000-0000-0000-0000-0000000f3102'),
  array[(select id::text from havuz where ad = 'ikiz1'),
        (select id::text from havuz where ad = 'baglam1'),
        (select id::text from havuz where ad = 'zor1')],
  'havuzdan her basamaktan bir, çapraz çözümden geçmiş soru seçilir (ikiz, bağlam, zor)'
);

-- 6–7: S2 "ikiz1"i gördü; kalan ikizler ya tutmadı ya gizli → seçim yok
insert into public.question_pool_views (item_id, user_id)
select id, '0f310000-0000-0000-0000-0000000f3102' from havuz where ad = 'ikiz1';
select is(
  public.internal_pick_pool_questions('0f320000-0000-0000-0000-0000000f3201', 'TYT.MAT.08.02', '0f310000-0000-0000-0000-0000000f3102'),
  null,
  'görülen soru aynı kişiye gelmez; basamak eksikse seçim yok'
);
select ok(
  not exists (
    select 1 from public.question_pool_items as soru
    join havuz on havuz.id = soru.id
    where havuz.ad in ('ikiz_kotu', 'ikiz_gizli')
      and soru.id::text = any (coalesce(pg_temp.secim('0f320000-0000-0000-0000-0000000f3201', '0f310000-0000-0000-0000-0000000f3101'), '{}'))
  ),
  'çapraz çözümden geçmeyen ve gizlenen soru dağıtılmaz'
);

-- 8
select is(
  pg_temp.secim('0f320000-0000-0000-0000-0000000f3202', '0f310000-0000-0000-0000-0000000f3105'),
  null,
  'başka kurumda üç basamak yoksa seçim yok; K1 soruları K2''ye gitmez'
);

-- 9
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3101');
select throws_ok(
  $$ select public.internal_pick_pool_questions('0f320000-0000-0000-0000-0000000f3201', 'TYT.MAT.08.02', '0f310000-0000-0000-0000-0000000f3101') $$,
  '42501', null,
  'seçim fonksiyonunu girişli kullanıcı çağıramaz'
);

-- 10
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3103');
select is(
  (select count(*)::integer from public.question_pool_items),
  5,
  'öğretmen kurumunun havuzunu görür (başka kurumu görmez)'
);

-- 11
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3102');
select is(
  (select array_agg(havuz.ad) from public.question_pool_items as soru join havuz on havuz.id = soru.id),
  array['ikiz1'],
  'öğrenci yalnız gördüğü soruları görür'
);

-- 12
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3105');
select is(
  (select array_agg(havuz.ad) from public.question_pool_items as soru join havuz on havuz.id = soru.id),
  array['baglam2'],
  'başka kurumun yöneticisi yalnız kendi havuzunu görür'
);

-- 13–14
select pg_temp.olarak('0f310000-0000-0000-0000-0000000f3104');
select throws_ok(
  $$ insert into public.question_pool_items (organization_id, step, content, model)
     values ('0f320000-0000-0000-0000-0000000f3201', 'ikiz', '{}', 'elle') $$,
  '42501', null,
  'havuza istemci yazamaz (yönetici bile)'
);
select throws_ok(
  $$ insert into public.question_pool_views (item_id, user_id)
     select id, '0f310000-0000-0000-0000-0000000f3104' from havuz where ad = 'zor1' $$,
  '42501', null,
  'görüldü kaydına istemci yazamaz'
);

-- 15
select pg_temp.kok();
select lives_ok(
  $$ insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
     values ('0f320000-0000-0000-0000-0000000f3201', 'question_verify', 'test', 1, 1, 0) $$,
  'harcama kaydı çapraz çözümü tanır'
);

select * from finish();
rollback;
