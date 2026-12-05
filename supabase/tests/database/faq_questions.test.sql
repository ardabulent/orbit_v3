-- U6, 2. PR (2026-12-05): tek cevaplı soru.
--
-- Kurum A: kurucu yönetici (Y1), ikinci şubesiz yönetici (Y2), şube
-- yöneticisi (ŞY), sınıfı okutan öğretmen (Ö1), okutmayan öğretmen (Ö2),
-- öğrenci (S) ve velisi (V). Komşu kurum B'nin yöneticisi (K).
--
-- Sorar: öğrenci ve veli; kuruma (Y1) ya da okutan öğretmene. Günde 5.
-- Görür: yalnız soran ve alan. Tek cevap. SSS'ye ekleme taslak ve yalnız
-- yönetici. Alıcı değişince cevapsız kurum soruları yeniye geçer. 30 gün.

begin;

create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
select ('fb1' || lpad(n::text, 5, '0') || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'soru-' || n || '@example.test', '', now(), now()
from generate_series(1, 8) as n;
-- 1 Y1 · 2 Y2 · 3 ŞY · 4 Ö1 · 5 Ö2 · 6 S · 7 V · 8 K
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'fb1%';
update public.profiles set display_name = 'Soru Öğrencisi' where id = 'fb100006-0000-0000-0000-000000000000';
update public.profiles set display_name = 'Kimya Öğretmeni' where id = 'fb100004-0000-0000-0000-000000000000';

insert into public.organizations (id, name, slug, code)
values
  ('fb200000-0000-0000-0000-000000000000', 'Soru Dershanesi', 'soru-dershanesi', 7991),
  ('fb200001-0000-0000-0000-000000000000', 'Soru Komşusu', 'soru-komsusu', 7992);
insert into public.branches (id, organization_id, name, is_default)
values ('fb300000-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'Q Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status, created_at) values
  ('fb400001-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100001-0000-0000-0000-000000000000', 'admin', 'active', now() - interval '2 days'),
  ('fb400002-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100002-0000-0000-0000-000000000000', 'admin', 'active', now() - interval '1 day'),
  ('fb400003-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'fb300000-0000-0000-0000-000000000000', 'fb100003-0000-0000-0000-000000000000', 'admin', 'active', now()),
  ('fb400004-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100004-0000-0000-0000-000000000000', 'teacher', 'active', now()),
  ('fb400005-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100005-0000-0000-0000-000000000000', 'teacher', 'active', now()),
  ('fb400006-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100006-0000-0000-0000-000000000000', 'student', 'active', now()),
  ('fb400007-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', null, 'fb100007-0000-0000-0000-000000000000', 'parent', 'active', now()),
  ('fb400008-0000-0000-0000-000000000000', 'fb200001-0000-0000-0000-000000000000', null, 'fb100008-0000-0000-0000-000000000000', 'admin', 'active', now());

insert into public.subjects (id, organization_id, name)
values ('fb500000-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'Kimya');
insert into public.classes (id, organization_id, name)
values ('fb600000-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000', 'Soru A');
insert into public.class_teachers (organization_id, class_id, membership_id, subject_id)
values ('fb200000-0000-0000-0000-000000000000', 'fb600000-0000-0000-0000-000000000000',
        'fb400004-0000-0000-0000-000000000000', 'fb500000-0000-0000-0000-000000000000');
insert into public.students (id, organization_id, auth_user_id, full_name, student_number)
values ('fb700000-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000',
        'fb100006-0000-0000-0000-000000000000', 'Soru Öğrencisi', '9301');
insert into public.class_enrollments (organization_id, class_id, student_id)
values ('fb200000-0000-0000-0000-000000000000', 'fb600000-0000-0000-0000-000000000000',
        'fb700000-0000-0000-0000-000000000000');
insert into public.guardians (id, organization_id, auth_user_id, full_name)
values ('fb800000-0000-0000-0000-000000000000', 'fb200000-0000-0000-0000-000000000000',
        'fb100007-0000-0000-0000-000000000000', 'Soru Velisi');
insert into public.student_guardians (organization_id, student_id, guardian_id)
values ('fb200000-0000-0000-0000-000000000000', 'fb700000-0000-0000-0000-000000000000',
        'fb800000-0000-0000-0000-000000000000');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- Öğrenci -------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'fb100006-0000-0000-0000-000000000000', true);

-- 1 · Seçenekler
select is(
  (select jsonb_build_object('r', o -> 'remaining', 'i', o -> 'can_ask_institution',
                             't', jsonb_path_query_array(o, '$.teachers[*].membership_id'))
     from public.question_options() as o),
  '{"r": 5, "i": true, "t": ["fb400004-0000-0000-0000-000000000000"]}'::jsonb,
  'a student has five questions today and may ask the institution or the teacher who teaches them'
);

-- 2 · Kuruma: kurucu yöneticiye gider
select lives_ok(
  $$select public.ask_question('institution', null, 'Telafi dersi ne zaman?')$$,
  'a student asks the institution'
);
select is(
  (select recipient_membership_id::text from public.faq_questions where body = 'Telafi dersi ne zaman?'),
  'fb400001-0000-0000-0000-000000000000',
  'with no recipient chosen, the founding admin receives institution questions'
);

-- 4 · Okutan öğretmene
select lives_ok(
  $$select public.ask_question('teacher', 'fb400004-0000-0000-0000-000000000000', 'Ödevi anlamadım.')$$,
  'a student asks the teacher who teaches them'
);

-- 5 · ⛔ Okutmayan öğretmene
select throws_ok(
  $$select public.ask_question('teacher', 'fb400005-0000-0000-0000-000000000000', 'Merhaba')$$,
  '42501', 'Bu öğretmene soru soramazsınız.',
  'a student cannot ask a teacher who does not teach them'
);

-- 6 · ⛔ Uzun soru
select throws_ok(
  format($$select public.ask_question('institution', null, %L)$$, repeat('a', 501)),
  '22023', 'Soru en fazla 500 karakter olabilir.',
  'a question longer than 500 characters is refused'
);

-- 7 · ⛔ Doğrudan yazma yok
select throws_ok(
  $$insert into public.faq_questions (organization_id, asker_membership_id, recipient_membership_id, target, body)
    values ('fb200000-0000-0000-0000-000000000000', 'fb400006-0000-0000-0000-000000000000',
            'fb400001-0000-0000-0000-000000000000', 'institution', 'x')$$,
  '42501', null,
  'no one writes the table directly'
);

-- 8 · Üç soru daha (toplam 5)
select lives_ok(
  $$select public.ask_question('institution', null, 'Servis var mı?');
    select public.ask_question('institution', null, 'Kantin kaçta açılır?');
    select public.ask_question('institution', null, 'Kütüphane açık mı?')$$,
  'a student asks up to five questions in a day'
);

-- 9 · ⛔ Altıncı soru
select throws_ok(
  $$select public.ask_question('institution', null, 'Altıncı soru')$$,
  '54000', 'Bugünkü soru hakkınız doldu (günde 5). Yarın yeniden soru sorabilirsiniz.',
  'the sixth question of the day is refused'
);
select is(
  (select (o ->> 'remaining')::int from public.question_options() as o),
  0,
  'and the form says no questions are left'
);

-- Veli ----------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'fb100007-0000-0000-0000-000000000000', true);

-- 11 · Veli kendi hakkıyla çocuğunun öğretmenine sorar
select lives_ok(
  $$select public.ask_question('teacher', 'fb400004-0000-0000-0000-000000000000', 'Deneme ne zaman?')$$,
  'a guardian asks their child''s teacher with their own daily allowance'
);

-- 12 · ⛔ Öğretmen soru sormaz
select set_config('request.jwt.claim.sub', 'fb100004-0000-0000-0000-000000000000', true);
select throws_ok(
  $$select public.ask_question('institution', null, 'Öğretmenden soru')$$,
  '42501', 'Soruyu yalnız öğrenci ve veli sorabilir.',
  'a teacher does not ask questions'
);

-- 13 · Öğretmen kendine gelen iki soruyu görür, kuruma gidenleri görmez
select is(
  (select count(*)::int from public.incoming_questions()),
  2,
  'the teacher sees the two questions asked to them and none of the institution''s'
);

-- 14 · Öğretmen cevaplar
select lives_ok(
  $$select public.answer_question(
      (select id from public.faq_questions where body = 'Ödevi anlamadım.'), 'Yarın derste çözelim.')$$,
  'the teacher answers'
);

-- 15 · ⛔ İkinci cevap yok
select throws_ok(
  $$select public.answer_question(
      (select id from public.faq_questions where body = 'Ödevi anlamadım.'), 'Bir daha')$$,
  '22023', 'Bu soru zaten cevaplandı.',
  'a question gets one answer only'
);

-- 16 · ⛔ Öğretmen SSS'ye ekleyemez
select throws_ok(
  $$select public.answer_question(
      (select id from public.faq_questions where body = 'Deneme ne zaman?'), 'Cumartesi.', true)$$,
  '42501', 'Sık sorulan sorulara yalnız kurum yöneticisi ekleyebilir.',
  'a teacher cannot copy a question into the FAQ'
);

-- Yöneticiler ---------------------------------------------------------------
-- 17 · İkinci yönetici kurucuya giden soruları görmez
select set_config('request.jwt.claim.sub', 'fb100002-0000-0000-0000-000000000000', true);
select is(
  (select count(*)::int from public.faq_questions),
  0,
  'another admin of the same institution does not see questions sent to the founder'
);

-- 18 · Komşu kurum hiçbir şey görmez
select set_config('request.jwt.claim.sub', 'fb100008-0000-0000-0000-000000000000', true);
select is(
  (select count(*)::int from public.faq_questions),
  0,
  'another organization sees nothing'
);

-- 19 · Kurucu cevaplar ve SSS'ye ekler: taslak, okursuz, soranın adı yok
select set_config('request.jwt.claim.sub', 'fb100001-0000-0000-0000-000000000000', true);
select lives_ok(
  $$select public.answer_question(
      (select id from public.faq_questions where body = 'Telafi dersi ne zaman?'),
      'Cumartesi 10.00''da.', true)$$,
  'the founding admin answers and copies the question into the FAQ'
);
select is(
  (select jsonb_build_object('q', question, 'p', is_published,
                             'r', for_students or for_guardians or for_teachers)
     from public.faq_entries where organization_id = 'fb200000-0000-0000-0000-000000000000'),
  '{"q": "Telafi dersi ne zaman?", "p": false, "r": false}'::jsonb,
  'the copy is an unpublished draft with no readers chosen'
);

-- 21 · ⛔ Şube yöneticisi alıcıyı değiştiremez
select set_config('request.jwt.claim.sub', 'fb100003-0000-0000-0000-000000000000', true);
select throws_ok(
  $$select public.set_question_recipient('fb400003-0000-0000-0000-000000000000')$$,
  '42501', null,
  'a branch admin cannot choose who receives questions'
);

-- 22 · ⛔ Alıcı şube yöneticisi olamaz
select set_config('request.jwt.claim.sub', 'fb100002-0000-0000-0000-000000000000', true);
select throws_ok(
  $$select public.set_question_recipient('fb400003-0000-0000-0000-000000000000')$$,
  '22023', 'Soruları yalnız kurumun bir yöneticisi alabilir.',
  'only an institution-wide admin can receive questions'
);

-- 23 · Y2 kendini seçer: cevapsız üç kurum sorusu ona geçer
select lives_ok(
  $$select public.set_question_recipient('fb400002-0000-0000-0000-000000000000')$$,
  'an institution-wide admin chooses who receives questions'
);
select is(
  (select count(*)::int from public.incoming_questions() where answered_at is null),
  3,
  'the three unanswered institution questions move to the new recipient'
);
select set_config('request.jwt.claim.sub', 'fb100001-0000-0000-0000-000000000000', true);
select is(
  (select count(*)::int from public.incoming_questions()),
  1,
  'the answered one stays with the admin who answered it'
);

-- 26 · Öğrenci cevabı görür
select set_config('request.jwt.claim.sub', 'fb100006-0000-0000-0000-000000000000', true);
select is(
  (select answer from public.my_questions() where body = 'Telafi dersi ne zaman?'),
  'Cumartesi 10.00''da.',
  'the student reads the answer'
);
select is(
  (select recipient_name from public.my_questions() where body = 'Ödevi anlamadım.'),
  'Kimya Öğretmeni',
  'and sees who answered (the teacher''s name)'
);

reset role;

-- 28 · Bildirimler: soru alana, cevap sorana
select ok(
  exists (select 1 from public.notifications
          where user_id = 'fb100001-0000-0000-0000-000000000000' and kind = 'question'
            and title = 'Soru Öğrencisi bir soru sordu')
  and exists (select 1 from public.notifications
              where user_id = 'fb100006-0000-0000-0000-000000000000' and kind = 'answer'),
  'the recipient is notified of a question and the asker of an answer'
);

-- 29 · 30 gün: soru ve metin taşıyan bildirimi silinir
update public.faq_questions set created_at = now() - interval '31 days'
where body = 'Kütüphane açık mı?';
update public.notifications set created_at = now() - interval '31 days'
where user_id = 'fb100006-0000-0000-0000-000000000000' and kind = 'answer';
select public.internal_purge_expired_records();
select is(
  (select count(*)::int from public.faq_questions where body = 'Kütüphane açık mı?')
  + (select count(*)::int from public.notifications
      where user_id = 'fb100006-0000-0000-0000-000000000000' and kind = 'answer'),
  0,
  'a question and its text-bearing notification are gone after thirty days'
);

-- 30 · Denetim kaydında soru metni yok
select is(
  (select count(*)::int from public.audit_events
    where organization_id = 'fb200000-0000-0000-0000-000000000000'
      and (metadata::text like '%Servis var mı%' or metadata::text like '%Ödevi anlamadım%')),
  0,
  'the audit trail never holds question text'
);

select * from finish();
rollback;
