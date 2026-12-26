-- Personelin "Kaynaklar" sayfası (2026-12-26): öğretmen kendi sınıflarının,
-- yönetici bütün sınıfların kaynaklarını görür ve adını/dersini düzenler.
--
-- Kurum K (7924): 01 yönetici, 02 öğretmen (12-A'ya atanmış), 03 öğretmen
-- (atanmamış), 04 öğrenci (12-A), 05 veli. Kurum B (7925): 06 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f5b1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'personel-kaynak-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'f5b1%';
update public.profiles set display_name = 'Ayşe Hoca' where id = 'f5b10002-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('f5b20001-0000-0000-0000-000000000000', 'Personel Kaynak', 'personel-kaynak', 7924),
  ('f5b20002-0000-0000-0000-000000000000', 'Başka Kurum', 'personel-kaynak-b', 7925);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('f5b30001-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'f5b10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('f5b30002-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'f5b10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f5b30003-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'f5b10003-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f5b30004-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'f5b10004-0000-0000-0000-000000000000', 'student', 'active'),
  ('f5b30005-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'f5b10005-0000-0000-0000-000000000000', 'parent', 'active'),
  ('f5b30006-0000-0000-0000-000000000000', 'f5b20002-0000-0000-0000-000000000000', 'f5b10006-0000-0000-0000-000000000000', 'admin', 'active');
insert into public.subjects (id, organization_id, name) values
  ('f5b40001-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'Matematik'),
  ('f5b40002-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'Fizik'),
  ('f5b40003-0000-0000-0000-000000000000', 'f5b20002-0000-0000-0000-000000000000', 'Kimya');
insert into public.classes (id, organization_id, name) values
  ('f5b50001-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', '12-A'),
  ('f5b50002-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', '12-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('f5b20001-0000-0000-0000-000000000000', 'f5b50001-0000-0000-0000-000000000000', 'f5b30002-0000-0000-0000-000000000000', 'f5b40001-0000-0000-0000-000000000000');
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('f5b60001-0000-0000-0000-000000000000', 'f5b20001-0000-0000-0000-000000000000', 'Ada Bir', 'f5b10004-0000-0000-0000-000000000000');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('f5b20001-0000-0000-0000-000000000000', 'f5b50001-0000-0000-0000-000000000000', 'f5b60001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', 'f5b1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'f5b1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.olarak(int) to authenticated;

set local role authenticated;

-- Yönetici iki sınıfa ekler, öğretmen kendi sınıfına ekler.
select pg_temp.olarak(1);
create temp table a_kaynak as
select public.add_class_resource('f5b50001-0000-0000-0000-000000000000', 'Türev', 'https://youtu.be/dQw4w9WgXcQ') as id;
select public.add_class_resource('f5b50002-0000-0000-0000-000000000000', 'Türev', 'https://youtu.be/dQw4w9WgXcQ');
select pg_temp.olarak(2);
select public.add_class_resource('f5b50001-0000-0000-0000-000000000000', 'İntegral', 'https://youtu.be/aBcDeFgHiJk',
  'f5b40001-0000-0000-0000-000000000000');

-- 1
select pg_temp.olarak(1);
select results_eq(
  $$select title, class_name from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000') order by class_name, title$$,
  $$values ('İntegral', '12-A'), ('Türev', '12-A'), ('Türev', '12-B')$$,
  'the administrator sees the resources of every class');
-- 2 · bağlantı dönmez
select is(
  (select count(*)::int from information_schema.routines as r
   join information_schema.parameters as p on p.specific_name = r.specific_name
   where r.routine_schema = 'public' and r.routine_name = 'staff_class_resources'
     and p.parameter_mode = 'OUT' and p.parameter_name in ('url', 'external_id', 'embed_url', 'storage_path')),
  0, 'the staff list carries no link or storage path');
-- 3
select pg_temp.olarak(2);
select results_eq(
  $$select title, class_name, added_by from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000') order by title$$,
  $$values ('İntegral', '12-A', 'Ayşe Hoca'), ('Türev', '12-A', 'personel-kaynak-1')$$,
  'a teacher sees only the classes they teach');
-- 4 · atanmamış öğretmen
select pg_temp.olarak(3);
select is((select count(*)::int from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000')), 0,
  'a teacher without classes sees nothing');
-- 5 · öğrenci ve veli
select pg_temp.olarak(4);
select is((select count(*)::int from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000')), 0,
  'a student gets nothing from the staff list');
select pg_temp.olarak(5);
select is((select count(*)::int from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000')), 0,
  'a parent gets nothing from the staff list');
-- 6 · başka kurumun yöneticisi
select pg_temp.olarak(6);
select is((select count(*)::int from public.staff_class_resources('f5b20001-0000-0000-0000-000000000000')), 0,
  'another institution sees nothing');

-- Düzenleme ------------------------------------------------------------------------------
-- 7
select pg_temp.olarak(2);
select public.update_class_resource((select id from a_kaynak), '  Türev   tekrarı ', 'f5b40001-0000-0000-0000-000000000000');
select results_eq(
  $$select title, subject_name from public.class_resources_of('f5b50001-0000-0000-0000-000000000000') where title like 'Türev%'$$,
  $$values ('Türev tekrarı', 'Matematik')$$,
  'the class teacher renames a resource and sets its subject');
-- 8 ⛔ başka kurumun dersi
select throws_ok($$select public.update_class_resource((select id from a_kaynak), 'X', 'f5b40003-0000-0000-0000-000000000000')$$,
  'P0001', null, 'a subject of another institution is refused');
-- 9 ⛔ boş ad
select throws_ok($$select public.update_class_resource((select id from a_kaynak), '   ')$$,
  'P0001', null, 'an empty title is refused');
-- 10 ⛔ atanmamış öğretmen
select pg_temp.olarak(3);
select throws_ok($$select public.update_class_resource((select id from a_kaynak), 'X')$$,
  '42501', null, 'a teacher who does not teach the class cannot edit');
-- 11 ⛔ öğrenci
select pg_temp.olarak(4);
select throws_ok($$select public.update_class_resource((select id from a_kaynak), 'X')$$,
  '42501', null, 'a student cannot edit');

reset role;
-- 12
select is((select count(*)::int from public.audit_events where action = 'class_resource.updated'
            and organization_id = 'f5b20001-0000-0000-0000-000000000000'), 1,
  'editing is in the audit trail');

select * from finish();
rollback;
