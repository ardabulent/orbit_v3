-- ALLOW-DESTRUCTIVE: göç kayıt silmez. Silme ifadeleri yalnız
-- internal_erase_* fonksiyonlarının gövdesindedir ve yalnız kurum yöneticisi,
-- kurumdan çıkarılmış (arşivlenmiş) bir kişi için adını yazarak "verilerini
-- kalıcı sil" dediğinde çalışır (KVKK silme talebi; kurum sahibinin
-- 2026-12-12 kararı). Silinenler kişinin kendi kişisel kayıtlarıdır: oturumu,
-- bildirimleri, sorduğu sorular, gönderdiği mesajlar, yanlış defteri, hakkında
-- yazılmış serbest takip notları, başvuru formu. Akademik ve ödeme kayıtları
-- silinmez, adsız kalır. Her silme denetim kaydına (adsız) yazılır.
--
-- GERİ ALMA: silinen kişisel veri geri gelmez (işin tanımı budur; yedekten
-- yalnız kurum sahibi döner, ops/yedek). Yapı geri alınabilir:
--   drop function public.internal_erase_person(uuid, text, uuid, text);
--   drop function public.internal_erasure_check(uuid, text, uuid, text);
--   drop function public.erasure_preview(text, uuid);
--   drop function public.internal_erase_guardian(uuid);
--   drop function public.internal_erase_membership(uuid);
--   drop function public.internal_record_memberships(uuid, uuid, public.app_role, text, uuid);
--   drop function public.internal_erase_account(uuid);
--   drop function public.internal_scrub_audit(uuid, uuid[], text[]);
--   alter table public.students drop constraint students_erased_is_archived,
--     drop column erased_at;  (guardians ve organization_memberships aynı)
-- ve internal_begin_function_call 20270106000000'daki tanımına döner
-- ('erase-person' satırı çıkar).
--
-- 7.3 — kurum bir kişinin verisini kalıcı siler (2026-12-12).
-- Karar: DECISION_LOG "Kişinin verisi silinir, kaydı adsız kalır".
--
--   * Kimlik gider, kayıt kalır: ad, telefon, giriş hesabı, fotoğraflar ve
--     serbest notlar silinir; yoklama, sınav, ödev ve ödeme satırları
--     "Silinmiş öğrenci" / "Silinmiş veli" / "Silinmiş kişi" adıyla kalır.
--     Sınıf ortalamaları ve kurum toplamları bozulmaz.
--   * Kim: kurum yöneticisi. Ne zaman: kişi kurumdan çıkarıldıktan sonra
--     (öğrenci ve veli arşivde, personel üyeliği askıda). Onay: kişinin adı
--     yazılır. Bekleme yok; geri alınamaz.
--   * Öğrencinin velisi: kurumda başka çocuğu yoksa o da silinir; varsa yalnız
--     bu çocukla bağı kopar.
--   * Ödeme planı ve tutarlar kalır; plan adında öğrencinin adı geçiyorsa o
--     kısım "Silinmiş öğrenci" olur.
--   * Giriş hesabı SİLİNMEZ, BOŞALTILIR: hesaba bakan onlarca yabancı anahtar
--     (yoklamayı kim aldı, ödevi kim verdi) RESTRICT'tir ve doğru olarak
--     öyledir. E-posta, telefon, şifre, kimlikler, oturumlar ve ikinci adım
--     silinir; hesap süresiz yasaklanır. Kişinin başka kurumda etkin üyeliği
--     varsa hesaba dokunulmaz, yalnız bu kurumdaki veri gider.
--   * Denetim kaydı satırları kalır (kim ne zaman ne yaptı), içlerindeki ad,
--     öğrenci numarası, giriş numarası ve telefon çıkarılır; adın başka bir
--     metnin içinde geçtiği yerde (plan adı gibi) ad "[silindi]" olur.
--   * Yanlış defteri fotoğrafları depodadır ve SQL'den silinemez (Supabase
--     `protect_objects_delete`); `erase-person` sunucu fonksiyonu önce
--     `internal_erasure_check` ile yolları alır, dosyaları siler, sonra
--     `internal_erase_person`'ı çağırır.
--
-- Bilinen sınır: kurumun kendi yazdığı serbest metinlerde (duyuru, takvim
-- başlığı, günlük akış) geçen ad aranmaz; bildirim metinleri aranır ve silinir.

