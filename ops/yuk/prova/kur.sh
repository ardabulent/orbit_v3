#!/usr/bin/env bash
# T6 (2026-12-21): prova kurulum dosyasını sunucuda yük testi için açar.
#
#   1. Gizli değerleri bu makinede üretir (`ops/prova/yerel-ortam.mjs`); depoya girmez.
#   2. Betiklerin okuduğu `ortam.sh`'ı yazar (adres, anahtarlar, kapsayıcı adları).
#   3. `docker-compose.prova.yml` + yük ekiyle kapsayıcıları derler ve başlatır.
#      Kurulum adımı göçleri uygular ve yük profilinin örnek verisini yükler (~20–30 dk).
#   4. Yük kurumunun hesap listesini yazar (`hesaplar.json`, şifresiz).
#
# Coolify'daki prova kaynağına dokunmaz. Kullanım (sunucuda, root):
#   bash ops/yuk/prova/kur.sh
set -euo pipefail
# shellcheck source=ops/yuk/prova/ortak.sh
source "$(dirname "$0")/ortak.sh"

for arac in docker node jq curl python3; do
  command -v "$arac" >/dev/null || dur "$arac yok"
done
[ "$(docker info --format '{{.CgroupDriver}}')" = "systemd" ] || dur "Docker cgroup sürücüsü systemd olmalı"
mkdir -p "$KOK/veri" "$KOK/sonuclar"

# 1.
if [ ! -f "$ENV_DOSYASI" ]; then
  log "Gizli değerler üretiliyor (yalnız bu makinede)"
  node "$DEPO/ops/prova/yerel-ortam.mjs" "$ENV_DOSYASI" >/dev/null
  printf 'PROVA_API_URL=http://127.0.0.1:18100\nPROVA_SITE_URL=http://127.0.0.1:5173\n' >>"$ENV_DOSYASI"
fi
chmod 600 "$ENV_DOSYASI"
deger() { grep "^$1=" "$ENV_DOSYASI" | cut -d= -f2-; }

# 2.
(
  umask 077
  cat >"$KOK/ortam.sh" <<EOF
export API_URL=http://127.0.0.1:18100
export ANON_KEY=$(deger PROVA_ANON_KEY)
export SERVICE_ROLE_KEY=$(deger PROVA_SERVICE_KEY)
export ORBIT_YEREL_SIFRE=$(deger SERVICE_PASSWORD_TOHUM)
export ORBIT_TOHUM_ORIGIN=http://127.0.0.1:5173
export ORBIT_YUK_KOK=$KOK
export ORBIT_YUK_DB=$PROJE-db-1
export ORBIT_YUK_REST=$PROJE-rest-1
export ORBIT_YUK_REST_METRIK=http://localhost:3001/metrics
export ORBIT_YUK_KAPSAYICI_DESEN=,$PROJE-
EOF
)
chmod 600 "$KOK/ortam.sh"
[ -f "$KOK/boyut" ] || echo prova >"$KOK/boyut"

# 3.
log "Kapsayıcılar derleniyor ve başlatılıyor (boyut: $(cat "$KOK/boyut"))"
dc up -d --build --remove-orphans
log "Kurulum adımı bekleniyor (göçler + yük profilinin örnek verisi)"
durum=""
for _ in $(seq 1 540); do
  durum="$(docker inspect -f '{{.State.Status}}/{{.State.Health.Status}}' "$PROJE-kurulum-1" 2>/dev/null || true)"
  case "$durum" in
    running/healthy) break ;;
    exited/* | dead/*) dc logs --tail 40 kurulum >&2; dur "kurulum adımı düştü ($durum)" ;;
  esac
  sleep 10
done
[ "$durum" = "running/healthy" ] || { dc logs --tail 40 kurulum >&2; dur "kurulum 90 dakikada bitmedi ($durum)"; }
dc logs kurulum 2>/dev/null | grep -E '^\S+\s+\|\s+\[kurulum\]|\[tohum\]' | tail -8 || true
api_bekle

# 4.
log "Yük kurumunun hesap listesi yazılıyor"
(
  # shellcheck source=/dev/null
  source "$KOK/ortam.sh"
  cd "$DEPO" && node scripts/yuk/hesaplar.mjs "$KOK/veri/hesaplar.json"
)
chmod 600 "$KOK/veri/hesaplar.json"
docker exec -i "$PROJE-db-1" psql -U postgres -d postgres -qtA -c "vacuum analyze;"
log "Hazır: $(python3 -c 'import json, sys; print(len(json.load(open(sys.argv[1]))))' "$KOK/veri/hesaplar.json") hesap"
