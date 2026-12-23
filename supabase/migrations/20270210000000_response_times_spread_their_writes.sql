-- GERİ ALMA:
--   1. `public.report_request_latency(jsonb)`'yi 20261214000000'deki tanımıyla
--      (create or replace, aynı imza) yeniden kur.
--   2. Payları birleştir ve eski anahtara dön:
--        create table public.request_latency_hourly_birlesik as
--          select hour, operation, array[sum(buckets[1]), sum(buckets[2]),
--            sum(buckets[3]), sum(buckets[4]), sum(buckets[5]), sum(buckets[6])]::integer[] as buckets
--          from public.request_latency_hourly group by hour, operation;
--      sonra tabloyu boşaltıp birleşik satırları geri yaz, `shard` sütununu ve
--      anahtarı (hour, operation, shard) kaldırıp (hour, operation) anahtarını
--      kur. Okuyan fonksiyonlar (list_request_latency, internal_slow_operations)
--      değişmedi; iki biçimde de çalışır.
--
-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. `delete from`
-- yalnız fonksiyon gövdesinde (30 günü dolan sayım satırları ve bir günden
-- eski gönderim saatleri), 20261214000000'deki gibi.
--
-- Yanıt süresi paketleri yazımı yayar (T3a-6, 2026-12-15).
--
-- T3 taraması (ops/yuk/sonuc-2026-12-15.md, sonradan düzeltme): her tarayıcı
-- 5 dakikada bir ve sekme gizlenince report_request_latency'yi çağırıyor.
-- Herkes aynı saatin aynı satırlarını (saat × işlem adı) güncelliyordu:
--   * sıcak satır: 700 kişi aynı ~30 satırı sırayla kilitler, her çağrı
--     öncekinin bitmesini bekler ve beklerken bir veritabanı bağlantısı tutar;
--   * kilitlenme: paket sırası kişiden kişiye farklı olduğundan A satırı
--     kilitleyip B'yi bekleyen ile tersini yapan birbirini bekler; Postgres
--     birini 1 sn sonra iptal eder;
--   * temizlik: her çağrı aynı eski satırları silmeye çalışıp birbirini bekler.
-- En kötü senaryo tam bu an: herkes "Derse katıl"a basar, sekme gizlenir, 700
-- paket aynı anda gelir. k6 kataloğunda bu çağrı yoktu.
--
-- Düzeltme:
--   1. Satır 16 paya bölünür (`shard`, kişinin kimliğinden). Aynı satırı
--      paylaşan kişi sayısı 16'da bire iner. Okuyanlar zaten işlem adına göre
--      topladığı için değişmez.
--   2. Paket tek deyimle, işlem adına göre SIRALI yazılır: herkes satırları aynı
--      sırayla kilitler, kilitlenme olmaz. Aynı paketteki tekrar eden ad toplanır.
--   3. Temizlik `for update skip locked` ile: başkasının sildiği satır beklenmez.
--   4. Tarayıcı tarafı (installLatencyMeasurement.ts) gönderimi rastgele yayar.
-- Doğrulama kuralları ve sınırlar eskisiyle aynı: kişi başına 4 dakikada bir,
-- paket başına 60 parça, saat başına 200 işlem adı, geçersiz parça atlanır.

alter table public.request_latency_hourly
  add column shard smallint not null default 0
    constraint request_latency_hourly_shard_check check (shard between 0 and 15);
alter table public.request_latency_hourly
  drop constraint request_latency_hourly_pkey,
  add constraint request_latency_hourly_pkey primary key (hour, operation, shard);

comment on column public.request_latency_hourly.shard is
  'T3a-6: yazımı yaymak için pay (kişinin kimliğinden 0–15). Okurken işlem adına göre toplanır.';

