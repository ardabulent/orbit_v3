-- U4a: sınıf kaynakları (2026-12-07).
--
-- Kurum K (7922): 01 yönetici, 02 öğretmen (12-A'ya atanmış), 03 öğretmen
-- (atanmamış), 04 öğrenci (12-A), 05 öğrenci (12-B), 06 veli (04'ün).

begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('f4a1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'kaynak-' || n || '@example.test', '', now(), now()
from generate_series(1, 6) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'f4a1%';
update public.profiles set display_name = 'Ayşe Hoca' where id = 'f4a10002-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code) values
  ('f4a20001-0000-0000-0000-000000000000', 'Kaynak Dershanesi', 'kaynak-dershanesi', 7922),
  ('f4a20002-0000-0000-0000-000000000000', 'Başka Dershane', 'baska-kaynak', 7923);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('f4a30001-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('f4a30002-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4a30003-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10003-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('f4a30004-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10004-0000-0000-0000-000000000000', 'student', 'active'),
  ('f4a30005-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10005-0000-0000-0000-000000000000', 'student', 'active'),
  ('f4a30006-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'f4a10006-0000-0000-0000-000000000000', 'parent', 'active');
insert into public.subjects (id, organization_id, name) values
  ('f4a40001-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'Matematik'),
  ('f4a40002-0000-0000-0000-000000000000', 'f4a20002-0000-0000-0000-000000000000', 'Fizik');
insert into public.classes (id, organization_id, name) values
  ('f4a50001-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', '12-A'),
  ('f4a50002-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', '12-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('f4a20001-0000-0000-0000-000000000000', 'f4a50001-0000-0000-0000-000000000000', 'f4a30002-0000-0000-0000-000000000000', 'f4a40001-0000-0000-0000-000000000000');
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('f4a60001-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'Ada Bir', 'f4a10004-0000-0000-0000-000000000000'),
  ('f4a60002-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'Can İki', 'f4a10005-0000-0000-0000-000000000000');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('f4a20001-0000-0000-0000-000000000000', 'f4a50001-0000-0000-0000-000000000000', 'f4a60001-0000-0000-0000-000000000000'),
  ('f4a20001-0000-0000-0000-000000000000', 'f4a50002-0000-0000-0000-000000000000', 'f4a60002-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('f4a70001-0000-0000-0000-000000000000', 'f4a20001-0000-0000-0000-000000000000', 'Veli Bir', 'f4a10006-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('f4a20001-0000-0000-0000-000000000000', 'f4a60001-0000-0000-0000-000000000000', 'f4a70001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', 'f4a1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'f4a1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.olarak(int) to authenticated;

set local role authenticated;

-- Ekleme ------------------------------------------------------------------------------
select pg_temp.olarak(2);
create temp table eklenen as
select public.add_class_resource('f4a50001-0000-0000-0000-000000000000', '  Türev   tekrarı ',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s', 'f4a40001-0000-0000-0000-000000000000') as id;
-- 1
select isnt((select id from eklenen), null, 'the class teacher adds a YouTube link');
-- 2
select results_eq(
  $$select title, kind, subject_name, added_by, can_edit from public.class_resources_of('f4a50001-0000-0000-0000-000000000000')$$,
  $$values ('Türev tekrarı', 'youtube', 'Matematik', 'Ayşe Hoca', true)$$,
  'the list shows the resource');
-- 3 · Liste bağlantı taşımaz
select is(
  (select count(*)::int from information_schema.routines as r
   join information_schema.parameters as p on p.specific_name = r.specific_name
   where r.routine_schema = 'public' and r.routine_name = 'class_resources_of'
     and p.parameter_mode = 'OUT' and p.parameter_name in ('url', 'external_id', 'embed_url')),
  0, 'the list carries no link');
-- 4 ⛔
select throws_ok($$select public.add_class_resource('f4a50001-0000-0000-0000-000000000000', 'Kötü', 'https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ')$$,
  'P0001', null, 'an unknown address is refused');
-- 5 ⛔ başka kurumun dersi
select throws_ok($$select public.add_class_resource('f4a50001-0000-0000-0000-000000000000', 'Fizik', 'https://youtu.be/dQw4w9WgXcQ', 'f4a40002-0000-0000-0000-000000000000')$$,
  'P0001', null, 'a subject of another institution is refused');
-- 6
create temp table slayt as
select public.add_class_resource('f4a50001-0000-0000-0000-000000000000', 'Slaytlar',
  'https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/edit#slide=id.p') as id;
select results_eq($$select kind, embed_url from public.open_class_resource((select id from slayt))$$,
  $$values ('google_slides', 'https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/preview')$$,
  'Google Slides links are recognised and open as a preview');

-- 7 ⛔ atanmamış öğretmen
select pg_temp.olarak(3);
select throws_ok($$select public.add_class_resource('f4a50001-0000-0000-0000-000000000000', 'X', 'https://youtu.be/dQw4w9WgXcQ')$$,
  '42501', null, 'a teacher who does not teach the class cannot add');

-- Açma --------------------------------------------------------------------------------
select pg_temp.olarak(4);
-- 8
select is((select embed_url from public.open_class_resource((select id from eklenen))),
  'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0', 'an enrolled student plays it in privacy mode');
-- 8b · Öğrencinin "Kaynaklar" bölümü
select results_eq($$select title, class_name from public.my_class_resources() order by title$$,
  $$values ('Slaytlar', '12-A'), ('Türev tekrarı', '12-A')$$, 'the student sees the resources of their classes');
-- 9 ⛔
select throws_ok($$select public.archive_class_resource((select id from eklenen))$$,
  '42501', null, 'a student cannot remove a resource');
-- 10 ⛔ başka sınıfın öğrencisi
select pg_temp.olarak(5);
select throws_ok($$select * from public.class_resources_of('f4a50001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a student of another class cannot see the resources');
-- 11 ⛔ veli
select pg_temp.olarak(6);
select is((select count(*)::int from public.my_class_resources()), 0, 'a parent gets no class resources');
select throws_ok($$select * from public.open_class_resource((select id from eklenen))$$,
  '42501', null, 'a parent cannot open a class resource');
-- 12 ⛔ tablo doğrudan okunamaz
select throws_ok($$select external_id from public.class_resources$$,
  '42501', null, 'the table cannot be read directly');

-- Kaldırma ------------------------------------------------------------------------------
select pg_temp.olarak(1);
select public.archive_class_resource((select id from eklenen));
-- 13
select is((select count(*)::int from public.class_resources_of('f4a50001-0000-0000-0000-000000000000')), 1,
  'the administrator removes a resource; it leaves the list');
reset role;
-- 14
select is((select count(*)::int from public.audit_events where action in ('class_resource.added', 'class_resource.removed')
            and organization_id = 'f4a20001-0000-0000-0000-000000000000'), 3,
  'adding and removing are in the audit trail');

select * from finish();
rollback;
