-- ALLOW-DESTRUCTIVE: Tek `delete from`, `internal_weekly_query_snapshot_save`
-- fonksiyonunun gövdesindedir: haftalık fotoğraf yenilenirken eskisi silinir.
-- Göç uygulanırken hiçbir satır silinmez.
--
-- Yavaş sorgular haftada bir e-postayla gelir (A3e, 2026-12-05).
--
-- Karar: DECISION_LOG "A3e yavaş sorgu özeti". Kurum sahibinin seçimleri: en
-- çok süre harcayan 10 sorgu; pazartesi 09:00 (Türkiye), yalnız e-posta.
--
-- Veritabanının kendi sorgu istatistiği (`pg_stat_statements`, Postgres'in
-- standart eklentisi, Supabase'de hazır açık) sayaçları biriktirir; canlıda
-- 2026-09-27'den beri hiç sıfırlanmadı. Sayaçlar SIFIRLANMAZ (Supabase
-- panelinin "Query Performance" ekranı da onları okur). Bunun yerine haftalık
-- FOTOĞRAF: her pazartesi sayaçların kopyası alınır, bir öncekiyle farkı o
-- haftanın gerçek rakamıdır.
--
-- Akış:
--   1. `orbit-haftalik-sorgu` işi pazartesi 06:07 UTC (09:07 Türkiye)
--      `internal_trigger_weekly_query_report()`'u çağırır.
--   2. Hata özetinin adresi ve parolasıyla (Vault) `hata-ozeti` fonksiyonuna
--      `{"rapor": "haftalik-sorgu"}` gövdesiyle istek atar. Yeni sır yok.
--   3. Fonksiyon `internal_weekly_query_report()` ile listeyi alır, e-postayı
--      gönderir, sonra `internal_weekly_query_snapshot_save()` ile fotoğrafı
--      yeniler. E-posta gitmezse fotoğraf yenilenmez; ertesi hafta iki
--      haftalık fark gelir, kayıp olmaz.
--
-- Saklanan: sorgu kimliği, rol, çağrı sayısı ve toplam süre; yalnız son
-- fotoğraf (canlıda ~2.000 satır). Sorgu metni saklanmaz, e-postaya 300
-- karakterle girer. Yalnız değerleri veritabanınca $1, $2 ile gizlenmiş
-- sorgular (select/insert/update/delete/with/merge) listelenir; DO gibi
-- yönetim komutları açık metin saklandığı için dışarıda kalır. Metin ayrıca
-- hata kayıtlarının ayıklayıcısından geçer (`internal_scrub_error_text`).
--
-- `track = top`: veritabanı fonksiyonlarının (rpc) içindeki sorgular ayrı
-- görünmez; fonksiyon tek sorgu olarak, toplam süresiyle görünür.
--
-- Dışarıda bırakılanlar: Supabase'in kendi bakım rolü (`supabase_admin`),
-- bağlantı havuzu (`pgbouncer`), salt okunur panel kullanıcısı ve bu
-- izlemenin kendi sorguları.

create table public.query_stats_snapshot (
  userid oid not null,
  queryid bigint not null,
  calls bigint not null,
  total_exec_time double precision not null,
  taken_at timestamptz not null,
  primary key (userid, queryid)
);

comment on table public.query_stats_snapshot is
  'Haftalık yavaş sorgu özetinin son fotoğrafı (A3e): pg_stat_statements sayaçlarının kopyası. Yalnız son hafta; doğrudan erişim yok.';

alter table public.query_stats_snapshot enable row level security;
revoke all on public.query_stats_snapshot from public, anon, authenticated;

