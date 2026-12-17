#!/usr/bin/env bash
# Gece 1b (2026-12-16): sira5 bitince kendiliğinden başlar.
#   A. Bugünkü veri (1000 öğrencilik kurum), T3a + T3b açık:
#      fırtınalar (test 6): giriş 700, sınav sonucu 700, yazma (yoklama + QR)
#      arıza (test 7): kaldırdığı yükte (150 kişi) parçalar sırayla yeniden başlar
#   B. Büyük veri (test 3): 1500 öğrenci, 90 öğretmen, bir ders yılı;
#      merdiven (bekleme örneklemeli) + sınav sonucu fırtınası 700
# Her şey yalnız test kurulumunda. Sonda yığın durdurulur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

until grep -q SIRA5-BITTI $KOK/sonuclar/sira5.log || ! pgrep -f "bash sira5.sh" >/dev/null; do sleep 60; done
echo "[sıra6] başladı $(date +%T)"
cd "$DEPO" && git fetch -q origin && git merge -q --ff-only origin/test/t3-deney && echo "[sıra6] depo $(git log --oneline -1)"
(cd $KOK/supabase && docker compose start >/dev/null 2>&1); sleep 30

# Aday taban: T3b-1 ve T3b-2 (PR'ları henüz açılmadı) kalıcı.
psql_ <$KOK/t3b1.sql && psql_ <$KOK/t3b2.sql && echo "$(date +%F) T3b-1, T3b-2 aday olarak kalıcı" >>$KOK/taban.txt

# A. Fırtınalar ve arıza
bash ops/yuk/tur.sh L $L/f-tur >/dev/null 2>&1
for s in giris sonuc yazma; do
  bash ops/yuk/bekleme-ornekle.sh $L/f-$s-bekleme & o=$!
  ORBIT_YUK_AD=f-$s bash ops/yuk/kos.sh L $s KISI=700 ZAMAN_ASIMI=60s
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra6] fırtına $s bitti $(date +%T)"
done
bash ops/yuk/tur.sh L $L/ariza-tur >/dev/null 2>&1
bash ops/yuk/gece/ariza.sh L merdiven MERDIVEN=150 BASAMAK=13m RAMPA=30s
echo "A-BITTI $(date +%T)"

# B. Büyük veri
bash ops/yuk/sil.sh
bash ops/yuk/kur.sh || { echo "[sıra6] kur hata verdi"; exit 1; }
ORBIT_YUK_OLCEK=buyuk bash ops/yuk/tohumla.sh || { echo "[sıra6] tohum hata verdi"; exit 1; }
bash ops/yuk/kaydet.sh || { echo "[sıra6] kaydet hata verdi"; exit 1; }
psql_ <$KOK/t3b1.sql && psql_ <$KOK/t3b2.sql
echo "$(date +%F) büyük veri kuruldu (T3a+T3b kalıcı)" >>$KOK/taban.txt
psql_ -F' ' -c "select 'veri', (select count(*) from public.students), (select count(*) from public.guardians),
  (select count(*) from public.organization_memberships where role = 'teacher'), (select count(*) from public.attendance_records),
  (select count(*) from public.exam_results), pg_size_pretty(pg_database_size(current_database()))"
bash ops/yuk/tur.sh L $L/b-tur >/dev/null 2>&1
bash ops/yuk/bekleme-ornekle.sh $L/b-merdiven-bekleme & o=$!
ORBIT_YUK_AD=b-merdiven bash ops/yuk/kos.sh L merdiven MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s
kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
ORBIT_YUK_AD=b-sonuc bash ops/yuk/kos.sh L sonuc KISI=700 ZAMAN_ASIMI=60s
(cd $KOK/supabase && docker compose stop >/dev/null 2>&1)
echo "SIRA6-BITTI $(date +%T)"
