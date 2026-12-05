-- U7 ödeme hatırlatması (2026-12-06).
--
-- Kurum A (açık, hatırlatma açık): öğrenci Ö1 ve velisi V1 (aktif), ikinci
-- velisi V2 (askıda üyelik). Kurum B (hatırlatma kapalı): öğrenci Ö2, velisi V3.
-- A'nın şubesiz yöneticisi Y, şube yöneticisi ŞY.
--
-- Ö1'in planında taksitler: +3 gün, +5 gün, bugün, −1 gün, −10 gün, −2 gün
-- (ödenmiş), +2 gün (arşivlenmiş).

begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('fc1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'odeme-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;
-- 1 V1 · 2 V2 (askıda) · 3 V3 (kurum B) · 4 Y · 5 ŞY · 6 Ö1 · 7 öğretmen
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fc1%';

insert into public.organizations (id, name, slug, code, payment_reminders_enabled)
values ('fc200000-0000-0000-0000-000000000000', 'Ödeme Dershanesi', 'odeme-dershanesi', 7993, true),
       ('fc200001-0000-0000-0000-000000000000', 'Sessiz Dershane', 'sessiz-dershane', 7994, false);
insert into public.branches (id, organization_id, name, is_default)
values ('fc300000-0000-0000-0000-000000000000', 'fc200000-0000-0000-0000-000000000000', 'P Ş1', true);

insert into public.organization_memberships (organization_id, branch_id, user_id, role, status) values
  ('fc200000-0000-0000-0000-000000000000', null, 'fc100001-0000-0000-0000-000000000000', 'parent', 'active'),
  ('fc200000-0000-0000-0000-000000000000', null, 'fc100002-0000-0000-0000-000000000000', 'parent', 'suspended'),
  ('fc200001-0000-0000-0000-000000000000', null, 'fc100003-0000-0000-0000-000000000000', 'parent', 'active'),
  ('fc200000-0000-0000-0000-000000000000', null, 'fc100004-0000-0000-0000-000000000000', 'admin', 'active'),
  ('fc200000-0000-0000-0000-000000000000', 'fc300000-0000-0000-0000-000000000000', 'fc100005-0000-0000-0000-000000000000', 'admin', 'active'),
  ('fc200000-0000-0000-0000-000000000000', null, 'fc100006-0000-0000-0000-000000000000', 'student', 'active'),
  ('fc200000-0000-0000-0000-000000000000', null, 'fc100007-0000-0000-0000-000000000000', 'teacher', 'active');

insert into public.students (id, organization_id, auth_user_id, full_name, student_number) values
  ('fc400001-0000-0000-0000-000000000000', 'fc200000-0000-0000-0000-000000000000', 'fc100006-0000-0000-0000-000000000000', 'Efe Ödemeli', '9401'),
  ('fc400002-0000-0000-0000-000000000000', 'fc200001-0000-0000-0000-000000000000', null, 'Ece Sessiz', '9402');
insert into public.guardians (id, organization_id, auth_user_id, full_name) values
  ('fc500001-0000-0000-0000-000000000000', 'fc200000-0000-0000-0000-000000000000', 'fc100001-0000-0000-0000-000000000000', 'Veli Bir'),
  ('fc500002-0000-0000-0000-000000000000', 'fc200000-0000-0000-0000-000000000000', 'fc100002-0000-0000-0000-000000000000', 'Veli İki'),
  ('fc500003-0000-0000-0000-000000000000', 'fc200001-0000-0000-0000-000000000000', 'fc100003-0000-0000-0000-000000000000', 'Veli Üç');
insert into public.student_guardians (organization_id, student_id, guardian_id) values
  ('fc200000-0000-0000-0000-000000000000', 'fc400001-0000-0000-0000-000000000000', 'fc500001-0000-0000-0000-000000000000'),
  ('fc200000-0000-0000-0000-000000000000', 'fc400001-0000-0000-0000-000000000000', 'fc500002-0000-0000-0000-000000000000'),
  ('fc200001-0000-0000-0000-000000000000', 'fc400002-0000-0000-0000-000000000000', 'fc500003-0000-0000-0000-000000000000');

insert into public.payment_plans (id, organization_id, student_id, name, total_amount) values
  ('fc600001-0000-0000-0000-000000000000', 'fc200000-0000-0000-0000-000000000000', 'fc400001-0000-0000-0000-000000000000', 'YKS', 20000),
  ('fc600002-0000-0000-0000-000000000000', 'fc200001-0000-0000-0000-000000000000', 'fc400002-0000-0000-0000-000000000000', 'LGS', 5000);

insert into public.installments (organization_id, plan_id, sequence_no, due_date, amount, paid_at, archived_at) values
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 1, public.orbit_today() + 3, 2500, null, null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 2, public.orbit_today() + 5, 2500, null, null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 3, public.orbit_today(), 2500.50, null, null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 4, public.orbit_today() - 1, 2500, null, null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 5, public.orbit_today() - 10, 2500, null, null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 6, public.orbit_today() - 2, 2500, now(), null),
  ('fc200000-0000-0000-0000-000000000000', 'fc600001-0000-0000-0000-000000000000', 7, public.orbit_today() + 2, 2500, null, now()),
  ('fc200001-0000-0000-0000-000000000000', 'fc600002-0000-0000-0000-000000000000', 1, public.orbit_today(), 5000, null, null);

select public.internal_notify_payment_reminders();

