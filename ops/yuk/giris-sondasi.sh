#!/usr/bin/env bash
# Giriş sondası: yük aracından bağımsız, saniyede iki giriş denemesi ve süresi.
# k6'nın kendi çekirdekleri dolduğunda ölçtüğü süreler şişer (sonuc-2026-12-17.md
# §17.2); bu sonda yığın çekirdeklerinde (0–5) çok az iş yaparak sunucunun
# gerçek giriş süresini yazar. Hesap: hesaplar.json'daki son öğrenci (fırtına
# hesapları baştan seçer).
# Kullanım: bash giris-sondasi.sh <çıktı.csv>   (öldürülene kadar yazar)
set -euo pipefail
cikti="$1"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
source "$KOK/ortam.sh"
no=$(python3 -c 'import json, sys; h=json.load(open(sys.argv[1])); print([x for x in h if x["rol"]=="student"][-1]["no"])' "$KOK/veri/hesaplar.json")
govde=$(printf '{"email":"%s@orbit.invalid","password":"%s"}' "$no" "$ORBIT_YEREL_SIFRE")
echo "zaman,kod,sure_ms" >"$cikti"
while true; do
  sonuc=$(taskset -c 0-5 curl -s -o /dev/null -w '%{http_code} %{time_total}' \
    -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' \
    --data-binary "$govde" "$API_URL/auth/v1/token?grant_type=password" || echo "000 0")
  set -- $sonuc
  echo "$(date +%s.%N | cut -c1-14),$1,$(python3 -c "print(round($2*1000))")" >>"$cikti"
  sleep 0.5
done
