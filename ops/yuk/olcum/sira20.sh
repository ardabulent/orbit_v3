#!/usr/bin/env bash
# 2026-12-19 — Kapasite merdiveni: kişi başına kaç çekirdek? İki kip:
#   gerçekçi  ISTEMCI_ONBELLEK=1 (uygulamanın 60 sn önbelleği: aynı okuma 60 sn
#             içinde tekrar gitmez; main.tsx staleTime)
#   kötümser  her sekme açılışı soğuk (sorgu turlarının merdiveni)
# Her kipten önce tur yeniden kurulur (aynı turda art arda koşu kayar,
# TECRUBELER §1.12). Merdiven alttan başlar. Yanında çekirdek örneklemesi.
# 2.000 kişi koşulmaz: k6'nın iki çekirdeği 700'de ~%70; ihtiyaç eğriden hesaplanır.
# Sonuç: sonuc-2026-12-17.md §16. YALNIZ test kurulumunda.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
echo "[sıra20] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  bash ops/yuk/cekirdek-ornekle.sh $L/$ad-cekirdek.csv & local c=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o $c 2>/dev/null; wait $o $c 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra20] $ad bitti $(date +%T)"
}
tur() {
  bash ops/yuk/tur.sh L $L/$1 >$KOK/sonuclar/sira20-$1.log 2>&1 \
    || { echo "[sıra20] tur kurulamadı"; tail -5 $KOK/sonuclar/sira20-$1.log; exit 1; }
  docker restart supabase-rest >/dev/null; sleep 15
  echo "[sıra20] tur $1 $(date +%T)"
}
bitir() {
  (cd $SB && docker compose stop >/dev/null 2>&1)
  echo "SIRA20-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $SB && docker compose start >/dev/null 2>&1); sleep 40
M=100,200,300,400,500,700,1000
tur k-tur1; kos k-gercekci merdiven MERDIVEN=$M BASAMAK=4m ZAMAN_ASIMI=60s ISTEMCI_ONBELLEK=1
tur k-tur2; kos k-kotumser merdiven MERDIVEN=$M BASAMAK=4m ZAMAN_ASIMI=60s
