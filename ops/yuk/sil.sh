#!/usr/bin/env bash
# T2 yük testi: kurulan her şeyi kaldırır (kapsayıcılar, veri, gizli
# değerler, sonuç klasörü hariç). Sonuçlar `$KOK/sonuclar` altında kalır;
# onları da silmek için: ORBIT_YUK_SONUCLARI_SIL=1.
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
SB="$KOK/supabase"

if [ -f "$SB/docker-compose.yml" ]; then
  (cd "$SB" && docker compose --profile kapali down -v --remove-orphans)
fi
rm -rf "$SB" "$KOK/ortam.sh"
for dilim in orbit-yuk-db.slice orbit-yuk-api.slice orbit-yuk.slice; do
  systemctl revert "$dilim" >/dev/null 2>&1 || true
done
if [ "${ORBIT_YUK_SONUCLARI_SIL:-0}" = "1" ]; then
  rm -rf "$KOK"
fi
printf '[sil] Test Supabase kaldırıldı.\n'
