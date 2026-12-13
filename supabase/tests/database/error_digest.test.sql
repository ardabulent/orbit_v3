-- Saatlik hata özeti (A3c, 2026-12-05).
--
-- 1-3   Parmak izi: değişen kısımlar (sayı, kimlik, adres) aynı gruba düşer.
-- 4     Eski dosya hatası tanınır.
-- 5-9   Seviye kuralları.
-- 10-15 Bekleyen özet: gruplar, adet, kişi, kurum, yeni mi, sıra.
-- 16    Özette kişi kimliği yok.
-- 17    Kasada adres/parola yoksa tetikleyici hiçbir şey göndermez.
-- 18-19 Saat ilerler, geri gitmez; sonra özet boş, tetikleyici 'bos'.
-- 20    İş saatte bir zamanlı.
-- 21-23 Yalnız zamanlayıcı ve sunucu fonksiyonu çağırır; tablo kapalı.

begin;

create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ed100000-0000-0000-0000-0000000ed1' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ozet-' || n || '@example.test', '', now(), now()
from generate_series(1, 3) as n;

insert into public.organizations (id, name, slug, code)
values ('ed200000-0000-0000-0000-0000000ed201', 'Özet Kurumu', 'ozet-kurumu', 7991);

-- 1
select is(
  public.internal_error_fingerprint('Öğrenci 4821 bulunamadı'),
  public.internal_error_fingerprint('Öğrenci 77 bulunamadı'),
  'messages differing only by a number share a fingerprint');

-- 2
select is(
  public.internal_error_fingerprint('kayıt 1f0c2b7e-9a3d-4e1a-8b2c-0d9e8f7a6b5c yok'),
  'kayıt <kimlik> yok',
  'an identifier is replaced');

-- 3
select is(
  public.internal_error_fingerprint('Failed to fetch https://x.supabase.co/rest/v1/a?b=1'),
  'Failed to fetch <adres>',
  'an address is replaced');

-- 4
select ok(
  public.internal_error_is_stale_chunk('Importing a module script failed.')
  and public.internal_error_is_stale_chunk('Failed to fetch dynamically imported module: https://a/b.js')
  and not public.internal_error_is_stale_chunk('Cannot read properties of undefined'),
  'stale-file errors after a release are recognised');

-- 5
select is(public.internal_error_severity('error', 'x', 3, 3), 'kritik',
  'the same error for three people is critical');
-- 6
select is(public.internal_error_severity('render', 'x', 1, 1), 'kritik',
  'a crash that blanks the page is critical');
-- 7
select is(public.internal_error_severity('render', 'Importing a module script failed.', 2, 2), 'dusuk',
  'a stale-file crash for fewer than three people is low');
-- 8
select is(public.internal_error_severity('error', 'x', 2, 1), 'orta',
  'a repeated non-crashing error is medium');
-- 9
select is(public.internal_error_severity('unhandledrejection', 'x', 1, 1), 'dusuk',
  'a one-off non-crashing error is low');

-- Pencere: son özet 10 dakika önce. Önceki hatalar pencerenin dışında.
select public.internal_error_digest_mark_sent(now() - interval '10 minutes');

-- 2 gün önce görülmüş bir hata: "yeni değil".
insert into public.client_error_reports (user_id, organization_id, kind, message, created_at)
values ('ed100000-0000-0000-0000-0000000ed101', 'ed200000-0000-0000-0000-0000000ed201',
        'error', 'Ödev 12 yüklenemedi', now() - interval '2 days');

