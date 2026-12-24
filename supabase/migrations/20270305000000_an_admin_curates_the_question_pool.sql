-- Yöneticinin Soru Havuzu sekmesi (2026-12-24).
--
-- Kurum sahibi: "yöneticinin soru havuzunu görebilmesini istiyorum ek bir
-- sekme yaparız. İsterlerse toplu soru ekleme ve soru onaylama yapabilirler.
-- Ayrıca öğrencilerin hatalı işaretlediği sorular da buraya gelir."
-- Kararlar: toplu ekleme Excel şablonuyla; yönetici onayı yeter (yapay zekâ
-- kontrolü yok), onaylanan soru öğrencilere dağıtılır.
--
-- Kurumun eklediği soru havuza "onay bekliyor" girer (verify_status =
-- 'pending': seçim yalnız 'passed' soruları dağıtır). Yönetici onaylayınca
-- 'passed' olur. Soru hiçbir zaman silinmez; arşivlenir.
--
-- GERİ ALMA: sırayla
--   drop function public.manage_pool_questions(uuid[], text);
--   drop function public.import_pool_questions(uuid, jsonb, boolean);
--   drop function public.internal_resolve_pool_topic(uuid, text);
--   alter table public.question_pool_items drop column created_by;
--   Tablo yorumu 20270303000000'deki metne döner. Kurumun eklediği sorular
--   (model = 'kurum') havuzda kalır; istenirse
--   status = 'archived' yapılır.

-- ---------------------------------------------------------------------------
-- 1. Soruyu kim ekledi
-- ---------------------------------------------------------------------------

alter table public.question_pool_items
  add column created_by uuid references auth.users (id) on delete set null;

create index question_pool_items_created_by_idx
  on public.question_pool_items (created_by) where created_by is not null;

comment on column public.question_pool_items.created_by is
  'Soruyu Excel ile ekleyen yönetici (model = ''kurum''); yapay zekânın yazdığı sorularda boş.';

-- ---------------------------------------------------------------------------
-- 2. Konu çözümleme: kod ya da kurum listesinde tek eşleşen konu adı
-- ---------------------------------------------------------------------------

create or replace function public.internal_resolve_pool_topic(target_organization_id uuid, value text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select liste.key
     from public.organization_curriculum(target_organization_id) as liste
     where liste.retired_year is null
       and upper(btrim(value)) = upper(liste.key)
     limit 1),
    (select min(liste.key)
     from public.organization_curriculum(target_organization_id) as liste
     where liste.in_scope and liste.retired_year is null
       and lower(btrim(liste.topic)) = lower(btrim(value))
     having count(*) = 1)
  )
$$;

