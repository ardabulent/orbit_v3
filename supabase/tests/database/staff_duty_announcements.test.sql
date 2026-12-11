-- Y3a: "kurum geneline duyuru" görevi (2026-12-11; DECISION_LOG "Y görevlendirme
-- yetkiye bağlanır", madde 4). Görevli kurum geneli duyuru yazar, YALNIZ KENDİ
-- duyurusunu düzenler; görev yalnız bütün kurum kapsamıyla verilir.
--
-- Kurum K (7945): şube A. 01 yönetici; 02 öğretmen (duyuru görevi, bütün kurum);
-- 03 öğretmen (duyuru görevi şubeyle — doğrudan yazıldı, sayılmamalı);
-- 04 görevsiz; 05 süresi geçmiş görev; 06 görevli ama ilk giriş şifresi kilitli.
-- Kurum L (7946): 07 yönetici. Sınıf CK (K'de, kimse okutmuyor).

begin;

create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('cef1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'duyuru-gorev-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;
update public.profiles set must_change_password = (id = 'cef10006-0000-0000-0000-000000000000'),
                           password_expires_at = null
where id::text like 'cef1%';

insert into public.organizations (id, name, slug, code) values
  ('cef20001-0000-0000-0000-000000000000', 'Duyuru Görevi Dershanesi', 'duyuru-gorevi', 7945),
  ('cef20002-0000-0000-0000-000000000000', 'Başka Kurum', 'baska-kurum-duyuru', 7946);
insert into public.branches (id, organization_id, name, is_default) values
  ('cef30001-0000-0000-0000-000000000000', 'cef20001-0000-0000-0000-000000000000', 'A Şubesi', true);
insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('cef7000' || n || '-0000-0000-0000-000000000000')::uuid,
       case when n = 7 then 'cef20002-0000-0000-0000-000000000000'::uuid else 'cef20001-0000-0000-0000-000000000000'::uuid end,
       ('cef1000' || n || '-0000-0000-0000-000000000000')::uuid,
       (case when n in (1, 7) then 'admin' else 'teacher' end)::public.app_role,
       'active'
from generate_series(1, 7) as n;
insert into public.classes (id, organization_id, name) values
  ('cef50001-0000-0000-0000-000000000000', 'cef20001-0000-0000-0000-000000000000', 'CK');

-- Yöneticinin kurum geneli duyurusu (görevli bunu düzenleyememeli).
insert into public.daily_feed_posts (id, organization_id, class_id, title, author_membership_id) values
  ('cef60001-0000-0000-0000-000000000000', 'cef20001-0000-0000-0000-000000000000', null, 'Yönetici duyurusu', 'cef70001-0000-0000-0000-000000000000');

insert into public.staff_duties (organization_id, membership_id, duty, branch_id, ends_on, created_by_membership_id) values
  ('cef20001-0000-0000-0000-000000000000', 'cef70002-0000-0000-0000-000000000000', 'org_announcements', null, null, 'cef70001-0000-0000-0000-000000000000'),
  ('cef20001-0000-0000-0000-000000000000', 'cef70003-0000-0000-0000-000000000000', 'org_announcements', 'cef30001-0000-0000-0000-000000000000', null, 'cef70001-0000-0000-0000-000000000000'),
  ('cef20001-0000-0000-0000-000000000000', 'cef70005-0000-0000-0000-000000000000', 'org_announcements', null, public.orbit_today() - 1, 'cef70001-0000-0000-0000-000000000000'),
  ('cef20001-0000-0000-0000-000000000000', 'cef70006-0000-0000-0000-000000000000', 'org_announcements', null, null, 'cef70001-0000-0000-0000-000000000000');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'cef1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'cef1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;

-- ---- Görevli: yazar ----------------------------------------------------------
select pg_temp.olarak(2);
-- 1
select lives_ok($$insert into public.daily_feed_posts (organization_id, title)
                  values ('cef20001-0000-0000-0000-000000000000', 'Görevli duyurusu')$$,
  'a duty holder posts to the whole institution');
-- 2 · yazar kendisi
select is((select author_membership_id from public.daily_feed_posts where title like 'Görevli duyurusu%'),
  'cef70002-0000-0000-0000-000000000000'::uuid, 'the post is signed with the duty holder''s own membership');
-- 3 ⛔ başkası adına yazamaz (yazar sütunu zaten yazılamaz; kural da kendi üyeliğini şart koşar)
select throws_ok($$insert into public.daily_feed_posts (organization_id, title, author_membership_id)
                   values ('cef20001-0000-0000-0000-000000000000', 'Sahte', 'cef70001-0000-0000-0000-000000000000')$$,
  '42501', null, 'not in someone else''s name');
-- 4 · kendi duyurusunu düzenler
update public.daily_feed_posts set title = 'Görevli duyurusu (düzeltildi)' where title like 'Görevli duyurusu%';
select is((select title from public.daily_feed_posts where title like 'Görevli duyurusu%'),
  'Görevli duyurusu (düzeltildi)', 'and edits their own announcement');
-- 5 ⛔ yöneticinin duyurusu değişmez
update public.daily_feed_posts set title = 'Ele geçirildi' where id = 'cef60001-0000-0000-0000-000000000000';
-- 6 ⛔ kendi duyurusunu sınıfa taşıyamaz
select throws_ok($$update public.daily_feed_posts set class_id = 'cef50001-0000-0000-0000-000000000000'
                   where title like 'Görevli duyurusu%'$$,
  '42501', null, 'cannot move it into a class');
-- 7 ⛔ okutmadığı sınıfa duyuru yazamaz
select throws_ok($$insert into public.daily_feed_posts (organization_id, class_id, title)
                   values ('cef20001-0000-0000-0000-000000000000', 'cef50001-0000-0000-0000-000000000000', 'Sınıfa')$$,
  '42501', null, 'the duty does not open class announcements');
-- 8 · kendi duyurusunu kaldırır
update public.daily_feed_posts set archived_at = now() where title like 'Görevli duyurusu%';
-- 9 ⛔ başka kurum
select throws_ok($$insert into public.daily_feed_posts (organization_id, title)
                   values ('cef20002-0000-0000-0000-000000000000', 'Başka kuruma')$$,
  '42501', null, 'another institution stays closed');
reset role;
select is((select title from public.daily_feed_posts where id = 'cef60001-0000-0000-0000-000000000000'),
  'Yönetici duyurusu', 'someone else''s announcement stays untouched');
select isnt((select archived_at from public.daily_feed_posts where title like 'Görevli duyurusu%'), null,
  'the duty holder removes their own announcement');

-- ---- Geçersiz görevler -----------------------------------------------------------
-- 10–13 ⛔ şubeli görev, görevsiz, süresi geçmiş, şifre kilitli
create function pg_temp.yazamaz(n int) returns boolean language plpgsql as $$
begin
  perform pg_temp.olarak(n);
  insert into public.daily_feed_posts (organization_id, title) values ('cef20001-0000-0000-0000-000000000000', 'Deneme');
  return false;
exception when insufficient_privilege then
  return true;
end;
$$;
select ok(pg_temp.yazamaz(3), 'a branch-scoped announcement duty opens nothing');
reset role;
select ok(pg_temp.yazamaz(4), 'a teacher without the duty cannot post to the institution');
reset role;
select ok(pg_temp.yazamaz(5), 'an expired duty cannot');
reset role;
select ok(pg_temp.yazamaz(6), 'a password-locked duty holder cannot');
reset role;

-- ---- Görev verme ----------------------------------------------------------------
select pg_temp.olarak(1);
-- 14 ⛔ duyuru görevi şubeyle verilmez
select throws_ok($$select public.assign_staff_duty('cef70004-0000-0000-0000-000000000000', 'org_announcements', 'cef30001-0000-0000-0000-000000000000', null)$$,
  'P0001', 'Kurum geneli duyuru görevi yalnız bütün kurum için verilir.', 'the announcement duty is given to the whole institution only');
-- 15 · bütün kurum için verilir
select lives_ok($$select public.assign_staff_duty('cef70004-0000-0000-0000-000000000000', 'org_announcements', null, null)$$,
  'and is given without a branch');
reset role;

select * from finish();
rollback;
