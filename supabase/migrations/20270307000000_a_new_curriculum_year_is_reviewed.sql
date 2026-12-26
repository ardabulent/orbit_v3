-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. internal_begin_function_call aynen yeniden tanımlanıyor (yalnız ai-curriculum-review satırı eklendi); gövdesindeki "delete from" 7 günden eski kapı defteri satırlarını ayıklayan mevcut satırdır. drop geçen diğer satırlar GERİ ALMA yorumudur.
-- Yeni öğretim yılı: müfredat önerileri ve konusu değişen havuz soruları
-- (PR D, 2026-12-24).
--
-- Kurum sahibinin kararları:
--   * yönetici yeni yılın programını (metin ya da PDF; PDF tarayıcıda metne
--     çevrilir) ders ders yükler; yapay zekâ kurumun bugünkü konu listesiyle
--     karşılaştırıp ÖNERİ çıkarır: programda olup listede olmayan konu
--     ("yeni"), listede olup programda olmayan konu ("yok"), kapsamı değişen
--     konu ("degisti"). Yapay zekâ kendi başına hiçbir şeyi değiştirmez;
--     yönetici her öneriyi onaylar ya da reddeder;
--   * havuz denetimi de öneridir: kalkan konunun soruları arşive, taşınan
--     konunun soruları yeni koda; kapsamı değişen konunun soruları onay
--     listesine düşer (kalsın / arşivle). "Yeniden yaz" arşivlemeyle aynı
--     işi görür: havuz o konuda azalınca yenisi zaten üretilir;
--   * ulusal liste yine yalnız göçle değişir (her yaz, ops/mufredat-guncelleme.md);
--     kod silinmez, kalkan konu retired_year + replaced_by alır;
--   * kurum soruları "Kolay / Orta / Zor" diye görünür: içeriğe
--     "kaynak": "kurum" yazılır (yapay zekânın benzer soruları basamak
--     adlarını korur).
--
-- GERİ ALMA: yalnız yapı eklenir; kurum sorularının içeriğine "kaynak" alanı
-- yazılır (zararsız, okuyan yoksa yok sayılır).
--   drop function public.resolve_pool_topic_review(uuid[], text);
--   drop function public.pool_topic_review(uuid);
--   drop function public.decide_curriculum_suggestions(uuid[], text);
--   drop function public.internal_replace_curriculum_suggestions(uuid, text, text, jsonb, text);
--   drop function public.curriculum_review_topics(uuid, text, text);
--   drop table public.curriculum_suggestions;
--   drop trigger question_pool_items_mark_institution on public.question_pool_items;
--   drop function public.question_pool_items_mark_institution();
--   alter table public.question_pool_items drop column review_requested_at;
--   ai_usage_feature_check 20270306000000'deki listeye döner;
--   internal_begin_function_call 20270306000000'deki tanıma döner
--   ('ai-curriculum-review' satırı çıkar).

-- ---------------------------------------------------------------------------
-- 1. Kurum soruları ve onay bekleyen havuz soruları
-- ---------------------------------------------------------------------------

-- Kapsamı değişti önerisi onaylanınca o konunun soruları buraya işaret alır;
-- yönetici "kalsın" deyince silinir.
alter table public.question_pool_items
  add column review_requested_at timestamptz;

create index question_pool_items_review_idx
  on public.question_pool_items (organization_id)
  where review_requested_at is not null;

-- Yöneticinin eklediği sorular ekranda Kolay/Orta/Zor yazar. İçerik havuzdan
-- öğrencinin defterine olduğu gibi kopyalandığı için işaret içerikte durur.
create function public.question_pool_items_mark_institution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.model = 'kurum' then
    new.content := new.content || jsonb_build_object('kaynak', 'kurum');
  end if;
  return new;
end;
$$;

revoke all on function public.question_pool_items_mark_institution() from public, anon, authenticated;

create trigger question_pool_items_mark_institution
  before insert on public.question_pool_items
  for each row execute function public.question_pool_items_mark_institution();

update public.question_pool_items
set content = content || jsonb_build_object('kaynak', 'kurum')
where model = 'kurum' and not (content ? 'kaynak');

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in (
    'student_insight', 'institution_insight', 'similar_questions',
    'question_topic', 'question_verify', 'question_repair', 'question_explain',
    'curriculum_review'
  ));

