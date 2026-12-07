-- U5a: formlar — bursluluk, ön kayıt, anket (2026-12-07; DECISION_LOG
-- "Formlar: girişsiz başvuru").
--
-- ALLOW-DESTRUCTIVE: göç kayıt silmez. `delete from` ifadeleri, bugünkü
-- tanımıyla yeniden yazılan gece saklama temizliğindedir
-- (internal_purge_expired_records); eklenen tek kural form yanıtlarının
-- 1 yıl, gönderim denemelerinin 1 gün sonra silinmesidir (kurum sahibi).
--
-- Yönetici şablondan (bursluluk, ön kayıt, anket) form hazırlar, alanları
-- düzenler, açar. Aday/veli girişsiz, tahmin edilemez bağlantıdan
-- (`/form?k=<anahtar>`) doldurur: robot doğrulaması ve hız sınırı sunucu
-- fonksiyonunda (`form-public`), alan doğrulaması burada. KVKK onayı
-- olmadan yanıt yazılmaz. Gönderince başvuru kodu verilir (durum sorgulama
-- U5b). Yanıtlar 1 yıl sonra gece temizliğinde silinir.
--
-- Oturumsuz çağrılabilen veritabanı fonksiyonu yok (function_grants testi):
-- açık form okuma ve gönderim yalnız service_role ile, `form-public` üzerinden.