-- Sorguyu çalıştıran rolün okunur adı.
create function public.internal_query_role_label(role_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case role_name
    when 'authenticated' then 'uygulama (oturumlu)'
    when 'anon' then 'uygulama (oturumsuz)'
    when 'service_role' then 'sunucu fonksiyonu'
    when 'authenticator' then 'API katmanı'
    when 'supabase_auth_admin' then 'giriş sistemi'
    when 'supabase_storage_admin' then 'dosya deposu'
    when 'postgres' then 'zamanlanmış iş / yönetim'
    else coalesce(role_name, 'bilinmeyen')
  end;
$$;

revoke all on function public.internal_query_role_label(text)
  from public, anon, authenticated;

-- Bu haftanın listesi: son fotoğraftan bu yana en çok süre harcayan 10 sorgu.
-- Sayaç fotoğraftan küçükse (istatistik sıfırlanmış) bugünkü değer fark
-- sayılır.
create function public.internal_weekly_query_report()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  onceki timestamptz;
  toplam double precision;
  liste jsonb;
begin
  select max(foto.taken_at) into onceki from public.query_stats_snapshot as foto;

  with simdi as (
    select ist.userid,
           ist.queryid,
           max(ist.query) as metin,
           sum(ist.calls)::bigint as calls,
           sum(ist.total_exec_time) as total_exec_time
    from extensions.pg_stat_statements as ist
    where ist.dbid = (select oid from pg_catalog.pg_database where datname = current_database())
      and ist.queryid is not null
    group by ist.userid, ist.queryid
  ),
  fark as (
    select rol.rolname,
           simdi.metin,
           case when foto.calls is null or simdi.calls < foto.calls
                then simdi.calls else simdi.calls - foto.calls end as cagri,
           case when foto.total_exec_time is null or simdi.total_exec_time < foto.total_exec_time
                then simdi.total_exec_time
                else simdi.total_exec_time - foto.total_exec_time end as sure
    from simdi
    join pg_catalog.pg_roles as rol on rol.oid = simdi.userid
    left join public.query_stats_snapshot as foto
      on foto.userid = simdi.userid and foto.queryid = simdi.queryid
    where rol.rolname not in ('supabase_admin', 'pgbouncer', 'supabase_read_only_user')
      and simdi.metin !~* 'pg_stat_statements|query_stats_snapshot'
      -- Yalnız değerleri $1, $2 ile gizlenmiş sorgular. DO, CALL, CREATE gibi
      -- yönetim komutları olduğu gibi saklanır ve kimlik ya da kişi bilgisi
      -- taşıyabilir (yerel denemede görüldü, 2026-12-05): listeye girmez.
      and simdi.metin ~* '^[[:space:]]*(select|insert|update|delete|with|merge)[[:space:]]'
  ),
  dolu as (
    select fark.*, sum(fark.sure) over () as hafta_toplam
    from fark
    where fark.cagri > 0
  ),
  ilk10 as (
    select * from dolu order by dolu.sure desc limit 10
  )
  select max(ilk10.hafta_toplam),
         coalesce(jsonb_agg(
           jsonb_build_object(
             -- Yorumlarda kalabilecek e-posta ve uzun sayılar da ayıklanır.
             'query', public.internal_scrub_error_text(
               regexp_replace(btrim(ilk10.metin), '[[:space:]]+', ' ', 'g'), 300
             ),
             'role', public.internal_query_role_label(ilk10.rolname),
             'calls', ilk10.cagri,
             'mean_ms', round((ilk10.sure / ilk10.cagri)::numeric, 1),
             'total_ms', round(ilk10.sure::numeric),
             'share', case when ilk10.hafta_toplam > 0
                           then round((100 * ilk10.sure / ilk10.hafta_toplam)::numeric, 1) else 0 end
           )
           order by ilk10.sure desc
         ) filter (where ilk10.metin is not null), '[]'::jsonb)
  into toplam, liste
  from ilk10;

  return jsonb_build_object(
    -- İlk koşuda fotoğraf yok: sayaçların başladığı an.
    'since', coalesce(onceki, (select info.stats_reset from extensions.pg_stat_statements_info as info)),
    'until', now(),
    'first', onceki is null,
    'total_ms', round(coalesce(toplam, 0)::numeric),
    'queries', liste
  );
end;
$$;

comment on function public.internal_weekly_query_report() is
  'Haftalık yavaş sorgu özeti (A3e): son fotoğraftan bu yana en çok süre harcayan 10 sorgu. Yalnız hata-ozeti sunucu fonksiyonu çağırır.';

revoke all on function public.internal_weekly_query_report()
  from public, anon, authenticated;
grant execute on function public.internal_weekly_query_report() to service_role;

-- E-posta gittikten sonra fotoğrafı yeniler.
create function public.internal_weekly_query_snapshot_save()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from public.query_stats_snapshot where true;
  insert into public.query_stats_snapshot (userid, queryid, calls, total_exec_time, taken_at)
  select ist.userid, ist.queryid, sum(ist.calls)::bigint, sum(ist.total_exec_time), now()
  from extensions.pg_stat_statements as ist
  where ist.dbid = (select oid from pg_catalog.pg_database where datname = current_database())
    and ist.queryid is not null
  group by ist.userid, ist.queryid;
end;
$$;

revoke all on function public.internal_weekly_query_snapshot_save()
  from public, anon, authenticated;
grant execute on function public.internal_weekly_query_snapshot_save() to service_role;

-- Zamanlanmış işin çağırdığı tetikleyici: 'ayarsiz' ya da 'istendi'.
create function public.internal_trigger_weekly_query_report()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  adres text;
  parola text;
begin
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
    body := '{"rapor": "haftalik-sorgu"}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-orbit-ozet-parolasi', btrim(parola)
    ),
    timeout_milliseconds := 30000
  );
  return 'istendi';
end;
$$;

comment on function public.internal_trigger_weekly_query_report() is
  'Pazartesi 09:07 (Türkiye): hata-ozeti fonksiyonundan haftalık yavaş sorgu e-postasını ister (A3e). Yalnız zamanlanmış iş çağırır.';

-- Dışarıya istek atar: service_role dahil kimseye açık değil.
revoke all on function public.internal_trigger_weekly_query_report()
  from public, anon, authenticated, service_role;

-- Pazartesi 06:07 UTC = 09:07 Türkiye (tam saatler kalabalık).
select cron.schedule(
  'orbit-haftalik-sorgu',
  '7 6 * * 1',
  'select public.internal_trigger_weekly_query_report()'
);
