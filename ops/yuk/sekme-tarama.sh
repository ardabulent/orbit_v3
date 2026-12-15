#!/usr/bin/env bash
# T3: sekme taraması (YALNIZ test kurulumu). Her rolün her sekmesini tek başına
# yükler: KISI kişi yalnız o sekmeyi 2–5 sn arayla açar (önbellek taklidi yok,
# sekmenin soğuk maliyeti). Her koşu `kos.sh` ile ölçülür (sunucu, pahalı
# sorgular); sonunda `sekme-ozet.py` rol × sekme tablosunu yazar.
#
# Ayarlar (ortam):
#   KISILER   yük düzeyleri, boşlukla (varsayılan "5 50": tek başına süre ve yük altı)
#   SURE      her koşunun süresi (varsayılan 60s)
#   ROLLER    (varsayılan "student parent teacher admin")
#   UYGULA    önce uygulanacak SQL dosyaları, boşlukla (ör. T3a-1 ve T3a-2
#             göçleri). Dosyalardaki fonksiyonların bugünkü tanımları saklanır,
#             çıkışta (hata dahil) geri konur.
#   GERI      UYGULA'daki göçlerin eklediği tablo/tetikleyicileri silen SQL
#             dosyaları, boşlukla (ör. deney/t3a5-geri.sql); çıkışta önce bunlar.
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   UYGULA="/opt/orbit-yuk/t3a1.sql /opt/orbit-yuk/t3a2.sql" bash ops/yuk/sekme-tarama.sh L <ad>
set -euo pipefail

TUR="${1:?tur}"
AD="${2:?tarama adı}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
KISILER="${KISILER:-5 50}"
SURE="${SURE:-60s}"
ROLLER="${ROLLER:-student parent teacher admin}"
UYGULA="${UYGULA:-}"
GERI="${GERI:-}"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
mkdir -p "$CIKTI"

ORIJINAL="$CIKTI/$AD-orijinal.sql"
: >"$ORIJINAL"
if [ -n "$UYGULA" ]; then
  # shellcheck disable=SC2086
  adlar=$(grep -hoiE 'create (or replace )?function public\.[a-z_0-9]+' $UYGULA | sed -E 's/.*public\.//' | sort -u | paste -sd, -)
  psql_ -c "select pg_get_functiondef(p.oid) || ';' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = any (string_to_array('$adlar', ','))" >"$ORIJINAL"
  geri_koy() {
    for dosya in $GERI; do psql_ <"$dosya" || echo "[sekme] $dosya hata verdi" >&2; done
    psql_ <"$ORIJINAL" && echo "[sekme] eski tanımlar geri kondu ($adlar)"
  }
  trap geri_koy EXIT
  for dosya in $UYGULA; do psql_ <"$dosya"; done
  echo "[sekme] uygulandı: $UYGULA"
fi

# Rol başına boş olmayan sekmelerin sırası (kayıttaki sıra = SEKME_NO).
for rol in $ROLLER; do
  for no in $(jq -r --arg r "$rol" '.roller[] | select(.rol == $r) | .sekmeler | to_entries[]
      | select([.value.istekler[] | select((.yol | startswith("/auth/v1/token")) | not)] | length > 0) | .key' \
      "$KOK/veri/kayit.json"); do
    for kisi in $KISILER; do
      echo "[sekme] $rol/$no × $kisi kişi $(date +%T)"
      ORBIT_YUK_AD="$AD-$rol-$no-$kisi" bash "$DEPO/ops/yuk/kos.sh" "$TUR" sekme \
        ROL="$rol" SEKME_NO="$no" KISI="$kisi" SURE="$SURE" ZAMAN_ASIMI=60s >/dev/null 2>&1 \
        || echo "[sekme] $rol/$no × $kisi: koşu hata verdi"
    done
  done
done

python3 "$DEPO/ops/yuk/sekme-ozet.py" "$CIKTI" "$AD" "$KOK/veri/kayit.json" | tee "$CIKTI/$AD-ozet.md"
echo "[sekme] bitti: $CIKTI/$AD-ozet.md"
