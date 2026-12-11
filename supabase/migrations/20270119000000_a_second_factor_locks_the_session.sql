-- C2a — İki adımlı giriş: açan kişinin kodsuz oturumu kilitlidir (2026-12-11).
-- Karar: DECISION_LOG "İki adımlı giriş herkes için isteğe bağlı".
--
-- Kurum sahibi: iki adımlı giriş (şifre + Authenticator uygulamasının 6
-- haneli kodu, TOTP) HERKES için isteğe bağlı; kimse zorlanmaz. Ama açan
-- kişinin koruması gerçek olmalı: şifreyi bilen biri kodu girmeden
-- (oturumu `aal1` kalarak) hiçbir veri okuyamamalı, hiçbir iş yaptıramamalı.
--
-- Kilit nasıl kuruldu: yeni bir kural politikalara tek tek eklenmedi.
-- Politikaların ve kilit sorgulayan RPC'lerin hepsi zaten
-- `current_user_must_change_password()` soruyor ("bu çağıran şu an kilitli
-- mi"); kapalı kurum (2026-10-25) da aynı yoldan kilitlenmişti. Doğrulanmış
-- bir ikinci adımı olan ama oturumu `aal2` olmayan kullanıcı artık o soruya
-- "evet" cevabı alır. İstemci bu durumu kendisi görür (oturum jetonundaki
-- `aal` ve kullanıcının doğrulanmış faktörleri) ve kod ekranını gösterir;
-- bu sunucu tarafı, ekranı atlatan doğrudan istekler içindir.
--
-- Edge fonksiyonları service_role ile çalıştığı için jetonun `aal`'ını
-- göremez; çağıranın jetonunu kendileri okur ve `aal2` değilse
-- `internal_user_has_second_factor` ile sorar (`_shared/requestGuard.ts`).

-- ---------------------------------------------------------------------------
-- 1. Kullanıcının doğrulanmış ikinci adımı var mı — tek kaynak
-- ---------------------------------------------------------------------------
create function public.internal_user_has_second_factor(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.mfa_factors as faktor
    where faktor.user_id = target_user_id
      and faktor.status = 'verified'
  );
$$;

revoke all on function public.internal_user_has_second_factor(uuid)
  from public, anon, authenticated;
grant execute on function public.internal_user_has_second_factor(uuid)
  to service_role;

comment on function public.internal_user_has_second_factor(uuid) is
  'C2a: kullanıcının doğrulanmış bir ikinci adımı (TOTP) var mı. Edge istek kapısı aal2 olmayan çağıran için sorar; yalnız service_role.';

-- ---------------------------------------------------------------------------
-- 2. Bu oturum ikinci adımı tamamlamadı mı
-- ---------------------------------------------------------------------------
create function public.internal_session_lacks_second_factor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2'
     and public.internal_user_has_second_factor((select auth.uid()));
$$;

revoke all on function public.internal_session_lacks_second_factor()
  from public, anon, authenticated;

comment on function public.internal_session_lacks_second_factor() is
  'C2a: çağıranın doğrulanmış ikinci adımı var ama oturumu aal2 değil (kodu girmedi). Ortak kilit sorusunun parçası.';

-- ---------------------------------------------------------------------------
-- 3. Ortak kilit sorusu — bugünkü tanım + ikinci adım
-- ---------------------------------------------------------------------------
create or replace function public.current_user_must_change_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select
        profile.must_change_password
        or (
          profile.password_expires_at is not null
          and profile.password_expires_at <= now()
        )
      from public.profiles as profile
      where profile.id = (select auth.uid())
    ),
    true
  )
  -- 2026-10-25 (ana plan 2.5): kapatılmış kurumun kullanıcısı da kilitlidir.
  or public.internal_user_in_closed_organization((select auth.uid()))
  -- 2026-12-11 (C2a): iki adımlı girişi açmış ama kodu girmemiş oturum.
  or public.internal_session_lacks_second_factor();
$$;

comment on function public.current_user_must_change_password() is
  'Çağıran kilitli mi: şifresini değiştirmek zorunda, geçici şifresinin süresi dolmuş, kurumu kapatılmış (2026-10-25) ya da iki adımlı girişin kodunu girmemiş (C2a, 2026-12-11). Politikaların ve RPC''lerin ortak kilit sorusu; adı tarihsel.';
