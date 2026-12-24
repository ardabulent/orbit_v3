-- Müfredat ve kapsam (yapay zekâ soru havuzu, 2026-12-24).
--
-- Kurum sahibinin kararları (2026-12-24):
--   * ulusal konu listesi (YKS: TYT + AYT, LGS) alt konu düzeyinde BİR KEZ
--     göçle kaydedilir; yapay zekâ internette aramaz, buraya bakar;
--   * yönetici "Müfredat ve kapsam" bölümünde listeyi kendine uyarlar:
--     okutmadığı konuyu kapsam dışı yapar, dönem verir, kuruma özel konu ekler;
--   * yeni öğretim yılında liste göçle güncellenir; KOD SİLİNMEZ: kalkan konu
--     `retired_year` alır, yerine gelen `replaced_by` ile bağlanır (soru havuzu
--     ve geçmiş raporlar bozulmaz). Yapay zekâ önerisi + yönetici onayı akışı
--     ayrı PR'da (D).
--
-- Kod biçimi: SINAV.DERS.ÜNİTE.KONU, ör. TYT.MAT.08.02 (Üslü Sayılar /
-- Üslü denklemler). Kodlar bir kez verilir, anlamı değişmez.
--
-- Liste TASLAKTIR: ÖSYM YKS konu kapsamı ve MEB 8. sınıf programlarının genel
-- çerçevesinden derlendi; kurumlar kendine uyarlar, yıllık güncellemede
-- düzeltilir.
--
-- Okuma: ulusal liste her girişli kullanıcıya açık (kurum verisi değil);
-- kurum ayarları ve kurum konuları o kurumun üyelerine. Yazma yalnız
-- yöneticiye, yalnız fonksiyonlarla; her kayıt tek iz (yalnız sayılar).
--
-- GERİ ALMA: yalnız yapı ve ulusal liste eklenir, mevcut veri değişmez.
--   drop function public.archive_custom_curriculum_topic(uuid);
--   drop function public.save_custom_curriculum_topic(uuid, uuid, text, text, text, text, integer);
--   drop function public.save_curriculum_settings(uuid, jsonb);
--   drop function public.organization_curriculum(uuid);
--   drop table public.organization_custom_topics;
--   drop table public.organization_curriculum_settings;
--   drop table public.curriculum_topics;

-- ---------------------------------------------------------------------------
-- 1. Ulusal konu listesi
-- ---------------------------------------------------------------------------

create table public.curriculum_topics (
  code text primary key
    check (code ~ '^(TYT|AYT|LGS)\.[A-Z]{3}\.[0-9]{2}\.[0-9]{2}$'),
  exam text not null check (exam in ('TYT', 'AYT', 'LGS')),
  subject text not null check (char_length(subject) between 1 and 60),
  unit text not null check (char_length(unit) between 1 and 80),
  topic text not null check (char_length(topic) between 1 and 80),
  sort integer not null,
  -- Öğretim yılının başladığı yıl (2026 = 2026–2027).
  added_year integer not null default 2026 check (added_year between 2020 and 2100),
  retired_year integer check (retired_year between 2020 and 2100),
  replaced_by text references public.curriculum_topics (code),
  check (split_part(code, '.', 1) = exam),
  check (replaced_by is null or retired_year is not null),
  check (replaced_by is distinct from code)
);

create index curriculum_topics_replaced_by_idx on public.curriculum_topics (replaced_by);

alter table public.curriculum_topics enable row level security;
revoke all on public.curriculum_topics from anon, authenticated;
grant select on public.curriculum_topics to authenticated;
grant select on public.curriculum_topics to service_role;

create policy curriculum_topics_select on public.curriculum_topics
for select to authenticated
using (not (select public.current_user_must_change_password()));

comment on table public.curriculum_topics is
  'Ulusal konu listesi (YKS TYT/AYT, LGS; alt konu). Yalnız göçle değişir; kod silinmez, kalkan konu retired_year + replaced_by alır.';

-- ---------------------------------------------------------------------------
-- 2. Kurumun ayarları ve kendi konuları
-- ---------------------------------------------------------------------------

-- Satır yoksa konu kapsamdadır, dönemi yoktur, ulusal sırasındadır.
create table public.organization_curriculum_settings (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  topic_code text not null references public.curriculum_topics (code),
  in_scope boolean not null default true,
  term smallint check (term in (1, 2)),
  updated_at timestamptz not null default now(),
  primary key (organization_id, topic_code)
);

create index organization_curriculum_settings_topic_idx
  on public.organization_curriculum_settings (topic_code);

create trigger organization_curriculum_settings_set_updated_at
  before update on public.organization_curriculum_settings
  for each row execute function public.set_updated_at();

