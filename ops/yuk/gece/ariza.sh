#!/usr/bin/env bash
# T2 gece testi: yük altında arıza.
#
# 500 kişilik karışık yük (merdiven senaryosu, tek basamak, 14 dk) koşarken
# Supabase parçaları sırayla yeniden başlatılır:
#   3. dk  PostgREST (rest)     — API'nin veri kapısı
#   5. dk  realtime              — canlı bildirim
#   7. dk  auth                  — giriş
#   9. dk  veritabanı (db)       — en kötü durum: Postgres çöküp kalkar
# Her olayda API iki saniyede bir yoklanır; "düştü → geri geldi" süresi
# yazılır. Önce ve sonra ana tabloların satır sayısı alınır (yük yazmaya
# devam ettiği için azalma = kayıp).
#
# Çıktı: $KOK/sonuclar/<tur>/ariza/ (olaylar.log, sayim-once/sonra.txt, k6)
# Kullanım (sunucuda): bash ops/yuk/gece/ariza.sh <tur>
set -euo pipefail

TUR="${1:?tur}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
# shellcheck source=/dev/null
source "$KOK/ortam.sh"
CIKTI="$KOK/sonuclar/$TUR/ariza"
mkdir -p "$CIKTI"
OLAY="$CIKTI/olaylar.log"
: >"$OLAY"
olay() { printf '%s %s\n' "$(date +%T)" "$*" | tee -a "$OLAY"; }

say() {
  docker exec -i supabase-db psql -U postgres -d postgres -qtA <<'SQL'
select 'students', count(*) from students
union all select 'attendance_records', count(*) from attendance_records
union all select 'homework_submissions', count(*) from homework_submissions
union all select 'daily_feed_posts', count(*) from daily_feed_posts
union all select 'mistake_entries', count(*) from mistake_entries
union all select 'notifications', count(*) from notifications;
SQL
}

yokla() {
  curl -s -o /dev/null -m 3 -w '%{http_code}' \
    -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
    'http://127.0.0.1:18000/rest/v1/organizations?select=id&limit=1' || true
}

# Yeniden başlatır ve API'nin geri gelişini ölçer.
vur() {
  local kapsayici="$1"
  olay "VURUŞ $kapsayici"
  local bas
  bas="$(date +%s)"
  docker restart "$kapsayici" >/dev/null
  local dustu=0
  for _ in $(seq 1 150); do
    kod="$(yokla)"
    if [ "$kod" != "200" ]; then dustu=1; fi
    if [ "$kod" = "200" ] && [ "$dustu" = 1 ] || { [ "$kod" = "200" ] && [ $(($(date +%s) - bas)) -gt 6 ]; }; then
      break
    fi
    sleep 2
  done
  olay "GERİ $kapsayici $(($(date +%s) - bas))sn son_kod=$kod"
}

say >"$CIKTI/sayim-once.txt"
(
  sleep 180; vur supabase-rest
  sleep 100; vur realtime-dev.supabase-realtime
  sleep 100; vur supabase-auth
  sleep 100; vur supabase-db
) &
vurucu=$!

ORBIT_YUK_AD=ariza bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven MERDIVEN=500 BASAMAK=13m || true
wait "$vurucu" || true
sleep 20
say >"$CIKTI/sayim-sonra.txt"
olay "SAYIM önce→sonra"
paste "$CIKTI/sayim-once.txt" "$CIKTI/sayim-sonra.txt" | tee -a "$OLAY"
