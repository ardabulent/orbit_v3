-- Bildirimler ve kapanan birebir mesajlaşma.
--
-- 2026-10-12 (göç 20261031000000): mesajlaşma ve bildirimler.
-- 2026-12-05 (U6, göç 20261218000000): birebir mesajlaşma KAPANDI; yerine
-- maskottaki tek cevaplı soru formu (`faq_questions.test.sql`). Eski 1–9
-- (kim kime yazar, mesaj bildirimi, okundu) kaldırıldı; yerine kapalılık:
--
--   1     ⛔ Beş mesajlaşma fonksiyonu kullanıcıya kapalı.
--   2     ⛔ Veli öğretmenle sohbet başlatamaz (çağrı reddedilir).
--   3     ⛔ Sohbet ve mesaj tabloları okunamaz, yazılamaz.
--   4     `internal_can_message` durur (soru formu kullanır), kullanıcıya kapalı.
--   5     Ödev verilince sınıfın öğrencisine ve velisine bildirim düşer;
--         ⛔ başka sınıfın velisine düşmez.
--   6     Devamsızlık yalnız veliye bildirilir, öğrenciye değil.
--   7     "Yalnız öğretmenler" duyurusu veliye bildirim üretmez.
--   8     Herkes yalnız kendi bildirimini görür.

begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('a' || n || '000000-0000-0000-0000-00000000a' || n || '00')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'msj-' || n || '@example.test', '', now(), now()
from generate_series(1, 7) as n;
-- 1 yönetici · 2 öğretmen (11-A) · 3 başka öğretmen · 4 öğrenci (11-A)
-- 5 veli (öğrenci 4'ün) · 6 başka veli (12-B) · 7 başka öğrenci (12-B)
update public.profiles set display_name = 'Kişi ' || right(id::text, 3);
update public.profiles set display_name = 'Ayşe Öğretmen' where id = 'a2000000-0000-0000-0000-00000000a200';

insert into public.organizations (id, name, slug, code)
values ('a9000000-0000-0000-0000-00000000a900', 'Mesaj Dershanesi', 'mesaj-dershanesi', 8935);

insert into public.organization_memberships (id, organization_id, user_id, role, status)
select ('a' || n || '100000-0000-0000-0000-00000000a' || n || '10')::uuid,
       'a9000000-0000-0000-0000-00000000a900',
       ('a' || n || '000000-0000-0000-0000-00000000a' || n || '00')::uuid,
       (array['admin','teacher','teacher','student','parent','parent','student'])[n]::public.app_role,
       'active'
from generate_series(1, 7) as n;

insert into public.subjects (id, organization_id, name)
values ('a9100000-0000-0000-0000-00000000a910', 'a9000000-0000-0000-0000-00000000a900', 'Fizik');
insert into public.classes (id, organization_id, name)
values ('a9200000-0000-0000-0000-00000000a920', 'a9000000-0000-0000-0000-00000000a900', '11-A'),
       ('a9300000-0000-0000-0000-00000000a930', 'a9000000-0000-0000-0000-00000000a900', '12-B');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('a9000000-0000-0000-0000-00000000a900', 'a9200000-0000-0000-0000-00000000a920',
        'a2100000-0000-0000-0000-00000000a210', 'a9100000-0000-0000-0000-00000000a910');

insert into public.students (id, organization_id, full_name, auth_user_id)
values ('a9400000-0000-0000-0000-00000000a940', 'a9000000-0000-0000-0000-00000000a900', 'Can Öğrenci',
        'a4000000-0000-0000-0000-00000000a400'),
       ('a9500000-0000-0000-0000-00000000a950', 'a9000000-0000-0000-0000-00000000a900', 'Ece Öğrenci',
        'a7000000-0000-0000-0000-00000000a700');
insert into public.class_enrollments (organization_id, class_id, student_id)
values ('a9000000-0000-0000-0000-00000000a900', 'a9200000-0000-0000-0000-00000000a920', 'a9400000-0000-0000-0000-00000000a940'),
       ('a9000000-0000-0000-0000-00000000a900', 'a9300000-0000-0000-0000-00000000a930', 'a9500000-0000-0000-0000-00000000a950');
insert into public.guardians (id, organization_id, full_name, auth_user_id)
values ('a9600000-0000-0000-0000-00000000a960', 'a9000000-0000-0000-0000-00000000a900', 'Canın Velisi',
        'a5000000-0000-0000-0000-00000000a500'),
       ('a9700000-0000-0000-0000-00000000a970', 'a9000000-0000-0000-0000-00000000a900', 'Ece''nin Velisi',
        'a6000000-0000-0000-0000-00000000a600');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('a9000000-0000-0000-0000-00000000a900', 'a9400000-0000-0000-0000-00000000a940', 'a9600000-0000-0000-0000-00000000a960'),
       ('a9000000-0000-0000-0000-00000000a900', 'a9500000-0000-0000-0000-00000000a950', 'a9700000-0000-0000-0000-00000000a970');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', kisi::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
end $$;

-- 1
select ok(
  not has_function_privilege('authenticated', 'public.start_conversation(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.send_message(uuid, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.list_conversations()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.list_message_contacts()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.mark_conversation_read(uuid)', 'EXECUTE'),
  'one-to-one messaging functions are closed to users');

-- 2
select pg_temp.olarak('a5000000-0000-0000-0000-00000000a500');
select throws_ok(
  $$select public.start_conversation('a2100000-0000-0000-0000-00000000a210')$$,
  '42501', null, 'a guardian can no longer start a conversation, even with their child''s teacher');
reset role;

-- 3
select ok(
  not has_table_privilege('authenticated', 'public.messages', 'SELECT')
  and not has_table_privilege('authenticated', 'public.conversations', 'SELECT')
  and not has_table_privilege('authenticated', 'public.messages', 'INSERT')
  and not has_table_privilege('authenticated', 'public.conversations', 'INSERT')
  and not has_table_privilege('authenticated', 'public.notifications', 'UPDATE'),
  'conversations and messages can be neither read nor written');

-- 4
select ok(
  to_regprocedure('public.internal_can_message(uuid, uuid)') is not null
  and not has_function_privilege('authenticated', 'public.internal_can_message(uuid, uuid)', 'EXECUTE'),
  'the who-may-ask-whom rule stays for the question form, closed to users');

-- 5
insert into public.homework_assignments (organization_id, class_id, title, due_date)
values ('a9000000-0000-0000-0000-00000000a900', 'a9200000-0000-0000-0000-00000000a920',
        'Kuvvet soruları', public.orbit_today() + 3);
select is(
  (select array_agg(user_id order by user_id) from public.notifications where kind = 'homework' and created_at >= now()),
  array['a4000000-0000-0000-0000-00000000a400', 'a5000000-0000-0000-0000-00000000a500']::uuid[],
  'homework notifies the class''s student and guardian only');

-- 6
insert into public.attendance_sessions (id, organization_id, class_id, session_date)
values ('a9800000-0000-0000-0000-00000000a980', 'a9000000-0000-0000-0000-00000000a900',
        'a9200000-0000-0000-0000-00000000a920', public.orbit_today());
insert into public.attendance_records (organization_id, session_id, student_id, status)
values ('a9000000-0000-0000-0000-00000000a900', 'a9800000-0000-0000-0000-00000000a980',
        'a9400000-0000-0000-0000-00000000a940', 'absent');
select is(
  (select array_agg(user_id) from public.notifications where kind = 'attendance' and created_at >= now()),
  array['a5000000-0000-0000-0000-00000000a500']::uuid[],
  'an absence is told to the guardian, not the student');

-- 7
insert into public.daily_feed_posts (organization_id, title, body, author_membership_id, audience)
values ('a9000000-0000-0000-0000-00000000a900', 'Öğretmenler toplantısı', 'Cuma',
        'a1100000-0000-0000-0000-00000000a110', 'staff');
select is(
  (select array_agg(user_id order by user_id) from public.notifications where kind = 'announcement' and created_at >= now()),
  array['a2000000-0000-0000-0000-00000000a200', 'a3000000-0000-0000-0000-00000000a300']::uuid[],
  'a staff-only announcement notifies teachers only, not its author or families');

-- 8
select pg_temp.olarak('a5000000-0000-0000-0000-00000000a500');
select is(
  (select count(*) from public.notifications where user_id <> 'a5000000-0000-0000-0000-00000000a500'),
  0::bigint, 'everyone sees only their own notifications');
reset role;

select * from finish();
rollback;
