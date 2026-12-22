# T6 (2026-12-21): prova yük kurulumunun ortak tanımları; öteki betikler `source` eder.
# Tarif: ops/yuk/prova/README.md.
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk-prova}"
DEPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PROJE=orbit-prova-yuk
ENV_DOSYASI="$KOK/prova.env"
export ORBIT_YUK_KOK="$KOK"

log() { printf '[prova-yük] %s\n' "$*"; }
dur() { printf '[prova-yük] DURDU: %s\n' "$*" >&2; exit 1; }

# Kurulum dosyası + yük eki (+ boyut m3 ise müşteri sunucusu eki).
dc() {
  local ekler=(-f "$DEPO/docker-compose.prova.yml" -f "$DEPO/ops/yuk/prova/docker-compose.prova-yuk.yml")
  if [ "$(cat "$KOK/boyut" 2>/dev/null)" = "m3" ]; then
    ekler+=(-f "$DEPO/ops/yuk/prova/docker-compose.prova-m3.yml")
  fi
  docker compose -p "$PROJE" --project-directory "$DEPO" "${ekler[@]}" --env-file "$ENV_DOSYASI" "$@"
}

psql_admin() {
  docker exec -i "$PROJE-db-1" psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"
}

# API hazır olana kadar bekler (servis anahtarıyla bir tablo okunur).
api_bekle() {
  local kod=""
  # shellcheck source=/dev/null
  source "$KOK/ortam.sh"
  for _ in $(seq 1 120); do
    kod="$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $SERVICE_ROLE_KEY" \
      -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
      "$API_URL/rest/v1/organizations?select=id&limit=1" || true)"
    [ "$kod" = "200" ] && return 0
    sleep 2
  done
  dur "API 4 dakikada hazır olmadı (HTTP $kod)"
}
