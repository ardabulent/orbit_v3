-- U5b: başvuru durumu sorgulama, öğrenciye çevirme, anket özeti
-- (2026-12-07; DECISION_LOG "Formlar: girişsiz başvuru", 4. madde).
--
--   * Aday `/basvuru` sayfasında başvuru kodu + telefonunun son 4 hanesiyle
--     durumu görür (Alındı / İnceleniyor / Kabul / Ret). Yalnız sunucu
--     fonksiyonu (`form-public`, service_role) çağırır. Son 4 hane tahminle
--     bulunmasın diye kod başına saatte 10, kaynak başına saatte 20 deneme.
--     Ad, telefon ya da yanıt dönmez: yalnız durum, formun adı, kurum, tarih.
--   * Yönetici bursluluk / ön kayıt yanıtını öğrenciye çevirir: değerleri
--     (öğrenci adı, veli adı, veli telefonu) onaylayarak; aynı telefonlu veli
--     kurumda varsa yenisi açılmaz. Öğrenci varsayılan şubeye, sınıfsız açılır;
--     hesap "Hesapları hazırla" ile. Yanıt "Kabul" olur ve öğrenciye bağlanır.
--   * Anket özeti: puan sorularında yanıt sayısı, ortalama ve 1–5 dağılımı.

alter table public.form_responses
  add column converted_student_id uuid references public.students (id) on delete set null;
create index form_responses_converted_idx on public.form_responses (converted_student_id);

-- Sorgulama denemeleri aynı tabloda: `lookup_code` dolu satırlar.
alter table public.form_submit_attempts add column lookup_code text;
create index form_submit_attempts_lookup_idx on public.form_submit_attempts (lookup_code, created_at);

