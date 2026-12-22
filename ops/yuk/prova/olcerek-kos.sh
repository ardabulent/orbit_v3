#!/usr/bin/env bash
# T6 (2026-12-21): bir senaryoyu T3'ün son testindeki gibi koşar (ops/yuk/olcum/sira21.sh):
# gerçekçi kip (uygulamanın 60 sn önbelleği taklit edilir), 60 sn zaman aşımı, yanında
# çekirdek ve bekleme örnekleyicileri. SONDA=1 ise giriş sondası da koşar (sira22.sh).
#
# Kullanım: bash ops/yuk/prova/olcerek-kos.sh <tur> <ad> <senaryo> [AD=değer ...]
#   ör. bash ops/yuk/prova/olcerek-kos.sh M giris giris KISI=700
set -euo pipefail
# shellcheck source=ops/yuk/prova/ortak.sh
source "$(dirname "$0")/ortak.sh"
# shellcheck source=/dev/null
source "$KOK/ortam.sh"
TUR="${1:?tur}"
AD="${2:?ad}"
SENARYO="${3:?senaryo}"
shift 3
D="$KOK/sonuclar/$TUR"
mkdir -p "$D"
bash "$DEPO/ops/yuk/bekleme-ornekle.sh" "$D/$AD-bekleme" &
o=$!
bash "$DEPO/ops/yuk/cekirdek-ornekle.sh" "$D/$AD-cekirdek.csv" &
c=$!
s=""
if [ "${SONDA:-0}" = "1" ]; then
  bash "$DEPO/ops/yuk/giris-sondasi.sh" "$D/$AD-sonda.csv" &
  s=$!
fi
temizle() {
  kill $o $c ${s:+$s} 2>/dev/null || true
  wait $o $c ${s:+$s} 2>/dev/null || true
  docker rm -f orbit-yuk-bekleme >/dev/null 2>&1 || true
}
trap temizle EXIT
ORBIT_YUK_AD="$AD" bash "$DEPO/ops/yuk/kos.sh" "$TUR" "$SENARYO" "$@" ISTEMCI_ONBELLEK=1 ZAMAN_ASIMI=60s
log "$TUR/$AD bitti $(date +%T)"
