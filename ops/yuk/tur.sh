#!/usr/bin/env bash
# T2 yük testi: test edilen sistemi bir sunucu boyutuna daraltır.
#
#   S  tek sunucu, 2 çekirdek / 4 GB
#   M  tek sunucu, 4 çekirdek / 8 GB
#   L  tek sunucu, 6 çekirdek / 12 GB
#   I  iki sunucu: veritabanı 3 çekirdek / 6 GB, öteki parçalar 3 / 6
#
# Sınır, `docker-compose.yuk.yml`'nin parçaları yerleştirdiği systemd
# gruplarına konur (`orbit-yuk.slice` ve iki çocuğu); böylece bellek ve
# işlemci bütün parçaların toplamına uygulanır. Çekirdek 6–7 yük üretecine
# kalır. Sınırlar `--runtime`'dır: sunucu yeniden başlarsa kalkar.
#
# Postgres ayarları ve PostgREST havuzu da turun belleğine göre yazılır;
# değerler sonuç klasörüne `tur.json` olarak düşer (rapora girer).
#
# Kullanım: bash ops/yuk/tur.sh S <sonuc-klasoru>
set -euo pipefail

TUR="${1:?tur adı: S, M, L ya da I}"
CIKTI="${2:?sonuç klasörü}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
SB="$KOK/supabase"
mkdir -p "$CIKTI"

case "$TUR" in
  S) ust=0-1 ust_bellek=4G db=0-1 db_bellek=infinity api=0-1 api_bellek=infinity pg_gb=4 havuz=20 ;;
  M) ust=0-3 ust_bellek=8G db=0-3 db_bellek=infinity api=0-3 api_bellek=infinity pg_gb=8 havuz=30 ;;
  L) ust=0-5 ust_bellek=12G db=0-5 db_bellek=infinity api=0-5 api_bellek=infinity pg_gb=12 havuz=40 ;;
  I) ust=0-5 ust_bellek=12G db=0-2 db_bellek=6G api=3-5 api_bellek=6G pg_gb=6 havuz=30 ;;
  # J (gece eklendi): iki sunucu, çekirdekler ölçülen yüke göre — I turunda
  # işlemcinin ~%85'i veritabanındaydı. Veritabanı 5 çekirdek/10 GB, API 1/2.
  J) ust=0-5 ust_bellek=12G db=0-4 db_bellek=10G api=5 api_bellek=2G pg_gb=10 havuz=40 ;;
  *) printf '[tur] bilinmeyen tur: %s (S, M, L, I, J)\n' "$TUR" >&2; exit 1 ;;
esac

# Postgres'e düşen bellek: tek sunucuda makinenin tamamı paylaşılır, iki
# sunucuda veritabanı makinesinin tamamı. Yaygın başlangıç oranları:
# shared_buffers %25, effective_cache_size %60.
paylasim_mb=$((pg_gb * 1024 / 4))
onbellek_mb=$((pg_gb * 1024 * 6 / 10))

systemctl set-property --runtime orbit-yuk.slice AllowedCPUs="$ust" MemoryMax="$ust_bellek"
systemctl set-property --runtime orbit-yuk-db.slice AllowedCPUs="$db" MemoryMax="$db_bellek"
systemctl set-property --runtime orbit-yuk-api.slice AllowedCPUs="$api" MemoryMax="$api_bellek"

docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 <<SQL
alter system set shared_buffers = '${paylasim_mb}MB';
alter system set effective_cache_size = '${onbellek_mb}MB';
alter system set work_mem = '8MB';
alter system set max_connections = 200;
SQL

if grep -q '^ORBIT_YUK_REST_HAVUZ=' "$SB/.env"; then
  sed -i "s|^ORBIT_YUK_REST_HAVUZ=.*|ORBIT_YUK_REST_HAVUZ=${havuz}|" "$SB/.env"
else
  printf 'ORBIT_YUK_REST_HAVUZ=%s\n' "$havuz" >>"$SB/.env"
fi

