-- GERİ ALMA: sırayla
--   drop function public.platform_set_organization_feature(uuid, text, boolean);
--   drop function public.platform_organization_features(uuid);
--   drop function public.organization_feature_enabled(uuid, text);
--   drop table public.organization_features;
--   drop table public.features;
-- ve public.internal_organization_content_tables() 20270106000000'daki
-- tanımına döner (dışlama listesinden 'organization_features' çıkar).
-- Kaybolan: hangi kurumda hangi özelliğin açık olduğu bilgisi. Platform
-- denetim kaydındaki aç/kapa olayları kalır. Bu tabloya dayanan bir özellik
-- varsa önce onun göçü geri alınır (kapısı bu fonksiyona bağlıdır).
--
-- C6b — kurum bazında özellik anahtarı (2026-12-12).
-- Karar: DECISION_LOG "Kademeli yayın: `main` demoya, `canli` canlıya ...",
-- kurum sahibi 2026-12-12: "Şimdi kur".
--
-- Yeni bir özellik önce pilot kurumda açılır: kod canlıya gider ama özellik,
-- platform operatörü o kurum için açana kadar görünmez ve çalışmaz.
--
--   * `features`: açılıp kapatılabilen özelliklerin kataloğu. YALNIZ göçle
--     dolar — her yeni özellik kendi göçünde kendi satırını ekler. Panelden
--     özellik uydurulamaz.
--   * `organization_features`: kurumda özelliğin son durumu (`enabled`) ve
--     onu kimin ne zaman değiştirdiği. Satır yoksa ya da `enabled = false`
--     ise KAPALI — bilinmeyen durumda kilitli tarafta kalınır. Kapatma satırı
--     silmez, `enabled = false` yapar (göçte silme yok, iz kalır).
--   * Kapı SQL'dedir: `organization_feature_enabled(kurum, anahtar)`. Özelliğin
--     sunucu fonksiyonları bunu sorar; istemcideki gizleme yalnız deneyimdir.
--   * Aç/kapa yalnız kilitsiz platform operatörünün işidir ve platform denetim
--     kaydına yazılır. Kurum kendi özelliğini açamaz.
--
-- İki tabloya da istemciden doğrudan erişim yoktur (RLS açık, politika yok,
-- yetki geri alınmış); okuma ve yazma yalnız aşağıdaki fonksiyonlardan.

-- ---------------------------------------------------------------------------
-- 1. Katalog
-- ---------------------------------------------------------------------------

create table public.features (
  key text primary key
    check (key ~ '^[a-z][a-z0-9_]{2,40}$'),
  label text not null
    check (char_length(btrim(label)) between 3 and 80),
  description text not null
    check (char_length(btrim(description)) between 10 and 300),
  created_at timestamptz not null default now()
);

alter table public.features enable row level security;
revoke all on table public.features from public, anon, authenticated;
-- Sunucu tarafı (tohum, yönetim betikleri) için açık yetki: yeni Supabase
-- sürümleri yeni tabloya service_role yetkisini kendiliğinden vermiyor.
grant select, insert, update on table public.features to service_role;

comment on table public.features is
  'C6b: kurum bazında açılıp kapatılabilen özelliklerin kataloğu. Yalnız göçle dolar; her yeni özellik kendi satırını kendi göçünde ekler.';

-- ---------------------------------------------------------------------------
-- 2. Kurumda açık olanlar
-- ---------------------------------------------------------------------------

create table public.organization_features (
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  feature_key text not null
    references public.features (key) on delete cascade,
  enabled boolean not null,
  changed_at timestamptz not null default now(),
  changed_by uuid
    references auth.users (id) on delete set null,
  primary key (organization_id, feature_key)
);

create index organization_features_feature_key_idx
  on public.organization_features (feature_key);
create index organization_features_changed_by_idx
  on public.organization_features (changed_by);

alter table public.organization_features enable row level security;
revoke all on table public.organization_features from public, anon, authenticated;
grant select on table public.organization_features to service_role;

comment on table public.organization_features is
  'C6b: özelliğin kurumdaki son durumu ve kimin değiştirdiği. Satır yoksa ya da enabled=false ise kapalı (varsayılan). Yazan yalnız platform_set_organization_feature.';

-- Özellik kaydı kurum içeriği değil, yapısaldır: kurum kapatılıp
-- boşaltılırken sayılmaz, kurum silinince birlikte gider (on delete cascade).
-- Liste 20270106000000'daki tanımın aynısı + 'organization_features'.
create or replace function public.internal_organization_content_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $function$
  select c.relname::text
  from pg_catalog.pg_class as c
  join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute as a on a.attrelid = c.oid
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relispartition
    and a.attname = 'organization_id'
    and a.attnum > 0
    and not a.attisdropped
    and c.relname <> all (array[
      'branches',
      'organization_memberships',
      'audit_events',
      'platform_audit_events',
      -- G1a (2026-12-06): kurumun ilk giriş kodu yapısaldır, kurumla silinir.
      'organization_first_login_codes',
      -- K2b (2026-12-07): kurulum erişimi kaydı yapısaldır, kurumla silinir.
      'organization_setup_access',
      -- C6b (2026-12-12): hangi özelliğin açık olduğu yapısaldır.
      'organization_features'
    ])
  order by c.relname;
