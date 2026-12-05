-- ALLOW-DESTRUCTIVE: `delete from` ifadeleri yalnız fonksiyon gövdelerindedir
-- (30 günü dolan sayım satırları ve bir günden eski gönderim saatleri); göç
-- uygulanırken hiçbir satır silinmez.
--
-- Yanıt süreleri saatlik sayılır (A3d, 2026-12-05).
--
-- Karar: DECISION_LOG "A3d yanıt süresi". Kurum sahibinin seçimleri: yavaşlayan
-- işlem saatlik hata e-postasına girer; platform panelinde "Hız" sekmesi.
--
-- Her isteği tek tek yazmak yerine SAYIM ÇİZELGESİ: tarayıcı ölçümleri kendi
-- içinde toplar, 5 dakikada bir tek paket yollar; sunucu saat ve işlem başına
-- TEK SATIRDA altı aralığın sayısını tutar:
--   <0,2 sn · <0,5 sn · <1 sn · <3 sn · <8 sn · 8 sn ve üstü
-- Kişi ve kurum yok: yalnız işlem adı, saat ve sayılar. 30 gün saklanır.
-- Satır sayısı kurum sayısıyla büyümez; saat başına en çok 200 işlem adı.
--
-- Kötüye kullanıma karşı: kişi başına 4 dakikada bir paket (tarayıcı 5
-- dakikada bir yollar). Bunun için `request_latency_senders` yalnız
-- "son gönderim saati"ni tutar ve bir günden eski satırları siler.
--
-- Düz Postgres; Hetzner'e taşınırken aynen gelir (ALTYAPI.md §5.2).

create table public.request_latency_hourly (
  hour timestamptz not null,
  operation text not null check (char_length(operation) between 1 and 80),
  buckets integer[] not null check (array_length(buckets, 1) = 6),
  primary key (hour, operation)
);

comment on table public.request_latency_hourly is
  'Yanıt süresi sayım çizelgesi (A3d): saat ve işlem başına altı aralığın sayısı (<200, <500, <1000, <3000, <8000, >=8000 ms). Kişi ve kurum yok; 30 gün. Doğrudan erişim yok.';

alter table public.request_latency_hourly enable row level security;
revoke all on public.request_latency_hourly from public, anon, authenticated;

create table public.request_latency_senders (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_at timestamptz not null
);

comment on table public.request_latency_senders is
  'Yanıt süresi paketinin kişi başı sıklık sınırı (A3d). Yalnız son gönderim saati; bir günden eskisi silinir. Doğrudan erişim yok.';

alter table public.request_latency_senders enable row level security;
revoke all on public.request_latency_senders from public, anon, authenticated;

-- Aralık sınırları tek yerde.
create function public.internal_latency_bucket_limits()
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select array[200, 500, 1000, 3000, 8000]::integer[];
$$;

revoke all on function public.internal_latency_bucket_limits()
  from public, anon, authenticated;

-- Çizelgeden yüzdelik: sayıların `oran`ı hangi aralığın üst sınırının altında
-- kalıyor. Son aralıkta (8 sn ve üstü) üst sınır yok: null döner.
create function public.internal_latency_percentile(buckets integer[], oran numeric)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  toplam bigint := 0;
  birikim bigint := 0;
  sinirlar integer[] := public.internal_latency_bucket_limits();
begin
  for i in 1..6 loop
    toplam := toplam + coalesce(buckets[i], 0);
  end loop;
  if toplam = 0 then
    return null;
  end if;
  for i in 1..5 loop
    birikim := birikim + coalesce(buckets[i], 0);
    if birikim >= ceil(toplam * oran) then
      return sinirlar[i];
    end if;
  end loop;
  return null;
end;
$$;

revoke all on function public.internal_latency_percentile(integer[], numeric)
  from public, anon, authenticated;

