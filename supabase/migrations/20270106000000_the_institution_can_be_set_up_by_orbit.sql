-- K2b: kurum kurulum erişimi (2026-12-07; DECISION_LOG "Kurum kurulum
-- erişimi" + "Tasarım (2026-12-07)").
--
-- ALLOW-DESTRUCTIVE: yeni bir şey silinmez. Göçteki `delete from` ifadeleri
-- bugünkü tanımlarıyla yeniden yazılan internal_begin_function_call (eski
-- çağrı kaydı temizliği) ve internal_delete_organization (kurum silme)
-- gövdelerindedir; ikisine yalnız yeni satırlar eklendi.
--
-- Platform operatörü bir kurum için süreli kurulum erişimi başlatır: kurumda
-- "ORBIT Kurulum (operatörün adı)" adlı ayrı bir yönetici hesabı açılır
-- (operatörün kendi hesabı değil: denetim kaydında ayrılır, kapanınca girişi
-- kalıcı kapanır). Operatör "Kuruma geç" ile bu hesaba tek kullanımlık
-- bağlantıyla girer (`setup-access` sunucu fonksiyonu). Varsayılan süre 7 gün,
-- operatör 7'şer gün uzatabilir. Kapanış: operatör "Teslim et", kurumun
-- yöneticisi "Erişimi kapat" (ya da kurulum hesabını Üyeler'den çıkarır),
-- süre dolunca saatlik zamanlanmış iş. Kapanınca üyelik askıya alınır, açık
-- oturumlar kapanır, hesabın girişi kalıcı engellenir; kayıt silinmez ki
-- denetim kaydındaki ad korunsun.
--
-- Kurulum hesabının iki yasağı (kurum sahibi): kurumu silme/kapatma (zaten
-- yalnız operatörde) ve başka yöneticiyi değiştirme (aşağıda, üye çıkarma ve
-- rol değiştirmede; hata kodu `ORB09`, ekran kendi cümlesini gösterir).

create table public.organization_setup_access (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  operator_user_id uuid not null,
  setup_user_id uuid not null,
  membership_id uuid not null,
  contract_reference text not null check (char_length(contract_reference) between 3 and 200),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  closed_at timestamptz,
  closed_by uuid,
  close_reason text check (close_reason in ('handed_over', 'revoked_by_admin', 'expired'))
);

-- Bir kurumda aynı anda tek açık erişim.
create unique index organization_setup_access_one_open
  on public.organization_setup_access (organization_id) where closed_at is null;
create index organization_setup_access_setup_user
  on public.organization_setup_access (setup_user_id) where closed_at is null;

alter table public.organization_setup_access enable row level security;
revoke all on table public.organization_setup_access from public, anon, authenticated;

-- Kişi açık bir kurulum erişiminin hesabı mı.
create function public.internal_is_setup_account(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_setup_access as erisim
    where erisim.setup_user_id = target_user_id and erisim.closed_at is null
  );
$$;

revoke all on function public.internal_is_setup_account(uuid) from public, anon, authenticated;

create function public.internal_is_active_operator(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_operators as o
    where o.user_id = target_user_id and o.status = 'active'
  ) and not coalesce((select p.must_change_password from public.profiles as p where p.id = target_user_id), true);
$$;

revoke all on function public.internal_is_active_operator(uuid) from public, anon, authenticated;

-- 1 · Başlatma hazırlığı: denetim, kişi kodu ---------------------------------------
create function public.internal_prepare_setup_access(operator_user_id uuid, target_organization_id uuid)
returns table (organization_code integer, person_code integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.internal_is_active_operator(operator_user_id) then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.organizations as k where k.id = target_organization_id and k.archived_at is null
  ) then
    raise exception 'Kurum bulunamadı ya da kapalı.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.organization_setup_access as e
    where e.organization_id = target_organization_id and e.closed_at is null
  ) then
    raise exception 'Bu kurumda açık bir kurulum erişimi zaten var.' using errcode = 'P0001';
  end if;
  return query
  select k.code, public.internal_next_person_code(k.id)
  from public.organizations as k where k.id = target_organization_id;
end;
$$;

revoke all on function public.internal_prepare_setup_access(uuid, uuid) from public, anon, authenticated;
grant execute on function public.internal_prepare_setup_access(uuid, uuid) to service_role;

-- 2 · Başlatma: hesap, yönetici üyeliği, erişim kaydı, iki denetim kaydı --------------
create function public.internal_start_setup_access(
  operator_user_id uuid,
  target_organization_id uuid,
  setup_user_id uuid,
  setup_person_code integer,
  login_number text,
  contract_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sozlesme text := btrim(coalesce(contract_reference, ''));
  operator_adi text;
  uyelik_id uuid;
  erisim_id uuid;
  bitis timestamptz := now() + interval '7 days';
begin
  if not public.internal_is_active_operator(operator_user_id) then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  if char_length(sozlesme) not between 3 and 200 then
    raise exception 'Sözleşme bilgisini yazın (ör. "Sözleşme 2026/014, 05.12.2026").' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.organization_memberships as u where u.user_id = setup_user_id) then
    raise exception 'member user already has a membership' using errcode = '42501';
  end if;

  select coalesce(nullif(btrim(p.display_name), ''), 'operatör') into operator_adi
  from public.profiles as p where p.id = operator_user_id;

  insert into public.profiles (id, display_name, must_change_password, password_expires_at)
  values (setup_user_id, 'ORBIT Kurulum (' || coalesce(operator_adi, 'operatör') || ')', false, null)
  on conflict (id) do update set
    display_name = excluded.display_name,
    must_change_password = false,
    password_expires_at = null;

  insert into public.organization_memberships (organization_id, branch_id, user_id, role, status, person_code)
  values (target_organization_id, null, setup_user_id, 'admin', 'active', setup_person_code)
  returning id into uyelik_id;

  insert into public.organization_setup_access (
    organization_id, operator_user_id, setup_user_id, membership_id, contract_reference, expires_at
  )
  values (target_organization_id, operator_user_id, setup_user_id, uyelik_id, sozlesme, bitis)
  returning id into erisim_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, operator_user_id, 'setup_access.started', 'organization_membership', uyelik_id,
          jsonb_build_object('login_number', login_number, 'expires_at', bitis, 'contract', sozlesme));
  insert into public.platform_audit_events (actor_user_id, action, entity_type, entity_id, organization_id, metadata)
  values (operator_user_id, 'platform.setup_access_started', 'organization', target_organization_id, target_organization_id,
          jsonb_build_object('expires_at', bitis, 'contract', sozlesme));

  return erisim_id;