-- 1 · Durum sorgulama (yalnız service_role) --------------------------------------
create function public.internal_lookup_form_response(
  response_code text,
  last4 text,
  request_source text,
  request_source_known boolean
)
returns table (status text, response_status text, form_title text, organization_name text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  kod text := upper(regexp_replace(coalesce(response_code, ''), '[\s-]', '', 'g'));
  son4 text := regexp_replace(coalesce(last4, ''), '\D', '', 'g');
  kaynak_siniri integer := case when request_source_known then 20 else 200 end;
  y public.form_responses;
begin
  if kod !~ '^[A-HJ-NP-Z2-9]{8}$' or son4 !~ '^[0-9]{4}$' or request_source !~ '^[0-9a-f]{64}$' then
    status := 'not_found'; return next; return;
  end if;
  perform pg_advisory_xact_lock(hashtext('form_submit:' || request_source));
  if (select count(*) from public.form_submit_attempts as d
      where d.source_hash = request_source and d.created_at > now() - interval '1 hour') >= kaynak_siniri
     or (select count(*) from public.form_submit_attempts as d
         where d.lookup_code = kod and d.created_at > now() - interval '1 hour') >= 10 then
    status := 'rate_limited'; return next; return;
  end if;
  insert into public.form_submit_attempts (source_hash, lookup_code) values (request_source, kod);

  select * into y from public.form_responses as r where r.code = kod and r.phone_last4 = son4;
  if y.id is null then
    status := 'not_found'; return next; return;
  end if;
  status := 'ok';
  response_status := y.status;
  created_at := y.created_at;
  select f.title, k.name into form_title, organization_name
  from public.forms as f join public.organizations as k on k.id = f.organization_id
  where f.id = y.form_id;
  return next;
end;
$$;

revoke all on function public.internal_lookup_form_response(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.internal_lookup_form_response(text, text, text, boolean) to service_role;

-- 2 · Öğrenciye çevirme (yönetici) ------------------------------------------------
create function public.convert_form_response(
  target_response_id uuid,
  student_name text,
  guardian_name text,
  guardian_phone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  y public.form_responses;
  f public.forms;
  ad text := regexp_replace(btrim(coalesce(student_name, '')), '\s+', ' ', 'g');
  veli_adi text := nullif(regexp_replace(btrim(coalesce(guardian_name, '')), '\s+', ' ', 'g'), '');
  tel text := public.phone_key(guardian_phone);
  sube uuid;
  ogrenci_id uuid;
  veli_id uuid;
begin
  select * into y from public.form_responses as r where r.id = target_response_id for update;
  if y.id is null or not public.internal_is_form_admin(y.organization_id) then
    raise exception 'Yanıt bulunamadı.' using errcode = '42501';
  end if;
  select * into f from public.forms as x where x.id = y.form_id;
  if f.template not in ('scholarship', 'pre_registration') then
    raise exception 'Yalnız bursluluk ve ön kayıt yanıtları öğrenciye çevrilir.' using errcode = 'P0001';
  end if;
  if y.converted_student_id is not null then
    raise exception 'Bu yanıt zaten öğrenciye çevrildi.' using errcode = 'P0001';
  end if;
  if char_length(ad) not between 2 and 120 then
    raise exception 'Öğrencinin adını yazın.' using errcode = 'P0001';
  end if;
  if guardian_phone is not null and btrim(guardian_phone) <> '' and (tel is null or tel !~ '^[2-5][0-9]{9}$') then
    raise exception 'Veli telefonu 10 haneli olmalı.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(veli_adi, '')) > 120 then
    raise exception 'Velinin adı en çok 120 karakter olabilir.' using errcode = 'P0001';
  end if;

  select b.id into sube from public.branches as b
  where b.organization_id = y.organization_id and b.archived_at is null
  order by b.is_default desc, b.created_at
  limit 1;

  insert into public.students (organization_id, branch_id, full_name)
  values (y.organization_id, sube, ad)
  returning id into ogrenci_id;

  if veli_adi is not null or tel is not null then
    -- Aynı telefonlu veli kurumda varsa o kullanılır (kardeş).
    if tel is not null then
      select v.id into veli_id from public.guardians as v
      where v.organization_id = y.organization_id and v.archived_at is null and public.phone_key(v.phone) = tel
      order by v.created_at
      limit 1;
    end if;
    if veli_id is null then
      insert into public.guardians (organization_id, full_name, phone)
      values (y.organization_id, coalesce(veli_adi, 'Veli'), tel)
      returning id into veli_id;
    end if;
    insert into public.student_guardians (organization_id, student_id, guardian_id)
    values (y.organization_id, ogrenci_id, veli_id);
  end if;

  update public.form_responses
  set converted_student_id = ogrenci_id, status = 'accepted', updated_at = now()
  where id = y.id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (y.organization_id, (select auth.uid()), 'form_response.converted', 'student', ogrenci_id,
          jsonb_build_object('form_id', f.id, 'response_code', y.code));
  return ogrenci_id;
end;
$$;

revoke all on function public.convert_form_response(uuid, text, text, text) from public, anon;
grant execute on function public.convert_form_response(uuid, text, text, text) to authenticated;

-- Yanıt listesi artık çevrilen öğrenciyi de gösterir (dönüş türü değişti).
drop function public.form_responses_of(uuid);
create function public.form_responses_of(target_form_id uuid)
returns table (id uuid, code text, answers jsonb, status text, created_at timestamptz, converted_student_id uuid)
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
  select y.id, y.code, y.answers, y.status, y.created_at, y.converted_student_id
  from public.form_responses as y
  where y.form_id = target_form_id
  order by y.created_at desc
  limit 2000;
end;
$$;

revoke all on function public.form_responses_of(uuid) from public, anon;
grant execute on function public.form_responses_of(uuid) to authenticated;

-- 3 · Anket özeti (yönetici) --------------------------------------------------------
create function public.form_rating_summary(target_form_id uuid)
returns table (field_id text, label text, answered bigint, average numeric, distribution integer[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  f public.forms;
begin
  select * into f from public.forms as x where x.id = target_form_id;
  if f.id is null or not public.internal_is_form_admin(f.organization_id) then
    raise exception 'Özeti yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  return query
  select alan ->> 'id',
         alan ->> 'label',
         count(y.answers ->> (alan ->> 'id')),
         round(avg((y.answers ->> (alan ->> 'id'))::numeric), 2),
         array[
           count(*) filter (where y.answers ->> (alan ->> 'id') = '1'),
           count(*) filter (where y.answers ->> (alan ->> 'id') = '2'),
           count(*) filter (where y.answers ->> (alan ->> 'id') = '3'),
           count(*) filter (where y.answers ->> (alan ->> 'id') = '4'),
           count(*) filter (where y.answers ->> (alan ->> 'id') = '5')
         ]::integer[]
  from jsonb_array_elements(f.fields) with ordinality as a(alan, sira)
  left join public.form_responses as y
    on y.form_id = f.id and y.answers ? (alan ->> 'id')
  where alan ->> 'type' = 'rating'
  group by alan, sira
  order by sira;
end;
$$;

revoke all on function public.form_rating_summary(uuid) from public, anon;
grant execute on function public.form_rating_summary(uuid) to authenticated;