-- 1 · Doğru taksitler, doğru başlıklar
select set_eq(
  $$select title || '|' || split_part(body, ' taksit', 1) from public.notifications
    where kind = 'payment' and user_id = 'fc100001-0000-0000-0000-000000000000'$$,
  $$values ('Taksit hatırlatması|Efe Ödemeli · 1.'),
           ('Bugün son ödeme günü|Efe Ödemeli · 3.'),
           ('Ödemesi geciken taksit|Efe Ödemeli · 4.')$$,
  'the guardian is told 3 days before, on the due day and once overdue; not 5 days ahead, not 10 days late'
);

-- 2 · Tutar ve tarih Türkçe
select is(
  (select body from public.notifications
    where kind = 'payment' and user_id = 'fc100001-0000-0000-0000-000000000000'
      and title = 'Bugün son ödeme günü'),
  'Efe Ödemeli · 3. taksit 2.500,50 ₺, vade ' || to_char(public.orbit_today(), 'DD.MM.YYYY'),
  'the amount and the date are written the Turkish way'
);

-- 3 · Kayıt ve Ödemeler'e götürür
select ok(
  (select bool_and(section = 'Kayıt ve Ödemeler') from public.notifications
    where kind = 'payment' and user_id::text like 'fc1%'),
  'a reminder opens Kayıt ve Ödemeler'
);

-- 4 · Askıdaki veli, öğrenci, öğretmen ve yönetici almaz
select is(
  (select count(*)::int from public.notifications
    where kind = 'payment'
      and user_id in ('fc100002-0000-0000-0000-000000000000', 'fc100004-0000-0000-0000-000000000000',
                      'fc100005-0000-0000-0000-000000000000', 'fc100006-0000-0000-0000-000000000000',
                      'fc100007-0000-0000-0000-000000000000')),
  0,
  'a suspended guardian, the student, the teacher and the admins are not told'
);

-- 5 · Hatırlatması kapalı kurum
select is(
  (select count(*)::int from public.notifications
    where kind = 'payment' and user_id = 'fc100003-0000-0000-0000-000000000000'),
  0,
  'an institution that turned reminders off sends none'
);

-- 6 · İkinci çalışma yeni bir şey yazmaz (okunmamış da, okunmuş da)
update public.notifications set read_at = now()
where kind = 'payment' and user_id = 'fc100001-0000-0000-0000-000000000000'
  and title = 'Taksit hatırlatması';
select is(public.internal_notify_payment_reminders(), 0, 'a second run the same day writes nothing');
select is(
  (select count(*)::int from public.notifications
    where kind = 'payment' and user_id = 'fc100001-0000-0000-0000-000000000000'),
  3,
  'even a reminder already read is not sent again'
);

-- 8 · Okunmamış önceki aşama sonraki aşamayı engellemez: "3 gün önce" okunmadan
-- vade gelir (taksit 1'in vadesi bugüne çekilir).
update public.notifications set read_at = null where kind = 'payment';
update public.installments set due_date = public.orbit_today()
where plan_id = 'fc600001-0000-0000-0000-000000000000' and sequence_no = 1;
select is(public.internal_notify_payment_reminders(), 1,
  'an unread earlier reminder does not block the due-day reminder of the same installment');

-- 9 · Ödenen taksit için gecikme bildirimi gitmez
update public.installments set paid_at = now()
where plan_id = 'fc600001-0000-0000-0000-000000000000' and sequence_no = 2;
update public.installments set due_date = public.orbit_today() - 1
where plan_id = 'fc600001-0000-0000-0000-000000000000' and sequence_no = 2;
select is(public.internal_notify_payment_reminders(), 0, 'a paid installment is never reminded');

-- 10 · Yalnız zamanlanmış iş çağırır
select ok(
  not has_function_privilege('authenticated', 'public.internal_notify_payment_reminders()', 'EXECUTE'),
  'users cannot run the reminder job'
);

-- 11 · İş her gün 06:00 UTC'de
select is(
  (select schedule from cron.job where jobname = 'orbit-odeme-hatirlatmasi'),
  '0 6 * * *',
  'the job runs every day at 06:00 UTC (09:00 in Türkiye)'
);

-- Kurum ayarı ---------------------------------------------------------------
create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
end $$;

-- 12 · Şubesiz yönetici okur ve kapatır
select pg_temp.olarak('fc100004-0000-0000-0000-000000000000');
select is(public.payment_reminder_setting(), true, 'the institution admin sees reminders are on');
select lives_ok($$select public.set_payment_reminders(false)$$, 'the institution admin turns reminders off');
reset role;

-- 14 · Denetim kaydı
select is(
  (select metadata from public.audit_events
    where organization_id = 'fc200000-0000-0000-0000-000000000000'
      and action = 'payment_reminders.updated'),
  '{"enabled": false}'::jsonb,
  'turning reminders off leaves an audit trace'
);

-- 15 · ⛔ Şube yöneticisi değiştiremez
select pg_temp.olarak('fc100005-0000-0000-0000-000000000000');
select throws_ok($$select public.set_payment_reminders(true)$$, '42501', null,
  'a branch admin cannot change the setting');
reset role;

-- 16 · ⛔ Veli değiştiremez
select pg_temp.olarak('fc100001-0000-0000-0000-000000000000');
select throws_ok($$select public.set_payment_reminders(true)$$, '42501', null,
  'a guardian cannot change the setting');
reset role;

select * from finish();
rollback;
