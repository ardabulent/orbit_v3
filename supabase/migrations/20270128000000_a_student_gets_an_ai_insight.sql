-- ALLOW-DESTRUCTIVE: göç kayıt silmez. Tek `delete from`, yeniden tanımlanan
-- internal_begin_function_call gövdesindeki 7 günlük çağrı kaydı ayıklamasıdır
-- (20270122000000'daki tanımın aynısı); göç anında çalışmaz.
-- GERİ ALMA: sırayla
--   drop function public.set_student_ai_insight_hidden(uuid, boolean);
--   drop function public.internal_ai_budget_left(uuid);
--   drop table public.ai_student_insights;
--   drop table public.ai_usage;
--   drop table public.organization_ai_budgets;
--   delete from public.organization_features where feature_key = 'ai_insights';
--   delete from public.features where key = 'ai_insights';
-- ve public.internal_organization_content_tables() 20270121000000'daki
-- tanımına, public.internal_begin_function_call() 20270122000000'daki
-- tanımına döner ('ai-student-insight' satırı çıkar).
-- Kaybolan: üretilmiş analizler, YZ harcama kaydı ve kurum tavanları.
-- Öğrencinin kendi verisi (deneme, devam, ödev) etkilenmez.
--
-- 6.6 / YZ1 — öğrenci profil analizi (2026-12-12).
-- Karar: DECISION_LOG "Yapay zekâ: Claude, kurum tavanı, dışarıya adsız veri".
-- Kurum sahibi: sağlayıcı Anthropic Claude, ayrılma öncesi aylık 10 $,
-- analizi öğrenci ve veli de görür, öğretmen gizleyebilir.
--
--   * Analizi `ai-student-insight` sunucu fonksiyonu yazar (service_role).
--     Gönderilen veriyi fonksiyon, çağıranın kendi yetkisiyle
--     (`student_progress_facts`, `student_topic_success`) toplar; ad, numara,
--     telefon ve e-posta hiç okunmaz.
--   * Okuma RLS ile: analizi öğrencinin sonucunu görebilen herkes görür;
--     öğretmenin gizlediğini öğrenci ve veli görmez. Özellik kurumda
--     kapalıysa kimse görmez (kapı `organization_feature_enabled`).
--   * Harcama her çağrıda `ai_usage`'a yazılır; ay içindeki toplam kurumun
--     tavanını (`organization_ai_budgets`, satır yoksa 10 $) aşarsa fonksiyon
--     Claude'u çağırmaz.

-- ---------------------------------------------------------------------------
-- 1. Özellik kataloğu
-- ---------------------------------------------------------------------------

insert into public.features (key, label, description)
values (
  'ai_insights',
  'Yapay zekâ analizleri',
  'Öğrenci profil analizi (ve sonraki YZ özellikleri). Dışarıya ad, numara, telefon ve e-posta gitmez; kurumun aylık harcama tavanı vardır.'
);

-- ---------------------------------------------------------------------------
-- 2. Kurumun aylık tavanı (yapısal; satır yoksa 10 $)
-- ---------------------------------------------------------------------------

create table public.organization_ai_budgets (
  organization_id uuid primary key
    references public.organizations (id) on delete cascade,
  monthly_cap_micro_usd bigint not null
    check (monthly_cap_micro_usd between 0 and 1000000000),
  changed_at timestamptz not null default now()
);

alter table public.organization_ai_budgets enable row level security;
revoke all on table public.organization_ai_budgets from public, anon, authenticated;
grant select, insert, update on table public.organization_ai_budgets to service_role;

comment on table public.organization_ai_budgets is
  '6.6: kurumun aylık YZ harcama tavanı (milyonda bir dolar). Satır yoksa 10 $ (kurum sahibi 2026-12-12). Yalnız sunucu tarafı yazar.';

-- ---------------------------------------------------------------------------
-- 3. Harcama kaydı — metin yok, yalnız sayılar
-- ---------------------------------------------------------------------------

create table public.ai_usage (
  id bigint generated always as identity primary key,
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  feature text not null
    check (feature in ('student_insight')),
  model text not null
    check (char_length(model) between 1 and 80),
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  cost_micro_usd bigint not null check (cost_micro_usd >= 0),
  created_at timestamptz not null default now()
);

create index ai_usage_organization_created_idx
  on public.ai_usage (organization_id, created_at);

alter table public.ai_usage enable row level security;
revoke all on table public.ai_usage from public, anon, authenticated;
grant select, insert on table public.ai_usage to service_role;

comment on table public.ai_usage is
  '6.6: her YZ çağrısının token ve maliyeti. Gönderilen ve gelen metin YAZILMAZ. Yalnız sunucu fonksiyonu yazar.';

-- ---------------------------------------------------------------------------
-- 4. Öğrenci analizleri
-- ---------------------------------------------------------------------------

create table public.ai_student_insights (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  student_id uuid not null
    references public.students (id) on delete cascade,
  content jsonb not null
    check (jsonb_typeof(content) = 'object'),
  model text not null
    check (char_length(model) between 1 and 80),
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_by uuid
    references auth.users (id) on delete set null
);

create index ai_student_insights_student_created_idx
  on public.ai_student_insights (student_id, created_at desc);
create index ai_student_insights_organization_id_idx
  on public.ai_student_insights (organization_id);
create index ai_student_insights_hidden_by_idx
  on public.ai_student_insights (hidden_by);

alter table public.ai_student_insights enable row level security;
revoke all on table public.ai_student_insights from public, anon, authenticated;
grant select on table public.ai_student_insights to authenticated;
grant select, insert on table public.ai_student_insights to service_role;

-- Okuma: özellik kurumda açık olmalı. Öğretmen (okuma kapsamı) ve yönetici
-- gizlenmiş olanı da görür (geri açabilsin); öğrenci ve veli görmez.
-- İstemcideki gizleme yalnız deneyimdir; sınır burası.
create policy ai_student_insights_read on public.ai_student_insights
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and public.organization_feature_enabled(organization_id, 'ai_insights')
    and (
      organization_id = any (public.current_user_admin_org_ids())
      or student_id = any (public.current_user_read_student_ids())
      or (
        hidden_at is null
        and (
          student_id = any (public.current_user_own_student_ids())
          or student_id = any (public.current_user_guarded_student_ids())
        )
      )
    )
  );

