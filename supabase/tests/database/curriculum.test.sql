-- Müfredat ve kapsam (2026-12-24).
--
--   A1 yönetici (K1) · T1 öğretmen (K1) · S1 öğrenci (K1) · A2 yönetici (K2)
--
-- 1    Ulusal liste yüklü: üç sınav da var, kodlar benzersiz biçimde.
-- 2    Kalkmış konu, yerine gelen olmadan "replaced_by" alamaz.
-- 3    Öğrenci ulusal listeyi okur.
-- 4–5  Yönetici bir konuyu kapsam dışı yapar, diğerine dönem verir; tek iz.
-- 6    Öğretmen kurumun ayarını görür (birleşik listede).
-- 7    Başka kurumun yöneticisi K1'in ayarını görmez (varsayılanı görür).
-- 8    Öğretmen ayar kaydedemez.
-- 9    Başka kurumun yöneticisi K1'e kaydedemez.
-- 10   Listede olmayan kod reddedilir.
-- 11   Varsayılana dönen konu satırı silinmez, üzerine yazılır.
-- 12   Yönetici kuruma özel konu ekler; birleşik listede "K:" anahtarıyla.
-- 13   Aynı ad ikinci kez eklenemez.
-- 14   Öğrenci kuruma özel konu ekleyemez.
-- 15   Arşivlenen konu listeden düşer.
-- 16   Tablolara doğrudan yazılamaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cc100000-0000-0000-0000-0000000cc1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'mufredat-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;

insert into public.organizations (id, name, slug, code)
values
  ('cc200000-0000-0000-0000-0000000cc201', 'Müfredat Bir', 'mufredat-bir', 7981),
  ('cc200000-0000-0000-0000-0000000cc202', 'Müfredat İki', 'mufredat-iki', 7982);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('cc400000-0000-0000-0000-0000000cc401', 'cc200000-0000-0000-0000-0000000cc201', null, 'cc100000-0000-0000-0000-0000000cc101', 'admin', 'active'),
  ('cc400000-0000-0000-0000-0000000cc402', 'cc200000-0000-0000-0000-0000000cc201', null, 'cc100000-0000-0000-0000-0000000cc102', 'teacher', 'active'),
  ('cc400000-0000-0000-0000-0000000cc403', 'cc200000-0000-0000-0000-0000000cc201', null, 'cc100000-0000-0000-0000-0000000cc103', 'student', 'active'),
  ('cc400000-0000-0000-0000-0000000cc404', 'cc200000-0000-0000-0000-0000000cc202', null, 'cc100000-0000-0000-0000-0000000cc104', 'admin', 'active');

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.kok() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- 1
select is(
  (select count(distinct exam)::integer from public.curriculum_topics
    where code ~ '^(TYT|AYT|LGS)\.[A-Z]{3}\.[0-9]{2}\.[0-9]{2}$'),
  3,
  'ulusal liste üç sınavı alt konu düzeyinde taşır'
);

-- 2
select throws_ok(
  $$ update public.curriculum_topics set replaced_by = 'TYT.MAT.01.02' where code = 'TYT.MAT.01.01' $$,
  '23514', null,
  'kalkış yılı olmadan yerine gelen konu yazılamaz'
);

-- 3
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc103');
select ok((select count(*) > 500 from public.curriculum_topics), 'öğrenci ulusal listeyi okur');

-- 4–5
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc101');
select is(
  public.save_curriculum_settings(
    'cc200000-0000-0000-0000-0000000cc201',
    '[{"code":"TYT.MAT.08.01","in_scope":false,"term":null},
      {"code":"TYT.MAT.08.02","in_scope":true,"term":2}]'::jsonb
  ),
  2,
  'yönetici iki konuyu değiştirir'
);
select pg_temp.kok();
select is(
  (select count(*)::integer from public.audit_events
    where organization_id = 'cc200000-0000-0000-0000-0000000cc201'
      and action = 'curriculum.settings_saved'
      and metadata = '{"changes": 2}'::jsonb),
  1,
  'kayıt başına tek iz, yalnız sayı'
);

