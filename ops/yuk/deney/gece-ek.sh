#!/usr/bin/env bash
# Gece kuyruğunun eki: havuz denemeleri (d5, d6) ilk koşuda doğrulama
# satırındaki bir hata yüzünden ölçüm yapmadan durdu. Kuyruk bitince bunlar
# yeniden koşulur, sonra test yığını yine durdurulur.
# Kullanım (sunucuda): bash ops/yuk/deney/gece-ek.sh <t3a1.sql>
set -uo pipefail
T3A1="${1:?T3a-1 göç dosyası}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
MERDIVEN=(MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s)
(cd "$KOK/supabase" && docker compose start >/dev/null 2>&1)
for deneme in "d5b-havuz20 20" "d6b-havuz80 80"; do
  read -r ad havuz <<<"$deneme"
  echo "[ek] $ad başladı $(date +%T)"
  bash "$DEPO/ops/yuk/tur.sh" L "$KOK/sonuclar/L/$ad-tur" >/dev/null 2>&1 || { echo "[ek] $ad: tur kurulamadı"; continue; }
  if env AD="$ad" ESDEGER=0 PG_AYAR="jit=off" REST_HAVUZ="$havuz" \
    bash "$DEPO/ops/yuk/deney/c.sh" L "$T3A1" "${MERDIVEN[@]}"; then
    echo "[ek] $ad bitti $(date +%T)"
  else
    echo "[ek] $ad HATA verdi $(date +%T)"
  fi
done
docker rm -f supabase-katman >/dev/null 2>&1 || true
(cd "$KOK/supabase" && docker compose stop >/dev/null 2>&1) && echo "[ek] test yığını durduruldu"
echo "[ek] EK-BITTI $(date +%T)"