create table public.forms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  template text not null check (template in ('scholarship', 'pre_registration', 'survey', 'blank')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (char_length(description) <= 1000),
  fields jsonb not null default '[]'::jsonb,
  public_key text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  created_by_membership_id uuid references public.organization_memberships (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index forms_organization_idx on public.forms (organization_id, archived_at);
create index forms_created_by_idx on public.forms (created_by_membership_id);

create table public.form_responses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  form_id uuid not null references public.forms (id) on delete cascade,
  code text not null unique,
  phone_last4 text check (phone_last4 ~ '^[0-9]{4}$'),
  answers jsonb not null,
  status text not null default 'received' check (status in ('received', 'reviewing', 'accepted', 'rejected')),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index form_responses_form_idx on public.form_responses (form_id, created_at desc);
create index form_responses_organization_idx on public.form_responses (organization_id);
create index form_responses_created_idx on public.form_responses (created_at);

-- Gönderim denemeleri (hız sınırı): kaynak özeti + form; bir gün saklanır.
create table public.form_submit_attempts (
  id bigint generated always as identity primary key,
  source_hash text not null,
  form_id uuid,
  created_at timestamptz not null default now()
);

create index form_submit_attempts_source_idx on public.form_submit_attempts (source_hash, created_at);
create index form_submit_attempts_created_idx on public.form_submit_attempts (created_at);

alter table public.forms enable row level security;
alter table public.form_responses enable row level security;
alter table public.form_submit_attempts enable row level security;
revoke all on table public.forms, public.form_responses, public.form_submit_attempts from public, anon, authenticated;

-- 1 · Alan tanımı doğrulama -------------------------------------------------------
-- fields: [{id, label, type, required, options?}] — en çok 30 alan.
create function public.internal_form_fields_problem(f jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  alan jsonb;
  kimlikler text[] := '{}';
begin
  if jsonb_typeof(f) <> 'array' then return 'Alanlar okunamadı.'; end if;
  if jsonb_array_length(f) = 0 then return 'Formda en az bir alan olmalı.'; end if;
  if jsonb_array_length(f) > 30 then return 'Bir formda en çok 30 alan olabilir.'; end if;
  for alan in select * from jsonb_array_elements(f) loop
    if coalesce(alan ->> 'id', '') !~ '^[a-z0-9_]{1,40}$' then return 'Alan kimliği geçersiz.'; end if;
    if (alan ->> 'id') = any(kimlikler) then return 'Alan kimlikleri tekrar etmemeli.'; end if;
    kimlikler := kimlikler || (alan ->> 'id');
    if char_length(btrim(coalesce(alan ->> 'label', ''))) not between 1 and 120 then
      return 'Her alanın 1-120 karakterlik bir adı olmalı.';
    end if;
    if coalesce(alan ->> 'type', '') not in ('short_text', 'long_text', 'phone', 'email', 'choice', 'rating', 'date') then
      return 'Alan türü geçersiz.';
    end if;
    if (alan ->> 'type') = 'choice' then
      if jsonb_typeof(alan -> 'options') <> 'array'
         or jsonb_array_length(alan -> 'options') not between 2 and 20
         or exists (select 1 from jsonb_array_elements_text(alan -> 'options') as o where char_length(btrim(o)) not between 1 and 80) then
        return 'Seçim alanında 2-20 seçenek olmalı (her biri en çok 80 karakter).';
      end if;
    end if;
  end loop;
  return null;
end;
$$;

revoke all on function public.internal_form_fields_problem(jsonb) from public, anon, authenticated;

-- 2 · Yönetici: liste, kaydet, durum ------------------------------------------------
create function public.internal_is_form_admin(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_has_membership(target_organization_id, null, array['admin']::public.app_role[])
     and not public.current_user_must_change_password();
$$;

revoke all on function public.internal_is_form_admin(uuid) from public, anon, authenticated;

create function public.forms_of(target_organization_id uuid)
returns table (
  id uuid, template text, title text, description text, fields jsonb, public_key text,
  status text, created_at timestamptz, response_count bigint, last_response_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.internal_is_form_admin(target_organization_id) then
    raise exception 'Formları yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  return query
  select f.id, f.template, f.title, f.description, f.fields, f.public_key, f.status, f.created_at,
         (select count(*) from public.form_responses as y where y.form_id = f.id),
         (select max(y.created_at) from public.form_responses as y where y.form_id = f.id)
  from public.forms as f
  where f.organization_id = target_organization_id and f.archived_at is null
  order by f.created_at desc;
end;
$$;

revoke all on function public.forms_of(uuid) from public, anon;
grant execute on function public.forms_of(uuid) to authenticated;

create function public.save_form(
  target_organization_id uuid,
  target_form_id uuid,
  form_template text,
  form_title text,
  form_description text,
  form_fields jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sorun text;
  ad text := regexp_replace(btrim(coalesce(form_title, '')), '\s+', ' ', 'g');
  aciklama text := nullif(btrim(coalesce(form_description, '')), '');
  kimlik uuid;
  uyelik uuid;
begin
  if not public.internal_is_form_admin(target_organization_id) then
    raise exception 'Formu yalnız kurum yöneticisi düzenleyebilir.' using errcode = '42501';
  end if;
  if char_length(ad) not between 1 and 120 then
    raise exception 'Forma bir ad verin (en çok 120 karakter).' using errcode = 'P0001';
  end if;
  if char_length(coalesce(aciklama, '')) > 1000 then
    raise exception 'Açıklama en çok 1000 karakter olabilir.' using errcode = 'P0001';
  end if;
  sorun := public.internal_form_fields_problem(form_fields);
  if sorun is not null then
    raise exception '%', sorun using errcode = 'P0001';
  end if;

  if target_form_id is null then
    if coalesce(form_template, '') not in ('scholarship', 'pre_registration', 'survey', 'blank') then
      raise exception 'Şablon geçersiz.' using errcode = 'P0001';
    end if;
    if (select count(*) from public.forms as f
        where f.organization_id = target_organization_id and f.archived_at is null) >= 50 then
      raise exception 'Kurumda en çok 50 form olabilir; eskileri kaldırın.' using errcode = 'P0001';
    end if;
    select u.id into uyelik from public.organization_memberships as u
    where u.user_id = (select auth.uid()) and u.organization_id = target_organization_id and u.status = 'active'
    limit 1;
    insert into public.forms (organization_id, template, title, description, fields, created_by_membership_id)
    values (target_organization_id, form_template, ad, aciklama, form_fields, uyelik)
    returning id into kimlik;
  else
    update public.forms as f
    set title = ad, description = aciklama, fields = form_fields, updated_at = now()
    where f.id = target_form_id and f.organization_id = target_organization_id and f.archived_at is null
    returning f.id into kimlik;
    if kimlik is null then
      raise exception 'Form bulunamadı.' using errcode = 'P0001';
    end if;
  end if;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, (select auth.uid()),
          case when target_form_id is null then 'form.created' else 'form.updated' end,
          'form', kimlik, jsonb_build_object('title', ad));
  return kimlik;
end;
$$;

revoke all on function public.save_form(uuid, uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.save_form(uuid, uuid, text, text, text, jsonb) to authenticated;

-- Durum: draft → open → closed (yeniden açılabilir); 'archived' kaldırır.
create function public.set_form_status(target_form_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.forms;
begin
  select * into f from public.forms as x where x.id = target_form_id and x.archived_at is null;
  if f.id is null or not public.internal_is_form_admin(f.organization_id) then
    raise exception 'Form bulunamadı.' using errcode = '42501';
  end if;
  if new_status not in ('open', 'closed', 'archived') then
    raise exception 'Durum geçersiz.' using errcode = 'P0001';
  end if;
  if new_status = 'open' and f.status <> 'open' and (
    select count(*) from public.forms as x
    where x.organization_id = f.organization_id and x.status = 'open' and x.archived_at is null
  ) >= 20 then
    raise exception 'Aynı anda en çok 20 form açık olabilir.' using errcode = 'P0001';
  end if;
  if new_status = 'archived' then
    update public.forms set archived_at = now(), status = 'closed', updated_at = now() where id = f.id;
  else
    update public.forms set status = new_status, updated_at = now() where id = f.id;
  end if;
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (f.organization_id, (select auth.uid()), 'form.status_changed', 'form', f.id,
          jsonb_build_object('status', new_status));
end;
$$;

revoke all on function public.set_form_status(uuid, text) from public, anon;
grant execute on function public.set_form_status(uuid, text) to authenticated;

-- Yanıtlar (yönetici) ve durum değişikliği.
create function public.form_responses_of(target_form_id uuid)
returns table (id uuid, code text, answers jsonb, status text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kurum uuid;
begin
  select f.organization_id into kurum from public.forms as f where f.id = target_form_id;
  if kurum is null or not public.internal_is_form_admin(kurum) then
    raise exception 'Yanıtları yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  return query
  select y.id, y.code, y.answers, y.status, y.created_at
  from public.form_responses as y
  where y.form_id = target_form_id
  order by y.created_at desc
  limit 2000;
end;
$$;

revoke all on function public.form_responses_of(uuid) from public, anon;
grant execute on function public.form_responses_of(uuid) to authenticated;

create function public.set_form_response_status(target_response_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  y public.form_responses;
begin
  select * into y from public.form_responses as x where x.id = target_response_id;
  if y.id is null or not public.internal_is_form_admin(y.organization_id) then
    raise exception 'Yanıt bulunamadı.' using errcode = '42501';
  end if;
  if new_status not in ('received', 'reviewing', 'accepted', 'rejected') then
    raise exception 'Durum geçersiz.' using errcode = 'P0001';
  end if;
  update public.form_responses set status = new_status, updated_at = now() where id = y.id;
end;
$$;

revoke all on function public.set_form_response_status(uuid, text) from public, anon;
grant execute on function public.set_form_response_status(uuid, text) to authenticated;

-- 3 · Açık form: yalnız `form-public` (service_role) ---------------------------------
create function public.internal_public_form(form_key text)
returns table (title text, description text, fields jsonb, organization_name text, template text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.title, f.description, f.fields, k.name, f.template
  from public.forms as f
  join public.organizations as k on k.id = f.organization_id and k.archived_at is null
  where f.public_key = form_key and f.status = 'open' and f.archived_at is null;
$$;

revoke all on function public.internal_public_form(text) from public, anon, authenticated;
grant execute on function public.internal_public_form(text) to service_role;

-- Başvuru kodu: karışan harfler (O/0, I/1) yok, 8 karakter.
create function public.internal_new_response_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  harfler constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  kod text;
begin
  loop
    kod := '';
    for i in 1..8 loop
      kod := kod || substr(harfler, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.form_responses as y where y.code = kod);
  end loop;
  return kod;
end;
$$;

revoke all on function public.internal_new_response_code() from public, anon, authenticated;

-- Gönderim: kural, hız sınırı ve yazma tek işlemde.
-- Döner: status = ok | not_found | rate_limited | invalid (message) | consent_required
create function public.internal_submit_form(
  form_key text,
  form_answers jsonb,
  consent boolean,
  request_source text,
  request_source_known boolean
)
returns table (status text, code text, message text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.forms;
  alan jsonb;
  deger jsonb;
  metin text;
  temiz jsonb := '{}'::jsonb;
  telefon_son4 text;
  kaynak_siniri integer := case when request_source_known then 20 else 200 end;
begin
  select * into f from public.forms as x
  where x.public_key = form_key and x.status = 'open' and x.archived_at is null
    and exists (select 1 from public.organizations as k where k.id = x.organization_id and k.archived_at is null);
  if f.id is null then
    status := 'not_found'; return next; return;
  end if;
  if request_source !~ '^[0-9a-f]{64}$' then
    status := 'invalid'; message := 'İstek okunamadı.'; return next; return;
  end if;

  perform pg_advisory_xact_lock(hashtext('form_submit:' || request_source));
  if (select count(*) from public.form_submit_attempts as d
      where d.source_hash = request_source and d.created_at > now() - interval '1 hour') >= kaynak_siniri
     or (select count(*) from public.form_responses as y
         where y.form_id = f.id and y.created_at > now() - interval '1 day') >= 500 then
    status := 'rate_limited'; return next; return;
  end if;
  insert into public.form_submit_attempts (source_hash, form_id) values (request_source, f.id);

  if consent is not true then
    status := 'consent_required'; return next; return;
  end if;
  if jsonb_typeof(form_answers) <> 'object' then
    status := 'invalid'; message := 'Yanıtlar okunamadı.'; return next; return;
  end if;

  for alan in select * from jsonb_array_elements(f.fields) loop
    deger := form_answers -> (alan ->> 'id');
    metin := btrim(coalesce(deger #>> '{}', ''));
    if metin = '' then
      if coalesce((alan ->> 'required')::boolean, false) then
        status := 'invalid'; message := '"' || (alan ->> 'label') || '" boş bırakılamaz.'; return next; return;
      end if;
      continue;
    end if;
    case alan ->> 'type'
      when 'short_text' then
        if char_length(metin) > 200 then status := 'invalid'; message := '"' || (alan ->> 'label') || '" en çok 200 karakter olabilir.'; return next; return; end if;
      when 'long_text' then
        if char_length(metin) > 2000 then status := 'invalid'; message := '"' || (alan ->> 'label') || '" en çok 2000 karakter olabilir.'; return next; return; end if;
      when 'phone' then
        metin := public.phone_key(metin);
        if metin is null or metin !~ '^[2-5][0-9]{9}$' then status := 'invalid'; message := '"' || (alan ->> 'label') || '" 10 haneli bir telefon olmalı.'; return next; return; end if;
        telefon_son4 := coalesce(telefon_son4, right(metin, 4));
      when 'email' then
        if char_length(metin) > 200 or metin !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then status := 'invalid'; message := '"' || (alan ->> 'label') || '" geçerli bir e-posta olmalı.'; return next; return; end if;
      when 'choice' then
        if not exists (select 1 from jsonb_array_elements_text(alan -> 'options') as o where o = metin) then status := 'invalid'; message := '"' || (alan ->> 'label') || '" için listeden seçin.'; return next; return; end if;
      when 'rating' then
        if metin !~ '^[1-5]$' then status := 'invalid'; message := '"' || (alan ->> 'label') || '" 1 ile 5 arasında olmalı.'; return next; return; end if;
      when 'date' then
        if metin !~ '^\d{4}-\d{2}-\d{2}$' or to_date(metin, 'YYYY-MM-DD')::text <> metin then status := 'invalid'; message := '"' || (alan ->> 'label') || '" geçerli bir tarih olmalı.'; return next; return; end if;
      else null;
    end case;
    temiz := temiz || jsonb_build_object(alan ->> 'id', metin);
  end loop;

  code := public.internal_new_response_code();
  insert into public.form_responses (organization_id, form_id, code, phone_last4, answers, consent_at)
  values (f.organization_id, f.id, code, telefon_son4, temiz, now());
  status := 'ok';
  return next;
end;
$$;

revoke all on function public.internal_submit_form(text, jsonb, boolean, text, boolean) from public, anon, authenticated;
grant execute on function public.internal_submit_form(text, jsonb, boolean, text, boolean) to service_role;

-- 4 · Gece saklama temizliği (bugünkü tanım + form yanıtları 1 yıl) -------------------

CREATE OR REPLACE FUNCTION public.internal_purge_expired_records()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  form_yanit integer;
  form_deneme integer;
  sinir constant timestamptz := now() - interval '30 days';
  mesaj bigint;
  bildirim bigint;
  sohbet bigint;
  soru bigint;
  hata bigint;
  posta bigint;
  defter bigint;
  kaynak bigint;
  ilk_giris bigint;
  ozet jsonb;
begin
  delete from public.messages where created_at < sinir;
  get diagnostics mesaj = row_count;

  -- Metin taşıyan bildirimler: mesaj, soru, cevap.
  delete from public.notifications
  where kind in ('message', 'question', 'answer') and created_at < sinir;
  get diagnostics bildirim = row_count;

  -- Son mesajı 30 günden eski (yani hiç mesajı kalmamış) sohbet; hiç mesaj
  -- yazılmamışsa açılış günü sayılır.
  delete from public.conversations as konusma
  where coalesce(konusma.last_message_at, konusma.created_at) < sinir
    and not exists (
      select 1 from public.messages as kalan where kalan.conversation_id = konusma.id
    );
  get diagnostics sohbet = row_count;

  -- U6: soru ve cevabı 30 gün (cevaplanmış ya da cevapsız).
  delete from public.faq_questions where created_at < sinir;
  get diagnostics soru = row_count;

  delete from public.client_error_reports where created_at < sinir;
  get diagnostics hata = row_count;

  delete from public.email_deliveries where created_at < sinir;
  get diagnostics posta = row_count;

  -- Kapı defteri 30 değil 7 gün: tekrar koruması ve hız sınırı bundan eskiye
  -- hiç bakmıyor (`internal_begin_function_call`).
  delete from public.internal_function_calls
  where created_at < now() - interval '7 days';
  get diagnostics defter = row_count;

  -- Şifre sıfırlama kaynak özetleri bir gün (sınır yalnız son saate bakar).
  delete from public.password_reset_sources
  where created_at < now() - interval '1 day';
  get diagnostics kaynak = row_count;

  -- G1a: ilk giriş denemeleri bir gün (sınır yalnız son saate bakar).
  delete from public.first_login_attempts
  where created_at < now() - interval '1 day';
  get diagnostics ilk_giris = row_count;

  -- U5a: form yanıtları 1 yıl (kurum sahibi, KVKK); gönderim denemeleri
  -- bir gün (sınır yalnız son saate bakar).
  delete from public.form_responses
  where created_at < now() - interval '1 year';
  get diagnostics form_yanit = row_count;
  delete from public.form_submit_attempts
  where created_at < now() - interval '1 day';
  get diagnostics form_deneme = row_count;

  ozet := jsonb_build_object(
    'messages', mesaj,
    'message_notifications', bildirim,
    'conversations', sohbet,
    'faq_questions', soru,
    'client_error_reports', hata,
    'email_deliveries', posta,
    'function_calls', defter,
    'password_reset_sources', kaynak,
    'first_login_attempts', ilk_giris,
    'form_responses', form_yanit,
    'form_submit_attempts', form_deneme
  );

  -- Bir şey silindiyse ne kadar silindiği kalıcı olarak yazılır (yalnız
  -- sayılar; içerik değil). Hiçbir şey silinmeyen gece satır yazmaz.
  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak + ilk_giris + form_yanit + form_deneme > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$function$;
