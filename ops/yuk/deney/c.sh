#!/usr/bin/env bash
# T3 deneyi C (YALNIZ test kurulumu): B + API katmanı (ekran başına tek
# paket, sınıf verisi önbellekte, ısıtma, arka planda yenileme) + uygulama
# tarafında tekrar eden okumaların atlanması (ISTEMCI_ONBELLEK).
#
# Akış: tanımlar saklanır → T3a-1 + B + C'nin SQL'i → katman kabı açılır
# (ısınana kadar beklenir) → doğruluk: rol başına 15 hesapta her sekme
# doğrudan ve katmandan açılıp karşılaştırılır (önbellek boşken, doluyken,
# bir değişiklikten hemen sonra ve değişiklik geri alındıktan sonra) →
# ısınma → C merdiveni → çıkışta (hata dahil) her şey geri konur.
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   bash ops/yuk/deney/c.sh <tur> <t3a1.sql> [kos.sh argümanları]
#
# Gece kuyruğu için ayarlar (ortam değişkeni; hepsi çıkışta geri alınır):
#   AD=c                 sonuç klasörlerinin ön eki (<AD>-merdiven, ...)
#   KATMAN_KIP=1         0: katman açılmaz, istekler doğrudan kapıya gider
#   ISTEMCI=1            0: uygulama tarafı tekrar atlama kapalı
#   ESDEGER=1            0: doğruluk sınaması atlanır (aynı kodun tekrarı)
#   PG_AYAR=""           ör. "jit=off;random_page_cost=1.1" (ALTER SYSTEM)
#   REST_HAVUZ=""        ör. 80: PostgREST havuzu bu koşu için
set -euo pipefail
AD="${AD:-c}"
KATMAN_KIP="${KATMAN_KIP:-1}"
ISTEMCI="${ISTEMCI:-1}"
ESDEGER="${ESDEGER:-1}"
PG_AYAR="${PG_AYAR:-}"
REST_HAVUZ="${REST_HAVUZ:-}"

TUR="${1:?tur}"
T3A1="${2:?T3a-1 göç dosyası}"
shift 2
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
SB="$KOK/supabase"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
# shellcheck source=/dev/null
source "$KOK/ortam.sh"

ORIJINAL="$CIKTI/$AD-orijinal.sql"
: >"$ORIJINAL"
for imza in "public.current_user_visible_class_ids()" "public.current_user_teaching_class_ids()" \
  "public.homework_completion_counts(uuid[])" "public.class_staff_names(uuid[])" "public.online_lessons(uuid[])"; do
  psql_ -c "select pg_get_functiondef('$imza'::regprocedure)" >>"$ORIJINAL"
  printf ';\n' >>"$ORIJINAL"
done
GERI_KAYIT=""
geri_koy() {
  docker logs supabase-katman >"$CIKTI/$AD-katman.log" 2>&1 || true
  docker rm -f supabase-katman >/dev/null 2>&1 || true
  if [ -n "$PG_AYAR" ]; then
    IFS=';' read -ra ayarlar <<<"$PG_AYAR"
    for a in "${ayarlar[@]}"; do psql_ -c "alter system reset ${a%%=*}"; done
    psql_ -c "select pg_reload_conf()" >/dev/null
  fi
  if [ -n "$REST_HAVUZ" ]; then
    (cd "$SB" && docker compose up -d rest >/dev/null 2>&1) || true
  fi
  [ -n "$GERI_KAYIT" ] && psql_ -c "update public.class_enrollments set archived_at = null where id = '$GERI_KAYIT'" || true
  psql_ <"$DEPO/ops/yuk/deney/c-geri.sql"
  psql_ <"$ORIJINAL"
  echo "[c] eski tanımlar geri kondu, katman kaldırıldı"
}
trap geri_koy EXIT

psql_ <"$T3A1"
psql_ <"$DEPO/ops/yuk/deney/b-tek-yetki.sql"
psql_ <"$DEPO/ops/yuk/deney/c-katman.sql"
if [ -n "$PG_AYAR" ]; then
  IFS=';' read -ra ayarlar <<<"$PG_AYAR"
  for a in "${ayarlar[@]}"; do psql_ -c "alter system set ${a%%=*} = '${a#*=}'"; done
  psql_ -c "select pg_reload_conf()" >/dev/null
  psql_ -c "select name || ' = ' || setting from pg_settings where source = 'configuration file' and name in ($(printf "'%s'," "${ayarlar[@]%%=*}" | sed 's/,$//'))" | tee "$CIKTI/$AD-pg-ayar.txt"
