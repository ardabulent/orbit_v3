-- Hatalar saatlik bir özetle kurum sahibine ulaşır (A3c, 2026-12-05).
--
-- Karar: DECISION_LOG "A3 izleme" ve "A3c: hata özeti, gruplama, seviye".
--
-- Akış:
--   1. `orbit-hata-ozeti` zamanlanmış işi saatte bir
--      `internal_trigger_error_digest()`'i çağırır.
--   2. Son özetten bu yana yeni hata kaydı yoksa HİÇBİR ŞEY yapmaz.
--   3. Varsa, adresi ve parolası şifre kasasında (Vault) duran `hata-ozeti`
--      sunucu fonksiyonuna pg_net ile boş bir istek atar. Kasada ikisinden
--      biri yoksa (yerel, demo, henüz kurulmamış canlı) yine hiçbir şey
--      yapmaz.
--   4. Sunucu fonksiyonu `internal_error_digest_pending()` ile grupları alır,
--      e-postayı gönderir, ardından `internal_error_digest_mark_sent()` ile
--      saati ilerletir. E-posta gitmezse saat ilerlemez; bir sonraki saat
--      aynı hatalar yeniden denenir.
--
-- Bu iş kendi kendine yalnız şunları yapar: hata tablosunu okur, tek satırlık
-- "son özet ne zaman gitti" kaydını yazar, kurum sahibine e-posta gönderir.
-- Durdurmak: select cron.unschedule('orbit-hata-ozeti');
--
-- pg_net düz bir Postgres eklentisidir (AGENTS.md kısıt 6): Hetzner'e
-- taşınırken birlikte gelir. Yalnız bu iş kullanır.

create extension if not exists pg_net with schema extensions;

-- Son özetin saati. Tek satır; `tekil` sütunu ikinci satırı engeller.
create table public.error_digest_state (
  tekil boolean primary key default true check (tekil),
  last_sent_until timestamptz not null
);

comment on table public.error_digest_state is
  'Saatlik hata özetinin kaldığı yer (A3c). Tek satır. Doğrudan erişim yok.';

alter table public.error_digest_state enable row level security;
revoke all on public.error_digest_state from public, anon, authenticated;

-- Hatanın parmak izi: mesajdaki değişen kısımlar (kimlik, adres, sayı)
-- çıkarılır, geriye kalan kalıp aynı hatanın tekrarlarını tek grupta toplar.
-- Platform panelinin gruplu görünümü de (A3c-2) bunu kullanır.
create function public.internal_error_fingerprint(message text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    btrim(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              coalesce(message, ''),
              '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}',
              '<kimlik>', 'g'
            ),
            'https?://[^[:space:]"''()]+', '<adres>', 'g'
          ),
          '[0-9]+', '<n>', 'g'
        ),
        '[[:space:]]+', ' ', 'g'
      )
    ),
    200
  );
$$;

revoke all on function public.internal_error_fingerprint(text)
  from public, anon, authenticated;

-- Yeni sürüm yayınlanınca açık kalan sayfanın eski dosyayı arayıp bulamaması.
-- Kendiliğinden geçer (sayfa yenilenince); seviyesi "düşük".
create function public.internal_error_is_stale_chunk(message text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(message, '') ~* (
    'importing a module script failed'
    || '|failed to fetch dynamically imported module'
    || '|error loading dynamically imported module'
    || '|loading chunk [^ ]+ failed'
  );
$$;

revoke all on function public.internal_error_is_stale_chunk(text)
  from public, anon, authenticated;

-- Seviye kuralları (kurum sahibi onayı, 2026-12-05). Eşikler pilot ölçeğine
-- göre önerildi, ölçülmüş değil; pilotun ilk haftalarından sonra yeniden
-- bakılacak (ROADMAP A3c).
--   kritik: aynı hata 3+ farklı kişide, ya da sayfayı çökerten (render) hata
--   düşük : eski dosya hatası, ya da tek seferlik
--   orta  : geri kalan (çökmesiz, birden fazla kez)
create function public.internal_error_severity(
  kind text, message text, occurrences integer, people integer
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when people >= 3 then 'kritik'
    when public.internal_error_is_stale_chunk(message) then 'dusuk'
    when kind = 'render' then 'kritik'
    when occurrences > 1 then 'orta'
    else 'dusuk'
  end;
$$;

revoke all on function public.internal_error_severity(text, text, integer, integer)
  from public, anon, authenticated;

-- Son özetten bu yana gelen hatalar, gruplu. Kişi kimliği dönmez: yalnız
-- sayılar, kurum adları, sayfa yolları ve sürüm.
create function public.internal_error_digest_pending()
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

  return jsonb_build_object('since', baslangic, 'until', bitis, 'groups', gruplar);
end;
$$;

comment on function public.internal_error_digest_pending() is
  'Saatlik hata özeti (A3c): son özetten bu yana hatalar, parmak izine göre gruplu, seviyeli. Yalnız hata-ozeti sunucu fonksiyonu çağırır.';

revoke all on function public.internal_error_digest_pending()
  from public, anon, authenticated;
grant execute on function public.internal_error_digest_pending() to service_role;

-- E-posta gittikten sonra saati ilerletir. Geriye gitmez.
create function public.internal_error_digest_mark_sent(sent_until timestamptz)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.error_digest_state (tekil, last_sent_until)
  values (true, least(sent_until, now()))
  on conflict (tekil) do update
    set last_sent_until = greatest(
      public.error_digest_state.last_sent_until, excluded.last_sent_until
    );
$$;

revoke all on function public.internal_error_digest_mark_sent(timestamptz)
  from public, anon, authenticated;
grant execute on function public.internal_error_digest_mark_sent(timestamptz) to service_role;

-- Zamanlanmış işin çağırdığı tetikleyici. Dönüş değeri cron kaydında görünür:
-- 'bos' (yeni hata yok), 'ayarsiz' (kasada adres/parola yok), 'istendi'.
create function public.internal_trigger_error_digest()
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
  ) then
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

comment on function public.internal_trigger_error_digest() is
  'Saatte bir: yeni hata varsa hata-ozeti sunucu fonksiyonunu çağırır (A3c). Yalnız zamanlanmış iş çağırır.';

-- Dışarıya istek atan tek fonksiyon: Supabase'in varsayılan service_role
-- yetkisi de geri alınır, yalnız zamanlayıcı (postgres) çağırır.
revoke all on function public.internal_trigger_error_digest()
  from public, anon, authenticated, service_role;

-- Saatte bir, 23. dakikada (tam saatler kalabalık).
select cron.schedule(
  'orbit-hata-ozeti',
  '23 * * * *',
  'select public.internal_trigger_error_digest()'
);
