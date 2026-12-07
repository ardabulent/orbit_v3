-- U5a: formlar (2026-12-07).
--
-- Kurum K (7925): 01 yönetici, 02 öğretmen.

begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('b6c1000' || n || '-0000-0000-0000-000000000000')::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'form-' || n || '@example.test', '', now(), now()
from generate_series(1, 2) as n;
update public.profiles set must_change_password = false, password_expires_at = null where id::text like 'b6c1%';
insert into public.organizations (id, name, slug, code)
values ('b6c20001-0000-0000-0000-000000000000', 'Form Dershanesi', 'form-dershanesi', 7925);
insert into public.organization_memberships (organization_id, user_id, role, status) values
  ('b6c20001-0000-0000-0000-000000000000', 'b6c10001-0000-0000-0000-000000000000', 'admin', 'active'),
  ('b6c20001-0000-0000-0000-000000000000', 'b6c10002-0000-0000-0000-000000000000', 'teacher', 'active');

create function pg_temp.olarak(n int) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', 'b6c1000' || n || '-0000-0000-0000-000000000000', true),
         set_config('request.jwt.claims', json_build_object('sub', 'b6c1000' || n || '-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.kaynak(n int) returns text language sql as $$ select lpad(to_hex(n), 64, '0') $$;

create temp table alanlar as select '[
  {"id": "ogrenci", "label": "Öğrencinin adı soyadı", "type": "short_text", "required": true},
  {"id": "kademe", "label": "Sınıf kademesi", "type": "choice", "required": true, "options": ["9", "10", "11", "12"]},
  {"id": "veli_tel", "label": "Veli telefonu", "type": "phone", "required": true},
  {"id": "not", "label": "Not", "type": "long_text", "required": false}
]'::jsonb as f;
grant select on alanlar to authenticated;

-- Hazırlama ---------------------------------------------------------------------------
select pg_temp.olarak(1);
create temp table form as
select public.save_form('b6c20001-0000-0000-0000-000000000000', null, 'scholarship', ' Bursluluk  Sınavı 2027 ',
  'Başvurunuzu bekliyoruz.', (select f from alanlar)) as id;
-- 1
select is((select title || '|' || status || '|' || jsonb_array_length(fields)
           from public.forms_of('b6c20001-0000-0000-0000-000000000000')),
  'Bursluluk Sınavı 2027|draft|4', 'the administrator saves a form as a draft');
-- 2 ⛔
select throws_ok($$select public.save_form('b6c20001-0000-0000-0000-000000000000', null, 'survey', 'Çok alan',
    null, (select jsonb_agg(jsonb_build_object('id', 'a' || n, 'label', 'Soru ' || n, 'type', 'rating')) from generate_series(1, 31) as n))$$,
  'P0001', 'Bir formda en çok 30 alan olabilir.', 'a form holds at most 30 fields');
-- 3 ⛔
select throws_ok($$select public.save_form('b6c20001-0000-0000-0000-000000000000', null, 'survey', 'Tekrar',
    null, '[{"id":"a","label":"A","type":"rating"},{"id":"a","label":"B","type":"rating"}]'::jsonb)$$,
  'P0001', null, 'field ids must be unique');
-- 4 ⛔
select pg_temp.olarak(2);
select throws_ok($$select * from public.forms_of('b6c20001-0000-0000-0000-000000000000')$$,
  '42501', null, 'a teacher cannot see forms');
reset role;

-- Açık form ----------------------------------------------------------------------------
create temp table anahtar as select public_key as k from public.forms where id = (select id from form);
grant select on anahtar, form to authenticated;
-- 5
select is((select count(*)::int from public.internal_public_form((select k from anahtar))), 0,
  'a draft form is not public');
select pg_temp.olarak(1);
select public.set_form_status((select id from form), 'open');
reset role;
-- 6
select results_eq($$select title, organization_name from public.internal_public_form((select k from anahtar))$$,
  $$values ('Bursluluk Sınavı 2027', 'Form Dershanesi')$$, 'an open form is public by its key');
-- 7
select ok(char_length((select k from anahtar)) = 24, 'the public key is long and random');

-- Gönderim -----------------------------------------------------------------------------
-- 8
select is((select status from public.internal_submit_form((select k from anahtar),
    '{"ogrenci":"Ada Bir","kademe":"12","veli_tel":"0532 111 22 33"}'::jsonb, false, pg_temp.kaynak(1), true)),
  'consent_required', 'nothing is written without KVKK consent');
-- 9
select results_eq($$select status, message from public.internal_submit_form((select k from anahtar),
    '{"kademe":"12","veli_tel":"0532 111 22 33"}'::jsonb, true, pg_temp.kaynak(1), true)$$,
  $$values ('invalid', '"Öğrencinin adı soyadı" boş bırakılamaz.')$$, 'a missing required field is named');
-- 10
select is((select status from public.internal_submit_form((select k from anahtar),
    '{"ogrenci":"Ada Bir","kademe":"13","veli_tel":"0532 111 22 33"}'::jsonb, true, pg_temp.kaynak(1), true)),
  'invalid', 'a choice outside the list is refused');
-- 11
select is((select status from public.internal_submit_form((select k from anahtar),
    '{"ogrenci":"Ada Bir","kademe":"12","veli_tel":"12345"}'::jsonb, true, pg_temp.kaynak(1), true)),
  'invalid', 'a malformed phone is refused');

create temp table gonderim as
select * from public.internal_submit_form((select k from anahtar),
  '{"ogrenci":" Ada Bir ","kademe":"12","veli_tel":"+90 532 111 22 33","fazla":"x"}'::jsonb, true, pg_temp.kaynak(1), true);
grant select on gonderim to authenticated;
-- 12
select is((select status from gonderim), 'ok', 'a valid answer is accepted');
-- 13
select ok((select code ~ '^[A-HJ-NP-Z2-9]{8}$' from gonderim), 'an eight-character application code is given');
-- 14
select results_eq($$select answers, phone_last4 from public.form_responses where code = (select code from gonderim)$$,
  $$values ('{"ogrenci":"Ada Bir","kademe":"12","veli_tel":"5321112233"}'::jsonb, '2233')$$,
  'only known fields are kept, cleaned; the last four phone digits are stored for lookups');

-- Yönetici yanıtları görür, durum değiştirir
create temp table yanit as select id from public.form_responses where code = (select code from gonderim);
grant select on yanit to authenticated;
select pg_temp.olarak(1);
-- 15
select is((select count(*)::int from public.form_responses_of((select id from form))), 1, 'the administrator sees the answer');
select public.set_form_response_status((select id from yanit), 'accepted');
reset role;
-- 16
select is((select status from public.form_responses where code = (select code from gonderim)), 'accepted',
  'the administrator changes its status');

-- Hız sınırı: kaynak başına saatte 20 deneme
insert into public.form_submit_attempts (source_hash, form_id)
select pg_temp.kaynak(2), (select id from form) from generate_series(1, 20);
-- 17
select is((select status from public.internal_submit_form((select k from anahtar),
    '{"ogrenci":"Can","kademe":"9","veli_tel":"05321112233"}'::jsonb, true, pg_temp.kaynak(2), true)),
  'rate_limited', 'a source is limited to 20 attempts an hour');

-- Kapalı form
select pg_temp.olarak(1);
select public.set_form_status((select id from form), 'closed');
reset role;
-- 18
select is((select status from public.internal_submit_form((select k from anahtar),
    '{"ogrenci":"Can","kademe":"9","veli_tel":"05321112233"}'::jsonb, true, pg_temp.kaynak(3), true)),
  'not_found', 'a closed form takes no answers');

-- Saklama: 1 yıl
update public.form_responses set created_at = now() - interval '1 year 1 day' where code = (select code from gonderim);
-- 19
select is((public.internal_purge_expired_records() ->> 'form_responses')::int, 1, 'answers are deleted after a year');
-- 20 · Uygulamaya kapalı
select ok(not has_function_privilege('anon', 'public.internal_submit_form(text,jsonb,boolean,text,boolean)', 'EXECUTE')
          and not has_function_privilege('authenticated', 'public.internal_public_form(text)', 'EXECUTE'),
  'public reading and submitting go only through the server function');

select * from finish();
rollback;
