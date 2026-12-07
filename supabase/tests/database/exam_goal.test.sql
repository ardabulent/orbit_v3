-- GH8: "Sınavım" kartı (2026-12-07).
--
-- Kurum K (7929): 01 öğrenci Ece (hesaplı), 02 öğrenci Can (hesaplı),
-- 03 yönetici, 04 veli (Ece'nin). Kurum L (7930): 05 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('c9d1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'sinavim-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'c9d1%';
insert into public.organizations (id, name, slug, code) values
  ('c9d20001-0000-0000-0000-000000000000', 'Sınavım Dershanesi', 'sinavim-dershanesi', 7929),
  ('c9d20002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-sinavim', 7930);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('c9d70001-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'c9d10001-0000-0000-0000-000000000000', 'student', 'active'),
  ('c9d70002-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'c9d10002-0000-0000-0000-000000000000', 'student', 'active'),
  ('c9d70003-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'c9d10003-0000-0000-0000-000000000000', 'admin', 'active'),
  ('c9d70004-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'c9d10004-0000-0000-0000-000000000000', 'parent', 'active'),
  ('c9d70005-0000-0000-0000-000000000000', 'c9d20002-0000-0000-0000-000000000000', 'c9d10005-0000-0000-0000-000000000000', 'admin', 'active');
insert into public.students (id, organization_id, full_name, auth_user_id) values
  ('c9d30001-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'Ece Hedef', 'c9d10001-0000-0000-0000-000000000000'),
  ('c9d30002-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'Can Hedef', 'c9d10002-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('c9d40001-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'Veli Hedef', 'c9d10004-0000-0000-0000-000000000000');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('c9d20001-0000-0000-0000-000000000000', 'c9d30001-0000-0000-0000-000000000000', 'c9d40001-0000-0000-0000-000000000000');
-- Öğretmenin/yöneticinin daha önce girdiği toplam hedef
insert into public.student_targets (organization_id, student_id, subject_id, target_net, set_by_membership_id)
values ('c9d20001-0000-0000-0000-000000000000', 'c9d30001-0000-0000-0000-000000000000', null, 70, 'c9d70003-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'c9d1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'c9d1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

select pg_temp.olarak(1);
-- 1
select lives_ok($$select public.save_my_exam_goal('YKS', 'Sayısal', public.orbit_today() + 190, 'Boğaziçi Üniversitesi', 'Bilgisayar Mühendisliği', 85)$$,
  'a student writes their own exam goal');
-- 2 · Tek kayıt: hedef net öğretmenin satırını günceller, yeni satır açılmaz
select results_eq($$select count(*)::int, max(target_net) from public.student_targets
                    where student_id = 'c9d30001-0000-0000-0000-000000000000' and subject_id is null$$,
  $$values (1, 85.00::numeric)$$, 'the goal net updates the single total target row');
-- 3
select is((public.exam_goal_of('c9d30001-0000-0000-0000-000000000000') -> 'goal' ->> 'target_school'),
  'Boğaziçi Üniversitesi', 'the student reads the card');
-- 4 ⛔ geçmiş tarih
select throws_ok($$select public.save_my_exam_goal('YKS', null, public.orbit_today() - 1, null, null, null)$$,
  'P0001', null, 'an exam date in the past is refused');
-- 5 ⛔ "Diğer" adsız
select throws_ok($$select public.save_my_exam_goal('diger', '  ', null, null, null, null)$$,
  'P0001', null, 'an "other" exam needs a name');
-- 6 ⛔ hedef net aralık dışı
select throws_ok($$select public.save_my_exam_goal('LGS', null, null, null, null, 250)$$,
  'P0001', null, 'a goal net above 200 is refused');
-- 7 · Hedef net boş bırakılırsa öğretmenin hedefi silinmez
select public.save_my_exam_goal('YKS', 'Sayısal', null, null, null, null);
select is((select target_net from public.student_targets where student_id = 'c9d30001-0000-0000-0000-000000000000' and subject_id is null),
  85.00::numeric, 'leaving the goal net empty keeps the existing target');
-- 8 · Doğrudan tabloya yazılamaz
select throws_ok($$insert into public.student_exam_goals (student_id, organization_id, exam_type, updated_by_membership_id)
                   values ('c9d30002-0000-0000-0000-000000000000', 'c9d20001-0000-0000-0000-000000000000', 'YKS', 'c9d70001-0000-0000-0000-000000000000')$$,
  '42501', null, 'the table is not writable directly');

reset role;
select pg_temp.olarak(2);
-- 9 · Başka öğrencinin kartını göremez
select is(public.exam_goal_of('c9d30001-0000-0000-0000-000000000000'), null,
  'another student cannot read the card');

reset role;
select pg_temp.olarak(4);
-- 10 · Veli çocuğunun kartını okur
select is((public.exam_goal_of('c9d30001-0000-0000-0000-000000000000') -> 'goal' ->> 'exam_type'), 'YKS',
  'the guardian reads their child''s card');
-- 11 ⛔ veli yazamaz (öğrenci değil)
select throws_ok($$select public.save_my_exam_goal('YKS', null, null, null, null, 90)$$,
  '42501', null, 'a guardian cannot write the goal');

reset role;
select pg_temp.olarak(3);
-- 12 · Yönetici okur
select is((public.exam_goal_of('c9d30001-0000-0000-0000-000000000000') ->> 'target_net')::numeric, 85.00::numeric,
  'the administrator reads the card and the shared target');

reset role;
select pg_temp.olarak(5);
-- 13 · Başka kurumun yöneticisi göremez
select is(public.exam_goal_of('c9d30001-0000-0000-0000-000000000000'), null,
  'another institution''s administrator cannot read it');

select * from finish();
rollback;
