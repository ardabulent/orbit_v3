#!/usr/bin/env bash
# 2026-12-17 sabah: sıra 9'un canlı senaryosu (g-canli) geçersizdi. Tur yeniden
# kurulunca realtime kurum sınırı 200'e dönmüştü; 700 bağlantının 500'ü
# "Too many connected users" (ConnectionRateLimitReached) ile reddedildi.
# tur.sh artık sınırı her turda 2000'e yazıyor. Bu betik yalnız canlı senaryoyu
# aynı ayarla yeniden koşar. Yalnız test kurulumunda; kurum verisi yok.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra11] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra11] veritabanı açılmadı"; exit 1; }

bash ops/yuk/tur.sh L $L/g-canli2-tur >$KOK/sonuclar/sira11-tur.log 2>&1 \
  || { echo "[sıra11] tur kurulamadı"; tail -5 $KOK/sonuclar/sira11-tur.log; exit 1; }
echo "[sıra11] tur L $(date +%T); canlı sınırı $(psql_ -c 'select max_concurrent_users from _realtime.tenants')"

bash ops/yuk/bekleme-ornekle.sh $L/g-canli2-bekleme & o=$!
ORBIT_YUK_AD=g-canli2 bash ops/yuk/kos.sh L canli KISI=700 ZAMAN_ASIMI=60s
kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
echo "[sıra11] reddedilen bağlantı: $(docker logs --since 30m realtime-dev.supabase-realtime 2>&1 | grep -c ConnectionRateLimitReached)"

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
echo "SIRA11-BITTI $(date '+%F %T')"
