#!/usr/bin/env bash
# 2026-12-19 — sira21'deki kötü gün koşusu (s-kotu) geçersiz kaldı: gerçekçi
# kipte ~1.660 sanal kişinin önbellek taklidi k6'yı 9 GB sınırında öldürdü
# (çıkış 137, yığın %6 meşgul). Burada aynı senaryo önbellek taklidi olmadan
# (kötümser kip: sunucuya daha ağır, k6'ya daha hafif) bir kez koşar.
# Sonuç: sonuc-2026-12-17.md §17. YALNIZ test kurulumunda; kurum verisi yok.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
echo "[sıra23] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1
bitir() {
  (cd $SB && docker compose stop >/dev/null 2>&1)
  echo "SIRA23-BITTI $(date '+%F %T')"
}
trap bitir EXIT
(cd $SB && docker compose start >/dev/null 2>&1); sleep 40
docker exec supabase-db psql -U supabase_admin -d postgres -qtA -c "select 1" >/dev/null \
  || { echo "[sıra23] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/s-tur5 >$KOK/sonuclar/sira23-tur.log 2>&1 \
  || { echo "[sıra23] tur kurulamadı"; tail -5 $KOK/sonuclar/sira23-tur.log; exit 1; }
docker restart supabase-rest >/dev/null; sleep 15
bash ops/yuk/cekirdek-ornekle.sh $L/s-kotu2-cekirdek.csv & c=$!
ORBIT_YUK_AD=s-kotu2 bash ops/yuk/kos.sh L kotu ZAMAN_ASIMI=60s
kill $c 2>/dev/null; wait $c 2>/dev/null
echo "[sıra23] s-kotu2 bitti $(date +%T)"