# Postgres ayarı yeniden başlatma ister; havuz değişikliği kapsayıcıyı
# yeniden yaratır. Ardından hepsi baştan başlar ki bağlantılar tazelensin.
# Depodaki katmanın güncel hâli (gece eklenen ayarlar dahil) her turda kopyalanır.
cp "$(cd "$(dirname "$0")" && pwd)/docker-compose.yuk.yml" "$SB/docker-compose.yuk.yml"
(cd "$SB" && docker compose up -d && docker compose restart)
# Hazır olma: servis anahtarıyla gerçek bir tablo sorgusu (PostgREST'in kök
# adresi anonim anahtara 403 döner).
SERVIS="$(grep '^SERVICE_ROLE_KEY=' "$SB/.env" | cut -d= -f2-)"
for _ in $(seq 1 90); do
  kod="$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $SERVIS" -H "Authorization: Bearer $SERVIS" \
    'http://127.0.0.1:18000/rest/v1/organizations?select=id&limit=1' || true)"
  [ "$kod" = "200" ] && break
  sleep 2
done
[ "$kod" = "200" ] || { printf '[tur] API 3 dakikada hazır olmadı (HTTP %s)\n' "$kod" >&2; exit 1; }

# Canlı bildirim (realtime) kurum sınırı: kendi kurulumun varsayılanı 200 eşzamanlı
# bağlantıdır ve her yeniden başlatmada geri yazılır (SEED_SELF_HOST=true). Bu adım
# eskiden yalnız gece kuyruğundaydı; 17 Aralık gecesi tur yeniden kurulunca sınır 200'e
# döndü ve 700 kişilik canlı senaryonun 500'ü "Too many connected users" ile reddedildi
# (ops/yuk/sonuc-2026-12-17.md §7). Kapsayıcı yeniden başlatılmaz (yine sıfırlanır);
# tablo güncellenir, realtime önbelleği tazelenince (~2 dk) yeni sınır geçerli olur.
#
# 2026-12-17 öğle: realtime API'den geç açılırsa tohumlaması güncellememizin ÜSTÜNE
# yazıyordu (sıra 12 bu yüzden "200" ile durdu). Artık önce realtime'ın sağlıklı
# olması beklenir, sonra yazılır ve 2 dk sonra okunur; tutmazsa üç kez denenir.
canli_sinir=2000
for _ in $(seq 1 90); do
  [ "$(docker inspect -f '{{.State.Health.Status}}' realtime-dev.supabase-realtime 2>/dev/null)" = "healthy" ] && break
  sleep 2
done
okunan=""
for _ in 1 2 3; do
  docker exec supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 -c \
    "update _realtime.tenants set max_concurrent_users = ${canli_sinir}, max_joins_per_second = 1000,
       max_events_per_second = 5000, updated_at = now()" >/dev/null
  sleep 120
  okunan="$(docker exec supabase-db psql -U supabase_admin -d postgres -qtAc 'select min(max_concurrent_users) from _realtime.tenants')"
  [ "$okunan" = "$canli_sinir" ] && break
done
[ "$okunan" = "$canli_sinir" ] || { printf '[tur] canlı bildirim sınırı yazılamadı (%s)\n' "$okunan" >&2; exit 1; }

jq -n --arg tur "$TUR" --arg ust "$ust" --arg ust_bellek "$ust_bellek" \
  --arg db "$db" --arg db_bellek "$db_bellek" --arg api "$api" --arg api_bellek "$api_bellek" \
  --argjson shared_buffers_mb "$paylasim_mb" --argjson effective_cache_size_mb "$onbellek_mb" \
  --argjson rest_havuz "$havuz" --argjson canli_sinir "$canli_sinir" \
  '{tur:$tur, cekirdek:$ust, bellek:$ust_bellek, db:{cekirdek:$db, bellek:$db_bellek},
    api:{cekirdek:$api, bellek:$api_bellek},
    postgres:{shared_buffers_mb:$shared_buffers_mb, effective_cache_size_mb:$effective_cache_size_mb,
              work_mem:"8MB", max_connections:200},
    postgrest_havuzu:$rest_havuz, canli_bildirim_siniri:$canli_sinir}' >"$CIKTI/tur.json"
printf '[tur] %s hazır: çekirdek %s, bellek %s\n' "$TUR" "$ust" "$ust_bellek"
