#!/usr/bin/env bash
# T2 yük testi: ortak sunucuya kendi kurulan Supabase'i kurar (tarif:
# ops/yuk/README.md).
#
# Ne yapar:
#   1. Resmî Supabase kurulum paketini sabit sürümden indirir.
#   2. Gizli değerleri bu makinede üretir (`.env`, depoya girmez).
#   3. Kapıları yalnız 127.0.0.1'e bağlar, Studio'yu kapatır.
#   4. ORBIT'in sunucu fonksiyonlarını kopyalar, her şeyi ayağa kaldırır.
#   5. Göçleri uygular (`goc-yukle.sh`), zamanlanmış işleri durdurur.
#
# İki kez koşmak güvenlidir: var olan `.env` ve veri korunur; yalnız eksik
# olan kurulur. Her şeyi kaldırmak için `sil.sh`.
#
# İçine yalnız sahte veri konur. Kurum verisi, yedek ve canlı bağlantısı yok.
#
# Kullanım (sunucuda, root):
#   ORBIT_YUK_DAL=main bash ops/yuk/kur.sh
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
SURUM="self-hosted/v0.8.6"
API_KAPI=18000
SB="$KOK/supabase"

log() { printf '[kur] %s\n' "$*"; }
dur() { printf '[kur] DURDU: %s\n' "$*" >&2; exit 1; }

for arac in docker git openssl jq curl; do
  command -v "$arac" >/dev/null || dur "$arac yok"
done
docker compose version --short | awk -F. '($1>2)||($1==2&&$2>=24){ok=1} END{exit !ok}' \
  || dur "docker compose 2.24 veya üstü gerekli (!override etiketi)"
[ "$(docker info --format '{{.CgroupDriver}}')" = "systemd" ] \
  || dur "Docker'ın cgroup sürücüsü systemd olmalı (boyut turları slice ile sınırlanır)"

mkdir -p "$KOK"

# 1. Resmî paket (yalnız docker/ klasörü).
if [ ! -f "$SB/docker-compose.yml" ]; then
  log "Supabase kurulum paketi indiriliyor ($SURUM)"
  gecici="$(mktemp -d)"
  git -c advice.detachedHead=false clone -q --depth 1 --filter=blob:none --sparse \
    --branch "$SURUM" https://github.com/supabase/supabase "$gecici/supabase"
  git -C "$gecici/supabase" sparse-checkout set docker
  mkdir -p "$SB"
  cp -a "$gecici/supabase/docker/." "$SB/"
  rm -rf "$gecici"
fi

# 2. Gizli değerler: bir kez üretilir, sonra korunur.
ayarla() {
  local anahtar="$1" deger="$2"
  if grep -q "^${anahtar}=" "$SB/.env"; then
    sed -i "s|^${anahtar}=.*|${anahtar}=${deger}|" "$SB/.env"
  else
    printf '%s=%s\n' "$anahtar" "$deger" >>"$SB/.env"
  fi
}
if [ ! -f "$SB/.env" ]; then
  log "Gizli değerler üretiliyor (yalnız bu makinede kalır)"
  cp "$SB/.env.example" "$SB/.env"
  (cd "$SB" && sh utils/generate-keys.sh --update-env >/dev/null)
  ayarla POOLER_TENANT_ID "orbit-yuk"
  ayarla ORBIT_YEREL_SIFRE "Yuk-$(openssl rand -hex 12)"
fi
chmod 600 "$SB/.env"
ayarla COMPOSE_FILE "docker-compose.yml:docker-compose.yuk.yml"
ayarla API_GW_HTTP_PORT "127.0.0.1:${API_KAPI}"
ayarla KONG_HTTP_PORT "127.0.0.1:${API_KAPI}"
ayarla SUPABASE_PUBLIC_URL "http://127.0.0.1:${API_KAPI}"
ayarla API_EXTERNAL_URL "http://127.0.0.1:${API_KAPI}/auth/v1"
ayarla SITE_URL "http://127.0.0.1:5173"
ayarla ENABLE_EMAIL_AUTOCONFIRM "true"
ayarla SMTP_HOST "mailpit"
ayarla SMTP_PORT "1025"
cp "$DEPO/ops/yuk/docker-compose.yuk.yml" "$SB/docker-compose.yuk.yml"

# 3. Sunucu fonksiyonları: resmî yönlendirici (main/) kalır, ORBIT'inkiler
#    yanına kopyalanır. Her kurulumda tazelenir.
log "Sunucu fonksiyonları kopyalanıyor"
for klasor in "$DEPO"/supabase/functions/*/; do
  ad="$(basename "$klasor")"
  rm -rf "$SB/volumes/functions/$ad"
  cp -a "$klasor" "$SB/volumes/functions/$ad"
done

# 4. Ayağa kaldır ve hazır olmasını bekle.
log "Kapsayıcılar başlatılıyor"
(cd "$SB" && docker compose pull -q && docker compose up -d --remove-orphans)
ANON_KEY="$(grep '^ANON_KEY=' "$SB/.env" | cut -d= -f2-)"
for _ in $(seq 1 90); do
  kod="$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $ANON_KEY" \
    "http://127.0.0.1:${API_KAPI}/auth/v1/health" || true)"
  [ "$kod" = "200" ] && break
  sleep 2
done
[ "$kod" = "200" ] || dur "giriş servisi 3 dakikada hazır olmadı (HTTP $kod)"

# Depolama servisi kendi şemasını (storage.buckets) açılışta kurar; göçler
# kovaya yazdığı için önce onu bekle. 2026-12-16 gündüz bu yarış bir kurulumu
# düşürdü (gece aynı adım tutmuştu).
for _ in $(seq 1 90); do
  var="$(docker exec -i supabase-db psql -U postgres -d postgres -qtA \
    -c "select to_regclass('storage.buckets') is not null;" 2>/dev/null || true)"
  [ "$var" = "t" ] && break
  sleep 2
done
[ "$var" = "t" ] || dur "depolama şeması 3 dakikada kurulmadı"

# 5. Göçler ve zamanlanmış işler.
bash "$DEPO/ops/yuk/goc-yukle.sh"

# Ölçüm boyunca kendiliğinden koşan işler sonuçları bozar (gece temizliği,
# haftalık rapor). "Kötü an" senaryosu yükü kendisi başlatır.
docker exec -i supabase-db psql -U postgres -d postgres -qtA -v ON_ERROR_STOP=1 \
  -c "select count(cron.unschedule(jobid)) from cron.job;" >/dev/null
docker exec -i supabase-db psql -U postgres -d postgres -qtA -v ON_ERROR_STOP=1 \
  -c "create extension if not exists pg_stat_statements;" >/dev/null

# 6. Öteki betiklerin okuyacağı ortam dosyası (gizli; depoya girmez).
{
  printf 'export API_URL=http://127.0.0.1:%s\n' "$API_KAPI"
  printf 'export ANON_KEY=%s\n' "$ANON_KEY"
  printf 'export SERVICE_ROLE_KEY=%s\n' "$(grep '^SERVICE_ROLE_KEY=' "$SB/.env" | cut -d= -f2-)"
  printf 'export ORBIT_YEREL_SIFRE=%s\n' "$(grep '^ORBIT_YEREL_SIFRE=' "$SB/.env" | cut -d= -f2-)"
  printf 'export ORBIT_TOHUM_ORIGIN=http://127.0.0.1:5173\n'
} >"$KOK/ortam.sh"
chmod 600 "$KOK/ortam.sh"

log "Hazır. API: http://127.0.0.1:${API_KAPI} (yalnız bu makineden). Sıradaki: tohum (README)."
