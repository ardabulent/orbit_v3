-- GH5: görevlendirme ekranı (2026-12-07). Y1'den (2026-12-11) beri ödeme görevleri yetki verir;
-- yetki testleri staff_duty_payments.test.sql'de.
--
-- Kurum K (7931): 01 yönetici, 02 öğretmen, 03 öğretmen (askıda), 04 veli.
-- Kurum L (7932): 05 yönetici.

begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cad1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 5) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'cad1%';
update public.profiles set display_name = 'Ayşe Görevli' where id = 'cad10002-0000-0000-0000-000000000000';
insert into public.organizations (id, name, slug, code) values
  ('cad20001-0000-0000-0000-000000000000', 'Görev Dershanesi', 'gorev-dershanesi', 7931),
  ('cad20002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-gorev', 7932);
insert into public.branches (id, organization_id, name, is_default) values
  ('cad30001-0000-0000-0000-000000000000', 'cad20001-0000-0000-0000-000000000000', 'Merkez', true),
  ('cad30002-0000-0000-0000-000000000000', 'cad20002-0000-0000-0000-000000000000', 'Merkez', true);
insert into public.organization_memberships (id, organization_id, user_id, role, status) values
  ('cad70001-0000-0000-0000-000000000000', 'cad20001-0000-0000-0000-000000000000', 'cad10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('cad70002-0000-0000-0000-000000000000', 'cad20001-0000-0000-0000-000000000000', 'cad10002-0000-0000-0000-000000000000', 'teacher', 'active'),
  ('cad70003-0000-0000-0000-000000000000', 'cad20001-0000-0000-0000-000000000000', 'cad10003-0000-0000-0000-000000000000', 'teacher', 'suspended'),
  ('cad70004-0000-0000-0000-000000000000', 'cad20001-0000-0000-0000-000000000000', 'cad10004-0000-0000-0000-000000000000', 'parent', 'active'),
  ('cad70005-0000-0000-0000-000000000000', 'cad20002-0000-0000-0000-000000000000', 'cad10005-0000-0000-0000-000000000000', 'admin', 'active');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'cad1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'cad1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

select pg_temp.olarak(1);
-- 1
select lives_ok($$select public.assign_staff_duty('cad70002-0000-0000-0000-000000000000', 'payments_view', null, null)$$,
  'an administrator assigns a duty to a teacher');
-- 2 · şube kapsamlı ve süreli
select lives_ok($$select public.assign_staff_duty('cad70002-0000-0000-0000-000000000000', 'schedule_edit', 'cad30001-0000-0000-0000-000000000000', public.orbit_today() + 30)$$,
  'a duty can be limited to a branch and a date');
-- 3 ⛔ aynısı ikinci kez
select throws_ok($$select public.assign_staff_duty('cad70002-0000-0000-0000-000000000000', 'payments_view', null, null)$$,
  'P0001', null, 'the same duty cannot be given twice');
-- 4 ⛔ askıdaki öğretmen / veli
select throws_ok($$select public.assign_staff_duty('cad70003-0000-0000-0000-000000000000', 'all_classes', null, null)$$,
  'P0001', null, 'a suspended teacher gets no duty');
-- 5 ⛔ başka kurumun şubesi
select throws_ok($$select public.assign_staff_duty('cad70002-0000-0000-0000-000000000000', 'all_classes', 'cad30002-0000-0000-0000-000000000000', null)$$,
  'P0001', null, 'another institution''s branch is refused');
-- 6
select results_eq($$select display_name, jsonb_array_length(duties) from public.staff_duties_of('cad20001-0000-0000-0000-000000000000')$$,
  $$values ('Ayşe Görevli'::text, 2)$$, 'the list shows active teachers and their duties');
-- 7 · denetim kaydı
select is((select count(*)::int from public.audit_events where action = 'staff_duty.assigned'
           and organization_id = 'cad20001-0000-0000-0000-000000000000'), 2, 'each assignment is audited');
-- 8 · geri al: arşivlenir, listeden düşer
reset role;
create temp table silinecek as
  select id from public.staff_duties where duty = 'payments_view' and membership_id = 'cad70002-0000-0000-0000-000000000000';
grant select on silinecek to authenticated;
select pg_temp.olarak(1);
select public.remove_staff_duty((select id from silinecek));
select is((select jsonb_array_length(duties) from public.staff_duties_of('cad20001-0000-0000-0000-000000000000')), 1,
  'a removed duty leaves the list but the row stays');

reset role;
select pg_temp.olarak(2);
-- 9 ⛔ öğretmen kendine görev veremez
select throws_ok($$select public.assign_staff_duty('cad70002-0000-0000-0000-000000000000', 'payments_manage', null, null)$$,
  '42501', null, 'a teacher cannot assign duties');
-- 10 ⛔ tablo doğrudan okunamaz
select throws_ok($$select count(*) from public.staff_duties$$, '42501', null, 'the table is locked');

reset role;
select pg_temp.olarak(5);
-- 11 ⛔ başka kurumun yöneticisi
select throws_ok($$select * from public.staff_duties_of('cad20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'another institution''s administrator cannot list them');

reset role;
-- 12 · Y1'den beri: tabloyu yalnız görev çekirdeği okur; hiçbir kural doğrudan okumaz
select is((select count(*)::int from pg_policies where qual ilike '%staff_duties%' or with_check ilike '%staff_duties%')
          + (select count(*)::int from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.prosrc ilike '%staff_duties%'
               and p.proname not in ('staff_duties_of', 'assign_staff_duty', 'remove_staff_duty',
                                     'internal_organization_content_tables', 'internal_delete_organization',
                                     'current_user_valid_duties', 'my_staff_duties',
                                     -- 2026-12-26: Öğretmenler listesi görev adlarını yalnız
                                     -- yöneticiye gösterir; yetki vermez.
                                     'teacher_directory')),
  0, 'only the duty core reads duties; no policy reads the table directly');

select * from finish();
rollback;
