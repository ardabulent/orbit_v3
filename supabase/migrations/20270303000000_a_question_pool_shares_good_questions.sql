-- Kurum içi soru havuzu (2026-12-24, kurum sahibi onayı).
--
-- Kurum sahibi: "aynı kazanımdan soru oluşturmak isteyen başkalarına aynı
-- soruyu göndersek hem maliyeti de kısarız"; havuz KURUM İÇİ, RAG yok, konu
-- alt konu düzeyinde müfredat listesinden (20270302000000).
--
--   * Yapay zekânın yazdığı her benzer soru havuza bir satır olarak girer
--     (`question_pool_items`). Konusu, kurumun kapsamdaki konularından yapay
--     zekâ tarafından seçilir; seçilemezse konusuz kalır (havuzdan dağıtılmaz,
--     ama favori ve hata bildirimi için kimliği olur).
--   * "Benzer soru getir": defter kaydının konusu biliniyorsa ve havuzda bu
--     öğrencinin görmediği, her basamak için bir soru varsa havuzdan gelir —
--     yapay zekâ çağrılmaz, günlük 5 üretim hakkından düşmez (ayrı günlük 20).
--   * Çapraz çözüm havuza girerken (kurum sahibi onayı): bir soru BAŞKA bir
--     öğrenciye ilk kez verilmeden önce yapay zekâya cevabı gösterilmeden
--     çözdürülür; harf tutmazsa soru `failed` olur ve hiç dağıtılmaz.
--   * Görülen sorular `question_pool_views`'ta (kişi başına); aynı soru aynı
--     kişiye iki kez gelmez.
--   * Yazma yalnız `ai-similar-questions` (service_role). Okuma: yönetici
--     bütün havuzu; öğretmen kurumunun havuzunu; öğrenci ve veli yalnız
--     gördüğü soruları (favori ve hata bildirimi C2'de bunun üstüne kurulur).
--   * Öğrenci silinse de soru kalır: havuz satırı kişiye bağlı değildir.
--
-- GERİ ALMA: sırayla
--   drop table public.question_pool_views;
--   alter table public.ai_similar_questions drop column from_pool,
--     drop column topic_code, drop column custom_topic_id;
--   drop table public.question_pool_items;
--   alter table public.ai_usage drop constraint ai_usage_feature_check;
--   alter table public.ai_usage add constraint ai_usage_feature_check
--     check (feature in ('student_insight', 'institution_insight', 'similar_questions'));
--   (ai_usage'daki question_topic/question_verify/question_repair satırları önce silinmeli)
-- ve ai_similar_question_source 20270130000000'daki tanımına döner.

-- ---------------------------------------------------------------------------
-- 1. Harcama kaydı: konu bulma, çapraz çözüm, düzeltme
-- ---------------------------------------------------------------------------

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in (
    'student_insight', 'institution_insight', 'similar_questions',
    'question_topic', 'question_verify', 'question_repair'
  ));

-- ---------------------------------------------------------------------------
-- 2. Havuz
-- ---------------------------------------------------------------------------

create table public.question_pool_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  topic_code text references public.curriculum_topics (code),
  custom_topic_id uuid references public.organization_custom_topics (id),
  step text not null check (step in ('ikiz', 'baglam', 'zor')),
  -- {soru, secenekler[5], dogru, cozum}; `checkSimilarQuestions`'tan geçmiş.
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  model text not null check (char_length(model) between 1 and 80),
  verify_status text not null default 'pending'
    check (verify_status in ('pending', 'passed', 'failed')),
  status text not null default 'active'
    check (status in ('active', 'hidden', 'archived')),
  -- Aynı metinli soru havuza ikinci kez girmez (2026-12-24 denemesinde model
  -- iki ayrı üretimde aynı soruyu yazdı). Parmak izi metnin kendisinden.
  question_hash text not null
    generated always as (encode(extensions.digest(content ->> 'soru', 'sha256'), 'hex')) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (topic_code is null or custom_topic_id is null),
  unique (organization_id, question_hash)
);

