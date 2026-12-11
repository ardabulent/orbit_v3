-- ALLOW-DESTRUCTIVE: göç kayıt silmez. Tek `delete from auth.mfa_factors`,
-- platform_reset_second_factor fonksiyonunun gövdesindedir ve yalnız operatör
-- bir kişinin iki adımlı girişini notla sıfırladığında, o kişinin TOTP
-- kayıtlarını siler (işin tanımı budur); her çağrı denetim kaydına yazılır.
--
-- C2b — ORBIT destek iki adımlı girişi sıfırlar (2026-12-12).
-- Karar: DECISION_LOG "İki adımlı giriş herkes için isteğe bağlı", madde 6.
--
-- Telefonunu kaybeden ya da doğrulama uygulamasını silen kişi
-- destek@orbitk12.com'a yazar. Platform operatörü kimliği teyit eder (kurum
-- yöneticisini arayarak; tarif `ops/destek/iki-adimli-giris.md`) ve kişinin
-- giriş numarasıyla iki adımlı girişini sıfırlar. Kişi bir sonraki girişte
-- yalnız şifreyle girer; isterse yeniden kurar.
--
-- Operatör kurum içeriğine erişmez (DECISION_LOG "Platform operatörü ayrı bir
-- eksendir"): önizleme yalnız kurum adını, rolü ve iki adımlı girişin açık
-- olup olmadığını söyler — kişinin adını değil.
--
-- Her sıfırlama platform denetim kaydına yazılır; operatörün yazdığı kısa not
-- (talep ve teyit nasıl yapıldı) zorunludur.

-- ---------------------------------------------------------------------------
-- 1. Giriş numarasından hesap — tek kaynak
-- ---------------------------------------------------------------------------
create function public.internal_user_by_login_number(login_number text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select kisi.id
  from auth.users as kisi
  where regexp_replace(coalesce(login_number, ''), '\s', '', 'g') ~ '^[1-9][0-9]{3}[1-9][0-9]{3}$'
    and kisi.email = regexp_replace(login_number, '\s', '', 'g') || '@orbit.invalid'
    and kisi.deleted_at is null;
$$;

revoke all on function public.internal_user_by_login_number(text)
  from public, anon, authenticated;

comment on function public.internal_user_by_login_number(text) is
  'C2b: giriş numarasının (kurum kodu + kişi kodu) hesabı. Sentetik giriş adresi (`<numara>@orbit.invalid`) değişmez; yalnız iç kullanım.';

-- ---------------------------------------------------------------------------
-- 2. Önizleme — sıfırlamadan önce doğru hesap mı
-- ---------------------------------------------------------------------------
create function public.platform_second_factor_lookup(login_number text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  hesap uuid;
  uyelik record;
begin
  if not public.current_user_is_platform_operator()
    or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.'
      using errcode = '42501';
  end if;

  hesap := public.internal_user_by_login_number(login_number);
  if hesap is null then
    return jsonb_build_object('found', false);
  end if;

  select kurum.name as organization_name, u.role
  into uyelik
  from public.organization_memberships as u
  join public.organizations as kurum on kurum.id = u.organization_id
  where u.user_id = hesap
  order by (u.status = 'active') desc, u.created_at
  limit 1;

  return jsonb_build_object(
    'found', true,
    'organization_name', uyelik.organization_name,
    'role', uyelik.role,
    'second_factor', public.internal_user_has_second_factor(hesap)
  );
end;
$$;

revoke all on function public.platform_second_factor_lookup(text) from public, anon;
grant execute on function public.platform_second_factor_lookup(text) to authenticated;

comment on function public.platform_second_factor_lookup(text) is
  'C2b: giriş numarasının kurumu, rolü ve iki adımlı girişin açık olup olmadığı (kişinin adı değil). Yalnız kilitsiz platform operatörü.';

-- ---------------------------------------------------------------------------
-- 3. Sıfırlama
-- ---------------------------------------------------------------------------
create function public.platform_reset_second_factor(login_number text, note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  hesap uuid;
  kurum_id uuid;
  kurum_adi text;
  silinen integer;
  temiz_not text := btrim(coalesce(note, ''));
begin
  if not public.current_user_is_platform_operator()
    or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.'
      using errcode = '42501';
  end if;

  if char_length(temiz_not) < 5 or char_length(temiz_not) > 300 then
    raise exception 'Kısa bir not yazın: talep nereden geldi, kimlik nasıl teyit edildi (5–300 karakter).'
      using errcode = '22023';
  end if;

  hesap := public.internal_user_by_login_number(login_number);
  if hesap is null then
    raise exception 'Bu giriş numarasıyla bir hesap bulunamadı.'
      using errcode = '23503';
  end if;

  select u.organization_id, kurum.name
  into kurum_id, kurum_adi
  from public.organization_memberships as u
  join public.organizations as kurum on kurum.id = u.organization_id
  where u.user_id = hesap
  order by (u.status = 'active') desc, u.created_at
  limit 1;

  -- Doğrulanmış ve yarım kalmış bütün TOTP kayıtları; bekleyen doğrulama
  -- istekleri yabancı anahtarla birlikte silinir.
  delete from auth.mfa_factors as faktor
  where faktor.user_id = hesap;
  get diagnostics silinen = row_count;

  insert into public.platform_audit_events (
    actor_user_id, action, entity_type, entity_id, organization_id, metadata
  )
  values (
    (select auth.uid()),
    'platform.second_factor_reset',
    'user',
    hesap,
    kurum_id,
    jsonb_build_object(
      'login_number', regexp_replace(login_number, '\s', '', 'g'),
      'organization_name', kurum_adi,
      'factors_removed', silinen,
      'note', temiz_not
    )
  );

  return jsonb_build_object('factors_removed', silinen);
end;
$$;

revoke all on function public.platform_reset_second_factor(text, text) from public, anon;
grant execute on function public.platform_reset_second_factor(text, text) to authenticated;

comment on function public.platform_reset_second_factor(text, text) is
  'C2b: kişinin iki adımlı girişini sıfırlar (bütün TOTP kayıtları silinir). Yalnız kilitsiz platform operatörü; not zorunlu; platform denetim kaydına yazar.';
