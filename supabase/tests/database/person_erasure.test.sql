-- 7.3 — kurum bir kişinin verisini kalıcı siler (2026-12-12).
--
--   1. ⛔ Öğretmen önizleme çağıramaz.
--   2. ⛔ Arşivlenmemiş öğrencinin verisi silinmez.
--   3. Önizleme: birlikte silinecek veli, bağı kopacak veli, ödeme planı.
--   4. ⛔ Yanlış yazılmış adla silinmez.
--   5. Silme: iki hesap boşaltıldı, bir veli silindi, bir velinin bağı koptu.
--   6. Öğrenci satırı kalır, adsız ve numarasız.
--   7. Ödeme planı kalır, adındaki öğrenci adı gider.
--   8. Yanlış defteri ve takip notları silindi.
--   9. Tek çocuklu veli silindi (ad, telefon).
--  10. İki çocuklu veli kaldı; yalnız bu çocukla bağı koptu.
--  11. Öğrencinin giriş hesabı boşaltıldı ve yasaklandı.
--  12. Öğrencinin profili adsız.
--  13. Denetim kaydında öğrencinin ve velinin adı kalmadı.
--  14. Adı geçen bildirim silindi; başka bildirim kaldı.
--  15. Silme denetim kaydına adsız yazıldı.
--  16. ⛔ Silinmiş öğrenci arşivden geri alınamaz.
--  17. ⛔ İkinci kez silinemez.
--  18. ⛔ Kurumdan çıkarılmamış öğretmenin verisi silinmez.
--  19. Çıkarılmış öğretmen silinir; profili adsız, üyeliği işaretli.
--  20. Başka kurumda etkin üyeliği olan kişinin hesabına dokunulmaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
select kimlik::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       eposta, 'x', now(), now()
from (values
  ('e7310000-0000-0000-0000-0000000e7301', '89731000@orbit.invalid'),  -- yönetici
  ('e7310000-0000-0000-0000-0000000e7302', '89731001@orbit.invalid'),  -- öğretmen
  ('e7310000-0000-0000-0000-0000000e7303', '89731002@orbit.invalid'),  -- öğrenci
  ('e7310000-0000-0000-0000-0000000e7304', '89731003@orbit.invalid'),  -- tek çocuklu veli
  ('e7310000-0000-0000-0000-0000000e7305', '89731004@orbit.invalid')   -- iki kurumlu öğretmen
) as hesap(kimlik, eposta);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
values (gen_random_uuid(), 'e7310000-0000-0000-0000-0000000e7303', 'e7310000-0000-0000-0000-0000000e7303',
        'email', '{"email": "89731002@orbit.invalid"}', now(), now());

update public.profiles
set must_change_password = false, password_expires_at = null,
    display_name = case id
      when 'e7310000-0000-0000-0000-0000000e7302' then 'Öğretmen Silinecek'
      when 'e7310000-0000-0000-0000-0000000e7303' then 'Deniz Silinecek'
      when 'e7310000-0000-0000-0000-0000000e7305' then 'İki Kurumlu'
      else display_name end
where id::text like 'e7310000-%';

insert into public.organizations (id, name, slug, code)
values ('e73a0000-0000-0000-0000-0000000e73aa', 'Silme Kurumu', 'silme-kurumu', 8973),
       ('e73b0000-0000-0000-0000-0000000e73bb', 'Öteki Kurum', 'oteki-kurum-e73', 8974);

