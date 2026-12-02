-- Pazartesi "Haftalık raporunuz hazır" bildirimi (2026-12-02).
--
-- 1  Açık kurumun aktif üyeleri bildirim alır (askıdaki üye almaz).
-- 2  Kapatılmış kurumun üyesi almaz.
-- 3  Aynı hafta ikinci çalışma kimseye yeniden yazmaz.
-- 4  Bildirim Haftalık Rapor sekmesine götürür ve geçen haftayı yazar.
-- 5  İş her pazartesi 03:00 UTC'de zamanlı.
-- 6  Fonksiyonu yalnız zamanlanmış iş çağırır (authenticated çağıramaz).

begin;

create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('eb100000-0000-0000-0000-0000000eb1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'haftalik-' || n || '@example.test', '', now(), now()
from generate_series(1, 4) as n;

insert into public.organizations (id, name, slug, code, archived_at)
values ('eb200000-0000-0000-0000-0000000eb201', 'Haftalık Açık', 'haftalik-acik', 7985, null),
       ('eb200000-0000-0000-0000-0000000eb202', 'Haftalık Kapalı', 'haftalik-kapali', 7986, now());

insert into public.branches (id, organization_id, name, is_default)
values ('eb300000-0000-0000-0000-0000000eb301', 'eb200000-0000-0000-0000-0000000eb201', 'Merkez', true),
       ('eb300000-0000-0000-0000-0000000eb302', 'eb200000-0000-0000-0000-0000000eb202', 'Merkez', true);

-- 01 yönetici, 02 öğrenci (açık kurum, aktif) · 03 askıda öğretmen · 04 kapalı kurum yöneticisi
insert into public.organization_memberships (organization_id, user_id, role, status)
values
  ('eb200000-0000-0000-0000-0000000eb201', 'eb100000-0000-0000-0000-0000000eb101', 'admin', 'active'),
  ('eb200000-0000-0000-0000-0000000eb201', 'eb100000-0000-0000-0000-0000000eb102', 'student', 'active'),
  ('eb200000-0000-0000-0000-0000000eb201', 'eb100000-0000-0000-0000-0000000eb103', 'teacher', 'suspended'),
  ('eb200000-0000-0000-0000-0000000eb202', 'eb100000-0000-0000-0000-0000000eb104', 'admin', 'active');

select public.internal_notify_weekly_report();

-- 1
select set_eq(
  $$select user_id from public.notifications
    where kind = 'weekly_report' and user_id::text like 'eb100000%'$$,
  $$values ('eb100000-0000-0000-0000-0000000eb101'::uuid),
           ('eb100000-0000-0000-0000-0000000eb102'::uuid)$$,
  'active members of an open institution are told; a suspended member is not'
);

-- 2
select is(
  (select count(*)::int from public.notifications
   where kind = 'weekly_report' and user_id = 'eb100000-0000-0000-0000-0000000eb104'),
  0, 'a closed institution is skipped');

-- 3
select public.internal_notify_weekly_report();
select is(
  (select count(*)::int from public.notifications
   where kind = 'weekly_report' and user_id::text like 'eb100000%'),
  2, 'a second run in the same week writes nothing new');

-- 4
select ok(
  (select section = 'Haftalık Rapor'
      and title = 'Haftalık raporunuz hazır'
      and body like '%' || to_char(
            public.orbit_today() - (extract(isodow from public.orbit_today())::int - 1) - 1,
            'DD.MM.YYYY') || '%'
   from public.notifications
   where kind = 'weekly_report' and user_id = 'eb100000-0000-0000-0000-0000000eb101'),
  'the notification opens Haftalık Rapor and names last week (ending last Sunday)');

-- 5
select is(
  (select schedule from cron.job where jobname = 'orbit-haftalik-rapor-bildirimi'),
  '0 3 * * 1', 'the job runs every Monday at 03:00 UTC (06:00 Turkey)');

-- 6
select is(
  has_function_privilege('authenticated', 'public.internal_notify_weekly_report()', 'execute'),
  false, 'only the scheduler calls it');

select * from finish();
rollback;