-- 6
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc102');
select results_eq(
  $$ select key, in_scope, term from public.organization_curriculum('cc200000-0000-0000-0000-0000000cc201')
     where key in ('TYT.MAT.08.01', 'TYT.MAT.08.02') order by key $$,
  $$ values ('TYT.MAT.08.01', false, null::smallint), ('TYT.MAT.08.02', true, 2::smallint) $$,
  'öğretmen kurumun ayarını görür'
);

-- 7
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc104');
select results_eq(
  $$ select in_scope, term from public.organization_curriculum('cc200000-0000-0000-0000-0000000cc201')
     where key = 'TYT.MAT.08.01' $$,
  $$ values (true, null::smallint) $$,
  'başka kurum K1 ayarını görmez'
);

-- 8
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc102');
select throws_ok(
  $$ select public.save_curriculum_settings('cc200000-0000-0000-0000-0000000cc201',
       '[{"code":"TYT.MAT.08.01","in_scope":true}]'::jsonb) $$,
  '42501', null, 'öğretmen ayar kaydedemez'
);

-- 9
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc104');
select throws_ok(
  $$ select public.save_curriculum_settings('cc200000-0000-0000-0000-0000000cc201',
       '[{"code":"TYT.MAT.08.01","in_scope":true}]'::jsonb) $$,
  '42501', null, 'başka kurumun yöneticisi kaydedemez'
);

-- 10
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc101');
select throws_ok(
  $$ select public.save_curriculum_settings('cc200000-0000-0000-0000-0000000cc201',
       '[{"code":"TYT.XXX.01.01","in_scope":false}]'::jsonb) $$,
  '22023', null, 'listede olmayan kod reddedilir'
);

-- 11
select public.save_curriculum_settings('cc200000-0000-0000-0000-0000000cc201',
  '[{"code":"TYT.MAT.08.01","in_scope":true,"term":null}]'::jsonb);
select pg_temp.kok();
select results_eq(
  $$ select topic_code, in_scope, term from public.organization_curriculum_settings
     where organization_id = 'cc200000-0000-0000-0000-0000000cc201' order by topic_code $$,
  $$ values ('TYT.MAT.08.01', true, null::smallint), ('TYT.MAT.08.02', true, 2::smallint) $$,
  'varsayılana dönen satır üzerine yazılır, diğeri kalır'
);

-- 12
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc101');
create temp table yeni_konu on commit drop as
select public.save_custom_curriculum_topic(
         'cc200000-0000-0000-0000-0000000cc201', null, 'DIGER', 'Rehberlik',
         'Çalışma Becerileri', '  Zaman yönetimi  ', 1) as id;
select results_eq(
  $$ select satir.topic, satir.is_custom, satir.term
     from public.organization_curriculum('cc200000-0000-0000-0000-0000000cc201') as satir
     where satir.key = 'K:' || (select id from yeni_konu)::text $$,
  $$ values ('Zaman yönetimi', true, 1::smallint) $$,
  'kuruma özel konu birleşik listede, ad kırpılmış'
);

-- 13
select throws_ok(
  $$ select public.save_custom_curriculum_topic('cc200000-0000-0000-0000-0000000cc201', null,
       'DIGER', 'rehberlik', 'çalışma becerileri', 'zaman yönetimi', null) $$,
  '23505', null, 'aynı konu ikinci kez eklenemez'
);

-- 14
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc103');
select throws_ok(
  $$ select public.save_custom_curriculum_topic('cc200000-0000-0000-0000-0000000cc201', null,
       'TYT', 'Matematik', 'Ek', 'Ek konu', null) $$,
  '42501', null, 'öğrenci konu ekleyemez'
);

-- 15
select pg_temp.olarak('cc100000-0000-0000-0000-0000000cc101');
select public.archive_custom_curriculum_topic(
  (select id from public.organization_custom_topics
    where organization_id = 'cc200000-0000-0000-0000-0000000cc201')
);
select is(
  (select count(*)::integer from public.organization_curriculum('cc200000-0000-0000-0000-0000000cc201')
    where is_custom),
  0,
  'arşivlenen konu listeden düşer'
);

-- 16
select throws_ok(
  $$ insert into public.organization_curriculum_settings (organization_id, topic_code, in_scope)
     values ('cc200000-0000-0000-0000-0000000cc201', 'TYT.MAT.01.01', false) $$,
  '42501', null, 'tabloya doğrudan yazılamaz'
);

select * from finish();
rollback;
