#!/usr/bin/env bash
# T6 (2026-12-21): prova yük kurulumunun boyutunu ayarlar ve ölçüm turunu hazırlar.
#
#   prova  Prova dosyasının kendi sınırları (ortak sunucuya göre: veritabanı 2 çekirdek /
#          2 GB, Postgres ayarları imajın varsayılanı). "Bugünkü dosya ne kaldırır?"
#   m3     Müşteri sunucusu: `docker-compose.prova-m3.yml` sınırları + T3'ün L turundaki
#          Postgres ayarları (shared_buffers belleğin dörtte biri, work_mem 8 MB,
#          max_connections 200).
#
# Her iki boyutta yığın T3'ün L turundaki gibi 6 çekirdek / 12 GB'a sığdırılır; kalan
# 2 çekirdek yük aracınındır (kos.sh). Kullanım: bash ops/yuk/prova/boyut.sh <prova|m3> <tur adı>
set -euo pipefail
# shellcheck source=ops/yuk/prova/ortak.sh
source "$(dirname "$0")/ortak.sh"
BOYUT="${1:?boyut: prova ya da m3}"
TUR="${2:?tur adı (sonuç klasörü), ör. P ya da M}"
case "$BOYUT" in prova | m3) ;; *) dur "bilinmeyen boyut: $BOYUT" ;; esac
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
echo "$BOYUT" >"$KOK/boyut"

systemctl set-property --runtime orbit-yuk.slice AllowedCPUs=0-5 MemoryMax=12G
systemctl set-property --runtime orbit-yuk-db.slice AllowedCPUs=0-5 MemoryMax=infinity
systemctl set-property --runtime orbit-yuk-api.slice AllowedCPUs=0-5 MemoryMax=infinity

# Yığın durmuş olabilir (gece sırası sonunda durdurur); ayarı yazmak için önce veritabanı.
dc up -d db
for _ in $(seq 1 60); do
  docker exec "$PROJE-db-1" pg_isready -q -U postgres && break
  sleep 2
done

if [ "$BOYUT" = "m3" ]; then
  psql_admin <<'SQL'
alter system set shared_buffers = '2048MB';
alter system set effective_cache_size = '4915MB';
alter system set work_mem = '8MB';
alter system set max_connections = 200;
SQL
else
  psql_admin <<'SQL'
alter system reset shared_buffers;
alter system reset effective_cache_size;
alter system reset work_mem;
alter system reset max_connections;
SQL
fi

log "Kapsayıcılar yeni boyutla yeniden kuruluyor ($BOYUT)"
dc up -d --remove-orphans
dc restart db
sleep 5
dc restart rest auth realtime storage functions kapi
api_bekle

# Realtime yeniden başlayınca kendi kiracı ayarını ezebilir (tur.sh); sınır yeniden yazılır.
okunan=""
for _ in 1 2 3; do
  psql_admin -c "update _realtime.tenants set max_concurrent_users = 2000, max_joins_per_second = 1000,
    max_events_per_second = 5000, updated_at = now()" >/dev/null
  sleep 60
  okunan="$(psql_admin -c 'select min(max_concurrent_users) from _realtime.tenants')"
  [ "$okunan" = "2000" ] && break
done
[ "$okunan" = "2000" ] || dur "canlı bildirim sınırı yazılamadı ($okunan)"

# Tur kaydı: her kapsayıcının gerçek sınırı ve Postgres ayarları.
sinirlar="$(for k in $(dc ps -q); do
  docker inspect -f '{"ad":"{{.Name}}","cpus":{{.HostConfig.NanoCpus}},"bellek":{{.HostConfig.Memory}}}' "$k"
done | jq -s 'map({ad: (.ad | ltrimstr("/")), cekirdek: (.cpus / 1e9), bellek_mb: (.bellek / 1048576 | floor)})')"
pg="$(psql_admin -c "select json_object_agg(name, current_setting(name)) from pg_settings
  where name in ('shared_buffers', 'effective_cache_size', 'work_mem', 'max_connections')")"
havuz="$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$PROJE-rest-1" | grep '^PGRST_DB_POOL=' | cut -d= -f2)"
jq -n --arg tur "$TUR" --arg boyut "$BOYUT" --argjson sinirlar "$sinirlar" --argjson postgres "$pg" \
  --argjson havuz "$havuz" \
  '{tur:$tur, boyut:$boyut, cekirdek:"0-5", bellek:"12G", kapsayicilar:$sinirlar,
    postgres:$postgres, postgrest_havuzu:$havuz, canli_bildirim_siniri:2000}' >"$CIKTI/tur.json"
log "$TUR hazır ($BOYUT): $(jq -c '.postgres' "$CIKTI/tur.json"), havuz $havuz"
