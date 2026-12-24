-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. internal_begin_function_call aynen yeniden tanımlanıyor (yalnız ai-explain-question satırı eklendi); gövdesindeki "delete from" 7 günden eski kapı defteri satırlarını ayıklayan mevcut satırdır. drop/delete geçen diğer satırlar GERİ ALMA yorumudur.
-- "Anlamadım" düğmesi (C3, 2026-12-24).
--
-- Kurum sahibi kararları: öğrenci havuz sorusunda "Anlamadım" deyince yapay
-- zekâ çözümü daha basit, adım adım yeniden anlatır; açıklama soruya
-- kaydedilir, sonra basan öğrenci yapay zekâ çağrılmadan aynısını görür.
-- Öğretmen en çok "anlamadım" denen soruları Yapay Zekâ sayfasında liste
-- olarak görür (bildirim gitmez). Yeni açıklama öğrenci başına günde 10;
-- benzer soru hakkından ayrı; kayıtlı açıklamayı görmek sayılmaz.
--
--   * `question_pool_feedback.confused_at`: kişinin "anlamadım" dediği an.
--   * `question_pool_explanations`: soru başına tek açıklama. Yazan yalnız
--     `ai-explain-question` (service_role); okuyan soruyu görebilen herkes
--     (havuz sorusunun kendi okuma kuralıyla).
--   * `mark_question_confused`: soruyu çözen öğrenci; işaretler, kayıtlı
--     açıklamayı ve bugünkü üretim sayısını döner.
--   * `confusing_questions`: kurumun öğretmeni ve yöneticisi; en çok
--     "anlamadım" denen 20 soru, sayıyla (öğrenci adı yok).
--
-- GERİ ALMA: sırayla
--   drop function public.confusing_questions(uuid);
--   drop function public.mark_question_confused(uuid);
--   drop table public.question_pool_explanations;
--   alter table public.question_pool_feedback drop column confused_at;
--   delete from public.ai_usage where feature = 'question_explain'; ve
--   ai_usage_feature_check 20270303000000'deki listeye döner;
--   internal_begin_function_call 20270220000000'deki tanıma döner
--   ('ai-explain-question' satırı çıkar).

-- ---------------------------------------------------------------------------
-- 1. "Anlamadım" işareti ve açıklama
-- ---------------------------------------------------------------------------

alter table public.question_pool_feedback add column confused_at timestamptz;

create index question_pool_feedback_confused_idx
  on public.question_pool_feedback (organization_id, item_id) where confused_at is not null;