-- ---------------------------------------------------------------------------
-- 2. Öneriler
-- ---------------------------------------------------------------------------

create table public.curriculum_suggestions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  exam text not null check (exam in ('TYT', 'AYT', 'LGS', 'DIGER')),
  subject text not null check (char_length(subject) between 1 and 60),
  kind text not null check (kind in ('yeni', 'yok', 'degisti')),
  -- "yok" ve "degisti": ulusal kod ya da kurum konusu (biri).
  topic_code text references public.curriculum_topics (code),
  custom_topic_id uuid references public.organization_custom_topics (id),
  -- "yeni": eklenecek konunun ünitesi ve adı.
  unit text check (char_length(unit) between 1 and 80),
  topic text check (char_length(topic) between 1 and 80),
  reason text not null check (char_length(reason) between 1 and 300),
  model text not null check (char_length(model) between 1 and 80),
  status text not null default 'bekliyor'
    check (status in ('bekliyor', 'onaylandi', 'reddedildi', 'eskidi')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  check (topic_code is null or custom_topic_id is null),
  check (
    (kind = 'yeni' and unit is not null and topic is not null
       and topic_code is null and custom_topic_id is null)
    or (kind <> 'yeni' and (topic_code is not null or custom_topic_id is not null))
  )
);

create index curriculum_suggestions_pending_idx
  on public.curriculum_suggestions (organization_id, exam, subject)
  where status = 'bekliyor';
create index curriculum_suggestions_topic_code_idx on public.curriculum_suggestions (topic_code);
create index curriculum_suggestions_custom_topic_idx on public.curriculum_suggestions (custom_topic_id);
create index curriculum_suggestions_decided_by_idx on public.curriculum_suggestions (decided_by);

alter table public.curriculum_suggestions enable row level security;
revoke all on public.curriculum_suggestions from anon, authenticated;
grant select on public.curriculum_suggestions to authenticated;
grant select, insert, update on public.curriculum_suggestions to service_role;

