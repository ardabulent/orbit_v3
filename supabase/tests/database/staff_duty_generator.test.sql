-- Y3c: program oluşturucu bütün kurum "ders programını düzenler" görevine açılır
-- (2026-12-11; DECISION_LOG "Y görevlendirme yetkiye bağlanır", madde 5).
-- Görevli okur, uygular, geri alır; ders saatleri, haftalık ders sayısı ve
-- sınıfın dersliği yöneticide kalır. Şubeli görev oluşturucuyu açmaz.
--
-- Kurum K (7949): şube A. 01 yönetici; 02 öğretmen (program görevi, bütün kurum);
-- 03 öğretmen (program görevi, A şubesi); 04 görevsiz; 05 görevli ama şifresi kilitli.
-- Sınıf C1, ders S (haftada 1 saat).

begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cfa1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'olusturucu-gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;
update public.profiles set must_change_password = (id = 'cfa10005-0000-0000-0000-000000000000'),
                           password_expires_at = null
where id::text like 'cfa1%';

insert into public.organizations (id, name, slug, code) values
  ('cfa20001-0000-0000-0000-000000000000', 'Oluşturucu Görevi Dershanesi', 'olusturucu-gorevi', 7949);
insert into public.branches (id, organization_id, name, is_default) values
  ('cfa30001-0000-0000-0000-000000000000', 'cfa20001-0000-0000-0000-000000000000', 'A Şubesi', true);
insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('cfa7000' || n || '-0000-0000-0000-000000000000')::uuid,
       'cfa20001-0000-0000-0000-000000000000'::uuid,
       ('cfa1000' || n || '-0000-0000-0000-000000000000')::uuid,
       (case when n = 1 then 'admin' else 'teacher' end)::public.app_role,
       'active'
from generate_series(1, 5) as n;
insert into public.classes (id, organization_id, name) values
  ('cfa50001-0000-0000-0000-000000000000', 'cfa20001-0000-0000-0000-000000000000', 'C1');
insert into public.subjects (id, organization_id, name) values
  ('cfa40001-0000-0000-0000-000000000000', 'cfa20001-0000-0000-0000-000000000000', 'Matematik');
insert into public.class_weekly_hours (organization_id, class_id, subject_id, hours) values
  ('cfa20001-0000-0000-0000-000000000000', 'cfa50001-0000-0000-0000-000000000000', 'cfa40001-0000-0000-0000-000000000000', 1);

insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id) values
  ('cfa20001-0000-0000-0000-000000000000', 'cfa70002-0000-0000-0000-000000000000', 'schedule_edit', null, null, 'cfa70001-0000-0000-0000-000000000000'),
  ('cfa20001-0000-0000-0000-000000000000', 'cfa70003-0000-0000-0000-000000000000', 'schedule_edit', 'cfa30001-0000-0000-0000-000000000000', null, 'cfa70001-0000-0000-0000-000000000000'),
  ('cfa20001-0000-0000-0000-000000000000', 'cfa70005-0000-0000-0000-000000000000', 'schedule_edit', null, null, 'cfa70001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'cfa1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'cfa1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- ---- Bütün kurum görevlisi (02) ----------------------------------------------------------
select pg_temp.olarak(2);
-- 1
select lives_ok($$select * from public.lesson_timetable('cfa20001-0000-0000-0000-000000000000')$$,
  'an institution-wide schedule duty reads the lesson hours');
-- 2
select is((select count(*) from public.schedule_generator_lessons('cfa20001-0000-0000-0000-000000000000')), 1::bigint,
  'and the classes'' weekly lessons');
-- 3
select lives_ok($$select * from public.generator_unavailability('cfa20001-0000-0000-0000-000000000000')$$,
  'and teachers'' unavailability');
-- 4
select lives_ok($$select public.apply_generated_schedule('cfa20001-0000-0000-0000-000000000000', 'balanced',
    '{cfa50001-0000-0000-0000-000000000000}',
    jsonb_build_array(jsonb_build_object('class_id', 'cfa50001-0000-0000-0000-000000000000',
      'subject_id', 'cfa40001-0000-0000-0000-000000000000', 'membership_id', null, 'room_id', null,
      'day_of_week', 1, 'starts_at', '09:00', 'ends_at', '09:40')))$$,
  'and applies a suggestion');
-- 5
select is((select created_count from public.last_generated_schedule('cfa20001-0000-0000-0000-000000000000')), 1,
  'and sees the last application');
-- 6–8 ⛔ ayarlar yöneticide
select throws_ok($$select public.set_lesson_timetable('cfa20001-0000-0000-0000-000000000000', '{1,2,3}', '09:00', 40::smallint, 10::smallint, 6::smallint, null, 0::smallint)$$,
  '42501', null, 'the lesson hours stay with the admin');
select throws_ok($$select public.set_class_weekly_hours('cfa50001-0000-0000-0000-000000000000', 'cfa40001-0000-0000-0000-000000000000', 3::smallint)$$,
  '42501', null, 'and so do the weekly hours');
select throws_ok($$select public.set_class_default_room('cfa50001-0000-0000-0000-000000000000', null)$$,
  '42501', null, 'and the class''s room');
reset role;
select set_config('y3c.run', (select id::text from public.schedule_generator_runs
  where organization_id = 'cfa20001-0000-0000-0000-000000000000'), true);
select pg_temp.olarak(2);
-- 9
select lives_ok(format($$select public.undo_generated_schedule(%L)$$, current_setting('y3c.run')),
  'the duty holder undoes the last application');
reset role;
-- 10
select is((select count(*) from public.schedule_entries
            where class_id = 'cfa50001-0000-0000-0000-000000000000' and archived_at is null), 0::bigint,
  'and the generated lesson is gone');

-- ---- Şube görevi, görevsiz, şifre kilitli: oluşturucu kapalı -------------------------------
create function pg_temp.kapali(n int) returns boolean language plpgsql as $$
begin
  perform pg_temp.olarak(n);
  perform * from public.schedule_generator_lessons('cfa20001-0000-0000-0000-000000000000');
  return false;
exception when insufficient_privilege then
  return true;
end;
$$;
-- 11–13
select ok(pg_temp.kapali(3), 'a branch-scoped schedule duty does not open the generator');
reset role;
select ok(pg_temp.kapali(4), 'a teacher without the duty cannot use it');
reset role;
select ok(pg_temp.kapali(5), 'a password-locked duty holder cannot');
reset role;
-- 14–15 ⛔ şube görevlisi uygulayamaz, geri alamaz
select pg_temp.olarak(3);
select throws_ok($$select public.apply_generated_schedule('cfa20001-0000-0000-0000-000000000000', 'balanced',
    '{cfa50001-0000-0000-0000-000000000000}', '[]'::jsonb)$$,
  '42501', null, 'a branch duty cannot apply');
select throws_ok(format($$select public.undo_generated_schedule(%L)$$, current_setting('y3c.run')),
  '42501', null, 'nor undo');
reset role;
-- 16 · yardımcı istemciye kapalı
select ok(not has_function_privilege('authenticated', 'public.internal_may_generate_schedule(uuid)', 'execute'),
  'the helper is not callable from the client');

select * from finish();
rollback;
