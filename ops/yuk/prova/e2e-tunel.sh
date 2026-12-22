#!/usr/bin/env bash
# T6: uçtan uca testleri SSH tüneliyle test kopyasına (orbit-prova-yuk) karşı koşar.
set -euo pipefail
WT="${1:?depo klasörü}"; CIKTI="${2:?çıktı dosyası}"
# Sunucu adresi depoya yazılmaz: ORBIT_YUK_SUNUCU=root@<adres> ile verilir.
SUNUCU="${ORBIT_YUK_SUNUCU:?ORBIT_YUK_SUNUCU=root@adres}"
ssh -i ~/.ssh/orbit_vps -o ExitOnForwardFailure=yes -N -L 18100:127.0.0.1:18100 "$SUNUCU" &
TUNEL=$!
trap 'kill $TUNEL 2>/dev/null || true' EXIT
sleep 4
deger() { ssh -i ~/.ssh/orbit_vps "$SUNUCU" "bash -c 'source /opt/orbit-yuk-prova/ortam.sh; printf %s \"\$$1\"'"; }
export E2E_SUPABASE_ANON_KEY="$(deger ANON_KEY)"
export ORBIT_YEREL_SIFRE="$(deger ORBIT_YEREL_SIFRE)"
export E2E_SUPABASE_URL="http://127.0.0.1:18100"
curl -s -o /dev/null -w "tünel: %{http_code}\n" "$E2E_SUPABASE_URL/auth/v1/health" -H "apikey: $E2E_SUPABASE_ANON_KEY"
cd "$WT"
npx playwright test --reporter=list > "$CIKTI" 2>&1 || true
tail -40 "$CIKTI"