end;
$$;

revoke all on function public.internal_start_setup_access(uuid, uuid, uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.internal_start_setup_access(uuid, uuid, uuid, integer, text, text) to service_role;

-- 3 · Kuruma geç: açık erişimin giriş adresi ----------------------------------------
create function public.internal_setup_access_login(operator_user_id uuid, target_organization_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim public.organization_setup_access;
  eposta text;
begin
  if not public.internal_is_active_operator(operator_user_id) then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  select * into erisim from public.organization_setup_access as e
  where e.organization_id = target_organization_id and e.closed_at is null and e.expires_at > now();
  if erisim.id is null then
    raise exception 'Bu kurumda açık bir kurulum erişimi yok.' using errcode = 'P0001';
  end if;
  select k.email into eposta from auth.users as k where k.id = erisim.setup_user_id;
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, operator_user_id, 'setup_access.entered', 'organization_membership', erisim.membership_id, '{}'::jsonb);
  return eposta;
end;
$$;

revoke all on function public.internal_setup_access_login(uuid, uuid) from public, anon, authenticated;
grant execute on function public.internal_setup_access_login(uuid, uuid) to service_role;

-- 4 · Kapatma (tek yol) -------------------------------------------------------------
create function public.internal_close_setup_access(target_access_id uuid, reason text, closed_by_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim public.organization_setup_access;
begin
  update public.organization_setup_access as e
  set closed_at = now(), closed_by = closed_by_user_id, close_reason = reason
  where e.id = target_access_id and e.closed_at is null
  returning * into erisim;
  if erisim.id is null then
    return;
  end if;

  update public.organization_memberships set status = 'suspended'
  where id = erisim.membership_id and status = 'active';
  -- Girişi kalıcı kapat (kayıt kalır: denetim kaydındaki ad korunur).
  update auth.users set banned_until = now() + interval '100 years' where id = erisim.setup_user_id;
  perform public.internal_revoke_user_sessions(erisim.setup_user_id);

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (erisim.organization_id, closed_by_user_id, 'setup_access.closed', 'organization_membership', erisim.membership_id,
          jsonb_build_object('reason', reason));
  insert into public.platform_audit_events (actor_user_id, action, entity_type, entity_id, organization_id, metadata)
  values (closed_by_user_id, 'platform.setup_access_closed', 'organization', erisim.organization_id, erisim.organization_id,
          jsonb_build_object('reason', reason));
end;
$$;

revoke all on function public.internal_close_setup_access(uuid, text, uuid) from public, anon, authenticated;

-- 5 · Operatör: durum, uzat, teslim et ------------------------------------------------
create function public.platform_setup_access(target_organization_id uuid)
returns table (started_at timestamptz, expires_at timestamptz, contract_reference text, setup_name text, login_number text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_is_platform_operator() or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  return query
  select e.started_at, e.expires_at, e.contract_reference, p.display_name,
         k.code::text || u.person_code::text
  from public.organization_setup_access as e
  join public.organizations as k on k.id = e.organization_id
  join public.organization_memberships as u on u.id = e.membership_id
  left join public.profiles as p on p.id = e.setup_user_id
  where e.organization_id = target_organization_id and e.closed_at is null;
end;
$$;

revoke all on function public.platform_setup_access(uuid) from public, anon;
grant execute on function public.platform_setup_access(uuid) to authenticated;

create function public.platform_extend_setup_access(target_organization_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  yeni timestamptz;
begin
  if not public.current_user_is_platform_operator() or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  update public.organization_setup_access as e
  set expires_at = greatest(e.expires_at, now()) + interval '7 days'
  where e.organization_id = target_organization_id and e.closed_at is null
  returning e.expires_at into yeni;
  if yeni is null then
    raise exception 'Bu kurumda açık bir kurulum erişimi yok.' using errcode = 'P0001';
  end if;
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, (select auth.uid()), 'setup_access.extended', 'organization', target_organization_id,
          jsonb_build_object('expires_at', yeni));
  insert into public.platform_audit_events (actor_user_id, action, entity_type, entity_id, organization_id, metadata)
  values ((select auth.uid()), 'platform.setup_access_extended', 'organization', target_organization_id, target_organization_id,
          jsonb_build_object('expires_at', yeni));
  return yeni;
end;
$$;

revoke all on function public.platform_extend_setup_access(uuid) from public, anon;
grant execute on function public.platform_extend_setup_access(uuid) to authenticated;

create function public.platform_close_setup_access(target_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim_id uuid;
begin
  if not public.current_user_is_platform_operator() or public.current_user_must_change_password() then
    raise exception 'Bu işlem için platform operatörü yetkisi gerekiyor.' using errcode = '42501';
  end if;
  select e.id into erisim_id from public.organization_setup_access as e
  where e.organization_id = target_organization_id and e.closed_at is null;
  if erisim_id is null then
    raise exception 'Bu kurumda açık bir kurulum erişimi yok.' using errcode = 'P0001';
  end if;
  perform public.internal_close_setup_access(erisim_id, 'handed_over', (select auth.uid()));
end;
$$;

revoke all on function public.platform_close_setup_access(uuid) from public, anon;
grant execute on function public.platform_close_setup_access(uuid) to authenticated;

-- 6 · Kurum: durum ve kapatma (yöneticiler; kurulum hesabı da "Teslim et") ------------
create function public.organization_setup_access(target_organization_id uuid)
returns table (expires_at timestamptz, setup_name text, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_has_membership(target_organization_id, null, array['admin']::public.app_role[]) then
    raise exception 'Kurulum erişimini yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  return query
  select e.expires_at, p.display_name, e.setup_user_id = (select auth.uid())
  from public.organization_setup_access as e
  left join public.profiles as p on p.id = e.setup_user_id
  where e.organization_id = target_organization_id and e.closed_at is null;
end;
$$;

revoke all on function public.organization_setup_access(uuid) from public, anon;
grant execute on function public.organization_setup_access(uuid) to authenticated;

create function public.close_setup_access(target_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  erisim public.organization_setup_access;
begin
  if not public.current_user_has_membership(target_organization_id, null, array['admin']::public.app_role[]) then
    raise exception 'Kurulum erişimini yalnız kurum yöneticisi kapatabilir.' using errcode = '42501';
  end if;
  select * into erisim from public.organization_setup_access as e
  where e.organization_id = target_organization_id and e.closed_at is null;
  if erisim.id is null then
    return;
  end if;
  perform public.internal_close_setup_access(
    erisim.id,
    case when erisim.setup_user_id = (select auth.uid()) then 'handed_over' else 'revoked_by_admin' end,
    (select auth.uid()));
end;
$$;

revoke all on function public.close_setup_access(uuid) from public, anon;
grant execute on function public.close_setup_access(uuid) to authenticated;

-- 7 · Süresi dolanlar (saatlik zamanlanmış iş) ----------------------------------------
create function public.internal_expire_setup_access()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir record;
  sayi integer := 0;
begin
  for satir in
    select e.id, e.operator_user_id from public.organization_setup_access as e
    where e.closed_at is null and e.expires_at <= now()
  loop
    perform public.internal_close_setup_access(satir.id, 'expired', satir.operator_user_id);
    sayi := sayi + 1;
  end loop;
  return sayi;
end;
$$;

revoke all on function public.internal_expire_setup_access() from public, anon, authenticated;

select cron.schedule('orbit-kurulum-erisimi-suresi', '17 * * * *', 'select public.internal_expire_setup_access()');

-- 8 · Yönetici korumaları, hız sınırı, yapısal listeler (bugünkü tanımlar + K2b) -------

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

CREATE OR REPLACE FUNCTION public.internal_change_member_role(caller_user_id uuid, target_membership_id uuid, new_role app_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hedef public.organization_memberships;
  kalan_yonetici integer;
begin
  select * into hedef
  from public.organization_memberships as membership
  where membership.id = target_membership_id;

  if not found then
    raise exception 'membership not found' using errcode = '23503';
  end if;

  if not exists (
    select 1
    from public.organization_memberships as administrator
    where administrator.user_id = caller_user_id
      and administrator.organization_id = hedef.organization_id
      and administrator.role = 'admin'
      and administrator.status = 'active'
  ) then
    raise exception 'caller is not an active organization administrator'
      using errcode = '42501';
  end if;

  -- K2b: kurulum hesabı yöneticilere dokunamaz (yönetici yapamaz, yöneticiyi
  -- düşüremez). Kurum sahibinin kararı: iki yasaktan biri.
  if public.internal_is_setup_account(caller_user_id)
     and (hedef.role = 'admin' or new_role = 'admin') then
    raise exception 'Kurulum hesabı yöneticileri değiştiremez.'
      using errcode = 'ORB09',
            hint = 'Yönetici değişikliğini kurumun kendi yöneticisi yapar.';
  end if;

  if hedef.role = new_role then
    raise exception 'membership already has this role'
      using errcode = 'ORB04',
            hint = 'Rol zaten bu değerde; bir şey değişmedi.';
  end if;

  -- Son yönetici koruması. Yalnız **yöneticilikten çıkış** sayımı düşürür;
  -- terfi (`new_role = 'admin'`) sayımı artırır ve hiçbir zaman reddedilmez.
  --
  -- ⚠️ `new_role <> 'admin'` koşulu bu noktada **gereksizdir** ve K-23
  -- mutasyonu bunu gösterdi: kaldırdığımda 717 iddia yeşil kaldı. Sebep
  -- yukarıdaki `ORB04` kapısı — `hedef.role = new_role` zaten reddedildiği
  -- için buraya gelindiğinde ikisi eşit olamaz, dolayısıyla `hedef.role`
  -- `admin` ise `new_role` zorunlu olarak `admin` değildir.
  --
  -- Yine de **yazılı bırakılıyor**, çünkü kaldırmak koşulu yukarıdaki kapının
  -- SIRASINA bağlardı: ORB04 kontrolü bir gün aşağı taşınırsa, bu blok sessizce
  -- terfiyi de saymaya başlardı. Gereksiz ama görünür bir koşul, görünmez bir
  -- sıra bağımlılığından iyidir.
  if hedef.role = 'admin' and new_role <> 'admin' then
    select count(*) into kalan_yonetici
    from public.organization_memberships as administrator
    where administrator.organization_id = hedef.organization_id
      and administrator.role = 'admin'
      and administrator.status = 'active'
      and administrator.id <> target_membership_id;

    if kalan_yonetici = 0 then
      raise exception 'the last administrator cannot be demoted'
        using errcode = 'ORB06',
              detail = 'işlem sonrası kalacak aktif yönetici sayısı=0',
              hint = 'Önce başka bir üyeyi yönetici yapın, sonra bu rolü değiştirin.';
    end if;
  end if;

  -- `ORB03` buradan DEĞİL tetikleyiciden gelir ve yutulmaz.
  -- `enforce_role_change_keeps_assignments` terfide erken dönüyor
  -- (`new.role in ('admin','teacher')`), yani yönetici yapmak atama
  -- kontrolüne takılmıyor; ama bir yöneticiyi öğrenciye indirmek ayakta duran
  -- rehberlik veya atama varsa reddediliyor. İstenen davranış bu.
  update public.organization_memberships
  set role = new_role
  where id = target_membership_id;

  insert into public.audit_events (
    organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    hedef.organization_id,
    hedef.branch_id,
    caller_user_id,
    'membership.role_changed',
    'organization_membership',
    target_membership_id,
    jsonb_build_object(
      'from', hedef.role::text,
      'to', new_role::text,
      -- Kendi rolünü değiştirmek artık meşru ve **devir tam olarak budur**.
      -- Defteri okuyanın bunu ayırt edebilmesi gerekiyor.
      'self', (hedef.user_id = caller_user_id)
    )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.internal_remove_member(caller_user_id uuid, target_membership_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hedef public.organization_memberships;
  kalan_yonetici integer;
  kopan_ogrenci uuid;
  kopan_veli uuid;
begin
  select * into hedef
  from public.organization_memberships as membership
  where membership.id = target_membership_id;

  if not found then
    raise exception 'membership not found' using errcode = '23503';
  end if;

  if not exists (
    select 1
    from public.organization_memberships as administrator
    where administrator.user_id = caller_user_id
      and administrator.organization_id = hedef.organization_id
      and administrator.role = 'admin'
      and administrator.status = 'active'
  ) then
    raise exception 'caller is not an active organization administrator'
      using errcode = '42501';
  end if;

  -- K2b: kurulum hesabı yönetici çıkaramaz; kurulum hesabını çıkaran yönetici
  -- erişimi kapatmış olur (oturumlar ve giriş de kapanır).
  if public.internal_is_setup_account(caller_user_id) and hedef.role = 'admin' then
    raise exception 'Kurulum hesabı yöneticileri değiştiremez.'
      using errcode = 'ORB09',
            hint = 'Yönetici değişikliğini kurumun kendi yöneticisi yapar.';
  end if;
  if hedef.status = 'active' and exists (
    select 1 from public.organization_setup_access as erisim
    where erisim.membership_id = hedef.id and erisim.closed_at is null
  ) then
    perform public.internal_close_setup_access(
      (select erisim.id from public.organization_setup_access as erisim
       where erisim.membership_id = hedef.id and erisim.closed_at is null),
      'revoked_by_admin', caller_user_id);
    return jsonb_build_object('role', hedef.role::text, 'setup_access_closed', true);
  end if;

  if hedef.status = 'suspended' then
    raise exception 'membership is already suspended'
      using errcode = 'ORB04',
            hint = 'Bu üyelik zaten kurumdan çıkarılmış.';
  end if;

  -- Son yönetici koruması — rol değiştirmedeki sayımın aynısı.
  if hedef.role = 'admin' then
    select count(*) into kalan_yonetici
    from public.organization_memberships as administrator
    where administrator.organization_id = hedef.organization_id
      and administrator.role = 'admin'
      and administrator.status = 'active'
      and administrator.id <> target_membership_id;

    if kalan_yonetici = 0 then
      raise exception 'the last administrator cannot be removed'
        using errcode = 'ORB06',
              detail = 'işlem sonrası kalacak aktif yönetici sayısı=0',
              hint = 'Önce başka bir üyeyi yönetici yapın, sonra bu üyeyi çıkarın.';
    end if;
  end if;

  update public.organization_memberships
  set status = 'suspended'
  where id = target_membership_id;

  -- Öğrenci ve velide bağ da koparılıyor: erişimlerini kesen tek şey o
  -- (v1.4-07 kararı). Yöneticinin akademik kaydı yoktur, dolayısıyla bu
  -- dallar onun için hiç çalışmaz.
  if hedef.role = 'student' then
    update public.students
    set auth_user_id = null
    where auth_user_id = hedef.user_id
      and organization_id = hedef.organization_id
    returning id into kopan_ogrenci;
  elsif hedef.role = 'parent' then
    update public.guardians
    set auth_user_id = null
    where auth_user_id = hedef.user_id
      and organization_id = hedef.organization_id
    returning id into kopan_veli;
  end if;

  insert into public.audit_events (
    organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    hedef.organization_id,
    hedef.branch_id,
    caller_user_id,
    'membership.removed',
    'organization_membership',
    target_membership_id,
    jsonb_build_object(
      'role', hedef.role::text,
      'unlinked_student_id', kopan_ogrenci,
      'unlinked_guardian_id', kopan_veli,
      'self', (hedef.user_id = caller_user_id)
    )
  );

  if kopan_ogrenci is not null then
    insert into public.audit_events (
      organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
    )
    values (
      hedef.organization_id, hedef.branch_id, caller_user_id,
      'student.account_unlinked', 'student', kopan_ogrenci,
      jsonb_build_object('reason', 'membership.removed')
    );
  end if;

  if kopan_veli is not null then
    insert into public.audit_events (
      organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
    )
    values (
      hedef.organization_id, hedef.branch_id, caller_user_id,
      'guardian.account_unlinked', 'guardian', kopan_veli,
      jsonb_build_object('reason', 'membership.removed')
    );
  end if;

  return jsonb_build_object(
    'role', hedef.role::text,
    'unlinked_student_id', kopan_ogrenci,
    'unlinked_guardian_id', kopan_veli
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.internal_organization_content_tables()
 RETURNS SETOF text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'organization_setup_access'
    ])
  order by c.relname;
$function$;

CREATE OR REPLACE FUNCTION public.internal_delete_organization(target_organization_id uuid, actor_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  -- Kurumla birlikte silinmesi ya da tutulması **bilinçli** olan tablolar.
  -- Buraya bir tablo eklemek "evet, bu kurumla birlikte gitsin" demektir ve
  -- inceleme gerektiren bir karardır. Listede olmayan her şey içeriktir.
  --
  --   branches, organization_memberships, audit_events → kurumla silinir
  --   platform_audit_events → kurumla silinMEZ; `organization_id` NULL'a düşer
  --     ve kaydın kendisi kalır. Platform seviyesi bir kayıttır: kurumun
  --     silindiğini de o yazar, kurumla birlikte gitseydi silme işleminin izi
  --     silme işlemiyle birlikte kaybolurdu.
  structural_tables constant text[] := array[
    'branches',
    'organization_memberships',
    'audit_events',
    'platform_audit_events',
    -- G1a (2026-12-06): kurumun ilk giriş kodu yapısaldır, kurumla silinir.
    'organization_first_login_codes',
    -- K2b (2026-12-07): kurulum erişimi kaydı yapısaldır, kurumla silinir.
    'organization_setup_access'
  ];

  organization_name text;
  organization_code integer;
  deletable_ids uuid[];
  protected_ids uuid[];
  deleted_memberships integer;
  deleted_branches integer;
  deleted_audit_events integer;
  content_table text;
  content_rows bigint;
  blocking_content jsonb := '[]'::jsonb;
begin
  select o.name, o.code
  into organization_name, organization_code
  from public.organizations as o
  where o.id = target_organization_id
  for update;

  if not found then
    raise exception 'organization does not exist' using errcode = '23503';
  end if;

  -- İçerik koruması, denetim kaydından ve silmeden ÖNCE.
  --
  -- Sıra önemli: reddedilen bir silme, "silindi" denetim kaydı bırakmamalıdır.
  -- Exception işlemi geri sardığı için buradan sonra yazılan hiçbir şey kalmaz;
  -- reddin kendi kaydını Edge Function yazar (transaction dışında).
  for content_table in
    select c.relname
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute as a on a.attrelid = c.oid
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      -- Bölümlenmiş tablonun parçaları ayrıca sayılmasın; üst tabloyu saymak
      -- parçaları da kapsar.
      and not c.relispartition
      and a.attname = 'organization_id'
      and a.attnum > 0
      and not a.attisdropped
      and c.relname <> all (structural_tables)
    order by c.relname
  loop
    -- Tablo adı katalogdan geliyor, kullanıcı girdisinden değil; yine de `%I`
    -- ile alıntılanıyor. `search_path` boş olduğu için şema açıkça yazılmak
    -- zorunda.
    execute format(
      'select count(*) from public.%I where organization_id = $1',
      content_table
    )
    into content_rows
    using target_organization_id;

    if content_rows > 0 then
      blocking_content := blocking_content || jsonb_build_object(
        'table', content_table,
        'rows', content_rows
      );
    end if;
  end loop;

  if jsonb_array_length(blocking_content) > 0 then
    -- `ORB01` standart bir SQLSTATE sınıfı değil; çağıranın bu reddi diğer
    -- hatalardan ayırt edebilmesi için özel olarak seçildi. Mesaj metnine göre
    -- eşleşmek kırılgandır — metin değişince sessizce genel hataya düşerdi.
    raise exception 'organization still holds content'
      using errcode = 'ORB01',
            detail = blocking_content::text,
            hint = 'Kayıtlar kaldırılmadan kurum silinemez.';
  end if;

  -- Üyeler ikiye ayrılıyor: kimliği silinebilecekler ve korunacaklar.
  --
  -- Ölçüt "operatör mü" değil, **başka bir şey bu kimliği talep ediyor mu**:
  --
  --   * Başka bir kurumdaki aktif üyelik. Bugünkü kimlik modelinde bir hesap
  --     tek kuruma ait olduğu için bu koşul normalde tetiklenmez; yine de
  --     kontrol ediliyor, çünkü modelin değişmesi bu fonksiyonun sessizce
  --     yanlışa dönmesine yol açmamalı.
  --   * Platform operatörlüğü. Kurumdan bağımsız bir eksendir; kurumun
  --     silinmesi o ekseni yok etmemelidir.
  --
  -- Operatörlükte `status` filtresi YOK: askıya alınmış bir operatörün hesabı
  -- da silinmemeli, çünkü askı geri alınabilir bir durumdur, hesap silme ise
  -- değildir.
  select
    coalesce(array_agg(m.user_id) filter (where not claimed), '{}'),
    coalesce(array_agg(m.user_id) filter (where claimed), '{}')
  into deletable_ids, protected_ids
  from (
    select
      m.user_id,
      (
        exists (
          select 1
          from public.organization_memberships as other
          where other.user_id = m.user_id
            and other.organization_id <> target_organization_id
        )
        or exists (
          select 1
          from public.platform_operators as op
          where op.user_id = m.user_id
        )
      ) as claimed
    from public.organization_memberships as m
    where m.organization_id = target_organization_id
  ) as m;

  -- Denetim kaydı silmeden ÖNCE yazılıyor; sonraya bırakılsaydı ve araya bir
  -- hata girseydi veriler gitmiş ama kimin sildiği kayıtsız kalmış olurdu.
  -- Kurum adı ve kodu metadata'ya kopyalanıyor çünkü `organization_id` kurum
  -- silinince NULL'a düşüyor.
  insert into public.platform_audit_events (
    actor_user_id,
    action,
    entity_type,
    entity_id,
    organization_id,
    metadata
  )
  values (
    actor_user_id,
    'platform.organization_deleted',
    'organization',
    target_organization_id,
    target_organization_id,
    jsonb_build_object(
      'organization_name', organization_name,
      'organization_code', organization_code,
      'member_count',
        coalesce(array_length(deletable_ids, 1), 0)
        + coalesce(array_length(protected_ids, 1), 0),
      'protected_identity_count', coalesce(array_length(protected_ids, 1), 0)
    )
  );

  delete from public.audit_events as a
  where a.organization_id = target_organization_id;
  get diagnostics deleted_audit_events = row_count;

  delete from public.organization_memberships as m
  where m.organization_id = target_organization_id;
  get diagnostics deleted_memberships = row_count;

  delete from public.branches as b
  where b.organization_id = target_organization_id;
  get diagnostics deleted_branches = row_count;

  delete from public.organizations as o
  where o.id = target_organization_id;

  return jsonb_build_object(
    'organization_name', organization_name,
    'organization_code', organization_code,
    'member_user_ids', to_jsonb(deletable_ids),
    'protected_user_ids', to_jsonb(protected_ids),
    'deleted_memberships', deleted_memberships,
    'deleted_branches', deleted_branches,
    'deleted_audit_events', deleted_audit_events
  );
end;
$function$;
