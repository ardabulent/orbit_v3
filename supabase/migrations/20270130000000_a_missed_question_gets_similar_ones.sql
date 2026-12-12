-- ALLOW-DESTRUCTIVE: göç kayıt silmez. Tek `delete from`, yeniden tanımlanan
-- internal_begin_function_call gövdesindeki 7 günlük çağrı kaydı ayıklamasıdır
-- (20270129000000'daki tanımın aynısı); göç anında çalışmaz.
-- GERİ ALMA: sırayla
--   drop function public.ai_similar_question_source(uuid);
--   drop table public.ai_similar_questions;
--   delete from public.ai_usage where feature = 'similar_questions';
--   alter table public.ai_usage drop constraint ai_usage_feature_check;
--   alter table public.ai_usage add constraint ai_usage_feature_check
--     check (feature in ('student_insight', 'institution_insight'));
-- ve public.internal_begin_function_call() 20270129000000'daki tanımına
-- döner ('ai-similar-questions' satırı çıkar).
-- Kaybolan: üretilmiş benzer sorular ve onların harcama satırları. Defterin
-- kendisi etkilenmez.
--
-- 6.6 / YZ3 — yanlış defterindeki soruya benzer soru (2026-12-13).
-- Karar: DECISION_LOG "Yapay zekâ: Claude, kurum başına aylık tavan, dışarıya
-- adsız veri". Kurum sahibi (2026-12-12): benzer soruyu yapay zekâ yazar, en
-- çok 3; soru fotoğrafı uyarıyla ve kullanıcının onayıyla gider (fotoğrafta
-- ad olmamalı); öğrenci günde en çok 5 kez üretir.
--
--   * Soruları `ai-similar-questions` sunucu fonksiyonu yazar (service_role).
--     Gönderilecek bilgiyi `ai_similar_question_source` verir: yalnız
--     kaydın sahibi öğrenci çağırabilir; ders, konu, not, deneme/bölüm adı,
--     soru numarası ve işaretler. Öğrencinin adı ve numarası dönmez.
--   * Okuma RLS ile: defter kaydını görebilen herkes (öğrenci, velisi,
--     öğretmeni, yönetici), özellik açıkken.
--   * Defter kaydı silinince (öğrenci siler, hesap silme 7.3) sorular da gider.

-- ---------------------------------------------------------------------------
-- 1. Harcama kaydı yeni özelliği tanır
-- ---------------------------------------------------------------------------

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in ('student_insight', 'institution_insight', 'similar_questions'));

-- ---------------------------------------------------------------------------
-- 2. Üretilen sorular
-- ---------------------------------------------------------------------------

create table public.ai_similar_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  student_id uuid not null,
  mistake_entry_id uuid not null
    references public.mistake_entries (id) on delete cascade,
  content jsonb not null
    check (jsonb_typeof(content) = 'object'),
  model text not null
    check (char_length(model) between 1 and 80),
  used_photo boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (student_id, organization_id)
    references public.students (id, organization_id) on delete cascade
);

create index ai_similar_questions_organization_idx
  on public.ai_similar_questions (organization_id);
create index ai_similar_questions_student_created_idx
  on public.ai_similar_questions (student_id, created_at);
create index ai_similar_questions_entry_created_idx
  on public.ai_similar_questions (mistake_entry_id, created_at desc);

alter table public.ai_similar_questions enable row level security;
revoke all on table public.ai_similar_questions from public, anon, authenticated;
grant select on table public.ai_similar_questions to authenticated;
grant select, insert on table public.ai_similar_questions to service_role;

-- Okuma: defter kaydını görenler (mistake_entries_select ile aynı kapsam),
-- özellik açıkken. İstemcideki gizleme yalnız deneyimdir; sınır burası.
create policy ai_similar_questions_read on public.ai_similar_questions
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and public.organization_feature_enabled(organization_id, 'ai_insights')
    and (
      organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
      or student_id = any ((select public.current_user_guarded_student_ids())::uuid[])
      or student_id = any ((select public.current_user_own_student_ids())::uuid[])
      or student_id = any ((select public.current_user_taught_student_ids())::uuid[])
    )
  );

comment on table public.ai_similar_questions is
  '6.6 / YZ3: yanlış defterindeki bir soruya yapay zekânın yazdığı en çok 3 benzer soru (soru, 5 seçenek, doğru cevap, kısa çözüm). Yazan yalnız ai-similar-questions; okuyan defteri görenler.';

-- ---------------------------------------------------------------------------
-- 3. Claude'a gidecek bilgi (yalnız kaydın sahibi öğrenci)
-- ---------------------------------------------------------------------------

create function public.ai_similar_question_source(target_entry_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kayit public.mistake_entries;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;

  select * into kayit
  from public.mistake_entries as satir
  where satir.id = target_entry_id
    and satir.archived_at is null;

  if not found or not (kayit.student_id = any (public.current_user_own_student_ids())) then
    raise exception 'Benzer soruyu yalnız defterin sahibi öğrenci üretebilir.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'organization_id', kayit.organization_id,
    'student_id', kayit.student_id,
    'ders', coalesce(
      (select ders.name from public.subjects as ders where ders.id = kayit.subject_id),
      (select bolum.name from public.exam_sections as bolum where bolum.id = kayit.section_id),
      ''
    ),
    'konu', kayit.topic,
    'not', kayit.note,
    'sinav', (select sinav.name from public.exams as sinav where sinav.id = kayit.exam_id),
    'soruNo', kayit.question_number,
    'verilen', nullif(btrim(coalesce(kayit.given_answer, '')), ''),
    'dogru', kayit.correct_answer,
    'photo_path', kayit.photo_path,
    'bugun', (
      select count(*)
      from public.ai_similar_questions as uretim
      where uretim.student_id = kayit.student_id
        and uretim.created_at >= date_trunc('day', now() at time zone 'Europe/Istanbul')
                                 at time zone 'Europe/Istanbul'
    )
  ) into sonuc;

  return sonuc;
end;
$$;

revoke all on function public.ai_similar_question_source(uuid) from public, anon;
grant execute on function public.ai_similar_question_source(uuid) to authenticated;

comment on function public.ai_similar_question_source(uuid) is
  '6.6 / YZ3: defter kaydından benzer soru için gereken bilgi ve öğrencinin bugünkü üretim sayısı. Yalnız kaydın sahibi öğrenci çağırır; ad ve numara dönmez.';

-- ---------------------------------------------------------------------------
-- 4. Sunucu fonksiyonunun saatlik sınırı (20270129000000'daki tanım + ai-similar-questions)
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
    -- 6.6 / YZ2 (2026-12-13): YZ kurum analizi; yalnız yönetici, önbellek 7
    -- gün, yenileme günde bir.
    when 'ai-institution-insight' then 10
    -- 6.6 / YZ3 (2026-12-13): benzer soru; öğrenci günde en çok 5 kez
    -- üretir (sunucu fonksiyonu sayar), bu sınır yalnız döngüyü durdurur.
    when 'ai-similar-questions' then 20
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
