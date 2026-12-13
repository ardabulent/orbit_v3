-- Haftalık veritabanı güvenlik ve sağlık denetimi (M1 ek otomasyonu, 2026-12-13).
-- `.github/workflows/veritabani-denetimi.yml` canlıya SALT OKUNUR bağlanıp koşturur.
--
-- Neden ayrıca: `supabase/tests/database/` aynı kuralların bir kısmını göçlerden
-- kurulan test veritabanında sınıyor. Panelden elle yapılan bir değişiklik
-- (sapma) orada görünmez; burada görünür.
--
-- Çıktı: her bulgu bir satır — seviye (uyari | bilgi), kontrol, nesne, açıklama.
-- `uyari` satırı varsa iş kırmızı biter. Yeni bir kontrol eklerken: önce canlıda
-- bugün kaç satır döndüğüne bak; bilinçli istisnayı burada `not in` ile ve
-- gerekçesiyle yaz, uyarıyı susturmak için seviyeyi düşürme.
--
-- Göç sapması bu dosyada değil, iş tanımında `canli` dalının göç listesiyle
-- karşılaştırılır.

begin transaction read only;

with
-- 1. public şemasında satır güvenliği (RLS) kapalı tablo: istemci anahtarıyla
--    her satır okunur/yazılır. Kiracı ayrımı tamamen RLS'e dayanıyor.
rls_kapali as (
  select 'uyari'::text as seviye, 'rls-kapali'::text as kontrol,
         format('%I.%I', n.nspname, c.relname) as nesne,
         'Satır güvenliği kapalı: istemci anahtarı bütün satırları görür.'::text as aciklama
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
),
-- 2. RLS açık ama hiç kural yok: istemciye tamamen kapalı. Çoğunlukla bilinçli
--    (yalnız sunucu fonksiyonlarının eriştiği tablolar); listelenir, alarm değil.
rls_kuralsiz as (
  select 'bilgi', 'rls-kuralsiz', format('%I.%I', n.nspname, c.relname),
         'RLS açık, kural yok: istemciye kapalı (yalnız sunucu fonksiyonları erişir).'
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
    and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
),
-- 3. search_path'i sabitlenmemiş security definer fonksiyon: çağıran kendi
--    şemasına aynı adlı nesne koyup fonksiyonu kendi koduna yönlendirebilir.
definer_search_path as (
  select 'uyari', 'definer-search-path',
         format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)),
         'security definer ama search_path sabit değil.'
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and (p.proconfig is null or not exists (
      select 1 from unnest(p.proconfig) a where a like 'search_path=%'))
),
-- 4. security_invoker'sız görünüm: görünüm sahibinin yetkisiyle okur, RLS'i atlar.
gorunum_invoker as (
  select 'uyari', 'gorunum-rls-atliyor', format('%I.%I', n.nspname, c.relname),
         'Görünüm security_invoker değil: sahibinin yetkisiyle okur, RLS uygulanmaz.'
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and not coalesce(
      (select bool_or(o in ('security_invoker=true', 'security_invoker=on'))
       from unnest(c.reloptions) o), false)
),
-- 5. public şemasına kurulmuş eklenti: fonksiyonları API'de açığa çıkar.
eklenti_public as (
  select 'uyari', 'eklenti-public', e.extname,
         'Eklenti public şemasında; extensions şemasına taşınmalı.'
  from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where n.nspname = 'public'
),
-- 6. Birincil anahtarı olmayan tablo: çoğaltma ve güncelleme sorunları.
birincil_yok as (
  select 'bilgi', 'birincil-anahtar-yok', format('%I.%I', n.nspname, c.relname),
         'Birincil anahtar yok.'
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
    and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'p')
),
-- 7. Dizinsiz yabancı anahtar: üst satır silinince/güncellenince tablo baştan
--    sona taranır; kurum büyüdükçe yavaşlar.
dizinsiz_fk as (
  select 'bilgi', 'dizinsiz-yabanci-anahtar',
         format('%I.%I (%s)', n.nspname, c.relname, k.conname),
         'Yabancı anahtar sütunlarında dizin yok.'
  from pg_constraint k
  join pg_class c on c.oid = k.conrelid
  join pg_namespace n on n.oid = c.relnamespace
  where k.contype = 'f' and n.nspname = 'public'
    and not exists (
      select 1 from pg_index i
      where i.indrelid = k.conrelid
        and (i.indkey::int2[])[0:cardinality(k.conkey) - 1] @> k.conkey
    )
)
select * from rls_kapali
union all select * from definer_search_path
union all select * from gorunum_invoker
union all select * from eklenti_public
union all select * from rls_kuralsiz
union all select * from birincil_yok
union all select * from dizinsiz_fk
order by 1 desc, 2, 3;

rollback;
