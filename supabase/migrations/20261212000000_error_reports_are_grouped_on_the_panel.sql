-- Platform panelindeki Hata Kayıtları gruplu görünür (A3c-2, 2026-12-05).
--
-- Karar: DECISION_LOG "A3c hata özeti" (gruplama ve seviye e-postayla aynı
-- kuraldan) ve kurum sahibinin A3c-2 seçimleri: varsayılan süre 7 gün,
-- "YENİ" = ilk görülmesi son 24 saatte.
--
-- 1. list_client_error_groups(window_hours): seçili süredeki hatalar,
--    parmak izine göre gruplu, seviyeli. Seviye e-postadaki kuralla aynı
--    fonksiyondan gelir (internal_error_severity). "3+ kişi" kuralı e-postada
--    bir saatlik pencereye bakıyordu; panelde de öyle kalsın diye seçili süre
--    içindeki EN KALABALIK SAATİN kişi sayısı verilir, toplam kişi sayısı
--    ayrıca gösterilir.
-- 2. list_client_error_reports'a iki isteğe bağlı süzgeç: grubun parmak izi
--    ve türü ("Kayıtları göster").
--
-- Yalnız etkin ve kilitsiz platform operatörü satır alır (mevcut liste
-- fonksiyonuyla aynı kapı). Kişi kimliği dönmez; kişi yalnız sayıdır.

create function public.list_client_error_groups(window_hours integer default 168)
returns table (
  fingerprint text,
  kind text,
  sample text,
  occurrences integer,
  people integer,
  organizations integer,
  paths text[],
  app_version text,
  first_at timestamptz,
  last_at timestamptz,
  severity text,
  is_new boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with saklanan as (
    select rapor.kind,
           rapor.message,
           rapor.user_id,
           rapor.organization_id,
           rapor.path,
           rapor.app_version,
           rapor.created_at,
           public.internal_error_fingerprint(rapor.message) as iz
    from public.client_error_reports as rapor
    where (select public.current_user_is_platform_operator())
      and not (select public.current_user_must_change_password())
      -- Saklama süresi ekranda da geçerli (30 gün).
      and rapor.created_at >= now() - interval '30 days'
  ),
  ilk as (
    select saklanan.iz, saklanan.kind, min(saklanan.created_at) as ilk
    from saklanan
    group by saklanan.iz, saklanan.kind
  ),
  pencere as (
    select saklanan.*
    from saklanan
    where saklanan.created_at >= now() - make_interval(
      hours => least(greatest(coalesce(window_hours, 168), 1), 720)
    )
  ),
  saatlik as (
    select pencere.iz,
           pencere.kind,
           max(saat.kisi)::int as en_kalabalik_saat
    from pencere
    join lateral (
      select count(distinct ayni.user_id) as kisi
      from pencere as ayni
      where ayni.iz = pencere.iz
        and ayni.kind = pencere.kind
        and date_trunc('hour', ayni.created_at) = date_trunc('hour', pencere.created_at)
    ) as saat on true
    group by pencere.iz, pencere.kind
  ),
  grup as (
    select pencere.iz,
           pencere.kind,
           min(pencere.message) as ornek,
           count(*)::int as adet,
           count(distinct pencere.user_id)::int as kisi,
           count(distinct pencere.organization_id)::int as kurum,
           (array_agg(distinct pencere.path) filter (where pencere.path is not null))[1:3] as sayfalar,
           max(pencere.app_version) as surum,
           max(pencere.created_at) as son
    from pencere
    group by pencere.iz, pencere.kind
  ),
  sonuc as (
    select grup.*,
           ilk.ilk,
           public.internal_error_severity(
             grup.kind, grup.ornek, grup.adet, saatlik.en_kalabalik_saat
           ) as seviye
    from grup
    join ilk on ilk.iz = grup.iz and ilk.kind = grup.kind
    join saatlik on saatlik.iz = grup.iz and saatlik.kind = grup.kind
  )
  select sonuc.iz,
         sonuc.kind,
         sonuc.ornek,
         sonuc.adet,
         sonuc.kisi,
         sonuc.kurum,
         coalesce(sonuc.sayfalar, '{}'),
         sonuc.surum,
         sonuc.ilk,
         sonuc.son,
         sonuc.seviye,
         sonuc.ilk >= now() - interval '24 hours'
  from sonuc
  order by case sonuc.seviye when 'kritik' then 0 when 'orta' then 1 else 2 end,
           sonuc.adet desc,
           sonuc.son desc,
           sonuc.iz
  limit 200;
$$;

comment on function public.list_client_error_groups(integer) is
  'Hata Kayıtları, parmak izine göre gruplu ve seviyeli (A3c-2). Yalnız etkin ve kilitsiz platform operatörüne satır döner; kişi kimliği dönmez.';

revoke all on function public.list_client_error_groups(integer) from public, anon;
grant execute on function public.list_client_error_groups(integer) to authenticated;

-- Liste fonksiyonu iki isteğe bağlı süzgeç alır. İmza değiştiği için eskisi
-- kaldırılıp yeniden kurulur (aynı adla iki fonksiyon kalmasın).
drop function public.list_client_error_reports(timestamptz, integer);

create function public.list_client_error_reports(
  before_created_at timestamptz default null,
  page_size integer default 50,
  report_fingerprint text default null,
  report_kind text default null
)
returns table (
  id uuid,
  created_at timestamptz,
  kind text,
  message text,
  stack text,
  path text,
  app_version text,
  user_agent text,
  organization_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rapor.id,
    rapor.created_at,
    rapor.kind,
    rapor.message,
    rapor.stack,
    rapor.path,
    rapor.app_version,
    rapor.user_agent,
    kurum.name
  from public.client_error_reports as rapor
  left join public.organizations as kurum on kurum.id = rapor.organization_id
  where (select public.current_user_is_platform_operator())
    and not (select public.current_user_must_change_password())
    -- Saklama süresi ekranda da geçerli (2026-10-23, ana plan 2.14).
    and rapor.created_at >= now() - interval '30 days'
    and (before_created_at is null or rapor.created_at < before_created_at)
    and (report_kind is null or rapor.kind = report_kind)
    and (
      report_fingerprint is null
      or public.internal_error_fingerprint(rapor.message) = report_fingerprint
    )
  order by rapor.created_at desc, rapor.id desc
  limit least(greatest(coalesce(page_size, 50), 1), 200);
$$;

comment on function public.list_client_error_reports(timestamptz, integer, text, text) is
  'Hata kayıtları, yeniden eskiye; isteğe bağlı olarak bir grubun parmak izi ve türüyle süzülür (A3c-2). Yalnız etkin ve kilitsiz platform operatörüne satır döner; kullanıcı kimliği dönmez. 2026-10-05.';

revoke all on function public.list_client_error_reports(timestamptz, integer, text, text)
  from public, anon;
grant execute on function public.list_client_error_reports(timestamptz, integer, text, text)
  to authenticated;