comment on table public.ai_student_insights is
  '6.6: öğrencinin YZ profil analizi (özet, güçlü yanlar, çalışılacak konular, haftalık plan). Ad ve iletişim bilgisi içermez. Yazan yalnız ai-student-insight; gizleyen öğretmen/yönetici.';

-- ---------------------------------------------------------------------------
-- 5. Öğretmen gizler / geri açar
-- ---------------------------------------------------------------------------

create function public.set_student_ai_insight_hidden(
  target_insight_id uuid,
  hide boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  analiz public.ai_student_insights;
begin
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;

  select * into analiz
  from public.ai_student_insights as satir
  where satir.id = target_insight_id;

  if not found or not (
    analiz.organization_id = any (public.current_user_admin_org_ids())
    or analiz.student_id = any (public.current_user_read_student_ids())
  ) then
    raise exception 'Bu analizi değiştirme yetkiniz yok.' using errcode = '42501';
  end if;

  update public.ai_student_insights as satir
  set hidden_at = case when hide then now() else null end,
      hidden_by = case when hide then auth.uid() else null end
  where satir.id = analiz.id;
end;
$$;

revoke all on function public.set_student_ai_insight_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_student_ai_insight_hidden(uuid, boolean) to authenticated;

comment on function public.set_student_ai_insight_hidden(uuid, boolean) is
  '6.6: öğretmen (okuma kapsamı) ya da yönetici bir YZ analizini öğrenci ve veliden gizler ya da geri açar.';

-- ---------------------------------------------------------------------------
-- 6. Bu ay kalan bütçe (sunucu fonksiyonu sorar)
-- ---------------------------------------------------------------------------

create function public.internal_ai_budget_left(target_organization_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
           (select tavan.monthly_cap_micro_usd
            from public.organization_ai_budgets as tavan
            where tavan.organization_id = target_organization_id),
           10000000
         )
         - coalesce(
             (select sum(harcama.cost_micro_usd)
              from public.ai_usage as harcama
              where harcama.organization_id = target_organization_id
                and harcama.created_at >= date_trunc('month', now() at time zone 'Europe/Istanbul')
                                          at time zone 'Europe/Istanbul'),
             0
           )::bigint;
$$;

revoke all on function public.internal_ai_budget_left(uuid) from public, anon, authenticated;
-- Yerel/CI Supabase yeni fonksiyona service_role yetkisini kendiliğinden vermiyor.
grant execute on function public.internal_ai_budget_left(uuid) to service_role;

comment on function public.internal_ai_budget_left(uuid) is
  '6.6: kurumun bu ay (İstanbul saatiyle) kalan YZ bütçesi, milyonda bir dolar. Yalnız sunucu fonksiyonu çağırır.';

-- ---------------------------------------------------------------------------
-- 7. Tavan kurum içeriği değil, yapısaldır (20270121000000 + organization_ai_budgets)
-- ---------------------------------------------------------------------------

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
      'organization_features',
      -- 6.6 (2026-12-12): YZ tavanı yapısaldır.
      'organization_ai_budgets'
    ])
  order by c.relname;