create table public.organization_custom_topics (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  exam text not null check (exam in ('TYT', 'AYT', 'LGS', 'DIGER')),
  subject text not null check (char_length(subject) between 1 and 60),
  unit text not null check (char_length(unit) between 1 and 80),
  topic text not null check (char_length(topic) between 1 and 80),
  term smallint check (term in (1, 2)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index organization_custom_topics_organization_idx
  on public.organization_custom_topics (organization_id);
create unique index organization_custom_topics_name_key
  on public.organization_custom_topics (organization_id, exam, lower(subject), lower(unit), lower(topic))
  where archived_at is null;

create trigger organization_custom_topics_set_updated_at
  before update on public.organization_custom_topics
  for each row execute function public.set_updated_at();

alter table public.organization_curriculum_settings enable row level security;
alter table public.organization_custom_topics enable row level security;
revoke all on public.organization_curriculum_settings from anon, authenticated;
revoke all on public.organization_custom_topics from anon, authenticated;
grant select on public.organization_curriculum_settings to authenticated, service_role;
grant select on public.organization_custom_topics to authenticated, service_role;

-- Kurumun üyeleri okur (öğretmen konu seçer, öğrenci havuzda konu adını görür).
create policy organization_curriculum_settings_select on public.organization_curriculum_settings
for select to authenticated
using (
  organization_id = any ((select public.current_user_member_org_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

create policy organization_custom_topics_select on public.organization_custom_topics
for select to authenticated
using (
  organization_id = any ((select public.current_user_member_org_ids())::uuid[])
  and not (select public.current_user_must_change_password())
);

-- ---------------------------------------------------------------------------
-- 3. Kurumun müfredatı (birleşik liste)
-- ---------------------------------------------------------------------------

-- Invoker: kurum satırlarını RLS süzer; üye olmayan yalnız ulusal listeyi
-- varsayılan ayarlarla görür (kurum bilgisi sızmaz).
-- `key`: ulusal konuda kod, kurum konusunda 'K:' || id.
create function public.organization_curriculum(target_organization_id uuid)
returns table (
  key text,
  exam text,
  subject text,
  unit text,
  topic text,
  sort integer,
  in_scope boolean,
  term smallint,
  is_custom boolean,
  retired_year integer,
  replaced_by text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select konu.code, konu.exam, konu.subject, konu.unit, konu.topic, konu.sort,
         coalesce(ayar.in_scope, true), ayar.term, false,
         konu.retired_year, konu.replaced_by
  from public.curriculum_topics as konu
  left join public.organization_curriculum_settings as ayar
    on ayar.topic_code = konu.code
   and ayar.organization_id = target_organization_id
  union all
  select 'K:' || ozel.id::text, ozel.exam, ozel.subject, ozel.unit, ozel.topic,
         1000000, true, ozel.term, true, null::integer, null::text
  from public.organization_custom_topics as ozel
  where ozel.organization_id = target_organization_id
    and ozel.archived_at is null
  order by 6, 2, 3, 4, 5;
$$;

revoke all on function public.organization_curriculum(uuid) from public, anon;
grant execute on function public.organization_curriculum(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Yazma: yalnız yönetici
-- ---------------------------------------------------------------------------

-- changes: [{"code": "TYT.MAT.08.02", "in_scope": false, "term": 1}, ...]
-- term null = dönemsiz. Varsayılana dönen satır (kapsamda, dönemsiz) silinir.
create function public.save_curriculum_settings(
  target_organization_id uuid,
  changes jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  adet integer;
begin
  if not public.current_user_has_membership(
           target_organization_id, null, array['admin']::public.app_role[]
         )
     or public.current_user_must_change_password() then
    raise exception 'Müfredat ayarlarını yalnız kurum yöneticisi değiştirebilir.'
      using errcode = '42501';
  end if;

  if jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'Değişiklikler bir liste olmalı.' using errcode = '22023';
  end if;

  adet := jsonb_array_length(changes);
  if adet > 2000 then
    raise exception 'Bir kayıtta en çok 2000 konu değişebilir.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(changes) as girdi
    where jsonb_typeof(girdi) is distinct from 'object'
       or jsonb_typeof(girdi -> 'code') is distinct from 'string'
       or jsonb_typeof(girdi -> 'in_scope') is distinct from 'boolean'
       or (girdi ? 'term' and jsonb_typeof(girdi -> 'term') not in ('null', 'number'))
       or (jsonb_typeof(girdi -> 'term') = 'number' and (girdi ->> 'term') not in ('1', '2'))
       or not exists (
         select 1 from public.curriculum_topics as konu where konu.code = girdi ->> 'code'
       )
  ) then
    raise exception 'Konu değişikliği geçersiz: kod listede olmalı, dönem 1 ya da 2 olmalı.'
      using errcode = '22023';
  end if;

  if (select count(distinct girdi ->> 'code') from jsonb_array_elements(changes) as girdi) <> adet then
    raise exception 'Aynı konu bir kayıtta iki kez geçemez.' using errcode = '22023';
  end if;

  delete from public.organization_curriculum_settings as ayar
  using jsonb_array_elements(changes) as girdi
  where ayar.organization_id = target_organization_id
    and ayar.topic_code = girdi ->> 'code'
    and (girdi ->> 'in_scope')::boolean
    and jsonb_typeof(girdi -> 'term') is distinct from 'number';

  insert into public.organization_curriculum_settings (organization_id, topic_code, in_scope, term)
  select target_organization_id, girdi ->> 'code', (girdi ->> 'in_scope')::boolean,
         case when jsonb_typeof(girdi -> 'term') = 'number' then (girdi ->> 'term')::smallint end
  from jsonb_array_elements(changes) as girdi
  where not (girdi ->> 'in_scope')::boolean
     or jsonb_typeof(girdi -> 'term') = 'number'
  on conflict (organization_id, topic_code) do update
    set in_scope = excluded.in_scope,
        term = excluded.term;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    target_organization_id, auth.uid(), 'curriculum.settings_saved',
    'organization', target_organization_id,
    jsonb_build_object('changes', adet)
  );

  return adet;
end;
$$;

comment on function public.save_curriculum_settings(uuid, jsonb) is
  'Kurumun ulusal konu ayarları (kapsam, dönem). Yalnız yönetici; kayıt başına tek iz.';

revoke all on function public.save_curriculum_settings(uuid, jsonb) from public, anon;
grant execute on function public.save_curriculum_settings(uuid, jsonb) to authenticated;

-- target_id null = yeni konu. Döner: konunun id'si.
create function public.save_custom_curriculum_topic(
  target_organization_id uuid,
  target_id uuid,
  new_exam text,
  new_subject text,
  new_unit text,
  new_topic text,
  new_term integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sonuc uuid;
begin
  if not public.current_user_has_membership(
           target_organization_id, null, array['admin']::public.app_role[]
         )
     or public.current_user_must_change_password() then
    raise exception 'Kuruma özel konuyu yalnız kurum yöneticisi ekleyebilir.'
      using errcode = '42501';
  end if;

  if coalesce(new_exam, '') not in ('TYT', 'AYT', 'LGS', 'DIGER')
     or char_length(btrim(coalesce(new_subject, ''))) not between 1 and 60
     or char_length(btrim(coalesce(new_unit, ''))) not between 1 and 80
     or char_length(btrim(coalesce(new_topic, ''))) not between 1 and 80
     or (new_term is not null and new_term not in (1, 2)) then
    raise exception 'Konu bilgisi geçersiz: sınav, ders (1–60), ünite ve konu (1–80 karakter) gerekli.'
      using errcode = '22023';
  end if;

  if target_id is null then
    insert into public.organization_custom_topics
      (organization_id, exam, subject, unit, topic, term)
    values
      (target_organization_id, new_exam, btrim(new_subject), btrim(new_unit),
       btrim(new_topic), new_term::smallint)
    returning id into sonuc;
  else
    update public.organization_custom_topics
       set exam = new_exam, subject = btrim(new_subject), unit = btrim(new_unit),
           topic = btrim(new_topic), term = new_term::smallint
     where id = target_id
       and organization_id = target_organization_id
       and archived_at is null
    returning id into sonuc;
    if sonuc is null then
      raise exception 'Konu bulunamadı.' using errcode = '23503';
    end if;
  end if;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    target_organization_id, auth.uid(),
    case when target_id is null then 'curriculum.topic_added' else 'curriculum.topic_updated' end,
    'custom_topic', sonuc, '{}'::jsonb
  );

  return sonuc;
exception
  when unique_violation then
    raise exception 'Bu konu kurum listesinde zaten var.' using errcode = '23505';
end;
$$;

revoke all on function public.save_custom_curriculum_topic(uuid, uuid, text, text, text, text, integer) from public, anon;
grant execute on function public.save_custom_curriculum_topic(uuid, uuid, text, text, text, text, integer) to authenticated;

-- Silinmez, arşivlenir (ileride havuz soruları bu konuya bağlı olacak).
create function public.archive_custom_curriculum_topic(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  konu public.organization_custom_topics;
begin
  select * into konu
  from public.organization_custom_topics as satir
  where satir.id = target_id and satir.archived_at is null;

  if not found
     or not public.current_user_has_membership(
              konu.organization_id, null, array['admin']::public.app_role[]
            )
     or public.current_user_must_change_password() then
    raise exception 'Konu bulunamadı ya da arşivleme yetkiniz yok.' using errcode = '42501';
  end if;

  update public.organization_custom_topics
     set archived_at = now()
   where id = target_id;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (konu.organization_id, auth.uid(), 'curriculum.topic_archived', 'custom_topic', target_id, '{}'::jsonb);
end;
$$;

revoke all on function public.archive_custom_curriculum_topic(uuid) from public, anon;
grant execute on function public.archive_custom_curriculum_topic(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Ulusal liste (taslak, 2026–2027)
-- ---------------------------------------------------------------------------

insert into public.curriculum_topics (code, exam, subject, unit, topic, sort) values
  ('TYT.TUR.01.01', 'TYT', 'Türkçe', 'Sözcükte Anlam', 'Gerçek, mecaz ve yan anlam', 10),
  ('TYT.TUR.01.02', 'TYT', 'Türkçe', 'Sözcükte Anlam', 'Terim anlam', 20),
  ('TYT.TUR.01.03', 'TYT', 'Türkçe', 'Sözcükte Anlam', 'Eş, zıt ve sesteş sözcükler', 30),
  ('TYT.TUR.01.04', 'TYT', 'Türkçe', 'Sözcükte Anlam', 'Deyimler ve atasözleri', 40),
  ('TYT.TUR.01.05', 'TYT', 'Türkçe', 'Sözcükte Anlam', 'Söz sanatları', 50),
  ('TYT.TUR.02.01', 'TYT', 'Türkçe', 'Cümlede Anlam', 'Cümle yorumu', 60),
  ('TYT.TUR.02.02', 'TYT', 'Türkçe', 'Cümlede Anlam', 'Kesin yargıya ulaşma', 70),
  ('TYT.TUR.02.03', 'TYT', 'Türkçe', 'Cümlede Anlam', 'Anlatım biçimleri', 80),
  ('TYT.TUR.02.04', 'TYT', 'Türkçe', 'Cümlede Anlam', 'Cümle türleri (anlamına göre)', 90),
  ('TYT.TUR.02.05', 'TYT', 'Türkçe', 'Cümlede Anlam', 'Koşul, amaç, neden-sonuç cümleleri', 100),
  ('TYT.TUR.03.01', 'TYT', 'Türkçe', 'Paragraf', 'Ana düşünce', 110),
  ('TYT.TUR.03.02', 'TYT', 'Türkçe', 'Paragraf', 'Yardımcı düşünce', 120),
  ('TYT.TUR.03.03', 'TYT', 'Türkçe', 'Paragraf', 'Paragrafın yapısı', 130),
  ('TYT.TUR.03.04', 'TYT', 'Türkçe', 'Paragraf', 'Paragraf tamamlama', 140),
  ('TYT.TUR.03.05', 'TYT', 'Türkçe', 'Paragraf', 'Anlatım teknikleri', 150),
  ('TYT.TUR.03.06', 'TYT', 'Türkçe', 'Paragraf', 'Düşünceyi geliştirme yolları', 160),
  ('TYT.TUR.04.01', 'TYT', 'Türkçe', 'Ses Bilgisi', 'Ünlü uyumları', 170),
  ('TYT.TUR.04.02', 'TYT', 'Türkçe', 'Ses Bilgisi', 'Ünsüz benzeşmesi ve yumuşaması', 180),
  ('TYT.TUR.04.03', 'TYT', 'Türkçe', 'Ses Bilgisi', 'Ses düşmesi ve türemesi', 190),
  ('TYT.TUR.04.04', 'TYT', 'Türkçe', 'Ses Bilgisi', 'Ulama ve kaynaştırma', 200),
  ('TYT.TUR.05.01', 'TYT', 'Türkçe', 'Yazım Kuralları', 'Büyük harflerin yazımı', 210),
  ('TYT.TUR.05.02', 'TYT', 'Türkçe', 'Yazım Kuralları', 'Sayıların yazımı', 220),
  ('TYT.TUR.05.03', 'TYT', 'Türkçe', 'Yazım Kuralları', 'Birleşik sözcüklerin yazımı', 230),
  ('TYT.TUR.05.04', 'TYT', 'Türkçe', 'Yazım Kuralları', 'Ki, de, mi yazımı', 240),
  ('TYT.TUR.05.05', 'TYT', 'Türkçe', 'Yazım Kuralları', 'Kısaltmaların yazımı', 250),
  ('TYT.TUR.06.01', 'TYT', 'Türkçe', 'Noktalama İşaretleri', 'Nokta ve virgül', 260),
  ('TYT.TUR.06.02', 'TYT', 'Türkçe', 'Noktalama İşaretleri', 'Noktalı virgül ve iki nokta', 270),
  ('TYT.TUR.06.03', 'TYT', 'Türkçe', 'Noktalama İşaretleri', 'Üç nokta, soru ve ünlem', 280),
  ('TYT.TUR.06.04', 'TYT', 'Türkçe', 'Noktalama İşaretleri', 'Tırnak, kesme ve kısa çizgi', 290),
  ('TYT.TUR.07.01', 'TYT', 'Türkçe', 'Sözcükte Yapı', 'Kök ve ekler', 300),
  ('TYT.TUR.07.02', 'TYT', 'Türkçe', 'Sözcükte Yapı', 'Yapım ekleri', 310),
  ('TYT.TUR.07.03', 'TYT', 'Türkçe', 'Sözcükte Yapı', 'Çekim ekleri', 320),
  ('TYT.TUR.07.04', 'TYT', 'Türkçe', 'Sözcükte Yapı', 'Basit, türemiş ve birleşik sözcükler', 330),
  ('TYT.TUR.08.01', 'TYT', 'Türkçe', 'Sözcük Türleri', 'İsimler', 340),
  ('TYT.TUR.08.02', 'TYT', 'Türkçe', 'Sözcük Türleri', 'Sıfatlar', 350),
  ('TYT.TUR.08.03', 'TYT', 'Türkçe', 'Sözcük Türleri', 'Zamirler', 360),
  ('TYT.TUR.08.04', 'TYT', 'Türkçe', 'Sözcük Türleri', 'Zarflar', 370),
  ('TYT.TUR.08.05', 'TYT', 'Türkçe', 'Sözcük Türleri', 'Edat, bağlaç ve ünlemler', 380),
  ('TYT.TUR.09.01', 'TYT', 'Türkçe', 'Fiiller', 'Fiil kipleri', 390),
  ('TYT.TUR.09.02', 'TYT', 'Türkçe', 'Fiiller', 'Ek fiil', 400),
  ('TYT.TUR.09.03', 'TYT', 'Türkçe', 'Fiiller', 'Fiilimsiler', 410),
  ('TYT.TUR.09.04', 'TYT', 'Türkçe', 'Fiiller', 'Fiilde çatı', 420),
  ('TYT.TUR.10.01', 'TYT', 'Türkçe', 'Cümlenin Ögeleri', 'Yüklem ve özne', 430),
  ('TYT.TUR.10.02', 'TYT', 'Türkçe', 'Cümlenin Ögeleri', 'Nesne ve dolaylı tümleç', 440),
  ('TYT.TUR.10.03', 'TYT', 'Türkçe', 'Cümlenin Ögeleri', 'Zarf tümleci', 450),
  ('TYT.TUR.10.04', 'TYT', 'Türkçe', 'Cümlenin Ögeleri', 'Cümle türleri (yapısına göre)', 460),
  ('TYT.TUR.11.01', 'TYT', 'Türkçe', 'Anlatım Bozuklukları', 'Anlamsal bozukluklar', 470),
  ('TYT.TUR.11.02', 'TYT', 'Türkçe', 'Anlatım Bozuklukları', 'Yapısal bozukluklar', 480),
  ('TYT.MAT.01.01', 'TYT', 'Matematik', 'Temel Kavramlar', 'Sayı kümeleri', 490),
  ('TYT.MAT.01.02', 'TYT', 'Matematik', 'Temel Kavramlar', 'Tek-çift sayılar', 500),
  ('TYT.MAT.01.03', 'TYT', 'Matematik', 'Temel Kavramlar', 'Ardışık sayılar', 510),
  ('TYT.MAT.01.04', 'TYT', 'Matematik', 'Temel Kavramlar', 'Asal sayılar', 520),
  ('TYT.MAT.01.05', 'TYT', 'Matematik', 'Temel Kavramlar', 'Faktöriyel', 530),
  ('TYT.MAT.02.01', 'TYT', 'Matematik', 'Sayı Basamakları', 'Basamak değeri', 540),
  ('TYT.MAT.02.02', 'TYT', 'Matematik', 'Sayı Basamakları', 'Sayı çözümleme', 550),
  ('TYT.MAT.03.01', 'TYT', 'Matematik', 'Bölme ve Bölünebilme', 'Bölme algoritması', 560),
  ('TYT.MAT.03.02', 'TYT', 'Matematik', 'Bölme ve Bölünebilme', 'Bölünebilme kuralları', 570),
  ('TYT.MAT.03.03', 'TYT', 'Matematik', 'Bölme ve Bölünebilme', 'Asal çarpanlara ayırma', 580),
  ('TYT.MAT.04.01', 'TYT', 'Matematik', 'EBOB-EKOK', 'EBOB', 590),
  ('TYT.MAT.04.02', 'TYT', 'Matematik', 'EBOB-EKOK', 'EKOK', 600),
  ('TYT.MAT.04.03', 'TYT', 'Matematik', 'EBOB-EKOK', 'EBOB-EKOK problemleri', 610),
  ('TYT.MAT.05.01', 'TYT', 'Matematik', 'Rasyonel Sayılar', 'Kesirlerle işlemler', 620),
  ('TYT.MAT.05.02', 'TYT', 'Matematik', 'Rasyonel Sayılar', 'Ondalık sayılar', 630),
  ('TYT.MAT.05.03', 'TYT', 'Matematik', 'Rasyonel Sayılar', 'Sıralama', 640),
  ('TYT.MAT.06.01', 'TYT', 'Matematik', 'Basit Eşitsizlikler', 'Eşitsizlik özellikleri', 650),
  ('TYT.MAT.06.02', 'TYT', 'Matematik', 'Basit Eşitsizlikler', 'Aralıklar', 660),
  ('TYT.MAT.07.01', 'TYT', 'Matematik', 'Mutlak Değer', 'Mutlak değer özellikleri', 670),
  ('TYT.MAT.07.02', 'TYT', 'Matematik', 'Mutlak Değer', 'Mutlak değerli denklemler', 680),
  ('TYT.MAT.07.03', 'TYT', 'Matematik', 'Mutlak Değer', 'Mutlak değerli eşitsizlikler', 690),
  ('TYT.MAT.08.01', 'TYT', 'Matematik', 'Üslü Sayılar', 'Üs kuralları', 700),
  ('TYT.MAT.08.02', 'TYT', 'Matematik', 'Üslü Sayılar', 'Üslü denklemler', 710),
  ('TYT.MAT.08.03', 'TYT', 'Matematik', 'Üslü Sayılar', 'Bilimsel gösterim', 720),
  ('TYT.MAT.09.01', 'TYT', 'Matematik', 'Köklü Sayılar', 'Kök kuralları', 730),
  ('TYT.MAT.09.02', 'TYT', 'Matematik', 'Köklü Sayılar', 'Paydayı rasyonel yapma', 740),
  ('TYT.MAT.09.03', 'TYT', 'Matematik', 'Köklü Sayılar', 'Köklü ifadelerde sıralama', 750),
  ('TYT.MAT.10.01', 'TYT', 'Matematik', 'Çarpanlara Ayırma', 'Ortak çarpan parantezi', 760),
  ('TYT.MAT.10.02', 'TYT', 'Matematik', 'Çarpanlara Ayırma', 'Özdeşlikler', 770),
  ('TYT.MAT.10.03', 'TYT', 'Matematik', 'Çarpanlara Ayırma', 'İkinci dereceden üç terimliler', 780),
  ('TYT.MAT.11.01', 'TYT', 'Matematik', 'Oran-Orantı', 'Doğru orantı', 790),
  ('TYT.MAT.11.02', 'TYT', 'Matematik', 'Oran-Orantı', 'Ters orantı', 800),
  ('TYT.MAT.11.03', 'TYT', 'Matematik', 'Oran-Orantı', 'Bileşik orantı', 810),
  ('TYT.MAT.12.01', 'TYT', 'Matematik', 'Denklem Çözme', 'Birinci dereceden denklemler', 820),
  ('TYT.MAT.12.02', 'TYT', 'Matematik', 'Denklem Çözme', 'İki bilinmeyenli denklemler', 830),
  ('TYT.MAT.13.01', 'TYT', 'Matematik', 'Problemler', 'Sayı problemleri', 840),
  ('TYT.MAT.13.02', 'TYT', 'Matematik', 'Problemler', 'Kesir problemleri', 850),
  ('TYT.MAT.13.03', 'TYT', 'Matematik', 'Problemler', 'Yaş problemleri', 860),
  ('TYT.MAT.13.04', 'TYT', 'Matematik', 'Problemler', 'Yüzde, kâr-zarar', 870),
  ('TYT.MAT.13.05', 'TYT', 'Matematik', 'Problemler', 'Karışım problemleri', 880),
  ('TYT.MAT.13.06', 'TYT', 'Matematik', 'Problemler', 'Hareket problemleri', 890),
  ('TYT.MAT.13.07', 'TYT', 'Matematik', 'Problemler', 'İşçi-havuz problemleri', 900),
  ('TYT.MAT.13.08', 'TYT', 'Matematik', 'Problemler', 'Grafik ve tablo problemleri', 910),
  ('TYT.MAT.13.09', 'TYT', 'Matematik', 'Problemler', 'Rutin olmayan problemler', 920),
  ('TYT.MAT.14.01', 'TYT', 'Matematik', 'Kümeler', 'Küme kavramı', 930),
  ('TYT.MAT.14.02', 'TYT', 'Matematik', 'Kümeler', 'Alt küme', 940),
  ('TYT.MAT.14.03', 'TYT', 'Matematik', 'Kümeler', 'Kümelerde işlemler', 950),
  ('TYT.MAT.14.04', 'TYT', 'Matematik', 'Kümeler', 'Kartezyen çarpım', 960),
  ('TYT.MAT.15.01', 'TYT', 'Matematik', 'Mantık', 'Önermeler', 970),
  ('TYT.MAT.15.02', 'TYT', 'Matematik', 'Mantık', 'Bileşik önermeler', 980),
  ('TYT.MAT.15.03', 'TYT', 'Matematik', 'Mantık', 'Niceleyiciler', 990),
  ('TYT.MAT.16.01', 'TYT', 'Matematik', 'Fonksiyonlar', 'Fonksiyon kavramı', 1000),
  ('TYT.MAT.16.02', 'TYT', 'Matematik', 'Fonksiyonlar', 'Fonksiyon türleri', 1010),
  ('TYT.MAT.16.03', 'TYT', 'Matematik', 'Fonksiyonlar', 'Bileşke fonksiyon', 1020),
  ('TYT.MAT.16.04', 'TYT', 'Matematik', 'Fonksiyonlar', 'Ters fonksiyon', 1030),
  ('TYT.MAT.16.05', 'TYT', 'Matematik', 'Fonksiyonlar', 'Fonksiyon grafikleri', 1040),
  ('TYT.MAT.17.01', 'TYT', 'Matematik', 'Polinomlar', 'Polinom kavramı', 1050),
  ('TYT.MAT.17.02', 'TYT', 'Matematik', 'Polinomlar', 'Polinomlarda işlemler', 1060),
  ('TYT.MAT.17.03', 'TYT', 'Matematik', 'Polinomlar', 'Polinom bölmesi', 1070),
  ('TYT.MAT.18.01', 'TYT', 'Matematik', 'İkinci Dereceden Denklemler', 'Kökler ve diskriminant', 1080),
  ('TYT.MAT.18.02', 'TYT', 'Matematik', 'İkinci Dereceden Denklemler', 'Kök-katsayı ilişkisi', 1090),
  ('TYT.MAT.19.01', 'TYT', 'Matematik', 'Sayma ve Olasılık', 'Toplama-çarpma kuralı', 1100),
  ('TYT.MAT.19.02', 'TYT', 'Matematik', 'Sayma ve Olasılık', 'Permütasyon', 1110),
  ('TYT.MAT.19.03', 'TYT', 'Matematik', 'Sayma ve Olasılık', 'Kombinasyon', 1120),
  ('TYT.MAT.19.04', 'TYT', 'Matematik', 'Sayma ve Olasılık', 'Binom açılımı', 1130),
  ('TYT.MAT.19.05', 'TYT', 'Matematik', 'Sayma ve Olasılık', 'Olasılık', 1140),
  ('TYT.MAT.20.01', 'TYT', 'Matematik', 'Veri ve İstatistik', 'Merkezi eğilim ölçüleri', 1150),
  ('TYT.MAT.20.02', 'TYT', 'Matematik', 'Veri ve İstatistik', 'Yayılım ölçüleri', 1160),
  ('TYT.MAT.20.03', 'TYT', 'Matematik', 'Veri ve İstatistik', 'Grafikler', 1170),
  ('TYT.GEO.01.01', 'TYT', 'Geometri', 'Doğruda ve Üçgende Açılar', 'Doğruda açılar', 1180),
  ('TYT.GEO.01.02', 'TYT', 'Geometri', 'Doğruda ve Üçgende Açılar', 'Üçgende açılar', 1190),
  ('TYT.GEO.02.01', 'TYT', 'Geometri', 'Özel Üçgenler', 'Dik üçgen ve Pisagor', 1200),
  ('TYT.GEO.02.02', 'TYT', 'Geometri', 'Özel Üçgenler', 'İkizkenar ve eşkenar üçgen', 1210),
  ('TYT.GEO.03.01', 'TYT', 'Geometri', 'Üçgende Temel Kavramlar', 'Açıortay', 1220),
  ('TYT.GEO.03.02', 'TYT', 'Geometri', 'Üçgende Temel Kavramlar', 'Kenarortay', 1230),
  ('TYT.GEO.03.03', 'TYT', 'Geometri', 'Üçgende Temel Kavramlar', 'Eşlik ve benzerlik', 1240),
  ('TYT.GEO.03.04', 'TYT', 'Geometri', 'Üçgende Temel Kavramlar', 'Üçgende alan', 1250),
  ('TYT.GEO.03.05', 'TYT', 'Geometri', 'Üçgende Temel Kavramlar', 'Açı-kenar bağıntıları', 1260),
  ('TYT.GEO.04.01', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Çokgenler', 1270),
  ('TYT.GEO.04.02', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Dörtgenler', 1280),
  ('TYT.GEO.04.03', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Yamuk', 1290),
  ('TYT.GEO.04.04', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Paralelkenar', 1300),
  ('TYT.GEO.04.05', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Eşkenar dörtgen', 1310),
  ('TYT.GEO.04.06', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Dikdörtgen ve kare', 1320),
  ('TYT.GEO.04.07', 'TYT', 'Geometri', 'Çokgenler ve Dörtgenler', 'Deltoid', 1330),
  ('TYT.GEO.05.01', 'TYT', 'Geometri', 'Çember ve Daire', 'Çemberde açı', 1340),
  ('TYT.GEO.05.02', 'TYT', 'Geometri', 'Çember ve Daire', 'Çemberde uzunluk', 1350),
  ('TYT.GEO.05.03', 'TYT', 'Geometri', 'Çember ve Daire', 'Dairede alan', 1360),
  ('TYT.GEO.06.01', 'TYT', 'Geometri', 'Analitik Geometri', 'Noktanın analitik incelenmesi', 1370),
  ('TYT.GEO.06.02', 'TYT', 'Geometri', 'Analitik Geometri', 'Doğrunun analitik incelenmesi', 1380),
  ('TYT.GEO.07.01', 'TYT', 'Geometri', 'Katı Cisimler', 'Prizmalar', 1390),
  ('TYT.GEO.07.02', 'TYT', 'Geometri', 'Katı Cisimler', 'Piramitler', 1400),
  ('TYT.GEO.07.03', 'TYT', 'Geometri', 'Katı Cisimler', 'Silindir, koni ve küre', 1410),
  ('TYT.FIZ.01.01', 'TYT', 'Fizik', 'Fizik Bilimine Giriş', 'Fiziğin alt dalları', 1420),
  ('TYT.FIZ.01.02', 'TYT', 'Fizik', 'Fizik Bilimine Giriş', 'Büyüklükler ve birimler', 1430),
  ('TYT.FIZ.02.01', 'TYT', 'Fizik', 'Madde ve Özellikleri', 'Kütle, hacim, özkütle', 1440),
  ('TYT.FIZ.02.02', 'TYT', 'Fizik', 'Madde ve Özellikleri', 'Dayanıklılık', 1450),
  ('TYT.FIZ.02.03', 'TYT', 'Fizik', 'Madde ve Özellikleri', 'Adezyon-kohezyon', 1460),
  ('TYT.FIZ.03.01', 'TYT', 'Fizik', 'Hareket ve Kuvvet', 'Düzgün doğrusal hareket', 1470),
  ('TYT.FIZ.03.02', 'TYT', 'Fizik', 'Hareket ve Kuvvet', 'İvmeli hareket', 1480),
  ('TYT.FIZ.03.03', 'TYT', 'Fizik', 'Hareket ve Kuvvet', 'Newton''un hareket yasaları', 1490),
  ('TYT.FIZ.03.04', 'TYT', 'Fizik', 'Hareket ve Kuvvet', 'Sürtünme kuvveti', 1500),
  ('TYT.FIZ.04.01', 'TYT', 'Fizik', 'İş, Güç ve Enerji', 'İş ve güç', 1510),
  ('TYT.FIZ.04.02', 'TYT', 'Fizik', 'İş, Güç ve Enerji', 'Enerji türleri', 1520),
  ('TYT.FIZ.04.03', 'TYT', 'Fizik', 'İş, Güç ve Enerji', 'Enerjinin korunumu', 1530),
  ('TYT.FIZ.05.01', 'TYT', 'Fizik', 'Isı ve Sıcaklık', 'Isı ve sıcaklık farkı', 1540),
  ('TYT.FIZ.05.02', 'TYT', 'Fizik', 'Isı ve Sıcaklık', 'Hal değişimi', 1550),
  ('TYT.FIZ.05.03', 'TYT', 'Fizik', 'Isı ve Sıcaklık', 'Isıl denge', 1560),
  ('TYT.FIZ.05.04', 'TYT', 'Fizik', 'Isı ve Sıcaklık', 'Genleşme', 1570),
  ('TYT.FIZ.06.01', 'TYT', 'Fizik', 'Elektrostatik', 'Elektrikle yüklenme', 1580),
  ('TYT.FIZ.06.02', 'TYT', 'Fizik', 'Elektrostatik', 'Coulomb kuvveti', 1590),
  ('TYT.FIZ.07.01', 'TYT', 'Fizik', 'Elektrik ve Manyetizma', 'Akım, direnç, potansiyel fark', 1600),
  ('TYT.FIZ.07.02', 'TYT', 'Fizik', 'Elektrik ve Manyetizma', 'Elektrik devreleri', 1610),
  ('TYT.FIZ.07.03', 'TYT', 'Fizik', 'Elektrik ve Manyetizma', 'Mıknatıs ve manyetik alan', 1620),
  ('TYT.FIZ.08.01', 'TYT', 'Fizik', 'Basınç ve Kaldırma Kuvveti', 'Katı basıncı', 1630),
  ('TYT.FIZ.08.02', 'TYT', 'Fizik', 'Basınç ve Kaldırma Kuvveti', 'Sıvı basıncı', 1640),
  ('TYT.FIZ.08.03', 'TYT', 'Fizik', 'Basınç ve Kaldırma Kuvveti', 'Gaz basıncı', 1650),
  ('TYT.FIZ.08.04', 'TYT', 'Fizik', 'Basınç ve Kaldırma Kuvveti', 'Kaldırma kuvveti', 1660),
  ('TYT.FIZ.09.01', 'TYT', 'Fizik', 'Dalgalar', 'Dalga temel kavramları', 1670),
  ('TYT.FIZ.09.02', 'TYT', 'Fizik', 'Dalgalar', 'Yay ve su dalgaları', 1680),
  ('TYT.FIZ.09.03', 'TYT', 'Fizik', 'Dalgalar', 'Ses dalgaları', 1690),
  ('TYT.FIZ.10.01', 'TYT', 'Fizik', 'Optik', 'Aydınlanma', 1700),
  ('TYT.FIZ.10.02', 'TYT', 'Fizik', 'Optik', 'Gölge', 1710),
  ('TYT.FIZ.10.03', 'TYT', 'Fizik', 'Optik', 'Düz ayna', 1720),
  ('TYT.FIZ.10.04', 'TYT', 'Fizik', 'Optik', 'Küresel aynalar', 1730),
  ('TYT.FIZ.10.05', 'TYT', 'Fizik', 'Optik', 'Kırılma', 1740),
  ('TYT.FIZ.10.06', 'TYT', 'Fizik', 'Optik', 'Mercekler', 1750),
  ('TYT.FIZ.10.07', 'TYT', 'Fizik', 'Optik', 'Renkler', 1760),
  ('TYT.KIM.01.01', 'TYT', 'Kimya', 'Kimya Bilimi', 'Kimyanın alt dalları', 1770),
  ('TYT.KIM.01.02', 'TYT', 'Kimya', 'Kimya Bilimi', 'Laboratuvar güvenliği', 1780),
  ('TYT.KIM.02.01', 'TYT', 'Kimya', 'Atom ve Periyodik Sistem', 'Atom modelleri', 1790),
  ('TYT.KIM.02.02', 'TYT', 'Kimya', 'Atom ve Periyodik Sistem', 'Atomun yapısı', 1800),
  ('TYT.KIM.02.03', 'TYT', 'Kimya', 'Atom ve Periyodik Sistem', 'Periyodik sistem', 1810),
  ('TYT.KIM.03.01', 'TYT', 'Kimya', 'Kimyasal Türler Arası Etkileşimler', 'İyonik bağ', 1820),
  ('TYT.KIM.03.02', 'TYT', 'Kimya', 'Kimyasal Türler Arası Etkileşimler', 'Kovalent bağ', 1830),
  ('TYT.KIM.03.03', 'TYT', 'Kimya', 'Kimyasal Türler Arası Etkileşimler', 'Zayıf etkileşimler', 1840),
  ('TYT.KIM.04.01', 'TYT', 'Kimya', 'Maddenin Halleri', 'Katılar', 1850),
  ('TYT.KIM.04.02', 'TYT', 'Kimya', 'Maddenin Halleri', 'Sıvılar', 1860),
  ('TYT.KIM.04.03', 'TYT', 'Kimya', 'Maddenin Halleri', 'Gazlar', 1870),
  ('TYT.KIM.04.04', 'TYT', 'Kimya', 'Maddenin Halleri', 'Plazma', 1880),
  ('TYT.KIM.05.01', 'TYT', 'Kimya', 'Doğa ve Kimya', 'Su ve hayat', 1890),
  ('TYT.KIM.05.02', 'TYT', 'Kimya', 'Doğa ve Kimya', 'Çevre kimyası', 1900),
  ('TYT.KIM.06.01', 'TYT', 'Kimya', 'Kimyanın Temel Kanunları', 'Kütlenin korunumu', 1910),
  ('TYT.KIM.06.02', 'TYT', 'Kimya', 'Kimyanın Temel Kanunları', 'Sabit oranlar', 1920),
  ('TYT.KIM.06.03', 'TYT', 'Kimya', 'Kimyanın Temel Kanunları', 'Mol kavramı', 1930),
  ('TYT.KIM.06.04', 'TYT', 'Kimya', 'Kimyanın Temel Kanunları', 'Kimyasal tepkimeler ve denklemler', 1940),
  ('TYT.KIM.07.01', 'TYT', 'Kimya', 'Karışımlar', 'Homojen ve heterojen karışımlar', 1950),
  ('TYT.KIM.07.02', 'TYT', 'Kimya', 'Karışımlar', 'Derişim', 1960),
  ('TYT.KIM.07.03', 'TYT', 'Kimya', 'Karışımlar', 'Ayırma yöntemleri', 1970),
  ('TYT.KIM.08.01', 'TYT', 'Kimya', 'Asitler, Bazlar ve Tuzlar', 'Asit ve baz özellikleri', 1980),
  ('TYT.KIM.08.02', 'TYT', 'Kimya', 'Asitler, Bazlar ve Tuzlar', 'Nötrleşme', 1990),
  ('TYT.KIM.08.03', 'TYT', 'Kimya', 'Asitler, Bazlar ve Tuzlar', 'Tuzlar', 2000),
  ('TYT.KIM.09.01', 'TYT', 'Kimya', 'Kimya Her Yerde', 'Yaygın polimerler', 2010),
  ('TYT.KIM.09.02', 'TYT', 'Kimya', 'Kimya Her Yerde', 'Sabun ve deterjanlar', 2020),
  ('TYT.KIM.09.03', 'TYT', 'Kimya', 'Kimya Her Yerde', 'Gıdalar', 2030),
  ('TYT.BIY.01.01', 'TYT', 'Biyoloji', 'Canlıların Ortak Özellikleri', 'Canlılığın özellikleri', 2040),
  ('TYT.BIY.01.02', 'TYT', 'Biyoloji', 'Canlıların Ortak Özellikleri', 'Bilimsel yöntem', 2050),
  ('TYT.BIY.02.01', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'İnorganik bileşikler', 2060),
  ('TYT.BIY.02.02', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Karbonhidratlar', 2070),
  ('TYT.BIY.02.03', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Lipitler', 2080),
  ('TYT.BIY.02.04', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Proteinler', 2090),
  ('TYT.BIY.02.05', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Enzimler', 2100),
  ('TYT.BIY.02.06', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Vitaminler', 2110),
  ('TYT.BIY.02.07', 'TYT', 'Biyoloji', 'Canlıların Temel Bileşenleri', 'Nükleik asitler', 2120),
  ('TYT.BIY.03.01', 'TYT', 'Biyoloji', 'Hücre', 'Hücre zarı ve madde geçişleri', 2130),
  ('TYT.BIY.03.02', 'TYT', 'Biyoloji', 'Hücre', 'Hücre organelleri', 2140),
  ('TYT.BIY.04.01', 'TYT', 'Biyoloji', 'Canlıların Sınıflandırılması', 'Sınıflandırma ilkeleri', 2150),
  ('TYT.BIY.04.02', 'TYT', 'Biyoloji', 'Canlıların Sınıflandırılması', 'Canlı âlemleri', 2160),
  ('TYT.BIY.04.03', 'TYT', 'Biyoloji', 'Canlıların Sınıflandırılması', 'Virüsler', 2170),
  ('TYT.BIY.05.01', 'TYT', 'Biyoloji', 'Hücre Bölünmeleri', 'Mitoz', 2180),
  ('TYT.BIY.05.02', 'TYT', 'Biyoloji', 'Hücre Bölünmeleri', 'Mayoz', 2190),
  ('TYT.BIY.05.03', 'TYT', 'Biyoloji', 'Hücre Bölünmeleri', 'Eşeysiz ve eşeyli üreme', 2200),
  ('TYT.BIY.06.01', 'TYT', 'Biyoloji', 'Kalıtım', 'Mendel genetiği', 2210),
  ('TYT.BIY.06.02', 'TYT', 'Biyoloji', 'Kalıtım', 'Eş baskınlık ve çok alellilik', 2220),
  ('TYT.BIY.06.03', 'TYT', 'Biyoloji', 'Kalıtım', 'Eşeye bağlı kalıtım', 2230),
  ('TYT.BIY.06.04', 'TYT', 'Biyoloji', 'Kalıtım', 'Soy ağacı', 2240),
  ('TYT.BIY.06.05', 'TYT', 'Biyoloji', 'Kalıtım', 'Genetik varyasyon', 2250),
  ('TYT.BIY.07.01', 'TYT', 'Biyoloji', 'Ekosistem Ekolojisi', 'Ekosistem', 2260),
  ('TYT.BIY.07.02', 'TYT', 'Biyoloji', 'Ekosistem Ekolojisi', 'Madde döngüleri', 2270),
  ('TYT.BIY.07.03', 'TYT', 'Biyoloji', 'Ekosistem Ekolojisi', 'Besin zinciri', 2280),
  ('TYT.BIY.07.04', 'TYT', 'Biyoloji', 'Ekosistem Ekolojisi', 'Güncel çevre sorunları', 2290),
  ('TYT.TAR.01.01', 'TYT', 'Tarih', 'Tarih ve Zaman', 'Tarih biliminin yöntemi', 2300),
  ('TYT.TAR.01.02', 'TYT', 'Tarih', 'Tarih ve Zaman', 'Takvimler', 2310),
  ('TYT.TAR.02.01', 'TYT', 'Tarih', 'İnsanlığın İlk Dönemleri', 'İlk Çağ uygarlıkları', 2320),
  ('TYT.TAR.02.02', 'TYT', 'Tarih', 'İnsanlığın İlk Dönemleri', 'Yazı ve devlet', 2330),
  ('TYT.TAR.03.01', 'TYT', 'Tarih', 'İlk Türk Devletleri', 'Orta Asya Türk devletleri', 2340),
  ('TYT.TAR.03.02', 'TYT', 'Tarih', 'İlk Türk Devletleri', 'Türk-İslam devletleri', 2350),
  ('TYT.TAR.04.01', 'TYT', 'Tarih', 'Osmanlı Tarihi', 'Kuruluş dönemi', 2360),
  ('TYT.TAR.04.02', 'TYT', 'Tarih', 'Osmanlı Tarihi', 'Yükselme dönemi', 2370),
  ('TYT.TAR.04.03', 'TYT', 'Tarih', 'Osmanlı Tarihi', 'Duraklama ve gerileme', 2380),
  ('TYT.TAR.04.04', 'TYT', 'Tarih', 'Osmanlı Tarihi', 'Dağılma dönemi', 2390),
  ('TYT.TAR.05.01', 'TYT', 'Tarih', 'Milli Mücadele', 'Kurtuluş Savaşı hazırlık', 2400),
  ('TYT.TAR.05.02', 'TYT', 'Tarih', 'Milli Mücadele', 'Cepheler', 2410),
  ('TYT.TAR.05.03', 'TYT', 'Tarih', 'Milli Mücadele', 'Antlaşmalar', 2420),
  ('TYT.TAR.06.01', 'TYT', 'Tarih', 'Atatürk İlkeleri ve İnkılapları', 'İnkılaplar', 2430),
  ('TYT.TAR.06.02', 'TYT', 'Tarih', 'Atatürk İlkeleri ve İnkılapları', 'Atatürk ilkeleri', 2440),
  ('TYT.COG.01.01', 'TYT', 'Coğrafya', 'Doğal Sistemler', 'Dünya''nın şekli ve hareketleri', 2450),
  ('TYT.COG.01.02', 'TYT', 'Coğrafya', 'Doğal Sistemler', 'Harita bilgisi', 2460),
  ('TYT.COG.01.03', 'TYT', 'Coğrafya', 'Doğal Sistemler', 'İklim bilgisi', 2470),
  ('TYT.COG.01.04', 'TYT', 'Coğrafya', 'Doğal Sistemler', 'Yer şekilleri', 2480),
  ('TYT.COG.02.01', 'TYT', 'Coğrafya', 'Beşeri Sistemler', 'Nüfus', 2490),
  ('TYT.COG.02.02', 'TYT', 'Coğrafya', 'Beşeri Sistemler', 'Göç', 2500),
  ('TYT.COG.02.03', 'TYT', 'Coğrafya', 'Beşeri Sistemler', 'Yerleşme', 2510),
  ('TYT.COG.03.01', 'TYT', 'Coğrafya', 'Türkiye Coğrafyası', 'Türkiye''nin konumu', 2520),
  ('TYT.COG.03.02', 'TYT', 'Coğrafya', 'Türkiye Coğrafyası', 'Türkiye''nin iklimi', 2530),
  ('TYT.COG.03.03', 'TYT', 'Coğrafya', 'Türkiye Coğrafyası', 'Türkiye''nin yer şekilleri', 2540),
  ('TYT.COG.04.01', 'TYT', 'Coğrafya', 'Bölgeler ve Çevre', 'Bölge türleri', 2550),
  ('TYT.COG.04.02', 'TYT', 'Coğrafya', 'Bölgeler ve Çevre', 'Doğal afetler', 2560),
  ('TYT.COG.04.03', 'TYT', 'Coğrafya', 'Bölgeler ve Çevre', 'Çevre ve toplum', 2570),
  ('TYT.FEL.01.01', 'TYT', 'Felsefe', 'Felsefeye Giriş', 'Felsefenin anlamı', 2580),
  ('TYT.FEL.01.02', 'TYT', 'Felsefe', 'Felsefeye Giriş', 'Felsefi düşüncenin özellikleri', 2590),
  ('TYT.FEL.02.01', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Bilgi felsefesi', 2600),
  ('TYT.FEL.02.02', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Varlık felsefesi', 2610),
  ('TYT.FEL.02.03', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Ahlak felsefesi', 2620),
  ('TYT.FEL.02.04', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Sanat felsefesi', 2630),
  ('TYT.FEL.02.05', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Din felsefesi', 2640),
  ('TYT.FEL.02.06', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Siyaset felsefesi', 2650),
  ('TYT.FEL.02.07', 'TYT', 'Felsefe', 'Felsefe Alanları', 'Bilim felsefesi', 2660),
  ('TYT.DIN.01.01', 'TYT', 'Din Kültürü', 'İnanç', 'Allah inancı', 2670),
  ('TYT.DIN.01.02', 'TYT', 'Din Kültürü', 'İnanç', 'Peygamber inancı', 2680),
  ('TYT.DIN.01.03', 'TYT', 'Din Kültürü', 'İnanç', 'Ahiret inancı', 2690),
  ('TYT.DIN.02.01', 'TYT', 'Din Kültürü', 'İbadet ve Ahlak', 'İbadetler', 2700),
  ('TYT.DIN.02.02', 'TYT', 'Din Kültürü', 'İbadet ve Ahlak', 'Ahlaki değerler', 2710),
  ('TYT.DIN.03.01', 'TYT', 'Din Kültürü', 'Din ve Hayat', 'Din ve kültür', 2720),
  ('TYT.DIN.03.02', 'TYT', 'Din Kültürü', 'Din ve Hayat', 'İslam düşüncesinde yorumlar', 2730),
  ('AYT.MAT.01.01', 'AYT', 'Matematik', 'Fonksiyonlar', 'Fonksiyon dönüşümleri', 2740),
  ('AYT.MAT.01.02', 'AYT', 'Matematik', 'Fonksiyonlar', 'Fonksiyonların grafikleri', 2750),
  ('AYT.MAT.02.01', 'AYT', 'Matematik', 'Polinomlar', 'Polinom çarpanları', 2760),
  ('AYT.MAT.02.02', 'AYT', 'Matematik', 'Polinomlar', 'Kalan teoremi', 2770),
  ('AYT.MAT.03.01', 'AYT', 'Matematik', 'İkinci Dereceden Denklemler', 'Karmaşık sayılar', 2780),
  ('AYT.MAT.03.02', 'AYT', 'Matematik', 'İkinci Dereceden Denklemler', 'Kök-katsayı ilişkisi', 2790),
  ('AYT.MAT.04.01', 'AYT', 'Matematik', 'Parabol', 'Parabol grafiği', 2800),
  ('AYT.MAT.04.02', 'AYT', 'Matematik', 'Parabol', 'Parabol ve doğru', 2810),
  ('AYT.MAT.05.01', 'AYT', 'Matematik', 'Eşitsizlikler', 'İkinci dereceden eşitsizlikler', 2820),
  ('AYT.MAT.05.02', 'AYT', 'Matematik', 'Eşitsizlikler', 'Eşitsizlik sistemleri', 2830),
  ('AYT.MAT.06.01', 'AYT', 'Matematik', 'Trigonometri', 'Trigonometrik oranlar', 2840),
  ('AYT.MAT.06.02', 'AYT', 'Matematik', 'Trigonometri', 'Birim çember', 2850),
  ('AYT.MAT.06.03', 'AYT', 'Matematik', 'Trigonometri', 'Trigonometrik fonksiyonlar', 2860),
  ('AYT.MAT.06.04', 'AYT', 'Matematik', 'Trigonometri', 'Toplam-fark formülleri', 2870),
  ('AYT.MAT.06.05', 'AYT', 'Matematik', 'Trigonometri', 'Trigonometrik denklemler', 2880),
  ('AYT.MAT.07.01', 'AYT', 'Matematik', 'Logaritma', 'Üstel fonksiyon', 2890),
  ('AYT.MAT.07.02', 'AYT', 'Matematik', 'Logaritma', 'Logaritma kuralları', 2900),
  ('AYT.MAT.07.03', 'AYT', 'Matematik', 'Logaritma', 'Logaritmik denklemler', 2910),
  ('AYT.MAT.08.01', 'AYT', 'Matematik', 'Diziler', 'Dizi kavramı', 2920),
  ('AYT.MAT.08.02', 'AYT', 'Matematik', 'Diziler', 'Aritmetik dizi', 2930),
  ('AYT.MAT.08.03', 'AYT', 'Matematik', 'Diziler', 'Geometrik dizi', 2940),
  ('AYT.MAT.09.01', 'AYT', 'Matematik', 'Limit ve Süreklilik', 'Limit', 2950),
  ('AYT.MAT.09.02', 'AYT', 'Matematik', 'Limit ve Süreklilik', 'Belirsizlikler', 2960),
  ('AYT.MAT.09.03', 'AYT', 'Matematik', 'Limit ve Süreklilik', 'Süreklilik', 2970),
  ('AYT.MAT.10.01', 'AYT', 'Matematik', 'Türev', 'Türev kuralları', 2980),
  ('AYT.MAT.10.02', 'AYT', 'Matematik', 'Türev', 'Türevin geometrik anlamı', 2990),
  ('AYT.MAT.10.03', 'AYT', 'Matematik', 'Türev', 'Artan-azalan fonksiyonlar', 3000),
  ('AYT.MAT.10.04', 'AYT', 'Matematik', 'Türev', 'Maksimum-minimum problemleri', 3010),
  ('AYT.MAT.11.01', 'AYT', 'Matematik', 'İntegral', 'Belirsiz integral', 3020),
  ('AYT.MAT.11.02', 'AYT', 'Matematik', 'İntegral', 'Belirli integral', 3030),
  ('AYT.MAT.11.03', 'AYT', 'Matematik', 'İntegral', 'İntegralde alan', 3040),
  ('AYT.MAT.12.01', 'AYT', 'Matematik', 'Sayma ve Olasılık', 'Koşullu olasılık', 3050),
  ('AYT.MAT.12.02', 'AYT', 'Matematik', 'Sayma ve Olasılık', 'Binom ve Pascal üçgeni', 3060),
  ('AYT.GEO.01.01', 'AYT', 'Geometri', 'Dönüşüm Geometrisi', 'Öteleme', 3070),
  ('AYT.GEO.01.02', 'AYT', 'Geometri', 'Dönüşüm Geometrisi', 'Yansıma', 3080),
  ('AYT.GEO.01.03', 'AYT', 'Geometri', 'Dönüşüm Geometrisi', 'Dönme', 3090),
  ('AYT.GEO.02.01', 'AYT', 'Geometri', 'Analitik Geometri', 'Doğrunun analitiği', 3100),
  ('AYT.GEO.02.02', 'AYT', 'Geometri', 'Analitik Geometri', 'Çemberin analitiği', 3110),
  ('AYT.GEO.03.01', 'AYT', 'Geometri', 'Çember ve Daire', 'Çemberde açı ve uzunluk', 3120),
  ('AYT.GEO.03.02', 'AYT', 'Geometri', 'Çember ve Daire', 'Teğet ve kesen', 3130),
  ('AYT.GEO.04.01', 'AYT', 'Geometri', 'Katı Cisimler', 'Prizma ve piramit', 3140),
  ('AYT.GEO.04.02', 'AYT', 'Geometri', 'Katı Cisimler', 'Silindir, koni ve küre', 3150),
  ('AYT.GEO.05.01', 'AYT', 'Geometri', 'Çokgenler', 'Düzgün çokgenler', 3160),
  ('AYT.GEO.05.02', 'AYT', 'Geometri', 'Çokgenler', 'Dörtgenlerde alan', 3170),
  ('AYT.FIZ.01.01', 'AYT', 'Fizik', 'Vektörler', 'Vektörlerde toplama', 3180),
  ('AYT.FIZ.01.02', 'AYT', 'Fizik', 'Vektörler', 'Bağıl hareket', 3190),
  ('AYT.FIZ.02.01', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'Newton yasaları', 3200),
  ('AYT.FIZ.02.02', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'Atışlar', 3210),
  ('AYT.FIZ.02.03', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'İş-enerji', 3220),
  ('AYT.FIZ.02.04', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'İtme ve momentum', 3230),
  ('AYT.FIZ.02.05', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'Tork ve denge', 3240),
  ('AYT.FIZ.02.06', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'Kütle merkezi', 3250),
  ('AYT.FIZ.02.07', 'AYT', 'Fizik', 'Kuvvet ve Hareket', 'Basit makineler', 3260),
  ('AYT.FIZ.03.01', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'Elektriksel alan ve potansiyel', 3270),
  ('AYT.FIZ.03.02', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'Sığaçlar', 3280),
  ('AYT.FIZ.03.03', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'Manyetik kuvvet', 3290),
  ('AYT.FIZ.03.04', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'İndüksiyon', 3300),
  ('AYT.FIZ.03.05', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'Alternatif akım', 3310),
  ('AYT.FIZ.03.06', 'AYT', 'Fizik', 'Elektrik ve Manyetizma', 'Transformatörler', 3320),
  ('AYT.FIZ.04.01', 'AYT', 'Fizik', 'Çembersel Hareket', 'Düzgün çembersel hareket', 3330),
  ('AYT.FIZ.04.02', 'AYT', 'Fizik', 'Çembersel Hareket', 'Dönerek öteleme', 3340),
  ('AYT.FIZ.04.03', 'AYT', 'Fizik', 'Çembersel Hareket', 'Kütle çekim ve Kepler', 3350),
  ('AYT.FIZ.05.01', 'AYT', 'Fizik', 'Basit Harmonik Hareket', 'Yay sarkacı', 3360),
  ('AYT.FIZ.05.02', 'AYT', 'Fizik', 'Basit Harmonik Hareket', 'Basit sarkaç', 3370),
  ('AYT.FIZ.06.01', 'AYT', 'Fizik', 'Dalga Mekaniği', 'Su dalgalarında kırınım ve girişim', 3380),
  ('AYT.FIZ.06.02', 'AYT', 'Fizik', 'Dalga Mekaniği', 'Işığın girişimi', 3390),
  ('AYT.FIZ.06.03', 'AYT', 'Fizik', 'Dalga Mekaniği', 'Doppler olayı', 3400),
  ('AYT.FIZ.07.01', 'AYT', 'Fizik', 'Modern Fizik', 'Özel görelilik', 3410),
  ('AYT.FIZ.07.02', 'AYT', 'Fizik', 'Modern Fizik', 'Atom modelleri', 3420),
  ('AYT.FIZ.07.03', 'AYT', 'Fizik', 'Modern Fizik', 'Fotoelektrik olay', 3430),
  ('AYT.FIZ.07.04', 'AYT', 'Fizik', 'Modern Fizik', 'Compton olayı', 3440),
  ('AYT.FIZ.07.05', 'AYT', 'Fizik', 'Modern Fizik', 'Radyoaktivite', 3450),
  ('AYT.FIZ.08.01', 'AYT', 'Fizik', 'Modern Fiziğin Uygulamaları', 'Görüntüleme teknolojileri', 3460),
  ('AYT.FIZ.08.02', 'AYT', 'Fizik', 'Modern Fiziğin Uygulamaları', 'Yarı iletkenler', 3470),
  ('AYT.FIZ.08.03', 'AYT', 'Fizik', 'Modern Fiziğin Uygulamaları', 'Lazer', 3480),
  ('AYT.KIM.01.01', 'AYT', 'Kimya', 'Modern Atom Teorisi', 'Kuantum sayıları', 3490),
  ('AYT.KIM.01.02', 'AYT', 'Kimya', 'Modern Atom Teorisi', 'Elektron dizilimi', 3500),
  ('AYT.KIM.01.03', 'AYT', 'Kimya', 'Modern Atom Teorisi', 'Periyodik özellikler', 3510),
  ('AYT.KIM.02.01', 'AYT', 'Kimya', 'Gazlar', 'Gaz yasaları', 3520),
  ('AYT.KIM.02.02', 'AYT', 'Kimya', 'Gazlar', 'İdeal gaz denklemi', 3530),
  ('AYT.KIM.02.03', 'AYT', 'Kimya', 'Gazlar', 'Kısmi basınç', 3540),
  ('AYT.KIM.02.04', 'AYT', 'Kimya', 'Gazlar', 'Gerçek gazlar', 3550),
  ('AYT.KIM.03.01', 'AYT', 'Kimya', 'Sıvı Çözeltiler', 'Derişim birimleri', 3560),
  ('AYT.KIM.03.02', 'AYT', 'Kimya', 'Sıvı Çözeltiler', 'Koligatif özellikler', 3570),
  ('AYT.KIM.03.03', 'AYT', 'Kimya', 'Sıvı Çözeltiler', 'Çözünürlük', 3580),
  ('AYT.KIM.04.01', 'AYT', 'Kimya', 'Kimyasal Tepkimelerde Enerji', 'Entalpi', 3590),
  ('AYT.KIM.04.02', 'AYT', 'Kimya', 'Kimyasal Tepkimelerde Enerji', 'Hess yasası', 3600),
  ('AYT.KIM.04.03', 'AYT', 'Kimya', 'Kimyasal Tepkimelerde Enerji', 'Bağ enerjileri', 3610),
  ('AYT.KIM.05.01', 'AYT', 'Kimya', 'Tepkime Hızları', 'Hız ifadesi', 3620),
  ('AYT.KIM.05.02', 'AYT', 'Kimya', 'Tepkime Hızları', 'Hıza etki eden faktörler', 3630),
  ('AYT.KIM.06.01', 'AYT', 'Kimya', 'Kimyasal Denge', 'Denge sabiti', 3640),
  ('AYT.KIM.06.02', 'AYT', 'Kimya', 'Kimyasal Denge', 'Le Chatelier ilkesi', 3650),
  ('AYT.KIM.06.03', 'AYT', 'Kimya', 'Kimyasal Denge', 'Sulu çözelti dengeleri', 3660),
  ('AYT.KIM.06.04', 'AYT', 'Kimya', 'Kimyasal Denge', 'Asit-baz dengesi', 3670),
  ('AYT.KIM.06.05', 'AYT', 'Kimya', 'Kimyasal Denge', 'Çözünürlük dengesi', 3680),
  ('AYT.KIM.07.01', 'AYT', 'Kimya', 'Elektrokimya', 'Redoks tepkimeleri', 3690),
  ('AYT.KIM.07.02', 'AYT', 'Kimya', 'Elektrokimya', 'Pil sistemleri', 3700),
  ('AYT.KIM.07.03', 'AYT', 'Kimya', 'Elektrokimya', 'Elektroliz', 3710),
  ('AYT.KIM.08.01', 'AYT', 'Kimya', 'Organik Kimya', 'Karbon kimyası', 3720),
  ('AYT.KIM.08.02', 'AYT', 'Kimya', 'Organik Kimya', 'Hidrokarbonlar', 3730),
  ('AYT.KIM.08.03', 'AYT', 'Kimya', 'Organik Kimya', 'Fonksiyonel gruplar', 3740),
  ('AYT.KIM.08.04', 'AYT', 'Kimya', 'Organik Kimya', 'İzomeri', 3750),
  ('AYT.KIM.09.01', 'AYT', 'Kimya', 'Enerji Kaynakları', 'Fosil yakıtlar', 3760),
  ('AYT.KIM.09.02', 'AYT', 'Kimya', 'Enerji Kaynakları', 'Alternatif enerji kaynakları', 3770),
  ('AYT.BIY.01.01', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Sinir sistemi', 3780),
  ('AYT.BIY.01.02', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Endokrin sistem', 3790),
  ('AYT.BIY.01.03', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Duyu organları', 3800),
  ('AYT.BIY.01.04', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Destek ve hareket', 3810),
  ('AYT.BIY.01.05', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Sindirim sistemi', 3820),
  ('AYT.BIY.01.06', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Dolaşım sistemi', 3830),
  ('AYT.BIY.01.07', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Bağışıklık', 3840),
  ('AYT.BIY.01.08', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Solunum sistemi', 3850),
  ('AYT.BIY.01.09', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Boşaltım sistemi', 3860),
  ('AYT.BIY.01.10', 'AYT', 'Biyoloji', 'İnsan Fizyolojisi', 'Üreme sistemi', 3870),
  ('AYT.BIY.02.01', 'AYT', 'Biyoloji', 'Komünite ve Popülasyon Ekolojisi', 'Komünite', 3880),
  ('AYT.BIY.02.02', 'AYT', 'Biyoloji', 'Komünite ve Popülasyon Ekolojisi', 'Popülasyon', 3890),
  ('AYT.BIY.03.01', 'AYT', 'Biyoloji', 'Genden Proteine', 'DNA eşlenmesi', 3900),
  ('AYT.BIY.03.02', 'AYT', 'Biyoloji', 'Genden Proteine', 'Protein sentezi', 3910),
  ('AYT.BIY.03.03', 'AYT', 'Biyoloji', 'Genden Proteine', 'Genetik şifre', 3920),
  ('AYT.BIY.04.01', 'AYT', 'Biyoloji', 'Canlılarda Enerji Dönüşümleri', 'ATP', 3930),
  ('AYT.BIY.04.02', 'AYT', 'Biyoloji', 'Canlılarda Enerji Dönüşümleri', 'Fotosentez', 3940),
  ('AYT.BIY.04.03', 'AYT', 'Biyoloji', 'Canlılarda Enerji Dönüşümleri', 'Kemosentez', 3950),
  ('AYT.BIY.04.04', 'AYT', 'Biyoloji', 'Canlılarda Enerji Dönüşümleri', 'Hücresel solunum', 3960),
  ('AYT.BIY.05.01', 'AYT', 'Biyoloji', 'Bitki Biyolojisi', 'Bitkinin yapısı', 3970),
  ('AYT.BIY.05.02', 'AYT', 'Biyoloji', 'Bitki Biyolojisi', 'Bitkilerde taşıma', 3980),
  ('AYT.BIY.05.03', 'AYT', 'Biyoloji', 'Bitki Biyolojisi', 'Bitkilerde üreme', 3990),
  ('AYT.BIY.06.01', 'AYT', 'Biyoloji', 'Canlılar ve Çevre', 'Biyoteknoloji', 4000),
  ('AYT.BIY.06.02', 'AYT', 'Biyoloji', 'Canlılar ve Çevre', 'Adaptasyon ve evrim', 4010),
  ('AYT.EDB.01.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Edebiyata Giriş', 'Edebiyat ve sanat', 4020),
  ('AYT.EDB.01.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Edebiyata Giriş', 'Metin türleri', 4030),
  ('AYT.EDB.02.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Şiir Bilgisi', 'Nazım birimi ve ölçü', 4040),
  ('AYT.EDB.02.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Şiir Bilgisi', 'Uyak ve redif', 4050),
  ('AYT.EDB.02.03', 'AYT', 'Türk Dili ve Edebiyatı', 'Şiir Bilgisi', 'Söz sanatları', 4060),
  ('AYT.EDB.03.01', 'AYT', 'Türk Dili ve Edebiyatı', 'İslamiyet Öncesi ve Geçiş Dönemi', 'Sözlü ve yazılı ürünler', 4070),
  ('AYT.EDB.03.02', 'AYT', 'Türk Dili ve Edebiyatı', 'İslamiyet Öncesi ve Geçiş Dönemi', 'Geçiş dönemi eserleri', 4080),
  ('AYT.EDB.04.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Halk Edebiyatı', 'Anonim halk edebiyatı', 4090),
  ('AYT.EDB.04.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Halk Edebiyatı', 'Âşık edebiyatı', 4100),
  ('AYT.EDB.04.03', 'AYT', 'Türk Dili ve Edebiyatı', 'Halk Edebiyatı', 'Tekke edebiyatı', 4110),
  ('AYT.EDB.05.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Divan Edebiyatı', 'Nazım biçimleri', 4120),
  ('AYT.EDB.05.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Divan Edebiyatı', 'Divan şairleri', 4130),
  ('AYT.EDB.05.03', 'AYT', 'Türk Dili ve Edebiyatı', 'Divan Edebiyatı', 'Divan nesri', 4140),
  ('AYT.EDB.06.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Tanzimat Edebiyatı', 'Birinci dönem', 4150),
  ('AYT.EDB.06.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Tanzimat Edebiyatı', 'İkinci dönem', 4160),
  ('AYT.EDB.07.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Servetifünun ve Fecriati', 'Servetifünun', 4170),
  ('AYT.EDB.07.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Servetifünun ve Fecriati', 'Fecriati', 4180),
  ('AYT.EDB.08.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Milli Edebiyat', 'Milli edebiyat anlayışı', 4190),
  ('AYT.EDB.08.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Milli Edebiyat', 'Bağımsız şairler', 4200),
  ('AYT.EDB.09.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Cumhuriyet Dönemi', 'Şiir', 4210),
  ('AYT.EDB.09.02', 'AYT', 'Türk Dili ve Edebiyatı', 'Cumhuriyet Dönemi', 'Roman ve hikâye', 4220),
  ('AYT.EDB.09.03', 'AYT', 'Türk Dili ve Edebiyatı', 'Cumhuriyet Dönemi', 'Tiyatro', 4230),
  ('AYT.EDB.10.01', 'AYT', 'Türk Dili ve Edebiyatı', 'Edebi Akımlar', 'Batı edebiyatı akımları', 4240),
  ('AYT.TAR.01.01', 'AYT', 'Tarih', 'Tarih-1', 'Türk-İslam tarihi', 4250),
  ('AYT.TAR.01.02', 'AYT', 'Tarih', 'Tarih-1', 'Osmanlı kültür ve medeniyeti', 4260),
  ('AYT.TAR.01.03', 'AYT', 'Tarih', 'Tarih-1', 'XX. yüzyıl başlarında Osmanlı', 4270),
  ('AYT.TAR.01.04', 'AYT', 'Tarih', 'Tarih-1', 'Milli Mücadele', 4280),
  ('AYT.TAR.01.05', 'AYT', 'Tarih', 'Tarih-1', 'Atatürkçülük', 4290),
  ('AYT.TAR.02.01', 'AYT', 'Tarih', 'Tarih-2', 'İki savaş arası dönem', 4300),
  ('AYT.TAR.02.02', 'AYT', 'Tarih', 'Tarih-2', 'II. Dünya Savaşı', 4310),
  ('AYT.TAR.02.03', 'AYT', 'Tarih', 'Tarih-2', 'Soğuk Savaş', 4320),
  ('AYT.TAR.02.04', 'AYT', 'Tarih', 'Tarih-2', 'Yumuşama dönemi', 4330),
  ('AYT.TAR.02.05', 'AYT', 'Tarih', 'Tarih-2', 'Küreselleşen dünya', 4340),
  ('AYT.COG.01.01', 'AYT', 'Coğrafya', 'Coğrafya-1', 'Ekosistem', 4350),
  ('AYT.COG.01.02', 'AYT', 'Coğrafya', 'Coğrafya-1', 'Nüfus politikaları', 4360),
  ('AYT.COG.01.03', 'AYT', 'Coğrafya', 'Coğrafya-1', 'Türkiye''de ekonomi', 4370),
  ('AYT.COG.01.04', 'AYT', 'Coğrafya', 'Coğrafya-1', 'Türkiye''de tarım, sanayi, ticaret', 4380),
  ('AYT.COG.02.01', 'AYT', 'Coğrafya', 'Coğrafya-2', 'Küresel ortam', 4390),
  ('AYT.COG.02.02', 'AYT', 'Coğrafya', 'Coğrafya-2', 'Bölgeler ve ülkeler', 4400),
  ('AYT.COG.02.03', 'AYT', 'Coğrafya', 'Coğrafya-2', 'Çevre ve toplum', 4410),
  ('AYT.FEL.01.01', 'AYT', 'Felsefe Grubu', 'Mantık', 'Klasik mantık', 4420),
  ('AYT.FEL.01.02', 'AYT', 'Felsefe Grubu', 'Mantık', 'Sembolik mantık', 4430),
  ('AYT.FEL.02.01', 'AYT', 'Felsefe Grubu', 'Psikoloji', 'Psikolojinin temel kavramları', 4440),
  ('AYT.FEL.02.02', 'AYT', 'Felsefe Grubu', 'Psikoloji', 'Öğrenme, bellek, düşünme', 4450),
  ('AYT.FEL.02.03', 'AYT', 'Felsefe Grubu', 'Psikoloji', 'Ruh sağlığı', 4460),
  ('AYT.FEL.03.01', 'AYT', 'Felsefe Grubu', 'Sosyoloji', 'Toplum ve birey', 4470),
  ('AYT.FEL.03.02', 'AYT', 'Felsefe Grubu', 'Sosyoloji', 'Toplumsal yapı', 4480),
  ('AYT.FEL.03.03', 'AYT', 'Felsefe Grubu', 'Sosyoloji', 'Toplumsal kurumlar', 4490),
  ('AYT.FEL.04.01', 'AYT', 'Felsefe Grubu', 'Felsefe Tarihi', 'İlk Çağ felsefesi', 4500),
  ('AYT.FEL.04.02', 'AYT', 'Felsefe Grubu', 'Felsefe Tarihi', 'Orta Çağ felsefesi', 4510),
  ('AYT.FEL.04.03', 'AYT', 'Felsefe Grubu', 'Felsefe Tarihi', 'Yeni Çağ felsefesi', 4520),
  ('AYT.FEL.04.04', 'AYT', 'Felsefe Grubu', 'Felsefe Tarihi', '20. yüzyıl felsefesi', 4530),
  ('AYT.DIN.01.01', 'AYT', 'Din Kültürü', 'Din ve Hayat', 'Dünya ve ahiret', 4540),
  ('AYT.DIN.01.02', 'AYT', 'Din Kültürü', 'Din ve Hayat', 'Kur''an''da bazı kavramlar', 4550),
  ('AYT.DIN.01.03', 'AYT', 'Din Kültürü', 'Din ve Hayat', 'Yaşayan dinler', 4560),
  ('LGS.TUR.01.01', 'LGS', 'Türkçe', 'Sözcükte Anlam', 'Çok anlamlılık', 4570),
  ('LGS.TUR.01.02', 'LGS', 'Türkçe', 'Sözcükte Anlam', 'Deyim ve atasözü', 4580),
  ('LGS.TUR.01.03', 'LGS', 'Türkçe', 'Sözcükte Anlam', 'Söz sanatları', 4590),
  ('LGS.TUR.02.01', 'LGS', 'Türkçe', 'Cümlede Anlam', 'Cümle yorumu', 4600),
  ('LGS.TUR.02.02', 'LGS', 'Türkçe', 'Cümlede Anlam', 'Neden-sonuç, amaç-sonuç', 4610),
  ('LGS.TUR.02.03', 'LGS', 'Türkçe', 'Cümlede Anlam', 'Öznel-nesnel yargı', 4620),
  ('LGS.TUR.03.01', 'LGS', 'Türkçe', 'Paragraf', 'Ana düşünce', 4630),
  ('LGS.TUR.03.02', 'LGS', 'Türkçe', 'Paragraf', 'Yardımcı düşünce', 4640),
  ('LGS.TUR.03.03', 'LGS', 'Türkçe', 'Paragraf', 'Metin türleri', 4650),
  ('LGS.TUR.03.04', 'LGS', 'Türkçe', 'Paragraf', 'Görsel okuma', 4660),
  ('LGS.TUR.04.01', 'LGS', 'Türkçe', 'Fiilimsiler', 'İsim-fiil', 4670),
  ('LGS.TUR.04.02', 'LGS', 'Türkçe', 'Fiilimsiler', 'Sıfat-fiil', 4680),
  ('LGS.TUR.04.03', 'LGS', 'Türkçe', 'Fiilimsiler', 'Zarf-fiil', 4690),
  ('LGS.TUR.05.01', 'LGS', 'Türkçe', 'Cümlenin Ögeleri', 'Temel ögeler', 4700),
  ('LGS.TUR.05.02', 'LGS', 'Türkçe', 'Cümlenin Ögeleri', 'Yardımcı ögeler', 4710),
  ('LGS.TUR.06.01', 'LGS', 'Türkçe', 'Fiilde Çatı', 'Etken-edilgen', 4720),
  ('LGS.TUR.06.02', 'LGS', 'Türkçe', 'Fiilde Çatı', 'Geçişli-geçişsiz', 4730),
  ('LGS.TUR.07.01', 'LGS', 'Türkçe', 'Cümle Türleri', 'Yapısına göre', 4740),
  ('LGS.TUR.07.02', 'LGS', 'Türkçe', 'Cümle Türleri', 'Anlamına göre', 4750),
  ('LGS.TUR.08.01', 'LGS', 'Türkçe', 'Yazım ve Noktalama', 'Yazım kuralları', 4760),
  ('LGS.TUR.08.02', 'LGS', 'Türkçe', 'Yazım ve Noktalama', 'Noktalama işaretleri', 4770),
  ('LGS.TUR.09.01', 'LGS', 'Türkçe', 'Anlatım Bozuklukları', 'Anlam ve yapı bozuklukları', 4780),
  ('LGS.MAT.01.01', 'LGS', 'Matematik', 'Çarpanlar ve Katlar', 'Asal çarpanlar', 4790),
  ('LGS.MAT.01.02', 'LGS', 'Matematik', 'Çarpanlar ve Katlar', 'EBOB-EKOK', 4800),
  ('LGS.MAT.01.03', 'LGS', 'Matematik', 'Çarpanlar ve Katlar', 'Aralarında asal sayılar', 4810),
  ('LGS.MAT.02.01', 'LGS', 'Matematik', 'Üslü İfadeler', 'Tam sayıların kuvvetleri', 4820),
  ('LGS.MAT.02.02', 'LGS', 'Matematik', 'Üslü İfadeler', 'Üslü ifadelerde işlemler', 4830),
  ('LGS.MAT.02.03', 'LGS', 'Matematik', 'Üslü İfadeler', 'Bilimsel gösterim', 4840),
  ('LGS.MAT.03.01', 'LGS', 'Matematik', 'Kareköklü İfadeler', 'Tam kare sayılar', 4850),
  ('LGS.MAT.03.02', 'LGS', 'Matematik', 'Kareköklü İfadeler', 'Kareköklü ifadelerde işlemler', 4860),
  ('LGS.MAT.03.03', 'LGS', 'Matematik', 'Kareköklü İfadeler', 'Gerçek sayılar', 4870),
  ('LGS.MAT.04.01', 'LGS', 'Matematik', 'Veri Analizi', 'Grafik türleri', 4880),
  ('LGS.MAT.04.02', 'LGS', 'Matematik', 'Veri Analizi', 'Grafikleri yorumlama', 4890),
  ('LGS.MAT.05.01', 'LGS', 'Matematik', 'Basit Olayların Olasılığı', 'Olası durumlar', 4900),
  ('LGS.MAT.05.02', 'LGS', 'Matematik', 'Basit Olayların Olasılığı', 'Olasılık hesabı', 4910),
  ('LGS.MAT.06.01', 'LGS', 'Matematik', 'Cebirsel İfadeler ve Özdeşlikler', 'Cebirsel ifadelerle işlemler', 4920),
  ('LGS.MAT.06.02', 'LGS', 'Matematik', 'Cebirsel İfadeler ve Özdeşlikler', 'Özdeşlikler', 4930),
  ('LGS.MAT.06.03', 'LGS', 'Matematik', 'Cebirsel İfadeler ve Özdeşlikler', 'Çarpanlara ayırma', 4940),
  ('LGS.MAT.07.01', 'LGS', 'Matematik', 'Doğrusal Denklemler', 'Birinci dereceden denklemler', 4950),
  ('LGS.MAT.07.02', 'LGS', 'Matematik', 'Doğrusal Denklemler', 'Koordinat sistemi', 4960),
  ('LGS.MAT.07.03', 'LGS', 'Matematik', 'Doğrusal Denklemler', 'Doğrusal ilişkiler', 4970),
  ('LGS.MAT.07.04', 'LGS', 'Matematik', 'Doğrusal Denklemler', 'Eğim', 4980),
  ('LGS.MAT.08.01', 'LGS', 'Matematik', 'Eşitsizlikler', 'Birinci dereceden eşitsizlikler', 4990),
  ('LGS.MAT.09.01', 'LGS', 'Matematik', 'Üçgenler', 'Üçgende kenar-açı', 5000),
  ('LGS.MAT.09.02', 'LGS', 'Matematik', 'Üçgenler', 'Pisagor bağıntısı', 5010),
  ('LGS.MAT.09.03', 'LGS', 'Matematik', 'Üçgenler', 'Üçgen eşitsizliği', 5020),
  ('LGS.MAT.10.01', 'LGS', 'Matematik', 'Eşlik ve Benzerlik', 'Eşlik', 5030),
  ('LGS.MAT.10.02', 'LGS', 'Matematik', 'Eşlik ve Benzerlik', 'Benzerlik', 5040),
  ('LGS.MAT.11.01', 'LGS', 'Matematik', 'Dönüşüm Geometrisi', 'Öteleme', 5050),
  ('LGS.MAT.11.02', 'LGS', 'Matematik', 'Dönüşüm Geometrisi', 'Yansıma', 5060),
  ('LGS.MAT.12.01', 'LGS', 'Matematik', 'Geometrik Cisimler', 'Prizmalar', 5070),
  ('LGS.MAT.12.02', 'LGS', 'Matematik', 'Geometrik Cisimler', 'Silindir', 5080),
  ('LGS.MAT.12.03', 'LGS', 'Matematik', 'Geometrik Cisimler', 'Piramit ve koni', 5090),
  ('LGS.FEN.01.01', 'LGS', 'Fen Bilimleri', 'Mevsimler ve İklim', 'Mevsimlerin oluşumu', 5100),
  ('LGS.FEN.01.02', 'LGS', 'Fen Bilimleri', 'Mevsimler ve İklim', 'İklim ve hava hareketleri', 5110),
  ('LGS.FEN.02.01', 'LGS', 'Fen Bilimleri', 'DNA ve Genetik Kod', 'DNA ve gen', 5120),
  ('LGS.FEN.02.02', 'LGS', 'Fen Bilimleri', 'DNA ve Genetik Kod', 'Kalıtım', 5130),
  ('LGS.FEN.02.03', 'LGS', 'Fen Bilimleri', 'DNA ve Genetik Kod', 'Mutasyon ve modifikasyon', 5140),
  ('LGS.FEN.02.04', 'LGS', 'Fen Bilimleri', 'DNA ve Genetik Kod', 'Adaptasyon', 5150),
  ('LGS.FEN.02.05', 'LGS', 'Fen Bilimleri', 'DNA ve Genetik Kod', 'Biyoteknoloji', 5160),
  ('LGS.FEN.03.01', 'LGS', 'Fen Bilimleri', 'Basınç', 'Katı basıncı', 5170),
  ('LGS.FEN.03.02', 'LGS', 'Fen Bilimleri', 'Basınç', 'Sıvı basıncı', 5180),
  ('LGS.FEN.03.03', 'LGS', 'Fen Bilimleri', 'Basınç', 'Gaz basıncı', 5190),
  ('LGS.FEN.04.01', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Periyodik sistem', 5200),
  ('LGS.FEN.04.02', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Fiziksel ve kimyasal değişimler', 5210),
  ('LGS.FEN.04.03', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Kimyasal tepkimeler', 5220),
  ('LGS.FEN.04.04', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Asitler ve bazlar', 5230),
  ('LGS.FEN.04.05', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Maddenin ısı ile etkileşimi', 5240),
  ('LGS.FEN.04.06', 'LGS', 'Fen Bilimleri', 'Madde ve Endüstri', 'Türkiye''de kimya endüstrisi', 5250),
  ('LGS.FEN.05.01', 'LGS', 'Fen Bilimleri', 'Basit Makineler', 'Kaldıraç', 5260),
  ('LGS.FEN.05.02', 'LGS', 'Fen Bilimleri', 'Basit Makineler', 'Makara', 5270),
  ('LGS.FEN.05.03', 'LGS', 'Fen Bilimleri', 'Basit Makineler', 'Eğik düzlem ve çıkrık', 5280),
  ('LGS.FEN.06.01', 'LGS', 'Fen Bilimleri', 'Enerji Dönüşümleri ve Çevre Bilimi', 'Besin zinciri', 5290),
  ('LGS.FEN.06.02', 'LGS', 'Fen Bilimleri', 'Enerji Dönüşümleri ve Çevre Bilimi', 'Fotosentez ve solunum', 5300),
  ('LGS.FEN.06.03', 'LGS', 'Fen Bilimleri', 'Enerji Dönüşümleri ve Çevre Bilimi', 'Madde döngüleri', 5310),
  ('LGS.FEN.06.04', 'LGS', 'Fen Bilimleri', 'Enerji Dönüşümleri ve Çevre Bilimi', 'Sürdürülebilir kalkınma', 5320),
  ('LGS.FEN.07.01', 'LGS', 'Fen Bilimleri', 'Elektrik Yükleri ve Elektrik Enerjisi', 'Elektriklenme', 5330),
  ('LGS.FEN.07.02', 'LGS', 'Fen Bilimleri', 'Elektrik Yükleri ve Elektrik Enerjisi', 'Elektrik enerjisinin dönüşümü', 5340),
  ('LGS.INK.01.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Bir Kahraman Doğuyor', 'Avrupa''daki gelişmeler', 5350),
  ('LGS.INK.01.02', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Bir Kahraman Doğuyor', 'Mustafa Kemal''in çocukluğu ve öğrenim hayatı', 5360),
  ('LGS.INK.02.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Milli Uyanış', 'I. Dünya Savaşı', 5370),
  ('LGS.INK.02.02', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Milli Uyanış', 'Mondros ve işgaller', 5380),
  ('LGS.INK.02.03', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Milli Uyanış', 'Cemiyetler', 5390),
  ('LGS.INK.03.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Ya İstiklal Ya Ölüm', 'Kongreler', 5400),
  ('LGS.INK.03.02', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Ya İstiklal Ya Ölüm', 'TBMM''nin açılışı', 5410),
  ('LGS.INK.03.03', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Ya İstiklal Ya Ölüm', 'Cepheler ve antlaşmalar', 5420),
  ('LGS.INK.04.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Çağdaş Türkiye Yolunda Adımlar', 'Siyasi alanda inkılaplar', 5430),
  ('LGS.INK.04.02', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Çağdaş Türkiye Yolunda Adımlar', 'Toplumsal alanda inkılaplar', 5440),
  ('LGS.INK.04.03', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Çağdaş Türkiye Yolunda Adımlar', 'Ekonomi ve eğitim', 5450),
  ('LGS.INK.05.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Demokratikleşme Çabaları', 'Çok partili hayata geçiş denemeleri', 5460),
  ('LGS.INK.06.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Atatürk Dönemi Dış Politika', 'Dış politika ilkeleri', 5470),
  ('LGS.INK.06.02', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Atatürk Dönemi Dış Politika', 'Hatay ve Boğazlar', 5480),
  ('LGS.INK.07.01', 'LGS', 'T.C. İnkılap Tarihi ve Atatürkçülük', 'Atatürk''ün Ölümü ve Sonrası', 'II. Dünya Savaşı ve Türkiye', 5490),
  ('LGS.DIN.01.01', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Kader İnancı', 'Kader ve kaza', 5500),
  ('LGS.DIN.01.02', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Kader İnancı', 'İnsanın iradesi', 5510),
  ('LGS.DIN.02.01', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Zekât ve Sadaka', 'Zekât', 5520),
  ('LGS.DIN.02.02', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Zekât ve Sadaka', 'Sadaka ve infak', 5530),
  ('LGS.DIN.03.01', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Din ve Hayat', 'Dinin temel gayesi', 5540),
  ('LGS.DIN.03.02', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Din ve Hayat', 'Akıl ve din', 5550),
  ('LGS.DIN.04.01', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Hz. Muhammed''in Örnekliği', 'Ahlaki örneklik', 5560),
  ('LGS.DIN.05.01', 'LGS', 'Din Kültürü ve Ahlak Bilgisi', 'Kur''an-ı Kerim ve Özellikleri', 'Kur''an''ın ana konuları', 5570),
  ('LGS.ING.01.01', 'LGS', 'İngilizce', 'Ünite Konuları', 'Friendship', 5580),
  ('LGS.ING.01.02', 'LGS', 'İngilizce', 'Ünite Konuları', 'Teen life', 5590),
  ('LGS.ING.01.03', 'LGS', 'İngilizce', 'Ünite Konuları', 'In the kitchen', 5600),
  ('LGS.ING.01.04', 'LGS', 'İngilizce', 'Ünite Konuları', 'On the phone', 5610),
  ('LGS.ING.01.05', 'LGS', 'İngilizce', 'Ünite Konuları', 'The Internet', 5620),
  ('LGS.ING.01.06', 'LGS', 'İngilizce', 'Ünite Konuları', 'Adventures', 5630),
  ('LGS.ING.01.07', 'LGS', 'İngilizce', 'Ünite Konuları', 'Tourism', 5640),
  ('LGS.ING.01.08', 'LGS', 'İngilizce', 'Ünite Konuları', 'Chores', 5650),
  ('LGS.ING.01.09', 'LGS', 'İngilizce', 'Ünite Konuları', 'Science', 5660),
  ('LGS.ING.01.10', 'LGS', 'İngilizce', 'Ünite Konuları', 'Natural forces', 5670);
