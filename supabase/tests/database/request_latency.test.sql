-- Yanıt süresi sayım çizelgesi (A3d, 2026-12-05).
--
--  1  Paket saat ve işlem başına toplanır (T3a-6'dan beri 16 paya bölünmüş).
--  2  Kişi başına 4 dakikada bir: ikinci paket düşer.
--  3  Aynı işlem, kişinin payı başına tek satır (iki kişi en çok iki satır).
--  4  Biçimi bozuk işlem adı yazılmaz.
--  5  Altı olmayan aralık listesi yazılmaz.
--  6  Oturumsuz çağrı hiçbir şey yazmaz.
--  7  Yüzdelik: p50 ve p95 aralık sınırından okunur.
--  8  Yüzdelik: 8 sn üstü uç null döner.
--  9  Operatör listeyi görür, p95'e göre sıralı.
-- 10  Operatör olmayan liste alamaz.
-- 11  Yavaşlayan: tamamlanmış saatte 20+ çağrı ve p95 > 3 sn.
-- 12  Az çağrılan yavaş işlem yavaşlayan sayılmaz.
-- 13  Özet yavaşlayanları taşır.
-- 14  Yeni hata yokken yavaşlayan varsa tetikleyici boş dönmez.
-- 15  Tablolar dışarıya kapalı.
-- 16  Satır yazanın payına düşer (kimlikten 0–15).
-- 17  Aynı pakette tekrar eden ad tek satırda toplanır (tek deyimde iki kez
--     yazılamaz hatası yok).
-- 18  Saat başına 200 işlem adı sınırı korunur; var olan ad yine yazılır.
-- 19  Eski gövdenin kabul ettiği biçimler aynen kabul edilir (boş sayı = 0,
--     eksi = 0, 10000 üstü kırpılır); kesirli sayılı parça atlanır.

begin;

create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('ad300000-0000-0000-0000-0000000ad301', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'hiz-bir@example.test', '', now(), now()),
  ('ad300000-0000-0000-0000-0000000ad302', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'hiz-iki@example.test', '', now(), now());

-- Testin kendi verisi dışındakileri gizlemek için çizelge boşaltılır
-- (rollback ile geri gelir).
delete from public.request_latency_hourly;
delete from public.request_latency_senders;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'ad300000-0000-0000-0000-0000000ad301', true);

select public.report_request_latency('[
  {"operation": "rpc/save_homework", "buckets": [10, 5, 2, 1, 0, 0]},
  {"operation": "tablo/students (GET)", "buckets": [3, 0, 0, 0, 0, 0]},
  {"operation": "tablo/students?id=eq.5", "buckets": [1, 0, 0, 0, 0, 0]},
  {"operation": "rpc/kisa", "buckets": [1, 0, 0]}
]'::jsonb);
-- 4 dakika dolmadan ikinci paket.
select public.report_request_latency('[{"operation": "rpc/save_homework", "buckets": [100, 0, 0, 0, 0, 0]}]'::jsonb);

select set_config('request.jwt.claim.sub', 'ad300000-0000-0000-0000-0000000ad302', true);
select public.report_request_latency('[{"operation": "rpc/save_homework", "buckets": [1, 1, 1, 1, 1, 1]}]'::jsonb);

select set_config('request.jwt.claim.sub', '', true);
select public.report_request_latency('[{"operation": "rpc/anonim", "buckets": [1, 0, 0, 0, 0, 0]}]'::jsonb);

reset role;

-- 1, 2, 3
select is(
  (select array[sum(buckets[1]), sum(buckets[2]), sum(buckets[3]),
                sum(buckets[4]), sum(buckets[5]), sum(buckets[6])]::integer[]
     from public.request_latency_hourly
    where hour = date_trunc('hour', now()) and operation = 'rpc/save_homework'),
  array[11, 6, 3, 2, 1, 1],
  'counted per hour and operation; the early second packet is dropped, another person adds up');
select is(
  (select count(*)::int from public.request_latency_hourly where operation = 'tablo/students (GET)'),
  1, 'a well-formed table read is counted');
select is(
  (select count(*)::int from public.request_latency_hourly where operation = 'rpc/save_homework'),
  (select count(distinct abs(hashtextextended(u::text, 0)) % 16)::int
     from unnest(array['ad300000-0000-0000-0000-0000000ad301',
                       'ad300000-0000-0000-0000-0000000ad302']::uuid[]) as u),
  'the same operation stays one row per shard');

-- 4, 5, 6
select is(
  (select count(*)::int from public.request_latency_hourly where operation like 'tablo/students?%'),
  0, 'an operation name with a query string is not written');
select is(
  (select count(*)::int from public.request_latency_hourly where operation = 'rpc/kisa'),
  0, 'a bucket list that is not six long is not written');
select is(
  (select count(*)::int from public.request_latency_hourly where operation = 'rpc/anonim'),
  0, 'a call without a session writes nothing');

-- 7, 8
select is(
  array[
    public.internal_latency_percentile(array[50, 30, 10, 5, 4, 1], 0.5),
    public.internal_latency_percentile(array[50, 30, 10, 5, 4, 1], 0.95)
  ],
  array[200, 3000],
  'p50 and p95 are read from the bucket limits');
select ok(
  public.internal_latency_percentile(array[0, 0, 0, 0, 1, 9], 0.95) is null,
  'a tail above 8 seconds has no upper limit');

