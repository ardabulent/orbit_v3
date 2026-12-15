-- T3 "derse" senaryosu (YALNIZ test kurulumu): yük kurumunun her sınıfına
-- bugün, şu an süren bir çevrim içi ders açar (5 dk önce başladı, bitişsiz =
-- 1 saat) ve bağlantısını koyar. Çıktı: {sınıf: ders} JSON (k6 DERSLER).
-- Program çakışma denetimlerine takılmasın diye tetikleyicisiz yazılır;
-- derse-temizle.sql bu satırları ve katılımları siler.
set session_replication_role = replica;
with kurum as (select id from public.organizations where slug = 'yuk-kurumu'),
yeni as (
  insert into public.schedule_entries (organization_id, class_id, title, day_of_week, starts_at)
  select s.organization_id, s.id, 'T3 yük canlı dersi',
         extract(isodow from public.orbit_today())::smallint,
         date_trunc('minute', (now() at time zone 'Europe/Istanbul') - interval '5 minutes')::time
  from public.classes as s
  where s.organization_id = (select id from kurum) and s.archived_at is null
  returning id, organization_id, class_id
),
baglanti as (
  insert into public.online_lesson_links (entry_id, organization_id, url)
  select yeni.id, yeni.organization_id, 'https://ders.example.test/' || yeni.id
  from yeni
  returning entry_id
)
select json_object_agg(yeni.class_id, yeni.id) from yeni join baglanti on baglanti.entry_id = yeni.id;
