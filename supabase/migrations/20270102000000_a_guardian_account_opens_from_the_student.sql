-- G1b-1: veli hesabı (2026-12-06; DECISION_LOG "G1 giriş ve hesap açma —
-- kesin").
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez. Tek `delete from`,
-- internal_begin_function_call gövdesindeki eski çağrı kaydı temizliğidir;
-- fonksiyon bugünkü tanımıyla yeniden yazıldı, listeye yalnız
-- create-guardian-account eklendi.
--
--   * Öğrenci başına TEK veli hesabı. Öğrencinin kendisi (Ayarlar) ya da
--     kurum yöneticisi (öğrenci detayı) açar: velinin adı ve telefonu.
--     Telefon kurumdaki bir veli kaydıyla eşleşirse o kayıt kullanılır
--     (aktarmadan gelen veli); kardeşin velisinin hesabı varsa yeni hesap
--     açılmaz, öğrenci o veliye bağlanır — tek hesap iki kardeşi görür.
--   * Veli girişi: öğrencinin numarası + "Veli" seçimi. İlk girişte şifre
--     yerine telefon; ardından kendi şifresini belirler. Telefon saklanan
--     bir şifre değildir: ilk giriş `internal_claim_guardian_first_login` ile
--     sunucuda karşılaştırılır (G1a-1'deki kurum kodu yolunun aynısı).
--   * Velinin hesabı kendi giriş numarasıyla açılır (bugünkü veli hesapları
--     gibi); öğrencinin numarasıyla giriş için tarayıcı, velinin giriş
--     adresini `first-login` sunucu fonksiyonuna sorar (robot doğrulaması ve
--     hız sınırıyla; `internal_guardian_login_email` yalnız service_role).
--     Oturumsuz çağrılabilen veritabanı fonksiyonu yok kuralı korunur
--     (`function_grants.test.sql`). Şifre bizim kodumuzdan geçmez.

-- Fonksiyon içinden yazılan veli satırının denetim kaydı yazanı doğru
-- göstersin: tetikleyici `auth.uid()` okur, servis çağrısında boştur.
create function public.internal_act_as(caller_user_id uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  select set_config('request.jwt.claim.sub', caller_user_id::text, true),
         set_config('request.jwt.claims', json_build_object('sub', caller_user_id, 'role', 'authenticated')::text, true);
$$;

revoke all on function public.internal_act_as(uuid) from public, anon, authenticated;

-- Çağıran bu öğrenci için veli hesabı açabilir mi: kurumun etkin yöneticisi
-- ya da öğrencinin kendisi (etkin öğrenci üyeliği), şifresini belirlemiş.
create function public.internal_may_open_guardian_account(caller_user_id uuid, target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.students as ogrenci
    join public.organizations as kurum on kurum.id = ogrenci.organization_id
    join public.organization_memberships as cagiran
      on cagiran.user_id = caller_user_id
     and cagiran.organization_id = ogrenci.organization_id
     and cagiran.status = 'active'
    join public.profiles as profil on profil.id = caller_user_id
    where ogrenci.id = target_student_id
      and ogrenci.archived_at is null
      and kurum.archived_at is null
      and not profil.must_change_password
      and (
        cagiran.role = 'admin'
        or (cagiran.role = 'student' and ogrenci.auth_user_id = caller_user_id)
      )
  );
$$;

revoke all on function public.internal_may_open_guardian_account(uuid, uuid) from public, anon, authenticated;

-- 1 · Hazırlık: yetki, tek hesap kuralı, veli kaydı, kişi kodu ------------------
--
-- Döner: status = linked (kardeşin velisinin hesabı vardı; öğrenci bağlandı,
-- hesap açılmaz) | create (açılacak; kişi kodu ayrıldı).
create function public.internal_prepare_guardian_account(
  caller_user_id uuid,
  target_student_id uuid,
  guardian_name text,
  guardian_phone text
)
returns table (
  status text,
  organization_id uuid,
  organization_code integer,
  person_code integer,
  guardian_id uuid,
  branch_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  ogrenci public.students;
  ad text := nullif(btrim(coalesce(guardian_name, '')), '');
  tel text := public.phone_key(guardian_phone);
  veli public.guardians;
begin
  if not public.internal_may_open_guardian_account(caller_user_id, target_student_id) then
    raise exception 'Veli hesabını yalnız öğrencinin kendisi ya da kurum yöneticisi açabilir.'
      using errcode = '42501';
  end if;
  if ad is null or char_length(ad) > 120 then
    raise exception 'Velinin adını yazın (en çok 120 karakter).' using errcode = 'P0001';
  end if;
  if tel is null or tel !~ '^[2-5][0-9]{9}$' then
    raise exception 'Velinin telefonunu 10 haneli yazın (ör. 0532 111 22 33).' using errcode = 'P0001';
  end if;

  select * into ogrenci from public.students as o where o.id = target_student_id;
  perform pg_advisory_xact_lock(hashtextextended('orbit-guardian-account:' || ogrenci.id::text, 0));
  perform public.internal_act_as(caller_user_id);

  if exists (
    select 1
    from public.student_guardians as bag
    join public.guardians as v on v.id = bag.guardian_id
    where bag.student_id = ogrenci.id
      and bag.archived_at is null
      and v.archived_at is null
      and v.auth_user_id is not null
  ) then
    raise exception 'Bu öğrencinin veli hesabı zaten var.' using errcode = 'P0001';
  end if;

  -- Önce öğrencinin kendi velileri, sonra kurumdaki aynı telefon.
  select v.* into veli
  from public.guardians as v
  where v.organization_id = ogrenci.organization_id
    and v.archived_at is null
    and public.phone_key(v.phone) = tel
  order by exists (
             select 1 from public.student_guardians as bag
             where bag.guardian_id = v.id and bag.student_id = ogrenci.id and bag.archived_at is null
           ) desc,
           v.created_at
  limit 1;

  if veli.id is not null and public.turkish_name_key(veli.full_name) <> public.turkish_name_key(ad) then
    raise exception 'Bu telefon kurumda "%" adlı veliye kayıtlı; adı aynı yazın ya da kurumla görüşün.', veli.full_name
      using errcode = 'P0001';
  end if;

  if veli.id is null then
    insert into public.guardians (organization_id, full_name, phone)
    values (ogrenci.organization_id, ad, guardian_phone)
    returning * into veli;
  end if;

  if not exists (
    select 1 from public.student_guardians as bag
    where bag.student_id = ogrenci.id and bag.guardian_id = veli.id and bag.archived_at is null
  ) then
    insert into public.student_guardians (organization_id, student_id, guardian_id)
    values (ogrenci.organization_id, ogrenci.id, veli.id);
  end if;

  status := case when veli.auth_user_id is not null then 'linked' else 'create' end;
  organization_id := ogrenci.organization_id;
  guardian_id := veli.id;
  branch_id := ogrenci.branch_id;
  if status = 'create' then
    select kurum.code into organization_code from public.organizations as kurum where kurum.id = ogrenci.organization_id;
    person_code := public.internal_next_person_code(ogrenci.organization_id);
  end if;
  return next;
end;
$$;

revoke all on function public.internal_prepare_guardian_account(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.internal_prepare_guardian_account(uuid, uuid, text, text) to service_role;

-- 2 · Tamamlama: üyelik, ilk giriş kilidi (süresiz), veli kaydına bağ ---------------
create function public.internal_finish_guardian_account(
  caller_user_id uuid,
  target_student_id uuid,
  target_guardian_id uuid,
  member_user_id uuid,
  member_person_code integer,
  login_number text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  veli public.guardians;
  ogrenci public.students;
  uyelik_id uuid;
begin
  if not public.internal_may_open_guardian_account(caller_user_id, target_student_id) then
    raise exception 'Veli hesabını yalnız öğrencinin kendisi ya da kurum yöneticisi açabilir.'
      using errcode = '42501';
  end if;
  select * into ogrenci from public.students as o where o.id = target_student_id;
  select * into veli from public.guardians as v where v.id = target_guardian_id;
  if veli.id is null or veli.organization_id <> ogrenci.organization_id or veli.auth_user_id is not null
     or not exists (
       select 1 from public.student_guardians as bag
       where bag.student_id = ogrenci.id and bag.guardian_id = veli.id and bag.archived_at is null
     ) then
    raise exception 'Veli kaydı hesap açmaya uygun değil.' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_memberships as u where u.user_id = member_user_id) then
    raise exception 'member user already has a membership' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = member_user_id) then
    raise exception 'member user does not exist' using errcode = '23503';
  end if;

  perform public.internal_act_as(caller_user_id);

  insert into public.profiles (id, display_name, must_change_password, password_expires_at)
  values (member_user_id, btrim(veli.full_name), true, null)
  on conflict (id) do update set
    display_name = excluded.display_name,
    must_change_password = true,
    password_expires_at = null;

  insert into public.organization_memberships (organization_id, branch_id, user_id, role, status, person_code)
  values (ogrenci.organization_id, ogrenci.branch_id, member_user_id, 'parent', 'active', member_person_code)
  returning id into uyelik_id;

  update public.guardians set auth_user_id = member_user_id where id = veli.id;

  insert into public.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (ogrenci.organization_id, ogrenci.branch_id, caller_user_id, 'guardian.account_created',
          'organization_membership', uyelik_id,
          jsonb_build_object('login_number', login_number, 'student_id', ogrenci.id));

  return uyelik_id;
end;
$$;

revoke all on function public.internal_finish_guardian_account(uuid, uuid, uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.internal_finish_guardian_account(uuid, uuid, uuid, uuid, integer, text) to service_role;

-- 3 · Öğrencinin numarasından velinin giriş adresi ---------------------------------
--
-- `first-login` sunucu fonksiyonu çağırır (giriş ekranı "Veli" seçiliyken,
-- robot doğrulamasından sonra). Yalnız sentetik giriş adresi döner
-- (…@orbit.invalid); ad, telefon dönmez. Öğrencinin birden çok hesaplı
-- velisi varsa (eski düzen) ilk açılan.
create function public.internal_guardian_login_email(student_login_number text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select kisi.email
  from public.organizations as kurum
  join public.organization_memberships as ogrenci_uyelik
    on ogrenci_uyelik.organization_id = kurum.id
   and ogrenci_uyelik.role = 'student'
   and ogrenci_uyelik.status = 'active'
  join public.students as ogrenci
    on ogrenci.auth_user_id = ogrenci_uyelik.user_id
   and ogrenci.organization_id = kurum.id
   and ogrenci.archived_at is null
  join public.student_guardians as bag
    on bag.student_id = ogrenci.id and bag.archived_at is null
  join public.guardians as veli
    on veli.id = bag.guardian_id and veli.archived_at is null and veli.auth_user_id is not null
  join public.organization_memberships as veli_uyelik
    on veli_uyelik.user_id = veli.auth_user_id and veli_uyelik.status = 'active'
  join auth.users as kisi on kisi.id = veli.auth_user_id and kisi.deleted_at is null
  where regexp_replace(coalesce(student_login_number, ''), '\s', '', 'g') ~ '^[1-9][0-9]{3}[1-9][0-9]{3}$'
    and kurum.code = left(regexp_replace(student_login_number, '\s', '', 'g'), 4)::integer
    and kurum.archived_at is null
    and ogrenci_uyelik.person_code = right(regexp_replace(student_login_number, '\s', '', 'g'), 4)::integer
  order by veli_uyelik.created_at
  limit 1;
$$;

revoke all on function public.internal_guardian_login_email(text) from public, anon, authenticated;
grant execute on function public.internal_guardian_login_email(text) to service_role;

-- Sınırlı sarmalayıcı: `first-login` velinin giriş adresini bununla sorar;
-- ilk giriş denemeleriyle aynı tablo ve sınırlar (kaynak 300, numara 10/saat).
-- Numara numara deneyip hangi öğrencinin veli hesabı olduğunu çıkarmak yavaşlar.
create function public.internal_lookup_guardian_login(
  student_login_number text,
  request_source text,
  request_source_known boolean
)
returns table (status text, auth_email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  numara text := regexp_replace(coalesce(student_login_number, ''), '\s', '', 'g');
  kaynak_siniri integer := case when request_source_known then 300 else 1000 end;
begin
  if numara !~ '^[1-9][0-9]{3}[1-9][0-9]{3}$' or request_source !~ '^[0-9a-f]{64}$' then
    status := 'no_match';
    return next;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('first_login_attempts:' || request_source));
  if (select count(*) from public.first_login_attempts as d
      where d.source_hash = request_source and d.created_at > now() - interval '1 hour') >= kaynak_siniri
     or (select count(*) from public.first_login_attempts as d
         where d.login_number = numara and d.created_at > now() - interval '1 hour') >= 10 then
    status := 'rate_limited';
    return next;
    return;
  end if;
  insert into public.first_login_attempts (source_hash, source_known, login_number)
  values (request_source, request_source_known, numara);
  auth_email := public.internal_guardian_login_email(numara);
  status := case when auth_email is null then 'no_match' else 'ok' end;
  return next;
end;
$$;

revoke all on function public.internal_lookup_guardian_login(text, text, boolean) from public, anon, authenticated;
grant execute on function public.internal_lookup_guardian_login(text, text, boolean) to service_role;

-- 4 · Velinin ilk girişi: öğrenci numarası + kayıtlı telefon ---------------------------
--
-- G1a-1'in `internal_claim_first_login` kuralının veli eşi: aynı deneme
-- tablosu ve sınırlar (kaynak 300/saat, numara 10/saat), aynı yanıtlar.
create function public.internal_claim_guardian_first_login(
  student_login_number text,
  entered_phone text,
  request_source text,
  request_source_known boolean
)
returns table (status text, user_id uuid, auth_email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  numara text := regexp_replace(coalesce(student_login_number, ''), '\s', '', 'g');
  tel text := public.phone_key(entered_phone);
  kaynak_siniri integer := case when request_source_known then 300 else 1000 end;
  deneme_id bigint;
  veli_kullanici uuid;
  veli_uyelik uuid;
  veli_kurum uuid;
  eposta text;
  kilitli boolean;
begin
  if numara !~ '^[1-9][0-9]{3}[1-9][0-9]{3}$' or request_source !~ '^[0-9a-f]{64}$' then
    status := 'no_match';
    return next;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('first_login_attempts:' || request_source));
  if (select count(*) from public.first_login_attempts as d
      where d.source_hash = request_source and d.created_at > now() - interval '1 hour') >= kaynak_siniri
     or (select count(*) from public.first_login_attempts as d
         where d.login_number = numara and d.created_at > now() - interval '1 hour') >= 10 then
    status := 'rate_limited';
    return next;
    return;
  end if;

  insert into public.first_login_attempts (source_hash, source_known, login_number)
  values (request_source, request_source_known, numara)
  returning id into deneme_id;

  select veli.auth_user_id, uye.id, uye.organization_id
    into veli_kullanici, veli_uyelik, veli_kurum
  from public.organizations as kurum
  join public.organization_memberships as ogrenci_uyelik
    on ogrenci_uyelik.organization_id = kurum.id
   and ogrenci_uyelik.role = 'student'
   and ogrenci_uyelik.status = 'active'
  join public.students as ogrenci
    on ogrenci.auth_user_id = ogrenci_uyelik.user_id
   and ogrenci.organization_id = kurum.id
   and ogrenci.archived_at is null
  join public.student_guardians as bag
    on bag.student_id = ogrenci.id and bag.archived_at is null
  join public.guardians as veli
    on veli.id = bag.guardian_id and veli.archived_at is null and veli.auth_user_id is not null
  join public.organization_memberships as uye
    on uye.user_id = veli.auth_user_id and uye.status = 'active' and uye.role = 'parent'
  where kurum.code = left(numara, 4)::integer
    and kurum.archived_at is null
    and ogrenci_uyelik.person_code = right(numara, 4)::integer
    and tel is not null
    and public.phone_key(veli.phone) = tel
  order by uye.created_at
  limit 1;

  if veli_kullanici is null then
    status := 'no_match';
    return next;
    return;
  end if;

  select profil.must_change_password into kilitli from public.profiles as profil where profil.id = veli_kullanici;
  select kisi.email into eposta from auth.users as kisi where kisi.id = veli_kullanici and kisi.deleted_at is null;
  if eposta is null then
    status := 'no_match';
    return next;
    return;
  end if;
  if not coalesce(kilitli, false) then
    status := 'already_set';
    return next;
    return;
  end if;

  update public.profiles set password_expires_at = null
  where id = veli_kullanici and password_expires_at is not null;
  update public.first_login_attempts set succeeded = true where id = deneme_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (veli_kurum, veli_kullanici, 'membership.first_login_started',
          'organization_membership', veli_uyelik, jsonb_build_object('via', 'student_number'));

  status := 'ok';
  user_id := veli_kullanici;
  auth_email := eposta;
  return next;
end;
$$;

revoke all on function public.internal_claim_guardian_first_login(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.internal_claim_guardian_first_login(text, text, text, boolean) to service_role;

-- 5 · Bir öğrencinin veli hesabı durumu (öğrencinin kendisi ya da yönetici) ---------
--
-- Öğrenci kimliği verilmezse çağıranın kendi öğrenci kaydı (öğrencinin
-- Ayarlar'ı; istemci kendi kaydının kimliğini tutmaz).
create function public.student_guardian_account(target_student_id uuid default null)
returns table (student_id uuid, guardian_name text, has_account boolean, first_login_done boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if target_student_id is null then
    select o.id into target_student_id
    from public.students as o
    where o.auth_user_id = (select auth.uid()) and o.archived_at is null
    order by o.created_at
    limit 1;
  end if;
  if not public.internal_may_open_guardian_account((select auth.uid()), target_student_id) then
    raise exception 'Bu öğrencinin veli hesabını yalnız kendisi ya da kurum yöneticisi görebilir.'
      using errcode = '42501';
  end if;
  return query
  select target_student_id,
         veli.full_name,
         veli.auth_user_id is not null,
         coalesce(not profil.must_change_password, false)
  from public.student_guardians as bag
  join public.guardians as veli on veli.id = bag.guardian_id and veli.archived_at is null
  left join public.profiles as profil on profil.id = veli.auth_user_id
  where bag.student_id = target_student_id and bag.archived_at is null
  order by (veli.auth_user_id is not null) desc, veli.created_at;
end;
$$;

revoke all on function public.student_guardian_account(uuid) from public, anon;
grant execute on function public.student_guardian_account(uuid) to authenticated;

-- 6 · Hız sınırı -----------------------------------------------------------------------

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
