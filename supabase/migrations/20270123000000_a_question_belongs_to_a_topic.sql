-- Bir denemenin sorusu bir konuya aittir (konu bazlı başarı KB1, 2026-12-12).
--
-- Kurum sahibinin kararları (2026-12-12):
--   * dağılım bölüm başına aralıklarla girilir ("1–4 Sayılar"); yayınevinin
--     tablosu Excel'den yapıştırılabilir, başka denemeden kopyalanabilir;
--   * dağılım KİTAPÇIK BAŞINA tutulur: A ve B kitapçığında sorular farklı
--     sıradadır. Dağılımı girilmemiş kitapçığın öğrencisi konu hesabına
--     katılmaz (KB2);
--   * konu adları serbesttir, daha önce yazılanlar öneri olarak çıkar;
--   * konu başarısını sınav sonucunu görenler görür (KB2).
--
-- Biçim: (bölüm, kitapçık) başına tek satır; `ranges` aralık listesidir:
--   [{"first": 1, "last": 4, "topic": "Sayılar"}, ...]
-- Kaydetmek satırı değiştirir, boşaltmak boş liste yazar: satır silinmez.
-- Aralıklar artan sırada, örtüşmeden ve bölümün soru sayısı içinde olmalı;
-- her soruya konu yazmak şart değil (konusu yazılmayan soru hesaba girmez).
--
-- Yazma yalnız `save_exam_topic_map` ile; yetki cevap kâğıdı kaydıyla aynı
-- (yönetici ya da sınavın sınıfını okutan öğretmen). İz: kayıt başına bir
-- olay (`exam.topics_saved`, yalnız sayılar).
--
-- GERİ ALMA: yalnız yapı eklenir, veri değişmez.
--   drop function public.exam_topic_suggestions(uuid);
--   drop function public.exam_topic_map_sources(uuid);
--   drop function public.save_exam_topic_map(uuid, text, jsonb);
--   drop table public.exam_topic_maps;

-- ---------------------------------------------------------------------------
-- 1. Tablo
-- ---------------------------------------------------------------------------

create table public.exam_topic_maps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  exam_id uuid not null references public.exams (id) on delete cascade,
  section_id uuid not null,
  booklet text not null default '' check (booklet ~ '^[A-Z]?$'),
  ranges jsonb not null default '[]'::jsonb check (jsonb_typeof(ranges) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, booklet),
  foreign key (section_id, exam_id)
    references public.exam_sections (id, exam_id) on delete cascade
);

create index exam_topic_maps_organization_idx on public.exam_topic_maps (organization_id);
create index exam_topic_maps_exam_idx on public.exam_topic_maps (exam_id);

create trigger exam_topic_maps_set_updated_at
  before update on public.exam_topic_maps
  for each row execute function public.set_updated_at();

alter table public.exam_topic_maps enable row level security;

revoke all on public.exam_topic_maps from anon, authenticated;
grant select on public.exam_topic_maps to authenticated;
-- CI'daki Supabase yeni tabloya service_role yetkisini kendiliğinden vermiyor.
grant select on public.exam_topic_maps to service_role;

-- Yetki sorgu başına bir kez (`reads_authorized_once`).
-- Görür: yönetici; sınavın sınıfını okutan öğretmen (cevap kâğıdı gelmeden
-- dağılımı girebilsin); sınavda görebildiği bir cevap kâğıdı olan herkes
-- (öğrenci, velisi, öğretmen, "tüm sınıflar" görevlisi — kâğıdın kuralıyla).
create policy exam_topic_maps_select on public.exam_topic_maps
for select to authenticated
using (
  (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    or exists (
      select 1 from public.exam_answer_sheets as kagit
      where kagit.exam_id = exam_topic_maps.exam_id
    )
    or exists (
      select 1 from public.exams as sinav
      where sinav.id = exam_topic_maps.exam_id
        and sinav.class_id = any ((select public.current_user_teaching_class_ids())::uuid[])
    )
  )
  and not (select public.current_user_must_change_password())
);