-- 9, 10: operatör ve olmayan.
insert into public.request_latency_hourly (hour, operation, buckets)
values (date_trunc('hour', now()) - interval '1 hour', 'rpc/yavas_rapor', array[0, 0, 0, 10, 10, 5]),
       (date_trunc('hour', now()) - interval '1 hour', 'rpc/seyrek_yavas', array[0, 0, 0, 0, 0, 5]);

insert into public.platform_operators (user_id, status)
values ('ad300000-0000-0000-0000-0000000ad301', 'active');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ad300000-0000-0000-0000-0000000ad301', true);
select is(
  (select array_agg(operation order by ordinality)
     from public.list_request_latency(24) with ordinality
    where operation in ('rpc/yavas_rapor', 'rpc/save_homework', 'tablo/students (GET)')),
  array['rpc/yavas_rapor', 'rpc/save_homework', 'tablo/students (GET)'],
  'the operator sees operations, slowest first');

select set_config('request.jwt.claim.sub', 'ad300000-0000-0000-0000-0000000ad302', true);
select is(
  (select count(*)::int from public.list_request_latency(24)),
  0, 'a non-operator gets no rows');
reset role;

-- 11, 12
select is(
  (select jsonb_agg(deger ->> 'operation')
     from jsonb_array_elements(public.internal_slow_operations(now() - interval '2 hours', now())) as e(deger)),
  '["rpc/yavas_rapor"]'::jsonb,
  'a completed hour with 20+ calls and p95 over 3 seconds is slow');
select ok(
  not (public.internal_slow_operations(now() - interval '2 hours', now()) @> '[{"operation": "rpc/seyrek_yavas"}]'),
  'a rarely called slow operation is not reported');

-- 13, 14
insert into public.error_digest_state (tekil, last_sent_until)
values (true, now() - interval '70 minutes')
on conflict (tekil) do update set last_sent_until = excluded.last_sent_until;
delete from public.client_error_reports where created_at > now() - interval '70 minutes';

select is(
  (select jsonb_array_length(public.internal_error_digest_pending() -> 'slow')),
  1, 'the digest carries the slow operations');
select isnt(
  public.internal_trigger_error_digest(),
  'bos', 'with no new errors but a slow operation the trigger is not empty');

-- 15
select ok(
  not has_table_privilege('authenticated', 'public.request_latency_hourly', 'select')
  and not has_table_privilege('anon', 'public.request_latency_hourly', 'select')
  and not has_table_privilege('authenticated', 'public.request_latency_senders', 'select'),
  'the tables are closed to clients');

-- 16
select is(
  (select shard::int from public.request_latency_hourly where operation = 'tablo/students (GET)'),
  (abs(hashtextextended('ad300000-0000-0000-0000-0000000ad301', 0)) % 16)::int,
  'a row lands in the shard of the person who wrote it');

-- 17, 18, 19: üçüncü kişi, bu saat temiz.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values ('ad300000-0000-0000-0000-0000000ad303', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'hiz-uc@example.test', '', now(), now());
delete from public.request_latency_hourly where hour = date_trunc('hour', now());
-- 199 uydurma ad bu saati doldurur (bir yer kalır).
insert into public.request_latency_hourly (hour, operation, buckets)
select date_trunc('hour', now()), 'rpc/dolgu_' || n, array[1, 0, 0, 0, 0, 0]
from generate_series(1, 199) as n;
insert into public.request_latency_hourly (hour, operation, buckets)
values (date_trunc('hour', now()), 'rpc/zaten_var', array[1, 0, 0, 0, 0, 0]);
-- Şimdi 200 ad var; "rpc/yeni_*" yazılamaz, "rpc/zaten_var" yazılır.
delete from public.request_latency_hourly where operation in ('rpc/dolgu_1', 'rpc/dolgu_2');
-- 198 ad: iki yer var. Paketteki yeni adlar sırasıyla rpc/bicim, rpc/tekrar,
-- rpc/yeni_b (rpc/kesirli geçersiz): ilk ikisi girer, rpc/yeni_b girmez.

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ad300000-0000-0000-0000-0000000ad303', true);
select public.report_request_latency('[
  {"operation": "rpc/tekrar", "buckets": [1, 0, 0, 0, 0, 0]},
  {"operation": "rpc/tekrar", "buckets": [2, 1, 0, 0, 0, 0]},
  {"operation": "rpc/zaten_var", "buckets": [5, 0, 0, 0, 0, 0]},
  {"operation": "rpc/yeni_b", "buckets": [1, 0, 0, 0, 0, 0]},
  {"operation": "rpc/bicim", "buckets": [null, -4, 20000, "3", 0, 1]},
  {"operation": "rpc/kesirli", "buckets": [1.5, 0, 0, 0, 0, 0]}
]'::jsonb);
reset role;

select is(
  (select buckets from public.request_latency_hourly where operation = 'rpc/tekrar'),
  array[3, 1, 0, 0, 0, 0],
  'a name repeated in one packet is summed into one row');
select is(
  (select array[
     (select sum(buckets[1])::int from public.request_latency_hourly where operation = 'rpc/zaten_var'),
     (select count(*)::int from public.request_latency_hourly where operation in ('rpc/yeni_b', 'rpc/kesirli'))
   ]),
  array[6, 0],
  'with two places left the existing name is written and only the first two new names by order get in');
select is(
  (select buckets from public.request_latency_hourly where operation = 'rpc/bicim'),
  array[0, 0, 10000, 3, 0, 1],
  'empty counts are 0, negative is 0, above 10000 is clipped, a fractional part is skipped');

select * from finish();
rollback;
