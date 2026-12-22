#!/usr/bin/env bash
# Bekleme anatomisi (T3 U1, YALNIZ test kurulumu): durdurulana kadar her
# saniye iki ölçü yazar.
#   <cikti>/bekleme-db.csv     zaman,durum,bekleme_turu,bekleme,sayi
#                              (pg_stat_activity, istemci bağlantıları)
#   <cikti>/bekleme-rest.csv   zaman,olcu,deger (PostgREST yönetim kapısı
#                              /metrics: pgrst_db_pool_* — havuzda bekleyen,
#                              boş, en çok, zaman aşımı)
# PostgREST'in yönetim kapısı kapsayıcının içinde yalnız [::1]:3001'i dinler
# (localhost IPv4'e çözülünce bağlantı reddedilir); dışarı açılmaz, okuyucu
# onun ağ alanında koşar (busybox, sunucuda hazır).
# Kullanım: bash ops/yuk/bekleme-ornekle.sh <cikti> &  …  kill $!
set -euo pipefail
# Örnekleyici anlık hatada durmamalı (ölçüm sürerken bir psql çağrısı düşebilir):
# hata verebilecek komutlar `|| true` ile açıkça toleranslı (yukTakimi kuralı).
CIKTI="${1:?çıktı klasörü}"
mkdir -p "$CIKTI"
echo "zaman,durum,bekleme_turu,bekleme,sayi" >"$CIKTI/bekleme-db.csv"
echo "zaman,olcu,deger" >"$CIKTI/bekleme-rest.csv"
docker rm -f orbit-yuk-bekleme >/dev/null 2>&1 || true
docker run -d --rm --name orbit-yuk-bekleme --network container:"${ORBIT_YUK_REST:-supabase-rest}" -e METRIK="${ORBIT_YUK_REST_METRIK:-http://[::1]:3001/metrics}" --memory 64m \
  busybox:musl sh -c 'while true; do date +%s; wget -qO- "$METRIK" | grep "^pgrst_db_pool"; echo ---; sleep 1; done' >/dev/null
durdur() { docker rm -f orbit-yuk-bekleme >/dev/null 2>&1 || true; exit 0; }
trap durdur TERM INT
( docker logs -f orbit-yuk-bekleme 2>/dev/null | awk -v f="$CIKTI/bekleme-rest.csv" '
    /^[0-9]+$/ { t=$1; next } /^---/ { fflush(f); next }
    { split($0, a, " "); print t "," a[1] "," a[2] >> f }' ) &
while true; do
  docker exec "${ORBIT_YUK_DB:-supabase-db}" psql -U supabase_admin -d postgres -qtA -F, -c "
    select extract(epoch from now())::bigint, coalesce(state, '-'), coalesce(wait_event_type, '-'),
           coalesce(wait_event, '-'), count(*)
    from pg_stat_activity where backend_type = 'client backend' and pid <> pg_backend_pid()
    group by 2, 3, 4" >>"$CIKTI/bekleme-db.csv" 2>/dev/null || true
  sleep 1
done