insert into public.organization_memberships (id, organization_id, user_id, role, status, person_code)
values
  ('e73e0000-0000-0000-0000-0000000e7301', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7301', 'admin', 'active', 1000),
  ('e73e0000-0000-0000-0000-0000000e7302', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7302', 'teacher', 'active', 1001),
  ('e73e0000-0000-0000-0000-0000000e7303', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7303', 'student', 'active', 1002),
  ('e73e0000-0000-0000-0000-0000000e7304', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7304', 'parent', 'active', 1003),
  ('e73e0000-0000-0000-0000-0000000e7305', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7305', 'teacher', 'suspended', 1004),
  ('e73e0000-0000-0000-0000-0000000e7306', 'e73b0000-0000-0000-0000-0000000e73bb', 'e7310000-0000-0000-0000-0000000e7305', 'teacher', 'active', 1000);

insert into public.students (id, organization_id, auth_user_id, full_name, student_number)
values
  ('e7350000-0000-0000-0000-0000000e7351', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7303', 'Deniz Silinecek', '7301'),
  ('e7350000-0000-0000-0000-0000000e7352', 'e73a0000-0000-0000-0000-0000000e73aa', null, 'Kardeş Kalacak', '7302');

insert into public.guardians (id, organization_id, auth_user_id, full_name, phone)
values
  ('e7360000-0000-0000-0000-0000000e7361', 'e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7304', 'Tek Veli', '05321112233'),
  ('e7360000-0000-0000-0000-0000000e7362', 'e73a0000-0000-0000-0000-0000000e73aa', null, 'Ortak Veli', '05324445566');

insert into public.student_guardians (organization_id, student_id, guardian_id)
values
  ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7351', 'e7360000-0000-0000-0000-0000000e7361'),
  ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7351', 'e7360000-0000-0000-0000-0000000e7362'),
  ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7352', 'e7360000-0000-0000-0000-0000000e7362');

insert into public.mistake_entries (organization_id, student_id, topic, note)
values ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7351', 'Türev', 'kendi notum');

insert into public.student_followup_notes (organization_id, student_id, kind, occurred_on, body, author_membership_id)
values ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7351', 'observation',
        current_date - 1, 'Aile durumu hakkında hassas not', 'e73e0000-0000-0000-0000-0000000e7302');

insert into public.payment_plans (organization_id, student_id, name, total_amount)
values ('e73a0000-0000-0000-0000-0000000e73aa', 'e7350000-0000-0000-0000-0000000e7351', 'Deniz Silinecek LGS paketi', 30000);

insert into public.notifications (organization_id, user_id, kind, title, body)
values
  ('e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7302', 'attendance', 'Devamsızlık', 'Deniz Silinecek bugün derse gelmedi.'),
  ('e73a0000-0000-0000-0000-0000000e73aa', 'e7310000-0000-0000-0000-0000000e7302', 'announcement', 'Duyuru', 'Cuma veli toplantısı.');

-- "Kurumdan çıkar" + arşiv: kurum sahibinin kararı "çıkarıldıktan sonra".
select public.internal_remove_member('e7310000-0000-0000-0000-0000000e7301', 'e73e0000-0000-0000-0000-0000000e7303');

create function pg_temp.olarak(kisi uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', kisi, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $$;

-- 1 · Öğretmen
select pg_temp.olarak('e7310000-0000-0000-0000-0000000e7302');
select throws_ok(
  $$ select public.erasure_preview('student', 'e7350000-0000-0000-0000-0000000e7351') $$,
  '42501', null, 'a teacher cannot preview an erasure');
reset role;

-- 2 · Arşivlenmemiş
select throws_ok(
  $$ select public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'student',
       'e7350000-0000-0000-0000-0000000e7351', 'Deniz Silinecek') $$,
  '22023', null, 'a student who is not archived is not erased');

update public.students set archived_at = now() where id = 'e7350000-0000-0000-0000-0000000e7351';

-- 3 · Önizleme
select pg_temp.olarak('e7310000-0000-0000-0000-0000000e7301');
select is(
  public.erasure_preview('student', 'e7350000-0000-0000-0000-0000000e7351'),
  '{"name": "Deniz Silinecek", "photos": 0, "payment_plans": 1, "guardians_erased": ["Tek Veli"], "guardians_unlinked": 1}'::jsonb,
  'the preview names the guardian erased with the child and counts the rest');
reset role;

-- 4 · Yanlış ad
select throws_ok(
  $$ select public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'student',
       'e7350000-0000-0000-0000-0000000e7351', 'Deniz Başka') $$,
  '22023', null, 'a mistyped name does not erase');

-- 5 · Silme (büyük/küçük harf ve boşluk önemsiz)
select is(
  public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'student',
    'e7350000-0000-0000-0000-0000000e7351', '  deniz silinecek '),
  '{"accounts_emptied": 2, "guardians_erased": 1, "guardians_unlinked": 1}'::jsonb,
  'erasing empties two accounts, erases one guardian and unlinks the other');

-- 6–7 · Kayıt kalır
select results_eq(
  $$ select full_name, student_number, auth_user_id, erased_at is not null
     from public.students where id = 'e7350000-0000-0000-0000-0000000e7351' $$,
  $$ values ('Silinmiş öğrenci'::text, null::text, null::uuid, true) $$,
  'the student row stays, without a name or a number');
select is(
  (select name from public.payment_plans where student_id = 'e7350000-0000-0000-0000-0000000e7351'),
  'Silinmiş öğrenci LGS paketi', 'the payment plan stays and loses the name');

-- 8 · Kişisel kayıtlar
select is(
  (select count(*)::int from public.mistake_entries where student_id = 'e7350000-0000-0000-0000-0000000e7351')
  + (select count(*)::int from public.student_followup_notes where student_id = 'e7350000-0000-0000-0000-0000000e7351'),
  0, 'the mistake notebook and the follow-up notes are gone');

-- 9–10 · Veliler
select results_eq(
  $$ select full_name, phone, erased_at is not null from public.guardians
     where id = 'e7360000-0000-0000-0000-0000000e7361' $$,
  $$ values ('Silinmiş veli'::text, null::text, true) $$,
  'the guardian with no other child is erased');
select results_eq(
  $$ select g.full_name, (select array_agg(student_id order by student_id) from public.student_guardians
                          where guardian_id = g.id)
     from public.guardians as g where g.id = 'e7360000-0000-0000-0000-0000000e7362' $$,
  $$ values ('Ortak Veli'::text, array['e7350000-0000-0000-0000-0000000e7352'::uuid]) $$,
  'the guardian with another child stays, linked only to that child');

-- 11–12 · Giriş hesabı
select results_eq(
  $$ select u.email, u.banned_until = 'infinity', u.encrypted_password,
            (select count(*)::int from auth.identities where user_id = u.id)
     from auth.users as u where u.id = 'e7310000-0000-0000-0000-0000000e7303' $$,
  $$ values ('silindi-e73100000000000000000000000e7303@orbit.invalid'::varchar, true, ''::varchar, 0) $$,
  'the student''s login account is emptied and banned');
select is(
  (select display_name from public.profiles where id = 'e7310000-0000-0000-0000-0000000e7303'),
  'Silinmiş kişi', 'the student''s profile has no name');

-- 13 · Denetim kaydı
select is(
  (select count(*)::int from public.audit_events
    where organization_id = 'e73a0000-0000-0000-0000-0000000e73aa'
      and (metadata::text like '%Deniz Silinecek%' or metadata::text like '%Tek Veli%'
           or metadata::text like '%7301%')),
  0, 'the audit log no longer carries the student''s or the guardian''s name');

-- 14 · Bildirimler
select results_eq(
  $$ select title from public.notifications
     where organization_id = 'e73a0000-0000-0000-0000-0000000e73aa' order by title $$,
  $$ values ('Duyuru'::text) $$,
  'a notification naming the student is gone, another stays');

-- 15 · Silme kaydı
select is(
  (select metadata from public.audit_events
    where action = 'person.erased' and entity_id = 'e7350000-0000-0000-0000-0000000e7351'),
  '{"kind": "student", "photos": 0, "accounts_emptied": 2, "guardians_erased": 1, "guardians_unlinked": 1}'::jsonb,
  'the erasure is written to the audit log without a name');

-- 16–17 · Geri dönüş yok
select throws_ok(
  $$ update public.students set archived_at = null where id = 'e7350000-0000-0000-0000-0000000e7351' $$,
  '23514', null, 'an erased student cannot be restored from the archive');
select throws_ok(
  $$ select public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'student',
       'e7350000-0000-0000-0000-0000000e7351', 'Silinmiş öğrenci') $$,
  '22023', null, 'an erased student cannot be erased again');

-- 18–19 · Personel
select throws_ok(
  $$ select public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'member',
       'e73e0000-0000-0000-0000-0000000e7302', 'Öğretmen Silinecek') $$,
  '22023', null, 'a teacher who was not removed is not erased');
select public.internal_remove_member('e7310000-0000-0000-0000-0000000e7301', 'e73e0000-0000-0000-0000-0000000e7302');
select public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'member',
  'e73e0000-0000-0000-0000-0000000e7302', 'öğretmen silinecek');
select results_eq(
  $$ select p.display_name, m.erased_at is not null
     from public.organization_memberships as m join public.profiles as p on p.id = m.user_id
     where m.id = 'e73e0000-0000-0000-0000-0000000e7302' $$,
  $$ values ('Silinmiş kişi'::text, true) $$,
  'a removed teacher is erased: no name, membership marked');

-- 20 · Başka kurumda etkin
select is(
  public.internal_erase_person('e7310000-0000-0000-0000-0000000e7301', 'member',
    'e73e0000-0000-0000-0000-0000000e7305', 'İki Kurumlu') ->> 'accounts_emptied',
  '0', 'an account active in another institution is left alone');

-- 21. `erase-person` iki iç fonksiyonu service_role ile çağırır. Yerel
-- Supabase bu yetkiyi kendiliğinden verir, CI'daki vermez; açıkça yazılmalı.
select ok(
  has_function_privilege('service_role', 'public.internal_erasure_check(uuid, text, uuid, text)', 'execute')
  and has_function_privilege('service_role', 'public.internal_erase_person(uuid, text, uuid, text)', 'execute'),
  'service_role iki silme fonksiyonunu çalıştırabilir'
);

select * from finish();
rollback;