-- Yalnız kurumun yöneticisi görür; yazma fonksiyonlarla.
create policy curriculum_suggestions_select on public.curriculum_suggestions
for select to authenticated
using (
  organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

comment on table public.curriculum_suggestions is
  'Yapay zekânın yeni yıl programından çıkardığı müfredat önerileri (yeni / yok / degisti). Yönetici onaylamadan hiçbir şey değişmez.';

-- Sunucu fonksiyonu çağıranın KENDİ yetkisiyle çağırır: yalnız yönetici, özellik
-- açıkken. Dersin bugünkü konuları (kalkanlar hariç) döner. Kurum konuları
-- modele kimlik göstermemek için kısa koda (K1, K2...) çevrilir; eşlemeyi
-- `custom_id` taşır, modele gitmez.
create function public.curriculum_review_topics(
  target_organization_id uuid,
  target_exam text,
  target_subject text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_has_membership(
           target_organization_id, null, array['admin']::public.app_role[]
         )
     or public.current_user_must_change_password() then
    raise exception 'Müfredat önerilerini yalnız kurum yöneticisi isteyebilir.'
      using errcode = '42501';
  end if;
  if not public.organization_feature_enabled(target_organization_id, 'ai_insights') then
    -- "Bulunamadı" sunucu hatası sayılmaz: ortak yardımcı (T3b-9) 404 döner.
    perform public.internal_raise_api_error('P0002', 'Yapay zekâ bu kurumda açık değil.', 404);
  end if;

  return coalesce((
    select jsonb_agg(satir order by sira, satir ->> 'unite', satir ->> 'konu')
    from (
      select jsonb_build_object('kod', konu.code, 'unite', konu.unit, 'konu', konu.topic,
                                'kapsamda', coalesce(ayar.in_scope, true)) as satir,
             konu.sort as sira
      from public.curriculum_topics as konu
      left join public.organization_curriculum_settings as ayar
        on ayar.topic_code = konu.code and ayar.organization_id = target_organization_id
      where konu.exam = target_exam
        and lower(konu.subject) = lower(target_subject)
        and konu.retired_year is null
      union all
      select jsonb_build_object('kod', 'K' || row_number() over (order by ozel.created_at, ozel.id),
                                'custom_id', ozel.id, 'unite', ozel.unit, 'konu', ozel.topic,
                                'kapsamda', true),
             1000000
      from public.organization_custom_topics as ozel
      where ozel.organization_id = target_organization_id
        and ozel.exam = target_exam
        and lower(ozel.subject) = lower(target_subject)
        and ozel.archived_at is null
    ) as liste
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.curriculum_review_topics(uuid, text, text) from public, anon;
grant execute on function public.curriculum_review_topics(uuid, text, text) to authenticated;

-- Yalnız sunucu fonksiyonu (service role): dersin bekleyen önerileri "eskidi"
-- olur, yenileri yazılır. Kodlar bugünkü listede olmalı; olmayan satır atlanır.
-- items: [{"tur": "yeni"|"yok"|"degisti", "kod": "TYT.MAT.01.01" | null,
--          "custom_id": uuid | null, "unite": text, "konu": text, "gerekce": text}]
create function public.internal_replace_curriculum_suggestions(
  target_organization_id uuid,
  target_exam text,
  target_subject text,
  items jsonb,
  model_name text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  yazilan integer;
begin
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) > 60 then
    raise exception 'Öneri listesi geçersiz.' using errcode = '22023';
  end if;

  update public.curriculum_suggestions
  set status = 'eskidi'
  where organization_id = target_organization_id
    and exam = target_exam
    and lower(subject) = lower(target_subject)
    and status = 'bekliyor';

  insert into public.curriculum_suggestions (
    organization_id, exam, subject, kind, topic_code, custom_topic_id, unit, topic, reason, model)
  select target_organization_id, target_exam, target_subject, girdi ->> 'tur',
         case when girdi ->> 'tur' <> 'yeni' then konu.code end,
         case when girdi ->> 'tur' <> 'yeni' then ozel.id end,
         case when girdi ->> 'tur' = 'yeni' then left(btrim(girdi ->> 'unite'), 80) end,
         case when girdi ->> 'tur' = 'yeni' then left(btrim(girdi ->> 'konu'), 80) end,
         left(btrim(girdi ->> 'gerekce'), 300),
         left(model_name, 80)
  from jsonb_array_elements(items) as girdi
  left join public.curriculum_topics as konu
    on konu.code = girdi ->> 'kod' and konu.exam = target_exam
   and lower(konu.subject) = lower(target_subject) and konu.retired_year is null
  left join public.organization_custom_topics as ozel
    on ozel.id::text = girdi ->> 'custom_id'
   and ozel.organization_id = target_organization_id and ozel.archived_at is null
  where girdi ->> 'tur' in ('yeni', 'yok', 'degisti')
    and char_length(btrim(coalesce(girdi ->> 'gerekce', ''))) > 0
    and (
      (girdi ->> 'tur' = 'yeni'
         and char_length(btrim(coalesce(girdi ->> 'unite', ''))) > 0
         and char_length(btrim(coalesce(girdi ->> 'konu', ''))) > 0)
      or (girdi ->> 'tur' <> 'yeni' and (konu.code is not null or ozel.id is not null))
    );
  get diagnostics yazilan = row_count;
  return yazilan;
end;
$$;

revoke all on function public.internal_replace_curriculum_suggestions(uuid, text, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.internal_replace_curriculum_suggestions(uuid, text, text, jsonb, text)
  to service_role;

-- Yöneticinin kararı. Onayda:
--   yeni    → kuruma özel konu eklenir (aynı adlı varsa yeniden eklenmez);
--   yok     → ulusal konu kapsam dışı olur; kurum konusu arşivlenir;
--   degisti → o konunun havuz soruları onay listesine düşer.
-- Hepsi aynı kurumdan, bekleyen öneriler olmalı.
create function public.decide_curriculum_suggestions(suggestion_ids uuid[], decision text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
  adet integer;
  oneri public.curriculum_suggestions%rowtype;
begin
  if decision not in ('approve', 'reject') then
    raise exception 'Karar onay ya da ret olmalı.' using errcode = '22023';
  end if;
  if coalesce(cardinality(suggestion_ids), 0) = 0 or cardinality(suggestion_ids) > 200 then
    raise exception 'Bir kayıtta 1–200 öneri seçilebilir.' using errcode = '22023';
  end if;

  select min(organization_id::text)::uuid, count(distinct organization_id)
  into kurum, adet
  from public.curriculum_suggestions
  where id = any (suggestion_ids);

  if adet is distinct from 1
     or not public.current_user_has_membership(kurum, null, array['admin']::public.app_role[])
     or public.current_user_must_change_password() then
    raise exception 'Müfredat önerilerine yalnız kurum yöneticisi karar verebilir.'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.curriculum_suggestions
    where id = any (suggestion_ids) and status <> 'bekliyor'
  ) or (select count(*) from public.curriculum_suggestions where id = any (suggestion_ids))
       <> cardinality(suggestion_ids) then
    raise exception 'Seçilen önerilerden biri artık bekleyen öneri değil. Listeyi yenileyin.'
      using errcode = '22023';
  end if;

  if decision = 'approve' then
    for oneri in
      select * from public.curriculum_suggestions where id = any (suggestion_ids) order by created_at
    loop
      if oneri.kind = 'yeni' then
        insert into public.organization_custom_topics (organization_id, exam, subject, unit, topic)
        values (kurum, oneri.exam, oneri.subject, oneri.unit, oneri.topic)
        on conflict (organization_id, exam, lower(subject), lower(unit), lower(topic))
          where archived_at is null
        do nothing;
      elsif oneri.kind = 'yok' and oneri.topic_code is not null then
        insert into public.organization_curriculum_settings (organization_id, topic_code, in_scope)
        values (kurum, oneri.topic_code, false)
        on conflict (organization_id, topic_code) do update set in_scope = false;
      elsif oneri.kind = 'yok' then
        update public.organization_custom_topics
        set archived_at = coalesce(archived_at, now())
        where id = oneri.custom_topic_id and organization_id = kurum;
      else
        update public.question_pool_items
        set review_requested_at = now()
        where organization_id = kurum
          and status <> 'archived'
          and (topic_code = oneri.topic_code or custom_topic_id = oneri.custom_topic_id);
      end if;
    end loop;
  end if;

  update public.curriculum_suggestions
  set status = case decision when 'approve' then 'onaylandi' else 'reddedildi' end,
      decided_at = now(),
      decided_by = (select auth.uid())
  where id = any (suggestion_ids);
  get diagnostics adet = row_count;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kurum, (select auth.uid()), 'curriculum.suggestions_decided', 'organization', kurum,
          jsonb_build_object('decision', decision, 'count', adet));

  return adet;
end;
$$;

revoke all on function public.decide_curriculum_suggestions(uuid[], text) from public, anon;
grant execute on function public.decide_curriculum_suggestions(uuid[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Konusu değişen havuz soruları
-- ---------------------------------------------------------------------------

-- Sebep:
--   tasindi → ulusal konu kalktı, yerine gelen var (öneri: yeni koda taşı);
--   kalkti  → ulusal konu yerine gelen olmadan kalktı ya da kurum konusu
--             arşivlendi (öneri: arşivle);
--   degisti → kapsamı değişti önerisi onaylandı (kalsın ya da arşivle).
-- Arşivlenmiş sorular listelenmez. Yalnız yönetici.
create function public.pool_topic_review(target_organization_id uuid)
returns table (
  item_id uuid,
  content jsonb,
  status text,
  reason text,
  topic_label text,
  target_code text,
  target_label text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.current_user_has_membership(
           target_organization_id, null, array['admin']::public.app_role[]
         )
     or public.current_user_must_change_password() then
    raise exception 'Bu listeyi yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;

  return query
  with recursive zincir as (
    -- Kalkan her ulusal konunun en son yerine geçeni (zincir en çok 10 halka).
    select konu.code as kok, konu.replaced_by as hedef, 1 as halka
    from public.curriculum_topics as konu
    where konu.retired_year is not null and konu.replaced_by is not null
    union all
    select zincir.kok, sonraki.replaced_by, zincir.halka + 1
    from zincir
    join public.curriculum_topics as sonraki on sonraki.code = zincir.hedef
    where sonraki.retired_year is not null and sonraki.replaced_by is not null
      and zincir.halka < 10
  ),
  son_hedef as (
    select distinct on (zincir.kok) zincir.kok, zincir.hedef
    from zincir
    order by zincir.kok, zincir.halka desc
  )
  select soru.id, soru.content, soru.status,
         case
           when ulusal.retired_year is not null and hedef_konu.code is not null
                and hedef_konu.retired_year is null then 'tasindi'
           when ulusal.retired_year is not null or ozel.archived_at is not null then 'kalkti'
           else 'degisti'
         end,
         coalesce(ulusal.subject || ' · ' || ulusal.topic, ozel.subject || ' · ' || ozel.topic),
         case when hedef_konu.retired_year is null then hedef_konu.code end,
         case when hedef_konu.retired_year is null
              then hedef_konu.subject || ' · ' || hedef_konu.topic end
  from public.question_pool_items as soru
  left join public.curriculum_topics as ulusal on ulusal.code = soru.topic_code
  left join public.organization_custom_topics as ozel on ozel.id = soru.custom_topic_id
  left join son_hedef on son_hedef.kok = soru.topic_code
  left join public.curriculum_topics as hedef_konu on hedef_konu.code = son_hedef.hedef
  where soru.organization_id = target_organization_id
    and soru.status <> 'archived'
    and (ulusal.retired_year is not null
         or ozel.archived_at is not null
         or soru.review_requested_at is not null)
  order by 4 desc, soru.created_at
  limit 500;
end;
$$;

revoke all on function public.pool_topic_review(uuid) from public, anon;
grant execute on function public.pool_topic_review(uuid) to authenticated;

-- Yöneticinin kararı: move (yalnız "tasindi"), keep (yalnız "degisti"),
-- archive (hepsi). Hepsi aynı kurumdan olmalı.
create function public.resolve_pool_topic_review(item_ids uuid[], action text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
  adet integer;
  liste record;
begin
  if action not in ('move', 'keep', 'archive') then
    raise exception 'Seçenek taşı, kalsın ya da arşivle olmalı.' using errcode = '22023';
  end if;
  if coalesce(cardinality(item_ids), 0) = 0 or cardinality(item_ids) > 200 then
    raise exception 'Bir kayıtta 1–200 soru seçilebilir.' using errcode = '22023';
  end if;

  select min(organization_id::text)::uuid, count(distinct organization_id)
  into kurum, adet
  from public.question_pool_items
  where id = any (item_ids);

  if adet is distinct from 1
     or not public.current_user_has_membership(kurum, null, array['admin']::public.app_role[])
     or public.current_user_must_change_password() then
    raise exception 'Havuz sorularına yalnız kurum yöneticisi karar verebilir.'
      using errcode = '42501';
  end if;

  -- Seçilenlerin hepsi listede olmalı ve seçenek sebebe uymalı.
  if (select count(*) from public.pool_topic_review(kurum) as satir
      where satir.item_id = any (item_ids)
        and (action = 'archive'
             or (action = 'move' and satir.reason = 'tasindi')
             or (action = 'keep' and satir.reason = 'degisti')))
     <> cardinality(item_ids) then
    raise exception 'Bu seçenek seçilen sorulardan birine uymuyor. Listeyi yenileyin.'
      using errcode = '22023';
  end if;

  if action = 'archive' then
    update public.question_pool_items
    set status = 'archived', review_requested_at = null
    where id = any (item_ids);
  elsif action = 'keep' then
    update public.question_pool_items
    set review_requested_at = null
    where id = any (item_ids);
  else
    for liste in
      select satir.item_id, satir.target_code
      from public.pool_topic_review(kurum) as satir
      where satir.item_id = any (item_ids)
    loop
      update public.question_pool_items
      set topic_code = liste.target_code, review_requested_at = null
      where id = liste.item_id;
    end loop;
  end if;
  adet := cardinality(item_ids);

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kurum, (select auth.uid()), 'question_pool.topic_reviewed', 'organization', kurum,
          jsonb_build_object('action', action, 'count', adet));

  return adet;
end;
$$;

revoke all on function public.resolve_pool_topic_review(uuid[], text) from public, anon;
grant execute on function public.resolve_pool_topic_review(uuid[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Saatlik sınır: ai-curriculum-review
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
    -- PR D (2026-12-24): yeni yıl programından müfredat önerisi; yalnız
    -- yönetici, ders ders. Program metni uzun olduğu için sınır düşük.
    when 'ai-curriculum-review' then 10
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