create table public.question_pool_explanations (
  item_id uuid primary key references public.question_pool_items (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  model text not null check (char_length(model) <= 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index question_pool_explanations_organization_idx on public.question_pool_explanations (organization_id);
create index question_pool_explanations_created_by_idx
  on public.question_pool_explanations (created_by, created_at) where created_by is not null;

alter table public.question_pool_explanations enable row level security;

create policy question_pool_explanations_select on public.question_pool_explanations
for select to authenticated
using (
  not (select public.current_user_must_change_password())
  -- Havuz sorusunun okuma kuralı (kurumun personeli ya da soruyu gören).
  and exists (
    select 1 from public.question_pool_items as oge
    where oge.id = question_pool_explanations.item_id
  )
);

revoke all on table public.question_pool_explanations from public, anon, authenticated;
grant select on table public.question_pool_explanations to authenticated;

comment on table public.question_pool_explanations is
  'C3: havuz sorusunun "anlamadım" açıklaması (basit, adım adım). Soru başına bir; yazan yalnız ai-explain-question.';

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in (
    'student_insight', 'institution_insight', 'similar_questions',
    'question_topic', 'question_verify', 'question_repair', 'question_explain'
  ));

-- ---------------------------------------------------------------------------
-- 2. Öğrenci: "anlamadım"
-- ---------------------------------------------------------------------------

create or replace function public.mark_question_confused(target_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim record;
  gun_basi timestamptz;
begin
  select * into erisim from public.internal_pool_item_access(target_item_id);
  if not erisim.has_seen then
    raise exception '"Anlamadım" yalnız soruyu çözen öğrencinin düğmesidir.' using errcode = '42501';
  end if;

  insert into public.question_pool_feedback (item_id, user_id, organization_id, confused_at)
  values (target_item_id, (select auth.uid()), erisim.organization_id, now())
  on conflict (item_id, user_id) do update
    set confused_at = coalesce(public.question_pool_feedback.confused_at, excluded.confused_at);

  gun_basi := date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  return jsonb_build_object(
    'organization_id', erisim.organization_id,
    'aciklama', (select aciklama.content from public.question_pool_explanations as aciklama
                 where aciklama.item_id = target_item_id),
    -- Yapay zekâ bağlı değilken yazılan yer tutucu: gerçek sağlayıcı varken
    -- sunucu fonksiyonu yeniden üretip üzerine yazar.
    'yer_tutucu', coalesce((select aciklama.model = 'yer-tutucu' from public.question_pool_explanations as aciklama
                            where aciklama.item_id = target_item_id), false),
    'bugun', (select count(*) from public.question_pool_explanations as aciklama
              where aciklama.created_by = (select auth.uid())
                and aciklama.created_at >= gun_basi)
  );
end;
$$;

comment on function public.mark_question_confused(uuid) is
  'C3: soruyu çözen öğrencinin "anlamadım" işareti; kayıtlı açıklamayı ve kişinin bugün ürettiği açıklama sayısını döner.';

revoke all on function public.mark_question_confused(uuid) from public, anon;
grant execute on function public.mark_question_confused(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Öğretmen ve yönetici: en çok "anlamadım" denen sorular
-- ---------------------------------------------------------------------------

create or replace function public.confusing_questions(target_organization_id uuid)
returns table (item_id uuid, content jsonb, topic text, confused integer, explanation jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or public.current_user_must_change_password()
     or not (target_organization_id = any (public.current_user_admin_org_ids())
             or target_organization_id = any (public.current_user_role_org_ids('teacher'))) then
    raise exception 'Bu listeyi kurumun öğretmeni ve yöneticisi görür.' using errcode = '42501';
  end if;
  if not public.organization_feature_enabled(target_organization_id, 'ai_insights') then
    return;
  end if;

  return query
  select oge.id,
         oge.content,
         coalesce(ulusal.topic, ozel.topic),
         sayim.adet::integer,
         aciklama.content
  from (
    select geri.item_id, count(*) as adet, max(geri.confused_at) as son
    from public.question_pool_feedback as geri
    where geri.organization_id = target_organization_id
      and geri.confused_at is not null
    group by geri.item_id
  ) as sayim
  join public.question_pool_items as oge on oge.id = sayim.item_id
  left join public.curriculum_topics as ulusal on ulusal.code = oge.topic_code
  left join public.organization_custom_topics as ozel on ozel.id = oge.custom_topic_id
  left join public.question_pool_explanations as aciklama on aciklama.item_id = oge.id
  where oge.status <> 'archived'
  order by sayim.adet desc, sayim.son desc
  limit 20;
end;
$$;

comment on function public.confusing_questions(uuid) is
  'C3: kurumun en çok "anlamadım" denen 20 havuz sorusu (arşiv hariç), sayıyla; öğrenci adı yok.';

revoke all on function public.confusing_questions(uuid) from public, anon;
grant execute on function public.confusing_questions(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Sunucu fonksiyonunun saatlik sınırı (20270220000000'deki tanım +
--    ai-explain-question)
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
    -- Öğretmen toplu hesap (2026-12-17, T3 kurulum günü): çağrı başına en çok
    -- 10 öğretmen; yalnız yöneticinin önceden kaydettiği bekleyen öğretmene,
    -- kayıttaki adla açar (öğrenci yoluyla aynı ölçü: 100 × 10 = 1000/saat).
    when 'create-teachers-bulk' then 100
    -- Öğretmen toplu hesap (2026-12-17, T3 kurulum günü): çağrı başına en çok
    -- 10 öğretmen; yalnız yöneticinin önceden kaydettiği bekleyen öğretmene,
    -- kayıttaki adla açar (öğrenci yoluyla aynı ölçü: 100 × 10 = 1000/saat).
    when 'create-teachers-bulk' then 100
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
    -- 6.6 / YZ2 (2026-12-13): YZ kurum analizi; yalnız yönetici, önbellek 7
    -- gün, yenileme günde bir.
    when 'ai-institution-insight' then 10
    -- 6.6 / YZ3 (2026-12-13): benzer soru; öğrenci günde en çok 5 kez
    -- üretir (sunucu fonksiyonu sayar), bu sınır yalnız döngüyü durdurur.
    when 'ai-similar-questions' then 20
    -- C3 (2026-12-24): "anlamadım" açıklaması; öğrenci günde en çok 10 yeni
    -- açıklama üretir (SQL sayar), kayıtlı açıklama fonksiyonu çağırmaz. Bu
    -- sınır yalnız döngüye giren bir ekranı durdurur.
    when 'ai-explain-question' then 20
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