-- Tarayıcının 5 dakikalık paketi:
--   [{"operation": "rpc/save_homework", "buckets": [12, 3, 1, 0, 0, 0]}, ...]
-- Geçersiz parçalar sessizce atlanır; çağırana hata dönmez (ölçüm kullanıcıyı
-- hiç rahatsız etmemeli).
create function public.report_request_latency(samples jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  saat timestamptz := date_trunc('hour', now());
  parca jsonb;
  islem text;
  sayilar integer[];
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

  select count(*) into mevcut
  from public.request_latency_hourly as satir
  where satir.hour = saat;

  for parca in
    select deger from jsonb_array_elements(samples) as e(deger) limit 60
  loop
    islem := parca ->> 'operation';
    -- İşlem adı gözcünün ürettiği biçimde olmalı (kimlik ya da serbest metin
    -- taşımaz): "rpc/ad", "tablo/ad (GET)", "depo/kova (POST)", "sayfa/acilis".
    if islem is null
       or islem !~ '^(rpc|tablo|fonksiyon|depo|oturum|sayfa)/[A-Za-z0-9_.-]{1,60}( \((GET|POST|PATCH|PUT|DELETE|HEAD)\))?$' then
      continue;
    end if;
    if jsonb_typeof(parca -> 'buckets') is distinct from 'array'
       or jsonb_array_length(parca -> 'buckets') <> 6 then
      continue;
    end if;
    begin
      select array_agg(least(greatest(coalesce((deger)::integer, 0), 0), 10000) order by sira)
        into sayilar
      from jsonb_array_elements_text(parca -> 'buckets') with ordinality as e(deger, sira);
    exception when invalid_text_representation or numeric_value_out_of_range then
      continue;
    end;
    if (select sum(x) from unnest(sayilar) as x) = 0 then
      continue;
    end if;

    -- Saat başına en çok 200 işlem adı: uydurma adlarla tablo şişmesin.
    if mevcut >= 200 and not exists (
      select 1 from public.request_latency_hourly as satir
      where satir.hour = saat and satir.operation = islem
    ) then
      continue;
    end if;

    insert into public.request_latency_hourly as satir (hour, operation, buckets)
    values (saat, islem, sayilar)
    on conflict (hour, operation) do update
      set buckets = array[
        satir.buckets[1] + excluded.buckets[1],
        satir.buckets[2] + excluded.buckets[2],
        satir.buckets[3] + excluded.buckets[3],
        satir.buckets[4] + excluded.buckets[4],
        satir.buckets[5] + excluded.buckets[5],
        satir.buckets[6] + excluded.buckets[6]
      ];
    if not found then
      continue;
    end if;
    mevcut := mevcut + 1;
  end loop;

  -- Saklama: sayımlar 30 gün, gönderim saatleri 1 gün. Küçük partiler.
  delete from public.request_latency_hourly
  where (hour, operation) in (
    select eski.hour, eski.operation
    from public.request_latency_hourly as eski
    where eski.hour < now() - interval '30 days'
    limit 200
  );
  delete from public.request_latency_senders
  where user_id in (
    select eski.user_id
    from public.request_latency_senders as eski
    where eski.last_at < now() - interval '1 day'
    limit 200
  );
end;
$$;

comment on function public.report_request_latency(jsonb) is
  'Tarayıcının 5 dakikalık yanıt süresi paketi (A3d). Kişi başına 4 dakikada bir; geçersiz parçalar atlanır.';

revoke all on function public.report_request_latency(jsonb) from public, anon;
grant execute on function public.report_request_latency(jsonb) to authenticated;

-- Seçili süredeki işlemler: çağrı sayısı, tipik (p50) ve yavaş uç (p95)
-- bekleme, aralık sayıları. Yalnız etkin ve kilitsiz platform operatörü.
create function public.list_request_latency(window_hours integer default 24)
returns table (
  operation text,
  calls bigint,
  p50_ms integer,
  p95_ms integer,
  buckets bigint[],
  last_hour timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with pencere as (
    select satir.*
    from public.request_latency_hourly as satir
    where (select public.current_user_is_platform_operator())
      and not (select public.current_user_must_change_password())
      and satir.hour >= date_trunc('hour', now())
        - make_interval(hours => least(greatest(coalesce(window_hours, 24), 1), 720) - 1)
  ),
  toplam as (
    select pencere.operation,
           array[
             sum(pencere.buckets[1]), sum(pencere.buckets[2]), sum(pencere.buckets[3]),
             sum(pencere.buckets[4]), sum(pencere.buckets[5]), sum(pencere.buckets[6])
           ]::bigint[] as sayilar,
           max(pencere.hour) as son
    from pencere
    group by pencere.operation
  )
  select toplam.operation,
         (select sum(x) from unnest(toplam.sayilar) as x)::bigint,
         public.internal_latency_percentile(toplam.sayilar::integer[], 0.5),
         public.internal_latency_percentile(toplam.sayilar::integer[], 0.95),
         toplam.sayilar,
         toplam.son
  from toplam
  order by
    -- En yavaştan hızlıya: p95'i null (8 sn üstü) olanlar başta.
    public.internal_latency_percentile(toplam.sayilar::integer[], 0.95) desc nulls first,
    2 desc,
    toplam.operation;
$$;

comment on function public.list_request_latency(integer) is
  'Platform paneli "Hız" sekmesi (A3d): işlem başına çağrı, p50, p95. Yalnız platform operatörü.';

revoke all on function public.list_request_latency(integer) from public, anon;
grant execute on function public.list_request_latency(integer) to authenticated;

-- Saatlik e-postanın "Yavaşlayanlar" bölümü: tamamlanmış saatlerde en az 20
-- kez çağrılmış ve p95'i 3 saniyeyi geçmiş işlemler (kurum sahibi onayı,
-- 2026-12-05; eşik öneriydi, pilotta yeniden bakılacak).
create function public.internal_slow_operations(since timestamptz, until timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with toplam as (
    select satir.operation,
           array[
             sum(satir.buckets[1]), sum(satir.buckets[2]), sum(satir.buckets[3]),
             sum(satir.buckets[4]), sum(satir.buckets[5]), sum(satir.buckets[6])
           ]::bigint[] as sayilar
    from public.request_latency_hourly as satir
    -- Yalnız tamamlanmış saatler; bir önceki özetin baktığı saat tekrar
    -- edilmez (özet her saat :23'te koşar).
    where satir.hour >= date_trunc('hour', since)
      and satir.hour < date_trunc('hour', until)
    group by satir.operation
  ),
  olcum as (
    select toplam.operation,
           (select sum(x) from unnest(toplam.sayilar) as x)::int as cagri,
           -- 3 sn'nin altında kalanların oranı %95'ten azsa p95 > 3 sn.
           (toplam.sayilar[1] + toplam.sayilar[2] + toplam.sayilar[3] + toplam.sayilar[4])::numeric as hizli,
           public.internal_latency_percentile(toplam.sayilar::integer[], 0.5) as p50,
           public.internal_latency_percentile(toplam.sayilar::integer[], 0.95) as p95,
           (toplam.sayilar[5] + toplam.sayilar[6])::int as yavas
    from toplam
  )
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'operation', olcum.operation,
             'calls', olcum.cagri,
             'p50_ms', olcum.p50,
             'p95_ms', olcum.p95,
             'slow_calls', olcum.yavas
           )
           order by olcum.p95 desc nulls first, olcum.cagri desc, olcum.operation
         ), '[]'::jsonb)
  from olcum
  where olcum.cagri >= 20
    and olcum.hizli < olcum.cagri * 0.95;
