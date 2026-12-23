-- Y3b: "ders programını düzenler" görevi (2026-12-11; DECISION_LOG "Y görevlendirme
-- yetkiye bağlanır", madde 5). Görevli kapsamdaki sınıfların programını yazar ve
-- şablon uygular; sınıfın öğrenci verisi açılmaz; şablon yazmak yöneticide.
--
-- Kurum K (7947): şube A ve B. 01 yönetici; 02 öğretmen (program görevi, bütün kurum);
-- 03 öğretmen (program görevi, A şubesi); 04 görevsiz; 05 süresi geçmiş görev;
-- 06 görevli ama şifresi kilitli; 07 öğretmen (CB'de pazartesi 09:00 dersi var,
-- CA'nın matematik öğretmeni). Sınıflar: CA (A), CB (B), CN (şubesiz).
-- Kurum L (7948): 08 yönetici, sınıf CL.

begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cf91000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'program-gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 8) as n;
update public.profiles set must_change_password = (id = 'cf910006-0000-0000-0000-000000000000'),
                           password_expires_at = null,
                           display_name = 'Kişi ' || substr(id::text, 8, 1)
where id::text like 'cf91%';

insert into public.organizations (id, name, slug, code) values
  ('cf920001-0000-0000-0000-000000000000', 'Program Görevi Dershanesi', 'program-gorevi', 7947),
  ('cf920002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-program', 7948);
insert into public.branches (id, organization_id, name, is_default) values
  ('cf930001-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'A Şubesi', true),
  ('cf930002-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'B Şubesi', false);
insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('cf97000' || n || '-0000-0000-0000-000000000000')::uuid,
       case when n = 8 then 'cf920002-0000-0000-0000-000000000000'::uuid else 'cf920001-0000-0000-0000-000000000000'::uuid end,
       ('cf91000' || n || '-0000-0000-0000-000000000000')::uuid,
       (case when n in (1, 8) then 'admin' else 'teacher' end)::public.app_role,
       'active'
from generate_series(1, 8) as n;
insert into public.classes (id, organization_id, branch_id, name) values
  ('cf950001-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'cf930001-0000-0000-0000-000000000000', 'CA'),
  ('cf950002-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'cf930002-0000-0000-0000-000000000000', 'CB'),
  ('cf950003-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', null, 'CN'),
  ('cf950004-0000-0000-0000-000000000000', 'cf920002-0000-0000-0000-000000000000', null, 'CL');
insert into public.subjects (id, organization_id, name) values
  ('cf940001-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'Matematik');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id) values
  ('cf920001-0000-0000-0000-000000000000', 'cf950001-0000-0000-0000-000000000000',
   'cf970007-0000-0000-0000-000000000000', 'cf940001-0000-0000-0000-000000000000');
-- 07'nin CB'de pazartesi 09:00 dersi (03 bunu göremez).
insert into public.schedule_entries (organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at) values
  ('cf920001-0000-0000-0000-000000000000', 'cf950002-0000-0000-0000-000000000000', 'cf940001-0000-0000-0000-000000000000',
   'cf970007-0000-0000-0000-000000000000', 1, '09:00', '09:40');
-- CA'da öğrenci: program görevi bunu açmamalı.
insert into public.students (id, organization_id, branch_id, full_name) values
  ('cf960001-0000-0000-0000-000000000000', 'cf920001-0000-0000-0000-000000000000', 'cf930001-0000-0000-0000-000000000000', 'SA');
insert into public.class_enrollments (organization_id, class_id, student_id) values
  ('cf920001-0000-0000-0000-000000000000', 'cf950001-0000-0000-0000-000000000000', 'cf960001-0000-0000-0000-000000000000');

insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id) values
  ('cf920001-0000-0000-0000-000000000000', 'cf970002-0000-0000-0000-000000000000', 'schedule_edit', null, null, 'cf970001-0000-0000-0000-000000000000'),
  ('cf920001-0000-0000-0000-000000000000', 'cf970003-0000-0000-0000-000000000000', 'schedule_edit', 'cf930001-0000-0000-0000-000000000000', null, 'cf970001-0000-0000-0000-000000000000'),
  ('cf920001-0000-0000-0000-000000000000', 'cf970005-0000-0000-0000-000000000000', 'schedule_edit', null, public.orbit_today() - 1, 'cf970001-0000-0000-0000-000000000000'),
  ('cf920001-0000-0000-0000-000000000000', 'cf970006-0000-0000-0000-000000000000', 'schedule_edit', null, null, 'cf970001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'cf91000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'cf91000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- Yönetici şablonu yazar (pazartesi 09:00 matematik).
select pg_temp.olarak(1);
create temp table sablon on commit drop as
select public.save_schedule_template('cf920001-0000-0000-0000-000000000000', null, 'Sayısal',
  '[{"day_of_week":1,"starts_at":"09:00","ends_at":"09:40","subject_id":"cf940001-0000-0000-0000-000000000000"}]') as id;
grant select on sablon to authenticated;
reset role;

-- ---- Bütün kurum görevlisi (02) ----------------------------------------------------------
select pg_temp.olarak(2);
-- 1
select is((select count(*) from public.schedule_entries where class_id = 'cf950002-0000-0000-0000-000000000000'), 1::bigint,
  'an institution-wide schedule duty sees every class''s lessons');
-- 2
select lives_ok($$insert into public.schedule_entries (organization_id, class_id, subject_id, day_of_week, starts_at, ends_at)
                  values ('cf920001-0000-0000-0000-000000000000', 'cf950001-0000-0000-0000-000000000000', 'cf940001-0000-0000-0000-000000000000', 2, '10:00', '10:40')$$,
  'and adds a lesson');
-- 3
update public.schedule_entries set starts_at = '11:00', ends_at = '11:40'
 where class_id = 'cf950001-0000-0000-0000-000000000000' and day_of_week = 2;
select is((select starts_at from public.schedule_entries where class_id = 'cf950001-0000-0000-0000-000000000000' and day_of_week = 2),
  '11:00'::time, 'and moves it');
-- 4 ⛔ öğrenci verisi açılmaz
select is((select count(*) from public.students where id = 'cf960001-0000-0000-0000-000000000000'), 0::bigint,
  'the schedule duty does not open the class''s students');
-- 5 ⛔ öğretmen dolu: tetikleyici görülmeyen dersi de bilir
select throws_ok($$insert into public.schedule_entries (organization_id, class_id, subject_id, membership_id, day_of_week, starts_at, ends_at)
                   values ('cf920001-0000-0000-0000-000000000000', 'cf950003-0000-0000-0000-000000000000', 'cf940001-0000-0000-0000-000000000000',
                           'cf970007-0000-0000-0000-000000000000', 1, '09:00', '09:40')$$,
  null, null, 'a teacher''s clash is still caught');
-- 6 ⛔ başka kurum
select throws_ok($$insert into public.schedule_entries (organization_id, class_id, day_of_week, starts_at, title)
                   values ('cf920002-0000-0000-0000-000000000000', 'cf950004-0000-0000-0000-000000000000', 1, '09:00', 'Etüt')$$,
  '42501', null, 'another institution stays closed');
-- 7 · öğretmen listesi: kurumun yönetici ve öğretmenleri (7)
select is((select count(*) from public.schedule_teacher_options('cf920001-0000-0000-0000-000000000000')), 7::bigint,
  'the form''s teacher list opens for the duty holder');
-- 8 · dersi verenin adı
select is((select display_name from public.class_staff_names(array['cf950002-0000-0000-0000-000000000000'::uuid])
            where membership_id = 'cf970007-0000-0000-0000-000000000000'), 'Kişi 7',
  'and the names of who teaches in scope classes');
-- 9 · sınıfın programını temizler
select is(public.clear_class_schedule('cf950001-0000-0000-0000-000000000000'), 1,
  'and clears a class''s schedule');
-- 10 ⛔ şablon yazamaz
select throws_ok($$select public.save_schedule_template('cf920001-0000-0000-0000-000000000000', null, 'Görevli şablonu', '[]')$$,
  '42501', null, 'writing templates stays with the admin');
reset role;

-- ---- Şube görevlisi (03) ----------------------------------------------------------------
select pg_temp.olarak(3);
-- 11
select is(public.my_schedule_scope('cf920001-0000-0000-0000-000000000000'),
  array['cf950001-0000-0000-0000-000000000000', 'cf950003-0000-0000-0000-000000000000']::uuid[],
  'a branch duty covers that branch and branchless classes');
-- 12 ⛔ başka şube
select throws_ok($$insert into public.schedule_entries (organization_id, class_id, day_of_week, starts_at, title)
                   values ('cf920001-0000-0000-0000-000000000000', 'cf950002-0000-0000-0000-000000000000', 3, '09:00', 'Etüt')$$,
  '42501', null, 'another branch''s class stays closed');
-- 13
select lives_ok($$insert into public.schedule_entries (organization_id, class_id, day_of_week, starts_at, title)
                  values ('cf920001-0000-0000-0000-000000000000', 'cf950003-0000-0000-0000-000000000000', 3, '09:00', 'Etüt')$$,
  'a branchless class is in scope');
-- 14 · şablonu görür
select is((select count(*) from public.schedule_templates where id = (select id from sablon)), 1::bigint,
  'the duty holder sees the institution''s templates');
-- 15 · şablon uygular; görmediği dersten "öğretmen dolu" çıkar
select is(
  (select public.apply_schedule_template((select id from sablon), array['cf950001-0000-0000-0000-000000000000'::uuid], 'fill', false)
     -> 'unassigned' -> 0 ->> 'reason'),
  'teacher_busy', 'applies a template, and a teacher busy in an unseen class is still reported');
-- 16 ⛔ kapsam dışı sınıfa şablon
select throws_ok($$select public.apply_schedule_template((select id from sablon),
                     array['cf950001-0000-0000-0000-000000000000'::uuid, 'cf950002-0000-0000-0000-000000000000'::uuid], 'fill', true)$$,
  '42501', null, 'a template cannot reach a class outside the scope');
-- 17 · uyarılar kapsamda açılır, dışında kapalı
select lives_ok($$select * from public.schedule_entry_warnings('cf950001-0000-0000-0000-000000000000', null, null, 1::smallint, '09:00', '09:40')$$,
  'warnings open for a scope class');
select throws_ok($$select * from public.schedule_entry_warnings('cf950002-0000-0000-0000-000000000000', null, null, 1::smallint, '09:00', '09:40')$$,
  '42501', null, 'and stay closed elsewhere');
reset role;

-- ---- Geçersiz görevler -----------------------------------------------------------------
create function pg_temp.yazamaz(n int) returns boolean language plpgsql as $$
begin
  perform pg_temp.olarak(n);
  insert into public.schedule_entries (organization_id, class_id, day_of_week, starts_at, title)
  values ('cf920001-0000-0000-0000-000000000000', 'cf950001-0000-0000-0000-000000000000', 4, '09:00', 'Etüt');
  return false;
exception when insufficient_privilege then
  return true;
end;
$$;
-- 19–21
select ok(pg_temp.yazamaz(4), 'a teacher without the duty cannot write the schedule');
reset role;
select ok(pg_temp.yazamaz(5), 'an expired duty cannot');
reset role;
select ok(pg_temp.yazamaz(6), 'a password-locked duty holder cannot');
reset role;
-- 22–24 · görevsiz: şablon, öğretmen listesi, şablon uygulama kapalı
select pg_temp.olarak(4);
select is((select count(*) from public.schedule_templates), 0::bigint, 'templates stay hidden without the duty');
select is((select count(*) from public.schedule_teacher_options('cf920001-0000-0000-0000-000000000000')), 0::bigint,
  'and so does the teacher list');
select throws_ok($$select public.apply_schedule_template((select id from sablon), array['cf950001-0000-0000-0000-000000000000'::uuid], 'fill', true)$$,
  'PGRST', null, 'and applying a template (the template is not even found)'); -- Sonradan düzeltme (2026-12-17, göç 20270219000000, T3b-9): P0002 artık PostgREST özel hatasıyla (SQLSTATE PGRST, yanıtta code P0002, HTTP 404/409) fırlatılır.
reset role;

select * from finish();
rollback;
