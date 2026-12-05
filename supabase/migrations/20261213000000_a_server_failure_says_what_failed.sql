-- ALLOW-DESTRUCTIVE: Tek `delete from`, `report_client_error` fonksiyonunun
-- gövdesindedir ve 2026-10-05'ten beri aynıdır (30 günü dolan hata kaydı);
-- göç uygulanırken hiçbir satır silinmez. Fonksiyon yalnız 'server' türü
-- ve 1500 karakterlik kod izi için yeniden tanımlandı.
--
-- Hata kaydı hatanın sebebini de söyler (A3c-3, 2026-12-05).
--
-- Karar: DECISION_LOG "A3c-3: hatanın sebebi".
--
-- 1. Yeni tür 'server': sunucudan dönen başarısız yanıt. Tarayıcıdaki gözcü
--    (`client/src/lib/observedFetch.ts`) tek satırlık bir mesaj yazar:
--    "Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)". Kod izi
--    taşımaz; tablonun en küçük kaydıdır. Yeni tablo ya da sütun yok.
-- 2. Kod izi sunucuda da 1500 karaktere kısalır (önceden 4000). Sebebi
--    bulmak için ilk satırlar yeter. Eski kayıtlara dokunulmaz; 30 günde
--    kendiliğinden temizlenirler.
--
-- Mevcut sınırlar aynen geçerli: kişi başına saatte 30 kayıt, 30 gün saklama,
-- kişisel veri ayıklama.

alter table public.client_error_reports
  drop constraint client_error_reports_kind_check;
alter table public.client_error_reports
  add constraint client_error_reports_kind_check
  check (kind in ('error', 'unhandledrejection', 'render', 'server'));

create or replace function public.report_client_error(
  report_kind text,
  report_message text,
  report_stack text default null,
  report_path text default null,
  report_app_version text default null,
  report_user_agent text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  recent integer;
begin
  if caller is null
     or report_kind is null
     or report_kind not in ('error', 'unhandledrejection', 'render', 'server')
     or nullif(btrim(coalesce(report_message, '')), '') is null then
    return;
  end if;

  select count(*) into recent
  from public.client_error_reports as rapor
  where rapor.user_id = caller
    and rapor.created_at > now() - interval '1 hour';

  if recent >= 30 then
    return;
  end if;

  insert into public.client_error_reports (
    user_id, organization_id, kind, message, stack, path, app_version, user_agent
  )
  values (
    caller,
    (
      select uyelik.organization_id
      from public.organization_memberships as uyelik
      where uyelik.user_id = caller and uyelik.status = 'active'
      order by uyelik.created_at
      limit 1
    ),
    report_kind,
    public.internal_scrub_error_text(report_message, 500),
    -- A3c-3: kod izi 1500 karaktere (önceden 4000).
    nullif(public.internal_scrub_error_text(report_stack, 1500), ''),
    nullif(
      public.internal_scrub_error_text(
        split_part(split_part(coalesce(report_path, ''), '?', 1), '#', 1), 200
      ),
      ''
    ),
    nullif(left(coalesce(report_app_version, ''), 40), ''),
    nullif(left(coalesce(report_user_agent, ''), 200), '')
  );

  -- Saklama süresi: 30 gün. Küçük partiler, yazmayı yavaşlatmasın.
  delete from public.client_error_reports
  where id in (
    select eski.id
    from public.client_error_reports as eski
    where eski.created_at < now() - interval '30 days'
    limit 200
  );
end;
$$;