$$;

revoke all on function public.internal_slow_operations(timestamptz, timestamptz)
  from public, anon, authenticated;

-- Özet artık yavaşlayanları da taşır. Hata grupları aynen.
create or replace function public.internal_error_digest_pending()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  baslangic timestamptz;
  bitis timestamptz := now();
  gruplar jsonb;
begin
  select durum.last_sent_until into baslangic
  from public.error_digest_state as durum;
  baslangic := coalesce(baslangic, bitis - interval '1 hour');

  with pencere as (
    select rapor.*,
           public.internal_error_fingerprint(rapor.message) as iz
    from public.client_error_reports as rapor
    where rapor.created_at > baslangic and rapor.created_at <= bitis
  ),
  grup as (
    select pencere.iz,
           pencere.kind,
           min(pencere.message) as ornek,
           count(*)::int as adet,
           count(distinct pencere.user_id)::int as kisi,
           (array_agg(distinct pencere.path) filter (where pencere.path is not null))[1:3] as sayfalar,
           (array_agg(distinct kurum.name) filter (where kurum.name is not null))[1:3] as kurumlar,
           max(pencere.app_version) as surum,
           min(pencere.created_at) as ilk,
           max(pencere.created_at) as son
    from pencere
    left join public.organizations as kurum on kurum.id = pencere.organization_id
    group by pencere.iz, pencere.kind
  )
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'fingerprint', grup.iz,
             'kind', grup.kind,
             'sample', grup.ornek,
             'occurrences', grup.adet,
             'people', grup.kisi,
             'paths', coalesce(to_jsonb(grup.sayfalar), '[]'::jsonb),
             'organizations', coalesce(to_jsonb(grup.kurumlar), '[]'::jsonb),
             'app_version', grup.surum,
             'first_at', grup.ilk,
             'last_at', grup.son,
             'severity', public.internal_error_severity(grup.kind, grup.ornek, grup.adet, grup.kisi),
             'is_new', not exists (
               select 1
               from public.client_error_reports as onceki
               where onceki.created_at > baslangic - interval '7 days'
                 and onceki.created_at <= baslangic
                 and onceki.kind = grup.kind
                 and public.internal_error_fingerprint(onceki.message) = grup.iz
             )
           )
           order by
             case public.internal_error_severity(grup.kind, grup.ornek, grup.adet, grup.kisi)
               when 'kritik' then 0 when 'orta' then 1 else 2 end,
             grup.adet desc,
             grup.iz
         ), '[]'::jsonb)
  into gruplar
  from grup;

  return jsonb_build_object(
    'since', baslangic,
    'until', bitis,
    'groups', gruplar,
    'slow', public.internal_slow_operations(baslangic, bitis)
  );
end;
$$;

-- Tetikleyici: yeni hata YA DA yavaşlayan işlem varsa çağırır.
create or replace function public.internal_trigger_error_digest()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  baslangic timestamptz;
  adres text;
  parola text;
begin
  select durum.last_sent_until into baslangic
  from public.error_digest_state as durum;
  baslangic := coalesce(baslangic, now() - interval '1 hour');

  if not exists (
    select 1 from public.client_error_reports as rapor
    where rapor.created_at > baslangic
  ) and public.internal_slow_operations(baslangic, now()) = '[]'::jsonb then
    return 'bos';
  end if;

  select sir.decrypted_secret into adres
  from vault.decrypted_secrets as sir
  where sir.name = 'hata_ozeti_adresi';
  select sir.decrypted_secret into parola
  from vault.decrypted_secrets as sir
  where sir.name = 'hata_ozeti_parolasi';

  if nullif(btrim(coalesce(adres, '')), '') is null
     or nullif(btrim(coalesce(parola, '')), '') is null then
    return 'ayarsiz';
  end if;

  perform net.http_post(
    url := btrim(adres),
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-orbit-ozet-parolasi', btrim(parola)
    ),
    timeout_milliseconds := 30000
  );
  return 'istendi';
end;
$$;
