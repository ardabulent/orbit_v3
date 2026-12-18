#!/usr/bin/env bash
# 2026-12-18 — Sorgu turu 5: Haftalık Rapor'un devamı sayaçtan (ön yüz değişikliği).
# Değişiklik ön yüzde olduğu için "sonra" = kaydın yeni uygulamayla yeniden
# alınması; veritabanı aynı (sira16'nın tabanı). Kayıt öncesi ve sonrası
# katalog farkı: Haftalık Rapor'da attendance_records yerine attendance_weekly_counts.
# Sonuç: sonuc-2026-12-17.md §13.
# YALNIZ test kurulumunda. Deney dalı sunucudaki depo kopyasına birleştirilmiş olmalı.
#   1. Yığın + tur L
#   2. kaydet.sh (yeni ön yüz derlenir, her rol her sekme gezilir)
#   3. Merdiven 100/300/500/700 (sira16 ile aynı), yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra17] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra17] $ad bitti $(date +%T)"
}
bitir() {
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA17-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra17] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p5s-tur >$KOK/sonuclar/sira17-tur.log 2>&1 \
  || { echo "[sıra17] tur kurulamadı"; tail -5 $KOK/sonuclar/sira17-tur.log; exit 1; }
echo "[sıra17] tur L $(date +%T)"

cp $KOK/veri/kayit.json $KOK/veri/kayit-sira16.json
bash ops/yuk/kaydet.sh >$KOK/sonuclar/sira17-kayit.log 2>&1 \
  || { echo "[sıra17] kayıt alınamadı"; tail -5 $KOK/sonuclar/sira17-kayit.log; exit 1; }
echo "[sıra17] kayıt: $(tail -2 $KOK/sonuclar/sira17-kayit.log | head -1) $(date +%T)"
docker restart supabase-rest >/dev/null; sleep 15

kos p5-sonra merdiven MERDIVEN=100,300,500,700 BASAMAK=4m ZAMAN_ASIMI=60s
