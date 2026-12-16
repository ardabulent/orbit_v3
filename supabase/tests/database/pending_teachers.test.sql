-- Bekleyen öğretmen (öğretmen toplu hesap, 1. parça; göç 20270220000000).
--
-- Kadro: kurum A (yönetici YA, öğretmen TA), kurum B (yönetici YB).
-- Dersler A'da: Matematik, Fizik, Kimya (Kimya sonradan arşivlenir); B'de: Tarih.
--
--   1  Yönetici üç öğretmeni kaydeder; dönüş dosya sırasıyla, kimlikler kayıtlı.
--   2  Bir satır hatalıysa (başka kurumun dersi) hiçbiri yazılmaz (22023).
--   3  Boş ad ve 21 branş reddedilir.
--   4  Öğretmen kaydedemez (42501).
--   5  Görünürlük: A yöneticisi kendi üçünü görür; B yöneticisi ve öğretmen hiçbirini.
--   6  Doğrudan yazma kapalı (insert/update yetkisi yok).
--   7  Hesap açma tek işlemde: üyelik (öğretmen, kayıttaki ad), etkin branşlar
--      (arşivlenen Kimya düşer), bekleyen kayıt silinir.
--   8  Aynı bekleyen kayda ikinci çağrı: P0002, ikinci üyelik açılmaz.
--   9  Başka kurumun yöneticisi açamaz (42501); bekleyen kayıt yerinde kalır.
--  10  İç fonksiyon: authenticated ve anon çağıramaz, service_role çağırır.
--  11  Yönetici bekleyen kaydı silebilir ("Vazgeç").
--  12  İz defteri: pending_teacher.created; metadata'da ad yok.
--  13  Kapı: create-teachers-bulk saatte 100.

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('a7100000-0000-0000-0000-0000000a7100', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-ya@example.test', '', now(), now()),
  ('a7200000-0000-0000-0000-0000000a7200', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-ta@example.test', '', now(), now()),
  ('a7300000-0000-0000-0000-0000000a7300', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-yb@example.test', '', now(), now()),
  -- Edge Function'ın GoTrue'da açtığı yeni kimlikler yerine:
  ('a7400000-0000-0000-0000-0000000a7400', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-yeni1@example.test', '', now(), now()),
  ('a7500000-0000-0000-0000-0000000a7500', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-yeni2@example.test', '', now(), now()),
  ('a7600000-0000-0000-0000-0000000a7600', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bekleyen-yeni3@example.test', '', now(), now());
update public.profiles set must_change_password = false, password_expires_at = null
where id in ('a7100000-0000-0000-0000-0000000a7100', 'a7200000-0000-0000-0000-0000000a7200', 'a7300000-0000-0000-0000-0000000a7300');

insert into public.organizations (id, name, slug, code)
values ('a8100000-0000-0000-0000-0000000a8100', 'Bekleyen A', 'bekleyen-a', 8201),
       ('a8200000-0000-0000-0000-0000000a8200', 'Bekleyen B', 'bekleyen-b', 8202);
insert into public.organization_memberships (organization_id, branch_id, user_id, role, status, person_code)
values ('a8100000-0000-0000-0000-0000000a8100', null, 'a7100000-0000-0000-0000-0000000a7100', 'admin', 'active', 1001),
       ('a8100000-0000-0000-0000-0000000a8100', null, 'a7200000-0000-0000-0000-0000000a7200', 'teacher', 'active', 1002),
       ('a8200000-0000-0000-0000-0000000a8200', null, 'a7300000-0000-0000-0000-0000000a7300', 'admin', 'active', 1001);
insert into public.subjects (id, organization_id, name)
values ('a9100000-0000-0000-0000-0000000a9100', 'a8100000-0000-0000-0000-0000000a8100', 'Matematik'),
       ('a9200000-0000-0000-0000-0000000a9200', 'a8100000-0000-0000-0000-0000000a8100', 'Fizik'),
       ('a9300000-0000-0000-0000-0000000a9300', 'a8100000-0000-0000-0000-0000000a8100', 'Kimya'),
       ('a9400000-0000-0000-0000-0000000a9400', 'a8200000-0000-0000-0000-0000000a8200', 'Tarih');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;

create temp table donus (v jsonb);
grant all on donus to authenticated;

-- 1
select pg_temp.olarak('a7100000-0000-0000-0000-0000000a7100');
insert into donus select public.stage_teacher_import('a8100000-0000-0000-0000-0000000a8100', '[
  {"full_name": "  Ayşe Yılmaz ", "subject_ids": ["a9100000-0000-0000-0000-0000000a9100"]},
  {"full_name": "Mehmet Kaya", "subject_ids": ["a9200000-0000-0000-0000-0000000a9200", "a9300000-0000-0000-0000-0000000a9300", "a9200000-0000-0000-0000-0000000a9200"]},
  {"full_name": "Zeynep Ak"}
]');
reset role;
select is(
  (select string_agg((e ->> 'row') || ':' || (e ->> 'full_name') || ':' ||
                     (select cardinality(p.subject_ids) from public.pending_teachers p where p.id = (e ->> 'id')::uuid),
                     ',' order by (e ->> 'row')::int)
     from donus, jsonb_array_elements(donus.v) as e),
  '1:Ayşe Yılmaz:1,2:Mehmet Kaya:2,3:Zeynep Ak:0',
  '1: yönetici üç öğretmeni kaydeder; dönüş dosya sırasıyla, ad kırpılmış, branş tekil');

-- 2
select pg_temp.olarak('a7100000-0000-0000-0000-0000000a7100');
select throws_ok(
  $$select public.stage_teacher_import('a8100000-0000-0000-0000-0000000a8100', '[
      {"full_name": "Geçerli"}, {"full_name": "Başka Kurum Dersi", "subject_ids": ["a9400000-0000-0000-0000-0000000a9400"]}]')$$,
  '22023', '2. satır: Seçilen derslerden biri kurumda yok ya da arşivlenmiş.',
  '2: bir satır hatalıysa reddedilir');
reset role;

-- 3
select pg_temp.olarak('a7100000-0000-0000-0000-0000000a7100');
select throws_ok(
  $$select public.stage_teacher_import('a8100000-0000-0000-0000-0000000a8100', '[{"full_name": "   "}]')$$,
  '22023', '1. satır: Ad soyad 1 ile 120 karakter arasında olmalı.',
  '3a: boş ad reddedilir');
select throws_ok(
  format($$select public.stage_teacher_import('a8100000-0000-0000-0000-0000000a8100', '[{"full_name": "Çok Branşlı", "subject_ids": %s}]')$$,
         (select jsonb_agg(gen_random_uuid())::text from generate_series(1, 21))),
  '22023', '1. satır: Bir öğretmene en fazla 20 branş verilebilir.',
  '3b: 21 branş reddedilir');
reset role;

-- 4
select pg_temp.olarak('a7200000-0000-0000-0000-0000000a7200');
select throws_ok(
  $$select public.stage_teacher_import('a8100000-0000-0000-0000-0000000a8100', '[{"full_name": "Sızan"}]')$$,
  '42501', null, '4: öğretmen kaydedemez');
reset role;

-- 5
select pg_temp.olarak('a7100000-0000-0000-0000-0000000a7100');
create temp table gorunen (kim text, sayi bigint);
grant all on gorunen to authenticated;
insert into gorunen select 'ya', count(*) from public.pending_teachers;
select pg_temp.olarak('a7300000-0000-0000-0000-0000000a7300');
insert into gorunen select 'yb', count(*) from public.pending_teachers;
select pg_temp.olarak('a7200000-0000-0000-0000-0000000a7200');
insert into gorunen select 'ta', count(*) from public.pending_teachers;
reset role;
select is((select string_agg(kim || '=' || sayi, ' ' order by kim) from gorunen),
  'ta=0 ya=3 yb=0', '5: yalnız kendi kurumunun yöneticisi görür');

-- 6
select ok(
  not has_table_privilege('authenticated', 'public.pending_teachers', 'insert')
  and not has_table_privilege('authenticated', 'public.pending_teachers', 'update')
  and not has_table_privilege('anon', 'public.pending_teachers', 'select'),
  '6: doğrudan yazma kapalı, anon okuyamaz');

-- 7 (Kimya önce arşivlenir: kayıttan sonra arşivlenen ders branşa girmez)
update public.subjects set archived_at = now() where id = 'a9300000-0000-0000-0000-0000000a9300';
-- Kimlikler önceden: service_role'ün tabloya doğrudan izni yok (gerekmiyor;
-- işlev kayıtları çağıranın yetkisiyle okur, iç fonksiyon security definer).
create temp table kimlik as select full_name as ad, id from public.pending_teachers;
grant select on kimlik to service_role;
set local role service_role;
select public.internal_create_membership_for_pending_teacher(
  'a7100000-0000-0000-0000-0000000a7100',
  (select id from kimlik where ad = 'Mehmet Kaya'),
  'a7400000-0000-0000-0000-0000000a7400', 1101, '82011101', null);
reset role;
select is(
  (select m.role::text || '|' || p.display_name || '|' ||
          (select string_agg(d.name, ',' order by d.name) from public.teacher_subjects t
             join public.subjects d on d.id = t.subject_id where t.membership_id = m.id) || '|' ||
          (select count(*) from public.pending_teachers where full_name = 'Mehmet Kaya')
     from public.organization_memberships m join public.profiles p on p.id = m.user_id
    where m.user_id = 'a7400000-0000-0000-0000-0000000a7400'),
  'teacher|Mehmet Kaya|Fizik|0',
  '7: üyelik + etkin branş + bekleyen kayıt silindi, tek işlemde');

-- 8
create temp table ikinci as select id from kimlik where ad = 'Ayşe Yılmaz';
grant select on ikinci to service_role;
set local role service_role;
select public.internal_create_membership_for_pending_teacher(
  'a7100000-0000-0000-0000-0000000a7100', (select id from ikinci),
  'a7500000-0000-0000-0000-0000000a7500', 1102, '82011102', null);
select throws_ok(
  $$select public.internal_create_membership_for_pending_teacher(
      'a7100000-0000-0000-0000-0000000a7100', (select id from ikinci),
      'a7600000-0000-0000-0000-0000000a7600', 1103, '82011103', null)$$,
  'P0002', null, '8: aynı bekleyen kayda ikinci çağrı reddedilir');
reset role;

-- 9
set local role service_role;
select throws_ok(
  $$select public.internal_create_membership_for_pending_teacher(
      'a7300000-0000-0000-0000-0000000a7300',
      (select id from kimlik where ad = 'Zeynep Ak'),
      'a7600000-0000-0000-0000-0000000a7600', 1104, '82011104', null)$$,
  '42501', null, '9: başka kurumun yöneticisi açamaz');
reset role;
select is(
  (select count(*) from public.pending_teachers where full_name = 'Zeynep Ak')::int * 10
  + (select count(*) from public.organization_memberships where user_id = 'a7600000-0000-0000-0000-0000000a7600')::int,
  10, '9b: bekleyen kayıt yerinde, ikinci/yabancı üyelik açılmadı');

-- 10
select ok(
  not has_function_privilege('authenticated', 'public.internal_create_membership_for_pending_teacher(uuid,uuid,uuid,integer,text,timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.internal_create_membership_for_pending_teacher(uuid,uuid,uuid,integer,text,timestamptz)', 'execute')
  and has_function_privilege('service_role', 'public.internal_create_membership_for_pending_teacher(uuid,uuid,uuid,integer,text,timestamptz)', 'execute'),
  '10: iç fonksiyonu yalnız service_role çağırır');

-- 11
select pg_temp.olarak('a7100000-0000-0000-0000-0000000a7100');
delete from public.pending_teachers where full_name = 'Zeynep Ak';
reset role;
select is((select count(*) from public.pending_teachers where organization_id = 'a8100000-0000-0000-0000-0000000a8100')::int,
  0, '11: yönetici bekleyen kaydı silebilir');

-- 12
select is(
  (select count(*)::text || '|' || bool_or(metadata ? 'full_name')::text from public.audit_events
    where organization_id = 'a8100000-0000-0000-0000-0000000a8100' and action = 'pending_teacher.created'),
  '3|false', '12: iz defteri üç kayıt, adsız');

-- 13
select matches(pg_get_functiondef('public.internal_begin_function_call'::regproc),
  'when ''create-teachers-bulk'' then 100', '13: kapı saatte 100 çağrı');

select * from finish();
rollback;