fi
if [ -n "$REST_HAVUZ" ]; then
  (cd "$SB" && ORBIT_YUK_REST_HAVUZ="$REST_HAVUZ" docker compose up -d rest >/dev/null 2>&1)
  for _ in $(seq 1 30); do
    curl -s -o /dev/null -w '%{http_code}' "$API_URL/rest/v1/" -H "apikey: $ANON_KEY" | grep -q 200 && break
    sleep 2
  done
  # PostgREST kabında `env` yok; ayar kabın tanımından okunur.
  docker inspect supabase-rest --format '{{range .Config.Env}}{{println .}}{{end}}' \
    | grep '^PGRST_DB_POOL=' | tee "$CIKTI/$AD-havuz.txt"
fi

if [ "$KATMAN_KIP" = 1 ]; then
SIFRE_PG="$(grep '^POSTGRES_PASSWORD=' "$SB/.env" | cut -d= -f2-)"
docker rm -f supabase-katman >/dev/null 2>&1 || true
docker run -d --name supabase-katman --network supabase_default \
  --cgroup-parent orbit-yuk-api.slice --ulimit nofile=65536:65536 \
  -p 127.0.0.1:18100:8100 -v "$DEPO/ops/yuk/deney/katman:/app:ro" \
  -e SERVICE_ROLE_KEY -e "VT_URL=postgres://postgres:$SIFRE_PG@db:5432/postgres" \
  -e KAPI_URL=http://api-gw:8000 \
  denoland/deno:2.5.6 deno run --allow-net --allow-env /app/main.ts >/dev/null
for _ in $(seq 1 120); do
  docker logs supabase-katman 2>&1 | grep -q "ısıtıldı" && break
  sleep 2
done
docker logs supabase-katman 2>&1 | tail -3
docker logs supabase-katman 2>&1 | grep -q "ısıtıldı" || { echo "[c] katman ısınmadı" >&2; exit 1; }

export KATMAN=http://127.0.0.1:18100 HESAPLAR="$KOK/veri/hesaplar.json" KAYIT="$KOK/veri/kayit.json"
fi
if [ "$KATMAN_KIP" = 1 ] && [ "$ESDEGER" = 1 ]; then
RAPOR="$CIKTI/$AD-esdegerlik.txt"
node "$DEPO/ops/yuk/deney/katman-esdeger.mjs" 15 bos,dolu | tee "$RAPOR"

# Değişiklik: ilk yöneticinin kurumunda, ısıtılan bir ödevin sınıfından bir
# öğrencinin kaydı arşivlenir (ödevin "toplam" sayısı değişir). Hemen sonra
# ve geri alındıktan hemen sonra yeniden karşılaştırılır.
KURUM=$(jq -r '[.[] | select(.rol=="admin")][0].kimlik.kurum' "$KOK/veri/hesaplar.json")
GERI_KAYIT=$(psql_ -c "select kayit.id from public.class_enrollments as kayit
  join public.homework_assignments as odev on odev.class_id = kayit.class_id
  where kayit.organization_id = '$KURUM' and kayit.archived_at is null and odev.archived_at is null
    and odev.created_at > now() - interval '30 days'
  order by odev.created_at desc limit 1")
psql_ -c "update public.class_enrollments set archived_at = now() where id = '$GERI_KAYIT'"
node "$DEPO/ops/yuk/deney/katman-esdeger.mjs" 3 degisim | tee -a "$RAPOR"
psql_ -c "update public.class_enrollments set archived_at = null where id = '$GERI_KAYIT'"
GERI_KAYIT=""
node "$DEPO/ops/yuk/deney/katman-esdeger.mjs" 3 geri | tee -a "$RAPOR"
[ "$(grep -c 'fark=0' "$RAPOR")" = 3 ] || { echo "[c] katman doğrudan istekle aynı yanıtı vermiyor, ölçüm yapılmadı" >&2; exit 1; }
fi

ek=(ISTEMCI_ONBELLEK="$ISTEMCI")
if [ "$KATMAN_KIP" = 1 ]; then
  ek+=(KATMAN="$KATMAN")
  curl -s "$KATMAN/durum" >"$CIKTI/$AD-durum-once.json"
fi
ORBIT_YUK_AD="$AD-isinma" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven MERDIVEN=25 BASAMAK=2m ZAMAN_ASIMI=60s "${ek[@]}"
ORBIT_YUK_AD="$AD-merdiven" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@" "${ek[@]}"
[ "$KATMAN_KIP" = 1 ] && curl -s "$KATMAN/durum" >"$CIKTI/$AD-durum-sonra.json"
echo "[c] bitti: $CIKTI/$AD-merdiven"
