#!/usr/bin/env bash
# 2026-12-19 — Giriş fırtınası, yük aracından bağımsız sondayla (sira21'in ardından).
# sira21'de 700 kişilik giriş fırtınası giriş p95 7,5 sn verdi; ama k6'nın iki
# çekirdeği baştan sona %100'dü, yığın %40–60. Süre sunucunun mu, aracın mı?
# Sonda (giris-sondasi.sh) yığın çekirdeklerinden saniyede iki giriş dener.
#   1. boşta 60 sn sonda (taban)
#   2. 700 kişilik fırtına + sonda
#   3. 350 kişilik fırtına + sonda (aracın yükü yarıya inince k6'nın ölçtüğü ne olur)
# Sonuç: sonuc-2026-12-17.md §17.2. YALNIZ test kurulumunda.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
echo "[sıra22] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1
bitir() { kill $SONDA 2>/dev/null; (cd $SB && docker compose stop >/dev/null 2>&1); echo "SIRA22-BITTI $(date '+%F %T')"; }
trap bitir EXIT
(cd $SB && docker compose start >/dev/null 2>&1); sleep 40

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/giris-sondasi.sh $L/$ad-sonda.csv & SONDA=$!
  bash ops/yuk/cekirdek-ornekle.sh $L/$ad-cekirdek.csv & local c=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@" ISTEMCI_ONBELLEK=1 ZAMAN_ASIMI=60s
  kill $SONDA $c 2>/dev/null; wait $SONDA $c 2>/dev/null
  echo "[sıra22] $ad bitti $(date +%T)"
}
tur() {
  bash ops/yuk/tur.sh L $L/$1 >$KOK/sonuclar/sira22-$1.log 2>&1 \
    || { echo "[sıra22] tur kurulamadı"; exit 1; }
  docker restart supabase-rest >/dev/null; sleep 15
  echo "[sıra22] tur $1 $(date +%T)"
}

tur g-tur1
bash ops/yuk/giris-sondasi.sh $L/g-bosta-sonda.csv & SONDA=$!; sleep 60; kill $SONDA; wait $SONDA 2>/dev/null
echo "[sıra22] boşta sonda bitti $(date +%T)"
kos g-giris700 giris KISI=700
tur g-tur2
kos g-giris350 giris KISI=350