insert into public.client_error_reports (user_id, organization_id, kind, message, path, app_version, created_at)
values
  -- A: aynı hata üç kişide → kritik, yeni
  ('ed100000-0000-0000-0000-0000000ed101', 'ed200000-0000-0000-0000-0000000ed201', 'error', 'Ders 5 açılamadı', '/ders', 'abc1234', now() - interval '5 minutes'),
  ('ed100000-0000-0000-0000-0000000ed102', 'ed200000-0000-0000-0000-0000000ed201', 'error', 'Ders 9 açılamadı', '/ders', 'abc1234', now() - interval '4 minutes'),
  ('ed100000-0000-0000-0000-0000000ed103', 'ed200000-0000-0000-0000-0000000ed201', 'error', 'Ders 31 açılamadı', '/ders', 'abc1234', now() - interval '3 minutes'),
  -- B: bir kişide iki kez, daha önce görülmüş → orta, yeni değil
  ('ed100000-0000-0000-0000-0000000ed101', 'ed200000-0000-0000-0000-0000000ed201', 'error', 'Ödev 40 yüklenemedi', '/odev', 'abc1234', now() - interval '5 minutes'),
  ('ed100000-0000-0000-0000-0000000ed101', 'ed200000-0000-0000-0000-0000000ed201', 'error', 'Ödev 41 yüklenemedi', '/odev', 'abc1234', now() - interval '2 minutes');

-- 10
select is(
  jsonb_array_length(public.internal_error_digest_pending() -> 'groups'), 2,
  'five reports fold into two groups');

-- 11
select is(
  (public.internal_error_digest_pending() -> 'groups' -> 0 ->> 'severity'), 'kritik',
  'the critical group comes first');

-- 12
select is(
  (public.internal_error_digest_pending() -> 'groups' -> 0 ->> 'people')::int, 3,
  'people are counted, distinct');

-- 13
select ok(
  (public.internal_error_digest_pending() -> 'groups' -> 0 ->> 'is_new')::boolean
  and not (public.internal_error_digest_pending() -> 'groups' -> 1 ->> 'is_new')::boolean,
  'an error seen in the previous seven days is not new');

-- 14
select is(
  (public.internal_error_digest_pending() -> 'groups' -> 1 ->> 'severity')
    || '/' || (public.internal_error_digest_pending() -> 'groups' -> 1 ->> 'occurrences'),
  'orta/2',
  'a repeated error for one person is medium with its count');

-- 15
select is(
  (public.internal_error_digest_pending() -> 'groups' -> 0 -> 'organizations' ->> 0),
  'Özet Kurumu',
  'the institution is named');

-- 16
select ok(
  public.internal_error_digest_pending()::text not like '%ed100000%'
  and public.internal_error_digest_pending()::text not like '%example.test%',
  'no person identifier leaves the database');

-- 17
select is(public.internal_trigger_error_digest(), 'ayarsiz',
  'without the vault address and password nothing is sent');

-- 18
-- D1: sağlık uyarısı da gönderilmiş sayılır (test veritabanında gece
-- temizliği hiç koşmadığından sağlık denetimi her zaman bir sorun bulur).
select public.internal_error_digest_mark_sent(now(), true);
select public.internal_error_digest_mark_sent(now() - interval '1 day');
select is(
  (select last_sent_until from public.error_digest_state), now(),
  'the mark moves forward and never back');

-- 19
select ok(
  jsonb_array_length(public.internal_error_digest_pending() -> 'groups') = 0
  and public.internal_trigger_error_digest() = 'bos',
  'once sent, the digest is empty and the trigger does nothing');

-- 20
select is(
  (select schedule from cron.job where jobname = 'orbit-hata-ozeti'), '23 * * * *',
  'the digest is scheduled hourly');

-- 21
select ok(
  not has_function_privilege('authenticated', 'public.internal_error_digest_pending()', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_error_digest_mark_sent(timestamptz, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.internal_trigger_error_digest()', 'execute'),
  'signed-in users cannot call the digest');

-- 22
select ok(
  has_function_privilege('service_role', 'public.internal_error_digest_pending()', 'execute')
  and has_function_privilege('service_role', 'public.internal_error_digest_mark_sent(timestamptz, boolean)', 'execute')
  and not has_function_privilege('service_role', 'public.internal_trigger_error_digest()', 'execute'),
  'the server function reads and marks; only the scheduler triggers');

-- 23
select ok(
  not has_table_privilege('authenticated', 'public.error_digest_state', 'select')
  and not has_table_privilege('anon', 'public.error_digest_state', 'select'),
  'the digest state is closed to clients');

select * from finish();
rollback;
