#!/usr/bin/env bash
# 2026-12-19 — PostgREST çalışma zamanı deneyi. 700 kişide PostgREST tek
# çekirdekte (~%100) takılıyor, havuzda boş bağlantı varken yüzlerce istek
# bekliyor. Şüphe: tek iş parçacıklı, sık çöp toplama (-qg, küçük -A).
# Aynı tur üzerinde dört ayar, her biri merdiven 500/700:
#   taban (boş), -A64m, -A64m -qg0 -qn4, taban (tekrar: sıra etkisi).
# Sonuç: sonuc-2026-12-17.md §15. YALNIZ test kurulumunda.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
echo "[sıra19] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

rts_ayarla() { # $1: GHCRTS değeri (boş olabilir)
  if grep -q '^ORBIT_YUK_REST_RTS=' "$SB/.env"; then
    sed -i "s|^ORBIT_YUK_REST_RTS=.*|ORBIT_YUK_REST_RTS=$1|" "$SB/.env"
  else
    printf 'ORBIT_YUK_REST_RTS=%s\n' "$1" >>"$SB/.env"
  fi
  (cd "$SB" && docker compose up -d --no-deps rest >/dev/null 2>&1)
  sleep 20
  echo "[sıra19] rest GHCRTS='$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' supabase-rest | grep '^GHCRTS=' | cut -d= -f2-)' havuz=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' supabase-rest | grep '^PGRST_DB_POOL=' | cut -d= -f2-)"
}
kos() { # $1 ad
  local ad=$1
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L merdiven MERDIVEN=500,700 BASAMAK=4m ZAMAN_ASIMI=60s
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra19] $ad bitti $(date +%T)"
}
bitir() {
  rts_ayarla ""
  (cd $SB && docker compose stop >/dev/null 2>&1)
  echo "SIRA19-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $SB && docker compose start >/dev/null 2>&1); sleep 40
cp ops/yuk/docker-compose.yuk.yml $SB/docker-compose.yuk.yml
bash ops/yuk/tur.sh L $L/r-tur >$KOK/sonuclar/sira19-tur.log 2>&1 \
  || { echo "[sıra19] tur kurulamadı"; tail -5 $KOK/sonuclar/sira19-tur.log; exit 1; }
echo "[sıra19] tur L $(date +%T)"

rts_ayarla "";               kos r-taban
rts_ayarla "-A64m";          kos r-a64
rts_ayarla "-A64m -qg0 -qn4"; kos r-a64-pgc
rts_ayarla "";               kos r-taban2