$function$;

-- ---------------------------------------------------------------------------
-- 8. Sunucu fonksiyonunun saatlik sınırı (20270122000000'daki tanım + ai-student-insight)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.internal_begin_function_call(function_slug text, caller_user_id uuid, idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  saatlik_sinir integer;
  mevcut public.internal_function_calls%rowtype;
  pencere_sayisi integer;
  yeni_id bigint;
begin
  -- 🔴 Çağıranın şifre kilidi (2026-10-03, v1.5-20). Bütün Edge
  -- fonksiyonları işe başlamadan bu kapıdan geçer; kilit burada durursa sekiz
  -- fonksiyonun sekizi de kapanır. Ölçüldü: kilitli bir yönetici normal
  -- ekranlarda hiçbir şey okuyamazken üye açabiliyor, rol değiştirebiliyor,
  -- üye çıkarabiliyor ve şifre sıfırlayabiliyordu. İfade
  -- `current_user_must_change_password()` ve `internal_begin_account_switch`
  -- ile aynı: süresi dolmuş geçici şifre de kilittir. Hız sınırından ve tekrar
  -- korumasından ÖNCE: kilitli çağıran bir tekrarın sonucunu da alamaz.
  if exists (
    select 1 from public.profiles as cagiran
    where cagiran.id = internal_begin_function_call.caller_user_id
      and (
        cagiran.must_change_password
        or (cagiran.password_expires_at is not null
            and cagiran.password_expires_at <= now())
      )
  )
  -- Kapatılmış kurumun çağıranı da kilitli (2026-10-25, ana plan 2.5).
  or public.internal_user_in_closed_organization(
    internal_begin_function_call.caller_user_id
  ) then
    return jsonb_build_object('allowed', false, 'reason', 'password_locked');
  end if;
  saatlik_sinir := case internal_begin_function_call.function_slug
    when 'create-member' then 60
    when 'reset-member-password' then 30
    when 'reset-admin-password' then 30
    when 'bootstrap-organization' then 10
    when 'delete-organization' then 5
    -- Hesap değiştirme, rol değiştirme ve üye çıkarma (2026-10-07, B9):
    -- bunlar varsayılan 10/saat'e düşüyordu; hem veli hem öğretmen olan biri
    -- gün içinde 11. hesap değişiminde reddediliyordu (ölçüldü, §4.23 B9).
    when 'switch-account' then 120
    when 'change-member-role' then 60
    when 'remove-member' then 60
    -- Toplu hesap açma (2026-10-23, ana plan 1.8): çağrı başına en çok 10
    -- öğrenci (velileriyle en çok 30 hesap). Yalnız hesabı OLMAYAN var olan
    -- kayda, kayıttaki adla açar; keyfi hesap üretemez. Bkz. fonksiyonun başı.
    -- G1a-2 (2026-12-06): "Hesapları hazırla" kurulumda 500 öğrencilik bir
    -- kurumu tek oturumda bitirebilsin: 100 çağrı × 10 öğrenci = 1000/saat.
    -- Şifre üretmez; yalnız hesabı olmayan var olan kayda, kayıttaki adla açar.
    when 'create-members-bulk' then 100
    -- G1b (2026-12-06): veli hesabı oluştur. Öğrenci ya da yönetici çağırır;
    -- öğrenci başına tek hesap olduğu için 20 yeter.
    when 'create-guardian-account' then 20
    -- K2b (2026-12-07): kurulum erişimi başlat / kuruma geç; operatör çağırır.
    when 'setup-access' then 30
    -- Kurtarma adresine kod (2026-10-25, ana plan 2.8): varsayılana
    -- düşüyordu; değer aynı (10), artık bir karar. Her çağrı bir e-posta
    -- gönderir; birkaç yazım hatasına yeter, posta kutusunu doldurmaz.
    when 'recovery-email' then 10
    -- 7.3 (2026-12-12): kişinin verisini kalıcı silme; yönetici çağırır,
    -- seyrek ve geri alınamaz bir iş. Saatte 20 bir dönem sonu toplu silmeye
    -- yeter, yanlışlıkla döngüye giren bir ekranı durdurur.
    when 'erase-person' then 20
    -- 6.6 (2026-12-12): YZ öğrenci analizi. Önbellek 7 gün, yenileme günde
    -- bir; bu sınır yalnız döngüye giren bir ekranı durdurur.
    when 'ai-student-insight' then 30
    -- Tanınmayan bir slug sessizce sınırsız kalmamalı (K-04).
    else 10
  end;

  -- Ayıklama: yalnızca bu çağıranın bu fonksiyona ait eski satırları.
  delete from public.internal_function_calls as eski
  where eski.caller_user_id = internal_begin_function_call.caller_user_id
    and eski.function_slug = internal_begin_function_call.function_slug
    and eski.created_at < now() - interval '7 days';

  if internal_begin_function_call.idempotency_key is not null then
    select * into mevcut
    from public.internal_function_calls as kayit
    where kayit.function_slug = internal_begin_function_call.function_slug
      and kayit.caller_user_id = internal_begin_function_call.caller_user_id
      and kayit.idempotency_key = internal_begin_function_call.idempotency_key;

    if found then
      if mevcut.completed_at is not null then
        return jsonb_build_object(
          'allowed', false, 'reason', 'replay', 'outcome', mevcut.outcome
        );
      end if;

      -- Aynı anahtarla eşzamanlı ikinci istek. İşi tekrar yapmak yerine
      -- çağıranı bekletmek doğru: birincisi bitince tekrar sorabilir.
      return jsonb_build_object('allowed', false, 'reason', 'in_progress');
    end if;
  end if;

  select count(*) into pencere_sayisi
  from public.internal_function_calls as kayit
  where kayit.caller_user_id = internal_begin_function_call.caller_user_id
    and kayit.function_slug = internal_begin_function_call.function_slug
    and kayit.created_at > now() - interval '1 hour';

  if pencere_sayisi >= saatlik_sinir then
    return jsonb_build_object(
      'allowed', false, 'reason', 'rate_limited', 'limit', saatlik_sinir
    );
  end if;

  insert into public.internal_function_calls (
    function_slug, caller_user_id, idempotency_key
  )
  values (
    internal_begin_function_call.function_slug,
    internal_begin_function_call.caller_user_id,
    internal_begin_function_call.idempotency_key
  )
  -- Yarış: aynı anahtarla iki istek yukarıdaki okumayı birlikte geçebilir.
  -- Benzersiz indeks birini eler; elenen taraf işi yapmaz.
  on conflict do nothing
  returning id into yeni_id;

  if yeni_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'in_progress');
  end if;

  return jsonb_build_object('allowed', true, 'call_id', yeni_id);
end;
$function$;
