#!/usr/bin/env bash
# T3 gece kuyruğu (YALNIZ test kurulumu): C'nin ardından tek tek ayar
# değiştiren denemeler. Her deneme c.sh ile koşar; c.sh çıkışta her şeyi
# (fonksiyonlar, katman, Postgres ayarı, PostgREST havuzu) geri koyar.
# Bir deneme hata verirse sonrakine geçilir. Sıra, en çok şey öğretenden
# en aza: sabah yarıda kalsa da baştakiler bitmiş olur.
#
# Kullanım (sunucuda): bash ops/yuk/deney/gece-kuyruk.sh <t3a1.sql>
set -uo pipefail
T3A1="${1:?T3a-1 göç dosyası}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
MERDIVEN=(MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s)

dene() { # <tur> <ad> [AYAR=değer ...]
  local tur="$1" ad="$2"
  shift 2
  echo "[gece] $ad başladı $(date +%T)"
  bash "$DEPO/ops/yuk/tur.sh" "$tur" "$KOK/sonuclar/$tur/$ad-tur" >/dev/null 2>&1 \
    || { echo "[gece] $ad: tur kurulamadı"; return; }
  if env AD="$ad" "$@" bash "$DEPO/ops/yuk/deney/c.sh" "$tur" "$T3A1" "${MERDIVEN[@]}"; then
    echo "[gece] $ad bitti $(date +%T)"
  else
    echo "[gece] $ad HATA verdi $(date +%T)"
  fi
}

# 0. C yeniden (ilk koşuda doğruluk betiği başlık sınırına takıldı, ölçüm
#    yapılmadan geri alındı). Doğruluk sınaması dahil.
dene L c2
# 1. Uygulama tarafı tekrar atlama tek başına (katman yok): T3c'nin payı.
dene L d1-istemci KATMAN_KIP=0 ISTEMCI=1
# 2. Katman tek başına (uygulama tekrarları atlamıyor): katmanın payı.
dene L d2-katman KATMAN_KIP=1 ISTEMCI=0 ESDEGER=0
dene M c2
# 3. C + JIT kapalı (kısa sorgularda derleme maliyeti).
dene L d3-jit ESDEGER=0 PG_AYAR="jit=off"
# 4. C + JIT kapalı + SSD'ye uygun rastgele okuma maliyeti.
dene L d4-jit-rpc ESDEGER=0 PG_AYAR="jit=off;random_page_cost=1.1"
# 5–6. PostgREST havuzu küçük ve büyük (JIT kapalı tabanla).
dene L d5-havuz20 ESDEGER=0 PG_AYAR="jit=off" REST_HAVUZ=20
dene L d6-havuz80 ESDEGER=0 PG_AYAR="jit=off" REST_HAVUZ=80
# 7. Büyük boyutta C + JIT kapalı.
dene M d7-M-jit ESDEGER=0 PG_AYAR="jit=off"
# 8. Küçük sunucu (S) en iyi bileşimle: ilk müşterinin sunucusu ne kadar
#    küçük olabilir? (kendi sunucumuzu boyutlamanın asıl girdisi)
dene S d8-S-jit ESDEGER=0 PG_AYAR="jit=off"

node "$DEPO/scripts/yuk/ozet.mjs" "$KOK/sonuclar" >"$KOK/sonuclar/ozet-gece.md" 2>&1
# Bellek boşa dolmasın: test yığını durdurulur (veriler diskte kalır;
# sabah gerekirse `cd /opt/orbit-yuk/supabase && docker compose start`).
docker rm -f supabase-katman >/dev/null 2>&1 || true
rm -rf /tmp/katman-kontrol /tmp/yerine-esdeger.mjs
(cd "$KOK/supabase" && docker compose stop >/dev/null 2>&1) && echo "[gece] test yığını durduruldu"
free -m | head -2
echo "[gece] GECE-BITTI $(date +%T)"
