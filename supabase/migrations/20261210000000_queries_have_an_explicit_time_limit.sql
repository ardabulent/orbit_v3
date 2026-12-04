-- Sorgu süre sınırı açıkça yazılır (pilot planı R1, 4/4, 2026-12-04).
--
-- Bu değerler bugün zaten yürürlükte: Supabase rolleri böyle kuruyor ve
-- canlıda 2026-12-04'te salt okunur sorguyla ölçüldü (anon 3s,
-- authenticated 8s). Göç davranış DEĞİŞTİRMEZ; yazılma sebebi taşınabilirlik
-- (AGENTS.md kısıt 6, ALTYAPI.md §5): düz Postgres'e (Hetzner) geçilince bu
-- ayarlar sağlayıcıyla birlikte giderdi ve tek bir kötü sorgu bütün bağlantı
-- havuzunu süresiz tutabilirdi. Artık her ortamda göçten gelir.
--
-- Neden bu iki değer:
--   - authenticated 8s: istemcinin istek süre sınırı 15 sn
--     (client/src/lib/supabaseClient.ts). Veritabanı ondan önce keser ve
--     57014 döner; istemci bu kodu tekrar denemez (lib/queryRetry.ts), yükü
--     katlamaz.
--   - anon 3s: girişsiz yol yalnız giriş ekranının hafif çağrılarıdır.
--
-- Bir rapor bir gün 8 sn'yi aşarsa çözüm sınırı yükseltmek değil, o sorguyu
-- özet tabloya taşımaktır (R1b).

alter role authenticated set statement_timeout = '8s';
alter role anon set statement_timeout = '3s';

-- PostgREST rol ayarlarını yeniden okusun.
notify pgrst, 'reload config';