-- ---------------------------------------------------------------------------
-- 1. Silindi işareti
-- ---------------------------------------------------------------------------

alter table public.students
  add column erased_at timestamptz,
  add constraint students_erased_is_archived
    check (erased_at is null or archived_at is not null);

alter table public.guardians
  add column erased_at timestamptz,
  add constraint guardians_erased_is_archived
    check (erased_at is null or archived_at is not null);

alter table public.organization_memberships
  add column erased_at timestamptz,
  add constraint organization_memberships_erased_is_suspended
    check (erased_at is null or status = 'suspended');

comment on column public.students.erased_at is
  '7.3: kişisel veri silindi (KVKK). Satır "Silinmiş öğrenci" adıyla akademik kayıtlar için kalır; arşivden geri alınamaz.';
comment on column public.guardians.erased_at is
  '7.3: kişisel veri silindi (KVKK). Arşivden geri alınamaz.';
comment on column public.organization_memberships.erased_at is
  '7.3: kişinin bu kurumdaki verisi silindi; üyelik askıda kalır (numara yeniden verilmez).';

-- ---------------------------------------------------------------------------
-- 2. Denetim kaydından kimliği çıkar
-- ---------------------------------------------------------------------------

create function public.internal_scrub_audit(
  target_organization_id uuid,
  target_entity_ids uuid[],
  old_names text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ad text;
begin
  update public.audit_events as olay
  set metadata = olay.metadata - 'full_name' - 'student_number' - 'login_number' - 'phone'
  where olay.organization_id = target_organization_id
    and olay.metadata is not null
    and (
      olay.entity_id = any (target_entity_ids)
      or olay.metadata ->> 'full_name' = any (old_names)
    )
    and olay.metadata ?| array['full_name', 'student_number', 'login_number', 'phone'];

  -- Ad başka bir alanın içinde de geçebilir (ör. ödeme planı adı "Deniz
  -- Kaya LGS paketi"): kurumun denetim kayıtlarındaki düz metin değerlerde
  -- ad "[silindi]" olur. Yalnız üst düzey metin değerleri; iç içe değer yok.
  for ad in select unnest(old_names) loop
    continue when ad is null or char_length(btrim(ad)) < 3;
    update public.audit_events as olay
    set metadata = (
      select jsonb_object_agg(
        alan.key,
        case
          when jsonb_typeof(alan.value) = 'string' and position(ad in alan.value #>> '{}') > 0
            then to_jsonb(replace(alan.value #>> '{}', ad, '[silindi]'))
          else alan.value
        end)
      from jsonb_each(olay.metadata) as alan
    )
    where olay.organization_id = target_organization_id
      and jsonb_typeof(olay.metadata) = 'object'
      and position(ad in olay.metadata::text) > 0;
  end loop;

  update public.platform_audit_events as olay
  set metadata = olay.metadata - 'login_number'
  where olay.entity_id = any (target_entity_ids)
    and olay.metadata ? 'login_number';
end;
$$;

revoke all on function public.internal_scrub_audit(uuid, uuid[], text[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Giriş hesabını boşalt
-- ---------------------------------------------------------------------------

-- Döner: hesap boşaltıldıysa true; kişinin başka (silinmemiş, etkin ya da
-- davetli) üyeliği varsa false — o zaman hesaba ve profile dokunulmaz.
create function public.internal_erase_account(target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if target_user_id is null then
    return false;
  end if;

  if exists (
    select 1 from public.organization_memberships as uyelik
    where uyelik.user_id = target_user_id
      and uyelik.status in ('active', 'invited')
      and uyelik.erased_at is null
  ) or exists (
    select 1 from public.platform_operators as operator
    where operator.user_id = target_user_id
  ) then
    return false;
  end if;

  delete from auth.sessions as oturum where oturum.user_id = target_user_id;
  delete from auth.refresh_tokens as jeton where jeton.user_id = target_user_id::text;
  delete from auth.mfa_factors as faktor where faktor.user_id = target_user_id;
  delete from auth.one_time_tokens as tek where tek.user_id = target_user_id;
  delete from auth.identities as kimlik where kimlik.user_id = target_user_id;

  update auth.users as hesap
  set email = 'silindi-' || replace(hesap.id::text, '-', '') || '@orbit.invalid',
      phone = null,
      encrypted_password = '',
      raw_user_meta_data = '{}'::jsonb,
      banned_until = 'infinity',
      deleted_at = coalesce(hesap.deleted_at, now())
  where hesap.id = target_user_id;

  update public.profiles as profil
  set display_name = 'Silinmiş kişi',
      avatar_url = null,
      phone = null,
      recovery_email = null,
      person_id = null
  where profil.id = target_user_id;

  delete from public.notifications as bildirim where bildirim.user_id = target_user_id;
  delete from public.email_deliveries as posta where posta.user_id = target_user_id;
  delete from public.recovery_email_challenges as kod where kod.user_id = target_user_id;
  delete from public.account_link_codes as bag where bag.issuer_user_id = target_user_id;
  delete from public.request_latency_senders as gonderen where gonderen.user_id = target_user_id;
  update public.client_error_reports as rapor
  set user_id = null
  where rapor.user_id = target_user_id;

  return true;
end;
$$;

revoke all on function public.internal_erase_account(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Bu kurumdaki üyeliği sil
-- ---------------------------------------------------------------------------

-- Döner: giriş hesabı boşaltıldıysa true.
create function public.internal_erase_membership(target_membership_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  hedef public.organization_memberships;
begin
  select * into hedef
  from public.organization_memberships as uyelik
  where uyelik.id = target_membership_id;
  if not found or hedef.erased_at is not null then
    return false;
  end if;

  if hedef.status <> 'suspended' then
    update public.organization_memberships as uyelik
    set status = 'suspended'
    where uyelik.id = target_membership_id;
  end if;

  delete from public.faq_questions as soru where soru.asker_membership_id = target_membership_id;
  delete from public.messages as mesaj where mesaj.sender_membership_id = target_membership_id;
  delete from public.conversations as sohbet
  where target_membership_id in (sohbet.member_low, sohbet.member_high);
  delete from public.teacher_unavailability as uygunluk where uygunluk.membership_id = target_membership_id;
  delete from public.online_teacher_rooms as oda where oda.membership_id = target_membership_id;

  update public.organization_memberships as uyelik
  set erased_at = now()
  where uyelik.id = target_membership_id;

  return public.internal_erase_account(hedef.user_id);
end;
$$;

revoke all on function public.internal_erase_membership(uuid) from public, anon, authenticated;

-- Akademik kayda (öğrenci/veli) bağlı olmuş hesapların bu kurumdaki
-- üyelikleri: bugünkü bağ ve "kurumdan çıkar"ın kopardığı eski bağlar
-- (bağ koparılınca tek iz denetim kaydındaki `membership.removed` olayıdır).
create function public.internal_record_memberships(
  target_organization_id uuid,
  linked_user_id uuid,
  record_role public.app_role,
  record_key text,
  record_id uuid
)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select uyelik.id
  from public.organization_memberships as uyelik
  where uyelik.organization_id = target_organization_id
    and uyelik.role = record_role
    and uyelik.user_id = linked_user_id
  union
  select olay.entity_id
  from public.audit_events as olay
  join public.organization_memberships as uyelik on uyelik.id = olay.entity_id
  where olay.organization_id = target_organization_id
    and olay.action = 'membership.removed'
    and olay.metadata ->> record_key = record_id::text
    and uyelik.organization_id = target_organization_id;
$$;

revoke all on function public.internal_record_memberships(uuid, uuid, public.app_role, text, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Veliyi sil (öğrenciyle birlikte ya da tek başına)
-- ---------------------------------------------------------------------------

-- Döner: silinen velinin eski adı (denetim kaydı temizliği için) ve boşaltılan
-- hesap sayısı.
create function public.internal_erase_guardian(target_guardian_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  veli public.guardians;
  uyelik_id uuid;
  hesaplar integer := 0;
  uyelikler uuid[] := '{}';
begin
  select * into veli from public.guardians as kayit where kayit.id = target_guardian_id;
  if not found or veli.erased_at is not null then
    return jsonb_build_object('name', null, 'accounts', 0, 'memberships', '[]'::jsonb);
  end if;

  for uyelik_id in
    select public.internal_record_memberships(
      veli.organization_id, veli.auth_user_id, 'parent', 'unlinked_guardian_id', veli.id)
  loop
    uyelikler := uyelikler || uyelik_id;
    if public.internal_erase_membership(uyelik_id) then
      hesaplar := hesaplar + 1;
    end if;
  end loop;

  delete from public.notifications as bildirim
  where bildirim.organization_id = veli.organization_id
    and (bildirim.entity_id = veli.id
         or position(veli.full_name in coalesce(bildirim.title, '') || ' ' || coalesce(bildirim.body, '')) > 0);

  delete from public.student_guardians as bag where bag.guardian_id = veli.id;

  update public.guardians as kayit
  set full_name = 'Silinmiş veli',
      phone = null,
      auth_user_id = null,
      archived_at = coalesce(kayit.archived_at, now()),
      erased_at = now()
  where kayit.id = veli.id;

  return jsonb_build_object(
    'name', veli.full_name,
    'accounts', hesaplar,
    'memberships', to_jsonb(uyelikler)
  );
end;
$$;

revoke all on function public.internal_erase_guardian(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Ön kontrol — ekran ve sunucu fonksiyonu aynı kuralı okur
-- ---------------------------------------------------------------------------

-- Bütün ret kuralları burada; `internal_erase_person` de önce bunu çağırır.
-- Döner: kurum, ad, silinecek fotoğraf yolları, birlikte silinecek veliler,
-- bağı kopacak veliler, ödeme planı sayısı. `confirm_name` null ise ad
-- karşılaştırılmaz (yalnız önizleme).
create function public.internal_erasure_check(
  caller_user_id uuid,
  target_kind text,
  target_id uuid,
  confirm_name text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kurum uuid;
  ad text;
  ogrenci public.students;
  veli public.guardians;
  uyelik public.organization_memberships;
  fotograflar text[] := '{}';
  birlikte jsonb := '[]'::jsonb;
  kopan integer := 0;
  plan_sayisi integer := 0;
begin
  if target_kind = 'student' then
    select * into ogrenci from public.students as kayit where kayit.id = target_id;
    if not found then
      raise exception 'Öğrenci bulunamadı.' using errcode = '23503';
    end if;
    kurum := ogrenci.organization_id;
    ad := ogrenci.full_name;
  elsif target_kind = 'guardian' then
    select * into veli from public.guardians as kayit where kayit.id = target_id;
    if not found then
      raise exception 'Veli bulunamadı.' using errcode = '23503';
    end if;
    kurum := veli.organization_id;
    ad := veli.full_name;
  elsif target_kind = 'member' then
    select * into uyelik from public.organization_memberships as kayit where kayit.id = target_id;
    if not found then
      raise exception 'Üye bulunamadı.' using errcode = '23503';
    end if;
    kurum := uyelik.organization_id;
    select profil.display_name into ad from public.profiles as profil where profil.id = uyelik.user_id;
  else
    raise exception 'Bilinmeyen silme türü.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.organization_memberships as yonetici
    where yonetici.user_id = caller_user_id
      and yonetici.organization_id = kurum
      and yonetici.role = 'admin'
      and yonetici.status = 'active'
  ) then
    raise exception 'Bu işlem için kurum yöneticisi olmalısınız.' using errcode = '42501';
  end if;

  if target_kind = 'student' then
    if ogrenci.erased_at is not null then
      raise exception 'Bu öğrencinin verisi zaten silinmiş.' using errcode = '22023';
    end if;
    if ogrenci.archived_at is null then
      raise exception 'Önce öğrenciyi arşivleyin; veri yalnız arşivdeki öğrenci için silinir.'
        using errcode = '22023';
    end if;
    select coalesce(array_agg(nesne.name order by nesne.name), '{}') into fotograflar
    from storage.objects as nesne
    where nesne.bucket_id = 'mistake-photos'
      and nesne.name like ogrenci.organization_id::text || '/' || ogrenci.id::text || '/%';
    select coalesce(jsonb_agg(baska.full_name order by baska.full_name), '[]'::jsonb) into birlikte
    from public.student_guardians as bag
    join public.guardians as baska on baska.id = bag.guardian_id
    where bag.student_id = ogrenci.id
      and baska.erased_at is null
      and not exists (
        select 1 from public.student_guardians as diger
        where diger.guardian_id = bag.guardian_id and diger.student_id <> ogrenci.id
      );
    select count(distinct bag.guardian_id)::int into kopan
    from public.student_guardians as bag
    where bag.student_id = ogrenci.id
      and exists (
        select 1 from public.student_guardians as diger
        where diger.guardian_id = bag.guardian_id and diger.student_id <> ogrenci.id
      );
    select count(*)::int into plan_sayisi
    from public.payment_plans as plan where plan.student_id = ogrenci.id;
  elsif target_kind = 'guardian' then
    if veli.erased_at is not null then
      raise exception 'Bu velinin verisi zaten silinmiş.' using errcode = '22023';
    end if;
    if veli.archived_at is null then
      raise exception 'Önce veliyi arşivleyin; veri yalnız arşivdeki veli için silinir.'
        using errcode = '22023';
    end if;
  else
    if uyelik.erased_at is not null then
      raise exception 'Bu kişinin verisi zaten silinmiş.' using errcode = '22023';
    end if;
    if uyelik.role not in ('admin', 'teacher') then
      raise exception 'Öğrenci ve velinin verisi Arşiv ekranından silinir.' using errcode = '22023';
    end if;
    if uyelik.status <> 'suspended' then
      raise exception 'Önce kişiyi kurumdan çıkarın; veri yalnız çıkarılmış kişi için silinir.'
        using errcode = '22023';
    end if;
    if uyelik.user_id = caller_user_id then
      raise exception 'Kendi verinizi buradan silemezsiniz.' using errcode = '22023';
    end if;
  end if;

  if confirm_name is not null
    and public.search_fold(btrim(confirm_name)) is distinct from public.search_fold(btrim(ad)) then
    raise exception 'Yazdığınız ad kayıttaki adla aynı değil.' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'organization_id', kurum,
    'name', ad,
    'photo_paths', to_jsonb(fotograflar),
    'guardians_erased', birlikte,
    'guardians_unlinked', kopan,
    'payment_plans', plan_sayisi
  );
end;
$$;

revoke all on function public.internal_erasure_check(uuid, text, uuid, text) from public, anon, authenticated;
-- `erase-person` service_role ile çağırır; yerel Supabase bu yetkiyi kendiliğinden
-- veriyor, CI'daki sürüm vermiyor (C6b'deki tablo farkının aynısı).
grant execute on function public.internal_erasure_check(uuid, text, uuid, text) to service_role;

-- Ekranın onay penceresi için: fotoğraf yolları olmadan aynı ön kontrol.
create function public.erasure_preview(target_kind text, target_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;
  sonuc := public.internal_erasure_check((select auth.uid()), target_kind, target_id, null);
  return (sonuc - 'photo_paths' - 'organization_id')
    || jsonb_build_object('photos', jsonb_array_length(sonuc -> 'photo_paths'));
end;
$$;

revoke all on function public.erasure_preview(text, uuid) from public, anon;
grant execute on function public.erasure_preview(text, uuid) to authenticated;

comment on function public.erasure_preview(text, uuid) is
  '7.3: "Verilerini kalıcı sil" penceresinin önizlemesi: ad, birlikte silinecek veliler, bağı kopacak veli sayısı, ödeme planı ve fotoğraf sayısı. Kurallar internal_erasure_check''te.';

-- ---------------------------------------------------------------------------
-- 7. Silme
-- ---------------------------------------------------------------------------

create function public.internal_erase_person(
  caller_user_id uuid,
  target_kind text,
  target_id uuid,
  confirm_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  kontrol jsonb;
  kurum uuid;
  eski_ad text;
  adlar text[];
  kimlikler uuid[];
  uyelik_id uuid;
  veli_id uuid;
  veli_sonuc jsonb;
  hesaplar integer := 0;
  silinen_veli integer := 0;
  kopan_veli integer := 0;
begin
  if confirm_name is null then
    raise exception 'Onay için kişinin adını yazın.' using errcode = '22023';
  end if;
  kontrol := public.internal_erasure_check(caller_user_id, target_kind, target_id, confirm_name);
  kurum := (kontrol ->> 'organization_id')::uuid;
  eski_ad := kontrol ->> 'name';
  adlar := array[eski_ad];
  kimlikler := array[target_id];

  if target_kind = 'student' then
    for uyelik_id in
      select public.internal_record_memberships(
        kurum,
        (select kayit.auth_user_id from public.students as kayit where kayit.id = target_id),
        'student', 'unlinked_student_id', target_id)
    loop
      kimlikler := kimlikler || uyelik_id;
      if public.internal_erase_membership(uyelik_id) then
        hesaplar := hesaplar + 1;
      end if;
    end loop;

    for veli_id in
      select bag.guardian_id from public.student_guardians as bag where bag.student_id = target_id
    loop
      if exists (
        select 1 from public.student_guardians as diger
        where diger.guardian_id = veli_id and diger.student_id <> target_id
      ) then
        kopan_veli := kopan_veli + 1;
      else
        veli_sonuc := public.internal_erase_guardian(veli_id);
        if veli_sonuc ->> 'name' is not null then
          silinen_veli := silinen_veli + 1;
          hesaplar := hesaplar + (veli_sonuc ->> 'accounts')::int;
          adlar := adlar || (veli_sonuc ->> 'name');
          kimlikler := kimlikler || veli_id
            || array(select jsonb_array_elements_text(veli_sonuc -> 'memberships')::uuid);
        end if;
      end if;
    end loop;
    delete from public.student_guardians as bag where bag.student_id = target_id;

    delete from public.mistake_entries as kayit where kayit.student_id = target_id;
    delete from public.student_followup_notes as notu where notu.student_id = target_id;
    delete from public.form_responses as basvuru where basvuru.converted_student_id = target_id;
    delete from public.notifications as bildirim
    where bildirim.organization_id = kurum
      and (bildirim.entity_id = target_id
           or position(eski_ad in coalesce(bildirim.title, '') || ' ' || coalesce(bildirim.body, '')) > 0);

    update public.payment_plans as plan
    set name = replace(plan.name, eski_ad, 'Silinmiş öğrenci')
    where plan.student_id = target_id
      and position(eski_ad in plan.name) > 0;

    update public.students as kayit
    set full_name = 'Silinmiş öğrenci',
        student_number = null,
        auth_user_id = null,
        erased_at = now()
    where kayit.id = target_id;
  elsif target_kind = 'guardian' then
    veli_sonuc := public.internal_erase_guardian(target_id);
    hesaplar := (veli_sonuc ->> 'accounts')::int;
    kimlikler := kimlikler
      || array(select jsonb_array_elements_text(veli_sonuc -> 'memberships')::uuid);
  else
    kimlikler := kimlikler
      || (select uyelik.user_id from public.organization_memberships as uyelik where uyelik.id = target_id);
    delete from public.notifications as bildirim
    where bildirim.organization_id = kurum
      and position(eski_ad in coalesce(bildirim.title, '') || ' ' || coalesce(bildirim.body, '')) > 0;
    if public.internal_erase_membership(target_id) then
      hesaplar := 1;
    end if;
  end if;

  perform public.internal_scrub_audit(kurum, kimlikler, adlar);

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    kurum,
    caller_user_id,
    'person.erased',
    case target_kind when 'member' then 'organization_membership' else target_kind end,
    target_id,
    jsonb_build_object(
      'kind', target_kind,
      'accounts_emptied', hesaplar,
      'guardians_erased', silinen_veli,
      'guardians_unlinked', kopan_veli,
      'photos', jsonb_array_length(kontrol -> 'photo_paths')
    )
  );

  return jsonb_build_object(
    'accounts_emptied', hesaplar,
    'guardians_erased', silinen_veli,
    'guardians_unlinked', kopan_veli
  );
end;
$$;

revoke all on function public.internal_erase_person(uuid, text, uuid, text) from public, anon, authenticated;
-- `erase-person` service_role ile çağırır; yerel Supabase bu yetkiyi kendiliğinden
-- veriyor, CI'daki sürüm vermiyor (C6b'deki tablo farkının aynısı).
grant execute on function public.internal_erase_person(uuid, text, uuid, text) to service_role;

comment on function public.internal_erase_person(uuid, text, uuid, text) is
  '7.3: kurum yöneticisi çıkarılmış bir kişinin kişisel verisini kalıcı siler; kayıtlar adsız kalır. Yalnız erase-person sunucu fonksiyonu çağırır (fotoğrafları önce o siler).';

-- ---------------------------------------------------------------------------
-- 8. Sunucu fonksiyonunun saatlik sınırı (20270106000000'daki tanım + erase-person)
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