revoke all on function public.internal_resolve_pool_topic(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Toplu ekleme (Excel'den çözülmüş satırlar)
-- ---------------------------------------------------------------------------

-- Satır biçimi: {"satir": 2, "konu": "...", "seviye": "kolay|orta|zor",
-- "soru": "...", "secenekler": ["","","","",""], "dogru": "A".."E",
-- "cozum": "..."}. dry_run = true yalnız denetler (önizleme), yazmaz.
-- Dönüş: {"eklenebilir": n, "hatalar": [{"satir": 2, "neden": "..."}],
-- "eklenen": n}. Hata varsa hiçbir satır yazılmaz.
create or replace function public.import_pool_questions(
  target_organization_id uuid,
  question_rows jsonb,
  dry_run boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  satir jsonb;
  no integer;
  konu text;
  seviye text;
  soru text;
  secenekler jsonb;
  dogru text;
  cozum text;
  hatalar jsonb := '[]'::jsonb;
  hazir jsonb := '[]'::jsonb;
  ozetler text[] := '{}';
  ozet text;
  eklenen integer := 0;
begin
  if (select auth.uid()) is null
     or public.current_user_must_change_password()
     or not (target_organization_id = any (public.current_user_admin_org_ids())) then
    raise exception 'Soru havuzuna yalnız yönetici soru ekler.' using errcode = '42501';
  end if;
  if not public.organization_feature_enabled(target_organization_id, 'ai_insights') then
    raise exception 'Yapay zekâ kurumda açık değil.' using errcode = '42501';
  end if;
  if jsonb_typeof(question_rows) <> 'array' then
    raise exception 'Satırlar liste olmalı.' using errcode = '22023';
  end if;
  if jsonb_array_length(question_rows) = 0 or jsonb_array_length(question_rows) > 200 then
    raise exception 'Bir seferde 1 ile 200 arasında soru eklenir.' using errcode = '22023';
  end if;

  for satir in select value from jsonb_array_elements(question_rows) loop
    no := coalesce((satir ->> 'satir')::integer, 0);
    konu := public.internal_resolve_pool_topic(target_organization_id, coalesce(satir ->> 'konu', ''));
    seviye := lower(btrim(coalesce(satir ->> 'seviye', '')));
    soru := btrim(coalesce(satir ->> 'soru', ''));
    secenekler := coalesce(satir -> 'secenekler', '[]'::jsonb);
    dogru := upper(btrim(coalesce(satir ->> 'dogru', '')));
    cozum := btrim(coalesce(satir ->> 'cozum', ''));

    if konu is null then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden',
        'Konu kurum listesinde bulunamadı ya da birden çok konuyla eşleşiyor; Konular sayfasındaki kodu yazın.');
    elsif seviye not in ('', 'kolay', 'orta', 'zor') then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Seviye Kolay, Orta ya da Zor olmalı.');
    elsif char_length(soru) not between 5 and 2000 then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Soru metni 5–2000 karakter olmalı.');
    elsif jsonb_typeof(secenekler) <> 'array' or jsonb_array_length(secenekler) <> 5
          or exists (select 1 from jsonb_array_elements_text(secenekler) as s
                     where char_length(btrim(s)) not between 1 and 300) then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'A–E beş seçeneğin hepsi dolu olmalı (en çok 300 karakter).');
    elsif (select count(distinct lower(btrim(s))) from jsonb_array_elements_text(secenekler) as s) <> 5 then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Seçenekler birbirinden farklı olmalı.');
    elsif dogru not in ('A', 'B', 'C', 'D', 'E') then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Doğru cevap A, B, C, D ya da E olmalı.');
    elsif char_length(cozum) > 2000 then
      hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Çözüm en çok 2000 karakter olmalı.');
    else
      ozet := encode(extensions.digest(soru, 'sha256'), 'hex');
      if ozet = any (ozetler) then
        hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Aynı soru dosyada iki kez var.');
      elsif exists (select 1 from public.question_pool_items as oge
                    where oge.organization_id = target_organization_id and oge.question_hash = ozet) then
        hatalar := hatalar || jsonb_build_object('satir', no, 'neden', 'Bu soru havuzda zaten var.');
      else
        ozetler := ozetler || ozet;
        hazir := hazir || jsonb_build_object(
          'konu', konu,
          'basamak', case seviye when 'kolay' then 'ikiz' when 'zor' then 'zor' else 'baglam' end,
          'soru', soru,
          'secenekler', (select jsonb_agg(btrim(s)) from jsonb_array_elements_text(secenekler) as s),
          'dogru', dogru,
          'cozum', cozum);
      end if;
    end if;
  end loop;

  if not dry_run and jsonb_array_length(hatalar) = 0 then
    insert into public.question_pool_items (
      organization_id, topic_code, custom_topic_id, step, content, model, verify_status, created_by)
    select target_organization_id,
           case when h ->> 'konu' like 'K:%' then null else h ->> 'konu' end,
           case when h ->> 'konu' like 'K:%' then substr(h ->> 'konu', 3)::uuid end,
           h ->> 'basamak',
           jsonb_build_object('basamak', h ->> 'basamak', 'soru', h ->> 'soru',
                              'secenekler', h -> 'secenekler', 'dogru', h ->> 'dogru',
                              'cozum', h ->> 'cozum'),
           'kurum', 'pending', (select auth.uid())
    from jsonb_array_elements(hazir) as h;
    get diagnostics eklenen = row_count;

    insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (target_organization_id, (select auth.uid()), 'question_pool.imported',
            'organization', target_organization_id, jsonb_build_object('count', eklenen));
  end if;

  return jsonb_build_object(
    'eklenebilir', jsonb_array_length(hazir),
    'hatalar', hatalar,
    'eklenen', eklenen);
end;
$$;

comment on function public.import_pool_questions(uuid, jsonb, boolean) is
  'Yöneticinin Excel''den eklediği sorular. dry_run önizleme; hata varsa hiçbiri yazılmaz. Sorular onay bekler (pending).';

revoke all on function public.import_pool_questions(uuid, jsonb, boolean) from public, anon;
grant execute on function public.import_pool_questions(uuid, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Yöneticinin kararları: onayla, arşivle, yayına al
-- ---------------------------------------------------------------------------

create or replace function public.manage_pool_questions(item_ids uuid[], decision text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  kurum uuid;
  degisen integer;
begin
  if (select auth.uid()) is null or public.current_user_must_change_password() then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if decision not in ('approve', 'archive', 'restore') then
    raise exception 'Karar approve, archive ya da restore olmalı.' using errcode = '22023';
  end if;
  if coalesce(array_length(item_ids, 1), 0) = 0 or array_length(item_ids, 1) > 200 then
    raise exception 'Bir seferde 1 ile 200 arasında soru seçilir.' using errcode = '22023';
  end if;

  -- Hepsi tek kurumdan ve kişi o kurumun yöneticisi olmalı.
  select min(oge.organization_id::text)::uuid into kurum
  from public.question_pool_items as oge
  where oge.id = any (item_ids)
  having count(distinct oge.organization_id) = 1 and count(*) = cardinality(item_ids);

  if kurum is null
     or not (kurum = any (public.current_user_admin_org_ids()))
     or not public.organization_feature_enabled(kurum, 'ai_insights') then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  if decision = 'approve' then
    -- Onay: dağıtıma girer. Çapraz çözümü tutmamış yapay zekâ sorusu da
    -- yönetici "doğru" derse onaylanabilir.
    update public.question_pool_items
    set verify_status = 'passed', status = 'active'
    where id = any (item_ids) and verify_status <> 'passed';
  elsif decision = 'archive' then
    update public.question_pool_items
    set status = 'archived'
    where id = any (item_ids) and status <> 'archived';
  else
    update public.question_pool_items
    set status = 'active'
    where id = any (item_ids) and status <> 'active';
  end if;
  get diagnostics degisen = row_count;

  -- Arşivlenen ya da yayına alınan sorunun açık bildirimleri incelendi sayılır.
  update public.question_pool_feedback
  set report_resolved_at = now()
  where item_id = any (item_ids)
    and reported_at is not null
    and report_resolved_at is null;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (kurum, (select auth.uid()), 'question_pool.managed', 'organization', kurum,
          jsonb_build_object('decision', decision, 'count', degisen));

  return degisen;
end;
$$;

comment on function public.manage_pool_questions(uuid[], text) is
  'Yöneticinin havuz kararları: approve (onay bekleyeni dağıtıma alır), archive, restore. Soru silinmez.';

revoke all on function public.manage_pool_questions(uuid[], text) from public, anon;
grant execute on function public.manage_pool_questions(uuid[], text) to authenticated;

comment on table public.question_pool_items is
  'Kurum içi soru havuzu, alt konuya göre: yapay zekânın yazıp çapraz çözümle doğruladığı sorular (ai-similar-questions) ve yöneticinin Excel''le eklediği sorular (import_pool_questions, onay bekler). Yalnız passed dağıtılır.';