$function$;

-- ---------------------------------------------------------------------------
-- 3. Kapı — özelliğin sunucu fonksiyonları bunu sorar
-- ---------------------------------------------------------------------------

-- Çağıran o kurumun etkin üyesi değilse her zaman `false`: başka kurumun
-- hangi özelliği kullandığı sızmaz. Özellik fonksiyonu zaten üyeliği
-- denetler; bu kapı onun üstüne "bu kurumda açık mı" sorusunu ekler.
create function public.organization_feature_enabled(
  target_organization_id uuid,
  target_feature_key text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    target_organization_id = any (public.current_user_member_org_ids())
    and exists (
      select 1
      from public.organization_features as acik
      where acik.organization_id = target_organization_id
        and acik.feature_key = target_feature_key
        and acik.enabled
    ),
    false
  );
$$;

revoke all on function public.organization_feature_enabled(uuid, text) from public, anon;
grant execute on function public.organization_feature_enabled(uuid, text) to authenticated;

comment on function public.organization_feature_enabled(uuid, text) is
  'C6b: özellik bu kurumda açık mı. Çağıran kurumun etkin üyesi değilse false. Özelliklerin sunucu fonksiyonları kapı olarak kullanır.';

-- ---------------------------------------------------------------------------
-- 4. Platform paneli — liste
-- ---------------------------------------------------------------------------

create function public.platform_organization_features(target_organization_id uuid)
returns table (
  feature_key text,
  label text,
  description text,
  enabled boolean,
  enabled_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_is_platform_operator()
    or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.'
      using errcode = '42501';
  end if;

  return query
  select ozellik.key, ozellik.label, ozellik.description,
         coalesce(acik.enabled, false),
         case when acik.enabled then acik.changed_at end
  from public.features as ozellik
  left join public.organization_features as acik
    on acik.feature_key = ozellik.key
   and acik.organization_id = target_organization_id
  order by ozellik.label;
end;
$$;

revoke all on function public.platform_organization_features(uuid) from public, anon;
grant execute on function public.platform_organization_features(uuid) to authenticated;

comment on function public.platform_organization_features(uuid) is
  'C6b: katalogdaki her özellik ve bu kurumda açık olup olmadığı. Yalnız kilitsiz platform operatörü.';

-- ---------------------------------------------------------------------------
-- 5. Platform paneli — aç / kapa
-- ---------------------------------------------------------------------------

create function public.platform_set_organization_feature(
  target_organization_id uuid,
  target_feature_key text,
  turn_on boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum_adi text;
  ozellik_adi text;
  degisen integer;
begin
  if not public.current_user_is_platform_operator()
    or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.'
      using errcode = '42501';
  end if;

  if turn_on is null then
    raise exception 'Özelliğin açılacağı mı kapatılacağı mı belli değil.'
      using errcode = '22023';
  end if;

  select kurum.name into kurum_adi
  from public.organizations as kurum
  where kurum.id = target_organization_id;
  if not found then
    raise exception 'Kurum bulunamadı.' using errcode = '23503';
  end if;

  select ozellik.label into ozellik_adi
  from public.features as ozellik
  where ozellik.key = target_feature_key;
  if not found then
    raise exception 'Bu özellik katalogda yok.' using errcode = '23503';
  end if;

  -- Hiç açılmamış özelliği kapatmak bir şey yazmaz; yoksa son durum
  -- güncellenir. Durum zaten istenen gibiyse satır dokunulmaz (row_count 0).
  if turn_on or exists (
    select 1 from public.organization_features as acik
    where acik.organization_id = target_organization_id
      and acik.feature_key = target_feature_key
  ) then
    insert into public.organization_features as acik
      (organization_id, feature_key, enabled, changed_by)
    values (target_organization_id, target_feature_key, turn_on, (select auth.uid()))
    on conflict (organization_id, feature_key) do update
      set enabled = excluded.enabled,
          changed_at = now(),
          changed_by = excluded.changed_by
      where acik.enabled is distinct from excluded.enabled;
    get diagnostics degisen = row_count;
  else
    degisen := 0;
  end if;

  -- Zaten istenen durumdaysa kayıt yazılmaz (iki kez basmak iki olay değil).
  if degisen > 0 then
    insert into public.platform_audit_events (
      actor_user_id, action, entity_type, entity_id, organization_id, metadata
    )
    values (
      (select auth.uid()),
      case when turn_on then 'platform.feature_enabled' else 'platform.feature_disabled' end,
      'organization',
      target_organization_id,
      target_organization_id,
      jsonb_build_object(
        'feature_key', target_feature_key,
        'feature_label', ozellik_adi,
        'organization_name', kurum_adi
      )
    );
  end if;

  return turn_on;
end;
$$;

revoke all on function public.platform_set_organization_feature(uuid, text, boolean) from public, anon;
grant execute on function public.platform_set_organization_feature(uuid, text, boolean) to authenticated;

comment on function public.platform_set_organization_feature(uuid, text, boolean) is
  'C6b: özelliği bu kurumda açar ya da kapatır. Yalnız kilitsiz platform operatörü; durum değiştiyse platform denetim kaydına yazar.';
