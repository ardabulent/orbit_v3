-- G1a-2: "Hesapları hazırla" ve Hesap durumu (2026-12-06; DECISION_LOG
-- "G1 giriş ve hesap açma — kesin").
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez. Tek `delete from`,
-- internal_begin_function_call gövdesindeki eski çağrı kaydı temizliğidir;
-- fonksiyon bugünkü tanımıyla yeniden yazıldı, yalnız create-members-bulk
-- sınırı 30'dan 100'e çıktı.
--
--   * Toplu hesap açma artık şifre üretmeden de çalışır ("hazırla" kipi,
--     sunucu fonksiyonunda): hesap süresiz "şifre belirlenmeli" kilidiyle
--     açılır, kişi giriş numarası + kurumun ilk giriş koduyla ilk girişini
--     yapar (G1a-1). Bu göç yalnız saatlik sınırı genişletir: 30 → 100 çağrı
--     (çağrı başına en çok 10 öğrenci).
--   * `organization_account_overview`: yönetici için kurumun öğretmen ve
--     öğrencilerinin hesap durumu — hesabı yok / ilk giriş bekliyor / girdi —
--     giriş numarasıyla; öğrencide sınıf, öğretmende branş. Listeler (CSV) ve
--     Hesap durumu ekranı buradan okur. Şifre, telefon, e-posta dönmez.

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
    -- Kurtarma adresine kod (2026-10-25, ana plan 2.8): varsayılana
    -- düşüyordu; değer aynı (10), artık bir karar. Her çağrı bir e-posta
    -- gönderir; birkaç yazım hatasına yeter, posta kutusunu doldurmaz.
    when 'recovery-email' then 10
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

create function public.organization_account_overview(target_organization_id uuid)
returns table (
  kind text,
  record_id uuid,
  display_name text,
  login_number text,
  state text,
  detail text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select public.current_user_must_change_password())
     or not public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role]) then
    raise exception 'Hesap durumunu yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  return query
  -- Öğretmenler: hesap her zaman vardır; branşları ayrıntıda.
  select 'teacher'::text,
         uye.id,
         coalesce(nullif(btrim(profil.display_name), ''), 'Adsız üye'),
         kurum.code::text || uye.person_code::text,
         case when profil.must_change_password then 'pending' else 'active' end,
         (select string_agg(ders.name, ', ' order by ders.name)
            from public.teacher_subjects as brans
            join public.subjects as ders on ders.id = brans.subject_id
           where brans.membership_id = uye.id and ders.archived_at is null)
  from public.organization_memberships as uye
  join public.organizations as kurum on kurum.id = uye.organization_id
  left join public.profiles as profil on profil.id = uye.user_id
  where uye.organization_id = target_organization_id
    and uye.status = 'active'
    and uye.role = 'teacher'

  union all

  -- Öğrenciler: kayıt üzerinden (hesabı olmayan da listede); sınıfları ayrıntıda.
  select 'student'::text,
         ogrenci.id,
         ogrenci.full_name,
         case when uye.person_code is not null then kurum.code::text || uye.person_code::text end,
         case
           when uye.id is null then 'no_account'
           when profil.must_change_password then 'pending'
           else 'active'
         end,
         (select string_agg(sinif.name, ', ' order by sinif.name)
            from public.class_enrollments as kayit
            join public.classes as sinif on sinif.id = kayit.class_id
           where kayit.student_id = ogrenci.id
             and kayit.archived_at is null
             and sinif.archived_at is null)
  from public.students as ogrenci
  join public.organizations as kurum on kurum.id = ogrenci.organization_id
  left join public.organization_memberships as uye
    on uye.user_id = ogrenci.auth_user_id
   and uye.organization_id = ogrenci.organization_id
   and uye.status = 'active'
  left join public.profiles as profil on profil.id = uye.user_id
  where ogrenci.organization_id = target_organization_id
    and ogrenci.archived_at is null

  order by 1, 3;
end;
$$;

revoke all on function public.organization_account_overview(uuid) from public, anon;
grant execute on function public.organization_account_overview(uuid) to authenticated;
