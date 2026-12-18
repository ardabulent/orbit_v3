#!/usr/bin/env bash
# 2026-12-19 — Sorgu turu 6: dikkat listesinin sınıf ortalaması sınıf kümesi
# başına bir kez (göç 20270226000000). Sonuç: sonuc-2026-12-17.md §14.
# YALNIZ test kurulumunda. Deney dalı sunucudaki depo kopyasına birleştirilmiş olmalı.
#   1. Yığın + tur L; merdiven önce (göç yok)
#   2. goc-yukle.sh (göç defterine yazılarak); merdiven sonra; yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra18] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra18] $ad bitti $(date +%T)"
}
bitir() {
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA18-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra18] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p6-tur >$KOK/sonuclar/sira18-tur.log 2>&1 \
  || { echo "[sıra18] tur kurulamadı"; tail -5 $KOK/sonuclar/sira18-tur.log; exit 1; }
echo "[sıra18] tur L $(date +%T)"
docker restart supabase-rest >/dev/null; sleep 15
kos p6-once merdiven MERDIVEN=100,300,500,700 BASAMAK=4m ZAMAN_ASIMI=60s

bash ops/yuk/goc-yukle.sh >$KOK/sonuclar/sira18-goc.log 2>&1 \
  || { echo "[sıra18] göç uygulanamadı"; tail -5 $KOK/sonuclar/sira18-goc.log; exit 1; }
echo "[sıra18] göç: $(tail -1 $KOK/sonuclar/sira18-goc.log) $(date +%T)"
docker restart supabase-rest >/dev/null; sleep 15
kos p6-sonra merdiven MERDIVEN=100,300,500,700 BASAMAK=4m ZAMAN_ASIMI=60s
