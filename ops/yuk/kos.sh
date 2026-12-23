#!/usr/bin/env bash
# T2 yük testi: bir turda bir senaryoyu baştan sona koşar ve ölçer.
#
#   1. Sunucu ölçümünü başlatır (`olc.sh`), Postgres istatistiklerini sıfırlar.
#   2. k6'yı ayrı çekirdeklerde (6–7, 4 GB) koşar. Özet `k6-ozet.json`,
#      zaman serisi `k6.csv.gz` olarak yazılır.
#   3. "kotu" senaryosunda 5. dakikada gece yedeğinin aynısını başlatır
#      (`pg_dump`, çıktı atılır; yük veritabanının içinde oluşur).
#   4. Ölçümü bitirir.
#
# k6'nın eşik aşımıyla sıfırdan farklı çıkması beklenen bir sonuçtur (ör.
# merdivenin 1000. basamağı); betik durmaz, çıkış kodunu yazar.
#
# Kullanım (sunucuda): bash ops/yuk/kos.sh <tur> <senaryo> [ORTAM=değer ...]
#   ör. bash ops/yuk/kos.sh S merdiven
#       bash ops/yuk/kos.sh M giris KISI=700
set -euo pipefail

TUR="${1:?tur: S, M, L, I}"
SENARYO="${2:?senaryo: merdiven, giris, sonuc, yazma, canli, foto, kotu}"
shift 2
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
K6="${ORBIT_YUK_K6:-grafana/k6:1.8.3}"
# shellcheck source=/dev/null
source "$KOK/ortam.sh"
# ORBIT_YUK_AD: aynı senaryonun farklı ayarlı koşusu ayrı klasöre yazılsın
# (ör. dayanıklılık, sıçrama).
CIKTI="$KOK/sonuclar/$TUR/${ORBIT_YUK_AD:-$SENARYO}"
mkdir -p "$CIKTI"
for dosya in hesaplar.json kayit.json; do
  [ -f "$KOK/veri/$dosya" ] || { printf '[koş] %s yok (tohumla.sh, kaydet.sh)\n' "$dosya" >&2; exit 1; }
done

# Koşu ayarları özet için saklanır (ör. MERDIVEN=25,50,...).
printf '%s\n' "$@" >"$CIKTI/ayar.txt"
ek=()
for atama in "$@"; do ek+=(-e "$atama"); done

bash "$DEPO/ops/yuk/olc.sh" basla "$CIKTI"
if [ "$SENARYO" = "kotu" ]; then
  (
    sleep 300
    printf '[koş] yedek başladı %s\n' "$(date +%T)" >>"$CIKTI/yedek.log"
    docker exec "${ORBIT_YUK_DB:-supabase-db}" pg_dump -U supabase_admin -d postgres -Fc >/dev/null
    printf '[koş] yedek bitti %s\n' "$(date +%T)" >>"$CIKTI/yedek.log"
  ) &
  yedek=$!
fi

set +e
# k6 imajı root olmayan kullanıcıyla koşar; hesap listesi yalnız root'a
# açık (600) kalsın diye kapsayıcı root kullanıcısıyla başlatılır.
docker run --rm --user 0:0 --network host --cpuset-cpus 6,7 --memory 9g --ulimit nofile=65536:65536 \
  -v "$DEPO/supabase/perf/yuk:/senaryo:ro" -v "$KOK/veri:/veri:ro" -v "$CIKTI:/cikti" \
  -e API_URL -e ANON_KEY -e ORBIT_YEREL_SIFRE \
  -e HESAPLAR=/veri/hesaplar.json -e KAYIT=/veri/kayit.json -e SENARYO="$SENARYO" \
  "${ek[@]}" \
  "$K6" run --quiet --summary-export /cikti/k6-ozet.json --out csv=/cikti/k6.csv.gz /senaryo/senaryo.js \
  >"$CIKTI/k6.log" 2>&1
kod=$?
set -e
[ -n "${yedek:-}" ] && wait "$yedek"
bash "$DEPO/ops/yuk/olc.sh" bitir "$CIKTI"
printf '[koş] %s/%s bitti, k6 çıkış kodu %s (eşik aşımı: 99)\n' "$TUR" "$SENARYO" "$kod"
