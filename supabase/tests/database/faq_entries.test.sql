-- U6 (2026-12-05): sık sorulan sorular.
--
-- Kurum A: tam yönetici, şube yöneticisi, öğretmen, öğrenci, veli; komşu
-- kurum B'nin yöneticisi.
--
-- Yazar: yalnız A'nın tam yöneticisi. Şube yöneticisi okur, yazamaz.
-- Okur: yönetici hepsini (taslak dahil); diğer roller yalnız yayındaki ve
-- rolü işaretli kaydı. Arşivlenen kayıt yönetici dışında kaybolur.
-- Yarım kayıt yayına çıkmaz. Denetim kaydında metin yok.

begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, created_at, updated_at
)
values
  ('fa110000-0000-0000-0000-0000000fa110', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-yonetici@example.test', '', now(), now()),
  ('fa120000-0000-0000-0000-0000000fa120', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-sube@example.test', '', now(), now()),
  ('fa130000-0000-0000-0000-0000000fa130', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-ogretmen@example.test', '', now(), now()),
  ('fa140000-0000-0000-0000-0000000fa140', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-ogrenci@example.test', '', now(), now()),
  ('fa150000-0000-0000-0000-0000000fa150', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-veli@example.test', '', now(), now()),
  ('fa160000-0000-0000-0000-0000000fa160', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sss-komsu@example.test', '', now(), now());

insert into public.organizations (id, name, slug, code)
values
  ('fa210000-0000-0000-0000-0000000fa210', 'SSS Dershanesi', 'sss-dershanesi', 7981),
  ('fa220000-0000-0000-0000-0000000fa220', 'SSS Komşusu', 'sss-komsusu', 7982);

insert into public.branches (id, organization_id, name, is_default)
values ('fa230000-0000-0000-0000-0000000fa230', 'fa210000-0000-0000-0000-0000000fa210', 'S Ş1', true);

insert into public.organization_memberships (id, organization_id, branch_id, user_id, role, status)
values
  ('fa310000-0000-0000-0000-0000000fa310', 'fa210000-0000-0000-0000-0000000fa210', null,
   'fa110000-0000-0000-0000-0000000fa110', 'admin', 'active'),
  ('fa320000-0000-0000-0000-0000000fa320', 'fa210000-0000-0000-0000-0000000fa210',
   'fa230000-0000-0000-0000-0000000fa230',
   'fa120000-0000-0000-0000-0000000fa120', 'admin', 'active'),
  ('fa330000-0000-0000-0000-0000000fa330', 'fa210000-0000-0000-0000-0000000fa210', null,
   'fa130000-0000-0000-0000-0000000fa130', 'teacher', 'active'),
  ('fa340000-0000-0000-0000-0000000fa340', 'fa210000-0000-0000-0000-0000000fa210', null,
   'fa140000-0000-0000-0000-0000000fa140', 'student', 'active'),
  ('fa350000-0000-0000-0000-0000000fa350', 'fa210000-0000-0000-0000-0000000fa210', null,
   'fa150000-0000-0000-0000-0000000fa150', 'parent', 'active'),
  ('fa360000-0000-0000-0000-0000000fa360', 'fa220000-0000-0000-0000-0000000fa220', null,
   'fa160000-0000-0000-0000-0000000fa160', 'admin', 'active');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- 1 · Tam yönetici taslak ekler (cevapsız, okur işaretsiz)
select set_config('request.jwt.claim.sub', 'fa110000-0000-0000-0000-0000000fa110', true);
select lives_ok(
  $$insert into public.faq_entries (organization_id, category, question)
    values ('fa210000-0000-0000-0000-0000000fa210', 'lessons', 'Telafi dersi nasıl alınır?')$$,
  'a full admin adds a draft question without an answer'
);

-- 2 · ⛔ Cevapsız kayıt yayına çıkmaz
select throws_ok(
  $$update public.faq_entries set is_published = true, for_students = true
    where question = 'Telafi dersi nasıl alınır?'$$,
  '23514',
  null,
  'a question without an answer cannot be published'
);

-- 3 · ⛔ Okuru olmayan kayıt yayına çıkmaz
select throws_ok(
  $$update public.faq_entries set is_published = true, answer = 'Danışmanınıza yazın.'
    where question = 'Telafi dersi nasıl alınır?'$$,
  '23514',
  null,
  'a question nobody may read cannot be published'
);

-- 4 · Cevap + öğrenci + veli → yayında
select lives_ok(
  $$update public.faq_entries
       set answer = 'Danışmanınıza yazın.', for_students = true, for_guardians = true,
           is_published = true
     where question = 'Telafi dersi nasıl alınır?'$$,
  'an answered question for students and guardians is published'
);

-- Yalnız öğretmenlere bir kayıt, bir taslak ve sonra arşivlenecek bir kayıt.
insert into public.faq_entries
  (organization_id, category, question, answer, for_teachers, is_published)
values
  ('fa210000-0000-0000-0000-0000000fa210', 'other', 'Nöbet listesi nerede?', 'Öğretmenler odasında.', true, true),
  ('fa210000-0000-0000-0000-0000000fa210', 'payment', 'Taksit nasıl ödenir?', '', false, false),
  ('fa210000-0000-0000-0000-0000000fa210', 'exams', 'Deneme ne zaman?', 'Cumartesi.', true, true);

-- 5 · Arşivle
select lives_ok(
  $$update public.faq_entries set archived_at = now()
    where question = 'Deneme ne zaman?'$$,
  'a full admin archives an entry'
);

-- 6 · ⛔ Silme yok
select throws_ok(
  $$delete from public.faq_entries where question = 'Taksit nasıl ödenir?'$$,
  '42501',
  null,
  'entries are never deleted, only archived'
);

-- 7 · ⛔ Kurum değiştirilemez (sütun yetkisi yok)
select throws_ok(
  $$update public.faq_entries set organization_id = 'fa220000-0000-0000-0000-0000000fa220'
    where question = 'Taksit nasıl ödenir?'$$,
  '42501',
  null,
  'an entry cannot be moved to another organization'
);

-- 8 · Tam yönetici hepsini görür (taslak ve arşiv dahil)
select is(
  (select count(*)::int from public.faq_entries),
  4,
  'the full admin sees every entry, drafts and archived ones included'
);

-- 9 · Şube yöneticisi de hepsini görür
select set_config('request.jwt.claim.sub', 'fa120000-0000-0000-0000-0000000fa120', true);
select is(
  (select count(*)::int from public.faq_entries),
  4,
  'a branch admin reads every entry too'
);

-- 10 · ⛔ Şube yöneticisi yazamaz
select throws_ok(
  $$insert into public.faq_entries (organization_id, category, question)
    values ('fa210000-0000-0000-0000-0000000fa210', 'other', 'Şubeden soru')$$,
  '42501',
  null,
  'a branch admin cannot add an entry'
);

-- 11 · ⛔ Şube yöneticisi düzeltemez (satır güncellenmez)
update public.faq_entries set question = 'Değişti' where question = 'Telafi dersi nasıl alınır?';
select is(
  (select count(*)::int from public.faq_entries where question = 'Değişti'),
  0,
  'a branch admin cannot change an entry'
);

-- 12 · Öğrenci yalnız kendi rolündeki yayındaki kaydı görür
select set_config('request.jwt.claim.sub', 'fa140000-0000-0000-0000-0000000fa140', true);
select results_eq(
  $$select question from public.faq_entries order by question$$,
  array['Telafi dersi nasıl alınır?'],
  'a student sees only the published entry marked for students'
);

-- 13 · Veli aynı kaydı görür
select set_config('request.jwt.claim.sub', 'fa150000-0000-0000-0000-0000000fa150', true);
select results_eq(
  $$select question from public.faq_entries order by question$$,
  array['Telafi dersi nasıl alınır?'],
  'a guardian sees only the published entry marked for guardians'
);

-- 14 · Öğretmen yalnız öğretmen kaydını görür (arşivlenen gizli)
select set_config('request.jwt.claim.sub', 'fa130000-0000-0000-0000-0000000fa130', true);
select results_eq(
  $$select question from public.faq_entries order by question$$,
  array['Nöbet listesi nerede?'],
  'a teacher sees only the published teacher entry; the archived one is gone'
);

-- 15 · ⛔ Öğretmen yazamaz
select throws_ok(
  $$insert into public.faq_entries (organization_id, category, question)
    values ('fa210000-0000-0000-0000-0000000fa210', 'other', 'Öğretmenden soru')$$,
  '42501',
  null,
  'a teacher cannot add an entry'
);

-- 16 · ⛔ Öğrenci yazamaz
select set_config('request.jwt.claim.sub', 'fa140000-0000-0000-0000-0000000fa140', true);
select throws_ok(
  $$insert into public.faq_entries (organization_id, category, question)
    values ('fa210000-0000-0000-0000-0000000fa210', 'other', 'Öğrenciden soru')$$,
  '42501',
  null,
  'a student cannot add an entry'
);

-- 17 · Komşu kurum hiçbir şey görmez
select set_config('request.jwt.claim.sub', 'fa160000-0000-0000-0000-0000000fa160', true);
select is(
  (select count(*)::int from public.faq_entries),
  0,
  'another organization''s admin sees nothing'
);

-- 18 · ⛔ Komşu kurum başkasının kurumuna yazamaz
select throws_ok(
  $$insert into public.faq_entries (organization_id, category, question)
    values ('fa210000-0000-0000-0000-0000000fa210', 'other', 'Komşudan soru')$$,
  '42501',
  null,
  'another organization''s admin cannot add an entry here'
);

reset role;

-- 19 · Denetim kaydı var
select ok(
  (select count(*) from public.audit_events
    where organization_id = 'fa210000-0000-0000-0000-0000000fa210'
      and entity_type = 'faq_entry') >= 5,
  'every write leaves an audit trace'
);

-- 20 · Denetim kaydında soru ve cevap metni yok
select is(
  (select count(*)::int from public.audit_events
    where organization_id = 'fa210000-0000-0000-0000-0000000fa210'
      and entity_type = 'faq_entry'
      and (metadata::text like '%Telafi%' or metadata::text like '%Danışmanınıza%')),
  0,
  'the audit trail never holds the question or answer text'
);

select * from finish();
rollback;
