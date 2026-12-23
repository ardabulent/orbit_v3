#!/usr/bin/env bash
# Gece 2026-12-17 (kurum sahibi uyurken): T3 düzeltmelerinin hepsi (#706–#725)
# ana dalda. Büyük veri hazır (sıra 7). Yalnız test kurulumunda; kurum verisi yok.
#   0. Depo: ana dal test dalına (yalnız sunucuda, gönderilmez), göçler.
#   1. Güvenlik taraması (bütün T3 yetki değişikliklerinden sonra).
#   2. L (6 çekirdek/12 GB): merdiven 100→1000, giriş/sonuç/yazma/canlı fırtınası 700.
#   3. I (DB 3/6 taklidi): merdiven 100→1000.
#   4. Dayanıklılık: L, 300 kişi, 3 saat.
# k6 bellek sınırı yüzünden merdiven 1000'de biter (~9 MB/sanal kullanıcı).
# Sonda tur L'ye döner, yığın durdurulur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
I=$KOK/sonuclar/I
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra9] başladı $(date '+%F %T')"

cd "$DEPO" || exit 1
rm -f supabase/migrations/20270219000000_a_missing_record_is_not_a_server_error.sql
git stash -q && git fetch -q origin && git merge -q --no-edit origin/main && git stash pop -q \
  || { echo "[sıra9] depo birleştirilemedi"; git status -sb | head; exit 1; }
echo "[sıra9] depo $(git log --oneline -1)"

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra9] veritabanı açılmadı"; exit 1; }
bash ops/yuk/goc-yukle.sh 2>&1 | tail -2
echo "$(date +%F) sıra9: ana dal (#706–#725) + göçler" >>$KOK/taban.txt
psql_ -F' ' -c "select 'veri', (select count(*) from public.students), (select count(*) from public.guardians),
  (select count(*) from public.organization_memberships where role = 'teacher'),
  (select count(*) from public.exam_results), pg_size_pretty(pg_database_size(current_database()))"

kos() { # $1 tur, $2 ad, gerisi kos.sh argümanları
  local tur=$1 ad=$2; shift 2
  local K=$KOK/sonuclar/$tur
  bash ops/yuk/bekleme-ornekle.sh $K/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh $tur "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra9] $tur/$ad bitti $(date +%T)"
}

# 1 · Güvenlik taraması
source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-3 >$KOK/sonuclar/guvenlik-3.log 2>&1
echo "[sıra9] güvenlik taraması bitti (kod $?) $(date +%T)"

# 2 · L
bash ops/yuk/tur.sh L $L/g-tur >/dev/null 2>&1 && echo "[sıra9] tur L $(date +%T)"
kos L g-merdiven merdiven MERDIVEN=100,300,500,700,1000 BASAMAK=4m ZAMAN_ASIMI=60s
kos L g-giris giris KISI=700 ZAMAN_ASIMI=60s
kos L g-sonuc sonuc KISI=700 ZAMAN_ASIMI=60s
kos L g-yazma yazma KISI=700 ZAMAN_ASIMI=60s
kos L g-canli canli KISI=700 ZAMAN_ASIMI=60s

# 3 · I
bash ops/yuk/tur.sh I $I/g-tur >/dev/null 2>&1 && echo "[sıra9] tur I $(date +%T)"
kos I g-merdiven merdiven MERDIVEN=100,300,500,700,1000 BASAMAK=4m ZAMAN_ASIMI=60s

# 4 · Dayanıklılık (L, 300 kişi, 3 saat)
bash ops/yuk/tur.sh L $L/g-dayan-tur >/dev/null 2>&1 && echo "[sıra9] tur L (dayanıklılık) $(date +%T)"
kos L g-dayaniklilik merdiven MERDIVEN=300 BASAMAK=180m ZAMAN_ASIMI=60s

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
echo "SIRA9-BITTI $(date '+%F %T')"
