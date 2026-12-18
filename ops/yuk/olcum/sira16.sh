#!/usr/bin/env bash
# 2026-12-18 — Yeni taban: birleşmiş ana dal (sorgu 2–4, #730–#732) + yeniden alınmış kayıt.
# Eski kayıt (T2, 2026-12-16) öğretmen adı önbelleğinden (#728) önceydi: senaryo
# class_staff_names'i tur başına 13 kez soruyordu, uygulama artık 4 kez soruyor.
# Kayıt 2026-12-18'de `kaydet.sh` ile yeniden alındı (259 → 312 istek; T2'den sonra
# eklenen ekranlar da senaryoya girdi). Sonuç: sonuc-2026-12-17.md §13.
# YALNIZ test kurulumunda. Deney yok, geri alınacak bir şey yok: sunucu ana dalın hâline gelir.
#   1. Tur L; depodaki eksik göçler defterine yazılarak uygulanır (goc-yukle.sh)
#   2. Sayaç = kayıtlardan sayılan doğrulaması
#   3. Merdiven 100/300/500/700, yeni kayıtla
#   4. Sayaç doğrulaması yeniden (yük yoklama yazdı), yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra16] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra16] $ad bitti $(date +%T)"
}
bitir() {
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA16-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra16] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p5-tur >$KOK/sonuclar/sira16-tur.log 2>&1 \
  || { echo "[sıra16] tur kurulamadı"; tail -5 $KOK/sonuclar/sira16-tur.log; exit 1; }
echo "[sıra16] tur L $(date +%T)"

bas=$(date +%s%N)
bash ops/yuk/goc-yukle.sh 2>&1 | sed 's/^/[sıra16] /'
echo "[sıra16] göçler $(( ($(date +%s%N) - bas) / 1000000 )) ms; defterin sonu: $(psql_ -c 'select max(version) from supabase_migrations.schema_migrations')"
psql_ <ops/yuk/deney/sorgu4/sayac-dogrula.sql | sed 's/^/[sıra16] önce: /'
docker restart supabase-rest >/dev/null; sleep 15

kos p5-taban merdiven MERDIVEN=100,300,500,700 BASAMAK=4m ZAMAN_ASIMI=60s

psql_ <ops/yuk/deney/sorgu4/sayac-dogrula.sql | sed 's/^/[sıra16] sonra: /'
