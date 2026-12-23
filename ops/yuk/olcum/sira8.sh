#!/usr/bin/env bash
# Test 4'ün yerine (2026-12-16 gece): bilgisayardan basılan yük SSH tünelinde
# boğuldu; yük sunucudan, k6 ayrı çekirdeklerde (6,7) ve hafifletilmiş
# (2c21569). Büyük veri hazır (sıra 7). T3b-3 (U9) de uygulanır.
#   L: merdiven 300→2000, sınav sonucu 700 ve 2000
#   I: merdiven 300→2000 (DB 3 çekirdek/6 GB taklidi)
# Sonda tur L'ye döner, yığın durdurulur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
I=$KOK/sonuclar/I
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra8] başladı $(date +%T)"
cd "$DEPO" && git fetch -q origin && git merge -q --ff-only origin/test/t3-deney && echo "[sıra8] depo $(git log --oneline -1)"
(cd $KOK/supabase && docker compose start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra8] veritabanı açılmadı"; exit 1; }
psql_ <$KOK/t3b3.sql && echo "$(date +%F) T3b-3 (U9) uygulandı" >>$KOK/taban.txt
psql_ -c "select rolname, rolconfig from pg_roles where rolname in ('authenticated','authenticator')"
kos() { # $1 tur, $2 ad, gerisi kos.sh argümanları
  local tur=$1 ad=$2; shift 2
  local K=$KOK/sonuclar/$tur
  bash ops/yuk/bekleme-ornekle.sh $K/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh $tur "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
}
bash ops/yuk/tur.sh L $L/c-tur >/dev/null 2>&1 && echo "[sıra8] tur L $(date +%T)"
kos L c-2000 merdiven MERDIVEN=300,500,1000,1500,2000 BASAMAK=4m ZAMAN_ASIMI=60s
kos L c-sonuc-700 sonuc KISI=700 ZAMAN_ASIMI=60s
kos L c-sonuc-2000 sonuc KISI=2000 ZAMAN_ASIMI=60s
bash ops/yuk/tur.sh I $I/c-tur >/dev/null 2>&1 && echo "[sıra8] tur I $(date +%T)"
kos I c-2000 merdiven MERDIVEN=300,500,1000,1500,2000 BASAMAK=4m ZAMAN_ASIMI=60s
bash ops/yuk/tur.sh L $L/c-son-tur >/dev/null 2>&1
(cd $KOK/supabase && docker compose stop >/dev/null 2>&1)
echo "SIRA8-BITTI $(date +%T)"