-- ---------------------------------------------------------------------------
-- 2. Kaydetme
-- ---------------------------------------------------------------------------

create function public.save_exam_topic_map(
  target_section_id uuid,
  target_booklet text,
  new_ranges jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  bolum public.exam_sections;
  sinav public.exams;
  yetkili boolean;
  aralik_sayisi integer;
  temiz jsonb;
begin
  select * into bolum
  from public.exam_sections as section_row
  where section_row.id = target_section_id
    and section_row.archived_at is null;

  if not found then
    raise exception 'Sınav bölümü bulunamadı.' using errcode = '23503';
  end if;

  select * into sinav
  from public.exams as exam_row
  where exam_row.id = bolum.exam_id
    and exam_row.archived_at is null;

  if not found then
    raise exception 'Sınav bulunamadı.' using errcode = '23503';
  end if;

  yetkili := public.current_user_has_membership(
               sinav.organization_id, null, array['admin']::public.app_role[]
             )
             or (sinav.class_id is not null
                 and public.current_user_teaches_class(sinav.class_id));

  if not yetkili or public.current_user_must_change_password() then
    raise exception 'Bu sınavın konu dağılımını kaydetme yetkiniz yok.'
      using errcode = '42501',
            hint = 'Konu dağılımını kurum yöneticisi veya sınavın sınıfını okutan öğretmen girebilir.';
  end if;

  if coalesce(target_booklet, '') !~ '^[A-Z]?$' then
    raise exception 'Kitapçık tek büyük harf olmalı.' using errcode = '22023';
  end if;

  if jsonb_typeof(new_ranges) is distinct from 'array' then
    raise exception 'Konu dağılımı bir liste olmalı.' using errcode = '22023';
  end if;

  if jsonb_array_length(new_ranges) > 250 then
    raise exception 'Bir bölümde en çok 250 konu aralığı olabilir.' using errcode = '22023';
  end if;

  -- Her aralık: tam sayı sınırlar, 1 ≤ ilk ≤ son ≤ soru sayısı, konu 1–80
  -- karakter (baştaki/sondaki boşluk atılır).
  if exists (
    select 1
    from jsonb_array_elements(new_ranges) as girdi
    where jsonb_typeof(girdi) is distinct from 'object'
       or jsonb_typeof(girdi -> 'first') is distinct from 'number'
       or jsonb_typeof(girdi -> 'last') is distinct from 'number'
       or jsonb_typeof(girdi -> 'topic') is distinct from 'string'
       or (girdi ->> 'first') !~ '^[0-9]{1,3}$'
       or (girdi ->> 'last') !~ '^[0-9]{1,3}$'
       or (girdi ->> 'first')::integer < 1
       or (girdi ->> 'last')::integer < (girdi ->> 'first')::integer
       or (girdi ->> 'last')::integer > bolum.question_count
       or char_length(btrim(girdi ->> 'topic')) not between 1 and 80
  ) then
    raise exception 'Konu aralığı geçersiz: soru numaraları 1 ile % arasında, konu adı 1–80 karakter olmalı.',
      bolum.question_count
      using errcode = '22023';
  end if;

  -- Örtüşme: sıralı listede her aralık bir öncekinin bittiği yerden sonra
  -- başlamalı.
  if exists (
    select 1
    from (
      select (girdi ->> 'first')::integer as ilk,
             lag((girdi ->> 'last')::integer) over (
               order by (girdi ->> 'first')::integer
             ) as onceki_son
      from jsonb_array_elements(new_ranges) as girdi
    ) as sirali
    where sirali.ilk <= sirali.onceki_son
  ) then
    raise exception 'Konu aralıkları örtüşüyor: bir soru iki konuya yazılamaz.'
      using errcode = '22023';
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'first', (girdi ->> 'first')::integer,
               'last', (girdi ->> 'last')::integer,
               'topic', btrim(girdi ->> 'topic')
             )
             order by (girdi ->> 'first')::integer
           ),
           '[]'::jsonb
         )
    into temiz
  from jsonb_array_elements(new_ranges) as girdi;

  aralik_sayisi := jsonb_array_length(temiz);

  insert into public.exam_topic_maps
    (organization_id, exam_id, section_id, booklet, ranges)
  values
    (sinav.organization_id, sinav.id, bolum.id, coalesce(target_booklet, ''), temiz)
  on conflict (section_id, booklet) do update
    set ranges = excluded.ranges;

  insert into public.audit_events (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  values (
    sinav.organization_id,
    auth.uid(),
    'exam.topics_saved',
    'exam',
    sinav.id,
    jsonb_build_object(
      'section_id', bolum.id,
      'booklet', coalesce(target_booklet, ''),
      'ranges', aralik_sayisi
    )
  );

  return aralik_sayisi;
end;
$$;

comment on function public.save_exam_topic_map(uuid, text, jsonb) is
  'Bölümün (kitapçık başına) soru→konu dağılımı (KB1). Yetki cevap kâğıdı kaydıyla aynı; kayıt başına tek iz.';

revoke all on function public.save_exam_topic_map(uuid, text, jsonb) from public, anon;
grant execute on function public.save_exam_topic_map(uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. "Başka denemeden kopyala" — aynı ders, aynı soru sayısı
-- ---------------------------------------------------------------------------

-- Çağıranın yetkisiyle çalışır (invoker): yalnız görebildiği dağılımlar
-- gelir. Aynı dersin (ders yoksa aynı bölüm adının) aynı soru sayılı
-- bölümleri, en yeni sınav önce.
create function public.exam_topic_map_sources(target_section_id uuid)
returns table (
  exam_id uuid,
  exam_name text,
  exam_date date,
  section_name text,
  booklet text,
  ranges jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select sinav.id, sinav.name, sinav.exam_date, kaynak.name, harita.booklet, harita.ranges
  from public.exam_sections as hedef
  join public.exam_sections as kaynak
    on kaynak.organization_id = hedef.organization_id
   and kaynak.id <> hedef.id
   and kaynak.question_count = hedef.question_count
   and kaynak.archived_at is null
   and (
     (hedef.subject_id is not null and kaynak.subject_id = hedef.subject_id)
     or (hedef.subject_id is null and lower(kaynak.name) = lower(hedef.name))
   )
  join public.exam_topic_maps as harita on harita.section_id = kaynak.id
  join public.exams as sinav on sinav.id = kaynak.exam_id and sinav.archived_at is null
  where hedef.id = target_section_id
    and jsonb_array_length(harita.ranges) > 0
  order by sinav.exam_date desc nulls last, sinav.name, harita.booklet
  limit 20;
$$;

revoke all on function public.exam_topic_map_sources(uuid) from public, anon;
grant execute on function public.exam_topic_map_sources(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Konu önerisi — kurumda daha önce yazılmış konular
-- ---------------------------------------------------------------------------

-- Invoker: görebildiği dağılımlardan. Aynı ders önce, sonra sıklık.
create function public.exam_topic_suggestions(target_section_id uuid)
returns table (topic text)
language sql
stable
security invoker
set search_path = ''
as $$
  with hedef as (
    select organization_id, subject_id from public.exam_sections where id = target_section_id
  )
  select konu.topic
  from (
    select aralik ->> 'topic' as topic,
           bool_or(kaynak.subject_id is not distinct from hedef.subject_id) as ayni_ders,
           count(*) as sayi
    from hedef
    join public.exam_topic_maps as harita on harita.organization_id = hedef.organization_id
    join public.exam_sections as kaynak on kaynak.id = harita.section_id
    cross join lateral jsonb_array_elements(harita.ranges) as aralik
    group by aralik ->> 'topic'
  ) as konu
  order by konu.ayni_ders desc, konu.sayi desc, konu.topic
  limit 200;
$$;

revoke all on function public.exam_topic_suggestions(uuid) from public, anon;
grant execute on function public.exam_topic_suggestions(uuid) to authenticated;
