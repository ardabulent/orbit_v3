#!/usr/bin/env bash
# T2 yük testi: kendi kurulan Supabase'e sahte veriyi koyar ve k6'nın
# kullanacağı hesap listesini çıkarır.
#
# Örnek veri üreticisi `ORBIT_TOHUM_PROFIL=yuk` ile koşar: dört küçük kurum
# ve 1000 öğrencilik yük kurumu, ders yılı uzunluğunda geçmiş. Veri arayüzün
# yolundan (sunucu fonksiyonları, RPC, RLS) yazılır. Yalnız 127.0.0.1'e
# yazar (`scripts/yerel/hedef.mjs`).
#
# Kullanım (sunucuda, kur.sh'tan sonra): bash ops/yuk/tohumla.sh
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$KOK/ortam.sh"
mkdir -p "$KOK/veri"

cd "$DEPO"
baslangic="$(date +%s)"
ORBIT_TOHUM_PROFIL=yuk node scripts/yerel-tohum-coklu.mjs | grep -vE '^\s{2}'
node scripts/yuk/hesaplar.mjs "$KOK/veri/hesaplar.json"
chmod 600 "$KOK/veri/hesaplar.json"
printf '[tohum] %s sn sürdü\n' "$(($(date +%s) - baslangic))"
docker exec -i supabase-db psql -U postgres -d postgres -qtA -c "vacuum analyze;"
