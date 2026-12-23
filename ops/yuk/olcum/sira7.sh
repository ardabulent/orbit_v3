#!/usr/bin/env bash
# Gece 1b'nin B kısmı yeniden (2026-12-16 gündüz): sira6'da tohum fonksiyon
# sınırına (429) takılmıştı; tohum artık bekleyip yeniden deniyor (d29d652).
# Büyük veri (test 3): 1500 öğrenci, 90 öğretmen; merdiven (bekleme örneklemeli)
# + sınav sonucu fırtınası 700. Yalnız test kurulumunda. Sonda yığın durdurulur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra7] başladı $(date +%T)"
cd "$DEPO" && git fetch -q origin && git merge -q --ff-only origin/test/t3-deney && echo "[sıra7] depo $(git log --oneline -1)"
bash ops/yuk/sil.sh
bash ops/yuk/kur.sh || { echo "[sıra7] kur hata verdi"; exit 1; }
# Tohum fonksiyon sınırında (create-member saatte 60) bir saate yakın bekler;
# yönetici oturumu 1 saatte düşmesin diye yalnız tohum boyunca 6 saat.
oturum() { sed -i "s/^JWT_EXPIRY=.*/JWT_EXPIRY=$1/" $KOK/supabase/.env && (cd $KOK/supabase && docker compose up -d auth rest >/dev/null 2>&1); sleep 20; }
oturum 21600
# U9 (2026-12-16): büyük kurumda yeni sınav bildirimi ~10 sn (8 sn sınırı) —
# düzeltme ayrı göçte. Yalnız tohum boyunca sınır 60 sn; sonra yeniden 8 sn.
sure() { psql_ -c "alter role authenticated set statement_timeout = '$1'; alter role authenticator set statement_timeout = '$1';" && (cd $KOK/supabase && docker compose restart rest >/dev/null 2>&1); sleep 10; }
sure 60s
echo "[sıra7] tohum başladı $(date +%T)"
ORBIT_YUK_OLCEK=buyuk bash ops/yuk/tohumla.sh || { echo "[sıra7] tohum hata verdi"; sure 8s; oturum 3600; exit 1; }
sure 8s
oturum 3600
echo "[sıra7] tohum bitti, oturum süresi yeniden 1 saat $(date +%T)"
bash ops/yuk/kaydet.sh || { echo "[sıra7] kaydet hata verdi"; exit 1; }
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
echo "SIRA7-BITTI $(date +%T)"