create index question_pool_items_organization_idx on public.question_pool_items (organization_id);
create index question_pool_items_topic_idx
  on public.question_pool_items (organization_id, topic_code, step)
  where status = 'active' and verify_status <> 'failed';
create index question_pool_items_custom_topic_idx on public.question_pool_items (custom_topic_id);
create index question_pool_items_topic_code_idx on public.question_pool_items (topic_code);

create trigger question_pool_items_set_updated_at
  before update on public.question_pool_items
  for each row execute function public.set_updated_at();

create table public.question_pool_views (
  item_id uuid not null references public.question_pool_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

create index question_pool_views_user_idx on public.question_pool_views (user_id);

alter table public.question_pool_items enable row level security;
alter table public.question_pool_views enable row level security;
revoke all on public.question_pool_items from public, anon, authenticated;
revoke all on public.question_pool_views from public, anon, authenticated;
grant select on public.question_pool_items to authenticated;
grant select on public.question_pool_views to authenticated;
grant select, insert, update on public.question_pool_items to service_role;
grant select, insert on public.question_pool_views to service_role;

create policy question_pool_items_select on public.question_pool_items
for select to authenticated
using (
  not (select public.current_user_must_change_password())
  and public.organization_feature_enabled(organization_id, 'ai_insights')
  and (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    or organization_id = any ((select public.current_user_role_org_ids('teacher'))::uuid[])
    or exists (
      select 1 from public.question_pool_views as gorulen
      where gorulen.item_id = question_pool_items.id
        and gorulen.user_id = (select auth.uid())
    )
  )
);

create policy question_pool_views_select on public.question_pool_views
for select to authenticated
using (
  not (select public.current_user_must_change_password())
  and user_id = (select auth.uid())
);

comment on table public.question_pool_items is
  'Kurum içi soru havuzu: yapay zekânın yazdığı benzer sorular, alt konuya göre. Yalnız ai-similar-questions yazar; çapraz çözümden geçmeyen (failed) dağıtılmaz.';

-- ---------------------------------------------------------------------------
-- 3. Benzer soru kaydı: kaynağı ve konusu
-- ---------------------------------------------------------------------------

alter table public.ai_similar_questions
  add column from_pool boolean not null default false,
  add column topic_code text references public.curriculum_topics (code),
  add column custom_topic_id uuid references public.organization_custom_topics (id);

create index ai_similar_questions_topic_code_idx on public.ai_similar_questions (topic_code);
create index ai_similar_questions_custom_topic_idx on public.ai_similar_questions (custom_topic_id);

-- ---------------------------------------------------------------------------
-- 4. Kaynak bilgisi: iki ayrı günlük sayaç ve bilinen konu
-- ---------------------------------------------------------------------------

create or replace function public.ai_similar_question_source(target_entry_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kayit public.mistake_entries;
  gun_basi timestamptz;
  ders_adi text;
  konu_metni text;
  konu_anahtari text;
  sonuc jsonb;
begin
  if public.current_user_must_change_password() then
    raise exception 'Önce şifrenizi değiştirin.' using errcode = '42501';
  end if;

  select * into kayit
  from public.mistake_entries as satir
  where satir.id = target_entry_id
    and satir.archived_at is null;

  if not found or not (kayit.student_id = any (public.current_user_own_student_ids())) then
    raise exception 'Benzer soruyu yalnız defterin sahibi öğrenci üretebilir.' using errcode = '42501';
  end if;

  gun_basi := date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  ders_adi := lower(coalesce(
    (select ders.name from public.subjects as ders where ders.id = kayit.subject_id),
    (select bolum.name from public.exam_sections as bolum where bolum.id = kayit.section_id),
    ''
  ));

  select coalesce(uretim.topic_code, 'K:' || uretim.custom_topic_id::text) into konu_anahtari
  from public.ai_similar_questions as uretim
  where uretim.mistake_entry_id = kayit.id
    and (uretim.topic_code is not null or uretim.custom_topic_id is not null)
  order by uretim.created_at desc
  limit 1;

  -- Konu metni: öğrenci yazdıysa o; yoksa optikten gelen kayıtta sınavın
  -- soru–konu eşlemesi (öğrencinin kitapçığı, yoksa tek kitapçıklı eşleme).
  konu_metni := nullif(btrim(kayit.topic), '');
  if konu_metni is null and kayit.section_id is not null then
    select nullif(btrim(aralik ->> 'topic'), '') into konu_metni
    from public.exam_topic_maps as harita
    cross join lateral jsonb_array_elements(harita.ranges) as aralik
    where harita.section_id = kayit.section_id
      and harita.booklet in (
        coalesce((select kagit.booklet from public.exam_answer_sheets as kagit
                  where kagit.section_id = kayit.section_id
                    and kagit.student_id = kayit.student_id
                  limit 1), ''),
        ''
      )
      and kayit.question_number between (aralik ->> 'first')::integer
                                    and (aralik ->> 'last')::integer
    order by harita.booklet desc
    limit 1;
  end if;

  if konu_anahtari is null and konu_metni is not null then
    select min(liste.key) into konu_anahtari
    from public.organization_curriculum(kayit.organization_id) as liste
    where liste.in_scope and liste.retired_year is null
      and lower(btrim(liste.topic)) = lower(konu_metni)
    having count(*) = 1;
  end if;

  select jsonb_build_object(
    'organization_id', kayit.organization_id,
    'student_id', kayit.student_id,
    'ders', coalesce(
      (select ders.name from public.subjects as ders where ders.id = kayit.subject_id),
      (select bolum.name from public.exam_sections as bolum where bolum.id = kayit.section_id),
      ''
    ),
    -- Öğrencinin yazdığı konu; boşsa optik eşlemesinden (2026-12-24).
    'konu', konu_metni,
    'not', kayit.note,
    'sinav', (select sinav.name from public.exams as sinav where sinav.id = kayit.exam_id),
    'soruNo', kayit.question_number,
    'verilen', nullif(btrim(coalesce(kayit.given_answer, '')), ''),
    'dogru', kayit.correct_answer,
    'photo_path', kayit.photo_path,
    -- Yapay zekâ üretimi (günde 5); havuzdan gelenler sayılmaz.
    'bugun', (
      select count(*)
      from public.ai_similar_questions as uretim
      where uretim.student_id = kayit.student_id
        and not uretim.from_pool
        and uretim.created_at >= gun_basi
    ),
    -- Havuzdan getirme (günde 20).
    'bugun_havuz', (
      select count(*)
      from public.ai_similar_questions as uretim
      where uretim.student_id = kayit.student_id
        and uretim.from_pool
        and uretim.created_at >= gun_basi
    ),
    -- Konu anahtarı (müfredat kodu ya da 'K:' + kuruma özel konu): önce bu
    -- kayıt için daha önce seçilen, yoksa defterdeki konu adının kurumun
    -- kapsamdaki konularıyla birebir (büyük/küçük harf duyarsız) TEK eşleşmesi.
    'konu_anahtari', konu_anahtari,
    -- Anahtar bulunamadıysa yapay zekânın seçeceği adaylar: dersin adı
    -- müfredattaki ders adını içeren kapsamdaki konular (en çok 150).
    'adaylar', case when konu_anahtari is null then (
      select coalesce(jsonb_agg(jsonb_build_object(
               'a', aday.key,
               'k', aday.exam || ' ' || aday.subject || ' / ' || aday.unit || ' / ' || aday.topic,
               't', aday.topic
             ) order by aday.sort, aday.key), '[]'::jsonb)
      from (
        select liste.* from public.organization_curriculum(kayit.organization_id) as liste
        where liste.in_scope and liste.retired_year is null
          and ders_adi <> ''
          and position(lower(liste.subject) in ders_adi) > 0
        order by liste.sort, liste.key
        limit 150
      ) as aday
    ) else '[]'::jsonb end
  ) into sonuc;

  return sonuc;
end;
$$;

comment on function public.ai_similar_question_source(uuid) is
  'Benzer soru için gereken bilgi: ders, konu, not, işaretler; iki günlük sayaç (üretim / havuz), konu anahtarı ya da konu adayları. Yalnız kaydın sahibi öğrenci çağırır; ad ve numara dönmez.';

-- ---------------------------------------------------------------------------
-- 5. Havuzdan seçim (yalnız sunucu fonksiyonu)
-- ---------------------------------------------------------------------------

-- Her basamaktan bir soru: aynı kurum, aynı konu, etkin, çapraz çözümden
-- geçmiş ve bu kişinin daha önce görmediği. Bir basamak eksikse null döner
-- (yapay zekâ üretir). Seçim rastgele: aynı konuya gelen herkes aynı üç
-- soruyu almasın.
create function public.internal_pick_pool_questions(
  target_organization_id uuid,
  topic_key text,
  viewer_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with secilen as (
    select distinct on (soru.step) soru.id, soru.step, soru.content
    from public.question_pool_items as soru
    where soru.organization_id = target_organization_id
      and soru.status = 'active'
      and soru.verify_status = 'passed'
      and (
        (topic_key not like 'K:%' and soru.topic_code = topic_key)
        or (topic_key like 'K:%' and soru.custom_topic_id::text = substr(topic_key, 3))
      )
      and not exists (
        select 1 from public.question_pool_views as gorulen
        where gorulen.item_id = soru.id and gorulen.user_id = viewer_id
      )
    order by soru.step, random()
  )
  select case when count(*) = 3 then
    jsonb_agg(jsonb_build_object('id', secilen.id, 'content', secilen.content)
              order by array_position(array['ikiz', 'baglam', 'zor'], secilen.step))
  end
  from secilen;
$$;

revoke all on function public.internal_pick_pool_questions(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.internal_pick_pool_questions(uuid, text, uuid) to service_role;

comment on function public.internal_pick_pool_questions(uuid, text, uuid) is
  'Soru havuzundan her basamaktan bir görülmemiş, çapraz çözümden geçmiş soru; yoksa null. Yalnız ai-similar-questions (service_role).';

-- ---------------------------------------------------------------------------
-- 6. Bulunan konu deftere yazılır (yalnız sunucu fonksiyonu)
-- ---------------------------------------------------------------------------

-- Kurum sahibi (2026-12-24): yapay zekânın sorudan bulduğu konu, öğrenci
-- konuyu boş bıraktıysa kaydın "Konu" alanına yazılır; öğrencinin yazdığına
-- dokunulmaz, öğrenci sonradan değiştirebilir. Döner: yazıldı mı.
create function public.internal_fill_mistake_topic(target_entry_id uuid, new_topic text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  adet integer;
begin
  if new_topic is null or btrim(new_topic) = '' then
    return false;
  end if;
  update public.mistake_entries
  set topic = left(btrim(new_topic), 80)
  where id = target_entry_id
    and btrim(topic) = ''
    and archived_at is null;
  get diagnostics adet = row_count;
  return adet = 1;
end;
$$;

revoke all on function public.internal_fill_mistake_topic(uuid, text) from public, anon, authenticated;
grant execute on function public.internal_fill_mistake_topic(uuid, text) to service_role;

comment on function public.internal_fill_mistake_topic(uuid, text) is
  'Yapay zekânın sorudan bulduğu konuyu, boşsa defter kaydına yazar. Yalnız ai-similar-questions (service_role).';