create or replace function public.report_request_latency(samples jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  saat timestamptz := date_trunc('hour', now());
  pay smallint;
  mevcut integer;
begin
  if caller is null or jsonb_typeof(samples) is distinct from 'array' then
    return;
  end if;

  -- Kişi başına 4 dakikada bir paket.
  insert into public.request_latency_senders as gonderen (user_id, last_at)
  values (caller, now())
  on conflict (user_id) do update
    set last_at = excluded.last_at
    where gonderen.last_at <= now() - interval '4 minutes';
  if not found then
    return;
  end if;

  pay := (abs(hashtextextended(caller::text, 0)) % 16)::smallint;

  select count(distinct satir.operation) into mevcut
  from public.request_latency_hourly as satir
  where satir.hour = saat;

  with parca as (
    select e.deger ->> 'operation' as islem, e.deger -> 'buckets' as kovalar
    from jsonb_array_elements(samples) with ordinality as e(deger, sira)
    where e.sira <= 60
  ),
  gecerli as (
    -- İşlem adı gözcünün ürettiği biçimde olmalı (kimlik ya da serbest metin
    -- taşımaz): "rpc/ad", "tablo/ad (GET)", "depo/kova (POST)", "sayfa/acilis".
    -- Altı sayı; her biri tam sayı (ya da boş = 0), 0–10000 arasına kırpılır.
    select parca.islem,
           (select array_agg(least(greatest(coalesce(k.deger::integer, 0), 0), 10000) order by k.sira)
            from jsonb_array_elements_text(parca.kovalar) with ordinality as k(deger, sira)) as sayilar
    from parca
    where parca.islem ~ '^(rpc|tablo|fonksiyon|depo|oturum|sayfa)/[A-Za-z0-9_.-]{1,60}( \((GET|POST|PATCH|PUT|DELETE|HEAD)\))?$'
      and jsonb_typeof(parca.kovalar) = 'array'
      and jsonb_array_length(parca.kovalar) = 6
      and not exists (
        select 1 from jsonb_array_elements_text(parca.kovalar) as k(deger)
        where k.deger is not null and k.deger !~ '^-?[0-9]{1,9}$'
      )
  ),
  toplu as (
    select gecerli.islem,
           array[sum(gecerli.sayilar[1]), sum(gecerli.sayilar[2]), sum(gecerli.sayilar[3]),
                 sum(gecerli.sayilar[4]), sum(gecerli.sayilar[5]), sum(gecerli.sayilar[6])]::integer[] as sayilar
    from gecerli
    where (select sum(x) from unnest(gecerli.sayilar) as x) > 0
    group by gecerli.islem
  ),
  izinli as (
    -- Saat başına en çok 200 işlem adı: uydurma adlarla tablo şişmesin. Bu
    -- saatte zaten olan ad her zaman yazılır; yenisi kalan yere ad sırasıyla.
    select toplu.*,
           row_number() over (partition by var_mi order by toplu.islem) as yeni_sira,
           var_mi
    from toplu
    cross join lateral (
      select exists (
        select 1 from public.request_latency_hourly as satir
        where satir.hour = saat and satir.operation = toplu.islem
      ) as var_mi
    ) as v
  )
  insert into public.request_latency_hourly as satir (hour, operation, shard, buckets)
  select saat, izinli.islem, pay, izinli.sayilar
  from izinli
  where izinli.var_mi or izinli.yeni_sira <= 200 - mevcut
  order by izinli.islem
  on conflict (hour, operation, shard) do update
    set buckets = array[
      satir.buckets[1] + excluded.buckets[1],
      satir.buckets[2] + excluded.buckets[2],
      satir.buckets[3] + excluded.buckets[3],
      satir.buckets[4] + excluded.buckets[4],
      satir.buckets[5] + excluded.buckets[5],
      satir.buckets[6] + excluded.buckets[6]
    ];

  -- Saklama: sayımlar 30 gün, gönderim saatleri 1 gün. Küçük partiler;
  -- başkasının o an sildiği satır beklenmez.
  delete from public.request_latency_hourly
  where (hour, operation, shard) in (
    select eski.hour, eski.operation, eski.shard
    from public.request_latency_hourly as eski
    where eski.hour < now() - interval '30 days'
    limit 200
    for update skip locked
  );
  delete from public.request_latency_senders
  where user_id in (
    select eski.user_id
    from public.request_latency_senders as eski
    where eski.last_at < now() - interval '1 day'
    limit 200
    for update skip locked
  );
end;
$$;
