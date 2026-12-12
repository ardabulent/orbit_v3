-- Yapay zekâ benzer soru (6.6 / YZ3, 2026-12-13).
--
--   S1 öğrenci (kaydın sahibi) · S2 başka öğrenci · T S1'in öğretmeni
--   V S1'in velisi · Y yönetici
--
-- 1      Özellik kapalıyken öğrenci üretilen soruları görmez.
-- 2–6    Özellik açıkken S1, V, T ve Y görür; S2 görmez.
-- 7      Soruları istemci yazamaz (yalnız sunucu fonksiyonu).
-- 8–9    S1 kendi kaydının bilgisini alır; içinde adı ve numarası yok.
-- 10–12  Öğretmen, veli ve başka öğrenci bilgi isteyemez (üretemez).
-- 13     Günlük sayaç bugünü sayar, dünü saymaz.
-- 14     Arşivlenmiş kayıt için üretilemez.
-- 15     Defter kaydı silinince sorular da silinir.
-- 16     Harcama kaydı benzer soruyu tanır.
-- 17     Şifresi kilitli öğrenci bilgi isteyemez.

begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('0e310000-0000-0000-0000-0000000e31' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'yz-benzer-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;

insert into public.organizations (id, name, slug, code)
values ('0e320000-0000-0000-0000-0000000e3201', 'YZ Benzer', 'yz-benzer', 7883);
insert into public.branches (id, organization_id, name, is_default)
values ('0e330000-0000-0000-0000-0000000e3301', '0e320000-0000-0000-0000-0000000e3201', 'Merkez', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('0e340000-0000-0000-0000-0000000e3401', '0e320000-0000-0000-0000-0000000e3201', null, '0e310000-0000-0000-0000-0000000e3101', 'student', 'active'),
  ('0e340000-0000-0000-0000-0000000e3402', '0e320000-0000-0000-0000-0000000e3201', null, '0e310000-0000-0000-0000-0000000e3102', 'student', 'active'),
  ('0e340000-0000-0000-0000-0000000e3403', '0e320000-0000-0000-0000-0000000e3201', null, '0e310000-0000-0000-0000-0000000e3103', 'teacher', 'active'),
  ('0e340000-0000-0000-0000-0000000e3404', '0e320000-0000-0000-0000-0000000e3201', null, '0e310000-0000-0000-0000-0000000e3104', 'parent', 'active'),
  ('0e340000-0000-0000-0000-0000000e3405', '0e320000-0000-0000-0000-0000000e3201', null, '0e310000-0000-0000-0000-0000000e3105', 'admin', 'active');

insert into public.subjects (id, organization_id, name)
values ('0e350000-0000-0000-0000-0000000e3501', '0e320000-0000-0000-0000-0000000e3201', 'Matematik');

insert into public.classes (id, organization_id, branch_id, name)
values ('0e360000-0000-0000-0000-0000000e3601', '0e320000-0000-0000-0000-0000000e3201', '0e330000-0000-0000-0000-0000000e3301', '12-A');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('0e320000-0000-0000-0000-0000000e3201', '0e360000-0000-0000-0000-0000000e3601', '0e340000-0000-0000-0000-0000000e3403', '0e350000-0000-0000-0000-0000000e3501');

insert into public.students (id, organization_id, branch_id, auth_user_id, full_name, student_number)
values
  ('0e370000-0000-0000-0000-0000000e3701', '0e320000-0000-0000-0000-0000000e3201', '0e330000-0000-0000-0000-0000000e3301', '0e310000-0000-0000-0000-0000000e3101', 'Defne Gizlioğlu', '7701'),
  ('0e370000-0000-0000-0000-0000000e3702', '0e320000-0000-0000-0000-0000000e3201', '0e330000-0000-0000-0000-0000000e3301', '0e310000-0000-0000-0000-0000000e3102', 'S2', '7702');
insert into public.class_enrollments (organization_id, class_id, student_id)
values ('0e320000-0000-0000-0000-0000000e3201', '0e360000-0000-0000-0000-0000000e3601', '0e370000-0000-0000-0000-0000000e3701');

insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('0e380000-0000-0000-0000-0000000e3801', '0e320000-0000-0000-0000-0000000e3201', 'Veli', '0e310000-0000-0000-0000-0000000e3104');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701', '0e380000-0000-0000-0000-0000000e3801');

insert into public.mistake_entries (id, organization_id, student_id, subject_id, topic, note)
values
  ('0e390000-0000-0000-0000-0000000e3901', '0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701',
   '0e350000-0000-0000-0000-0000000e3501', 'Üslü sayılar', 'İşaret hatası'),
  ('0e390000-0000-0000-0000-0000000e3902', '0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701',
   '0e350000-0000-0000-0000-0000000e3501', 'Kökler', '');

-- Sunucu fonksiyonunun yazdığı sorular (testte doğrudan): biri bugün, biri dün.
insert into public.ai_similar_questions (organization_id, student_id, mistake_entry_id, content, model, created_at)
values
  ('0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701', '0e390000-0000-0000-0000-0000000e3901',
   '{"sorular": []}', 'yer-tutucu', now()),
  ('0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701', '0e390000-0000-0000-0000-0000000e3902',
   '{"sorular": []}', 'yer-tutucu', now() - interval '2 days');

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
  select count(*) into adet from public.ai_similar_questions
  where mistake_entry_id = '0e390000-0000-0000-0000-0000000e3901';
  reset role;
  return adet;
end;
$$;

create function pg_temp.bilgi(kisi uuid, kayit uuid) returns jsonb language plpgsql as $$
declare
  sonuc jsonb;
begin
  perform pg_temp.olarak(kisi);
  sonuc := public.ai_similar_question_source(kayit);
  reset role;
  return sonuc;
end;
$$;

-- 1
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3101'), 0::bigint,
  'özellik kapalıyken öğrenci görmez');

insert into public.organization_features (organization_id, feature_key, enabled)
values ('0e320000-0000-0000-0000-0000000e3201', 'ai_insights', true);

-- 2–6
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3101'), 1::bigint, 'öğrenci kendi sorularını görür');
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3104'), 1::bigint, 'veli görür');
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3103'), 1::bigint, 'öğretmen görür');
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3105'), 1::bigint, 'yönetici görür');
select is(pg_temp.gorur('0e310000-0000-0000-0000-0000000e3102'), 0::bigint, 'başka öğrenci görmez');

-- 7
select pg_temp.olarak('0e310000-0000-0000-0000-0000000e3101');
select throws_ok(
  $$insert into public.ai_similar_questions (organization_id, student_id, mistake_entry_id, content, model)
    values ('0e320000-0000-0000-0000-0000000e3201', '0e370000-0000-0000-0000-0000000e3701',
            '0e390000-0000-0000-0000-0000000e3901', '{}', 'x')$$,
  '42501', null, 'istemci soru yazamaz');
reset role;

-- 8–9
create temp table bilgi as
select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3101', '0e390000-0000-0000-0000-0000000e3901') as v;
select is((select v ->> 'konu' from bilgi) || ' / ' || (select v ->> 'ders' from bilgi),
  'Üslü sayılar / Matematik', 'öğrenci kendi kaydının bilgisini alır');
select ok((select v::text not like '%Defne%' and v::text not like '%7701%' from bilgi),
  'bilgide öğrencinin adı ve numarası yok');

-- 10–12
select throws_ok(
  $$select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3103', '0e390000-0000-0000-0000-0000000e3901')$$,
  '42501', null, 'öğretmen üretemez');
reset role;
select throws_ok(
  $$select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3104', '0e390000-0000-0000-0000-0000000e3901')$$,
  '42501', null, 'veli üretemez');
reset role;
select throws_ok(
  $$select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3102', '0e390000-0000-0000-0000-0000000e3901')$$,
  '42501', null, 'başka öğrenci üretemez');
reset role;

-- 13
select is((select (v ->> 'bugun')::int from bilgi), 1, 'günlük sayaç bugünü sayar, dünü saymaz');

-- 14
update public.mistake_entries set archived_at = now()
where id = '0e390000-0000-0000-0000-0000000e3902';
select throws_ok(
  $$select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3101', '0e390000-0000-0000-0000-0000000e3902')$$,
  '42501', null, 'arşivlenmiş kayıt için üretilemez');
reset role;

-- 15
delete from public.mistake_entries where id = '0e390000-0000-0000-0000-0000000e3902';
select is((select count(*) from public.ai_similar_questions
           where mistake_entry_id = '0e390000-0000-0000-0000-0000000e3902'), 0::bigint,
  'defter kaydı silinince sorular da silinir');

-- 16
select lives_ok(
  $$insert into public.ai_usage (organization_id, feature, model, input_tokens, output_tokens, cost_micro_usd)
    values ('0e320000-0000-0000-0000-0000000e3201', 'similar_questions', 'claude-sonnet-5-5', 1, 1, 1)$$,
  'harcama kaydı benzer soruyu tanır');

-- 17
update public.profiles set must_change_password = true
where id = '0e310000-0000-0000-0000-0000000e3101';
select throws_ok(
  $$select pg_temp.bilgi('0e310000-0000-0000-0000-0000000e3101', '0e390000-0000-0000-0000-0000000e3901')$$,
  '42501', null, 'şifresi kilitli öğrenci bilgi isteyemez');

select * from finish();
rollback;
