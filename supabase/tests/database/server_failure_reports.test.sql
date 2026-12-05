-- Sunucu hatası türü ve kısa kod izi (A3c-3, 2026-12-05).
--
-- 1  'server' türü kaydedilir.
-- 2  Kod izi 1500 karaktere kısalır (önceden 4000).
-- 3  Bilinmeyen tür yine sessizce düşer.
-- 4  Sunucu hatası gruplanır: aynı işlem ve kod tek grup.

begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('ef900000-0000-0000-0000-0000000ef901', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'sunucu-hata@example.test', '', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'ef900000-0000-0000-0000-0000000ef901', true);

select public.report_client_error('server', 'Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)', null, '/odevler');
select public.report_client_error('server', 'Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)', null, '/odevler');
select public.report_client_error('error', 'Uzun iz', repeat('at f (app.js:1:1)' || chr(10), 300), '/x');
select public.report_client_error('baska', 'Bilinmeyen tür', null, '/x');

reset role;

-- 1
select is(
  (select count(*)::int from public.client_error_reports
    where user_id = 'ef900000-0000-0000-0000-0000000ef901' and kind = 'server'),
  2, 'a server failure is recorded with its own kind');

-- 2
select is(
  (select char_length(stack) from public.client_error_reports
    where user_id = 'ef900000-0000-0000-0000-0000000ef901' and message = 'Uzun iz'),
  1500, 'the stack is cut to 1500 characters');

-- 3
select is(
  (select count(*)::int from public.client_error_reports
    where user_id = 'ef900000-0000-0000-0000-0000000ef901' and message = 'Bilinmeyen tür'),
  0, 'an unknown kind is still dropped');

-- 4
select is(
  (select count(distinct public.internal_error_fingerprint(message))::int
     from public.client_error_reports
    where user_id = 'ef900000-0000-0000-0000-0000000ef901' and kind = 'server'),
  1, 'the same failing operation forms one group');

select * from finish();
rollback;
