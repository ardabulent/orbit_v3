#!/usr/bin/env bash
# T3 (YALNIZ test kurulumu): tablo ya da tetikleyici ekleyen bir göçün önce/sonra
# ölçümü. b.sh yalnız fonksiyon tanımlarını geri koyar; bu betik göçün kendi
# geri alma SQL'ini de çalıştırır.
#
# Akış: TEMEL ve GOC'taki fonksiyonların bugünkü tanımları saklanır → TEMEL
# uygulanır → seçili sekmeler "önce" → GOC'un değiştirdiği fonksiyonların eski
# tanımı zz_eski_* adıyla kopyalanır → GOC → ESDEGER (SONUC ... fark=0 basmalı;
# değilse ölçüm yapılmaz) → seçili sekmeler "sonra" → isteğe bağlı merdiven →
# çıkışta (hata dahil) GERI, eski tanımlar, zz_eski_* silinir.
#
# Ayarlar (ortam):
#   AD        çıktı öneki (zorunlu)
#   TEMEL     iki durumda da uygulanan SQL dosyaları, boşlukla
#   GOC       ölçülen göç dosyası (zorunlu)
#   GERI      GOC'un eklediği nesneleri silen SQL (zorunlu)
#   ESDEGER   eşdeğerlik SQL'i; hesap tablosu (rol, kimlik) hazır gelir
#   SEKMELER  "rol:no rol:no" (varsayılan "student:0 parent:0")
#   KISI SURE sekme ölçümü (varsayılan 50, 90s)
#   MERDIVEN_KOS  1 ise sonunda kos.sh merdiven "$@" koşulur
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   AD=t3a5 TEMEL="..." GOC=... GERI=... ESDEGER=... bash ops/yuk/deney/goc-once-sonra.sh L [merdiven argümanları]
set -euo pipefail

TUR="${1:?tur}"
shift
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
: "${AD:?AD}" "${GOC:?GOC}" "${GERI:?GERI}"
TEMEL="${TEMEL:-}"
ESDEGER="${ESDEGER:-}"
SEKMELER="${SEKMELER:-student:0 parent:0}"
KISI="${KISI:-50}"
SURE="${SURE:-90s}"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

# shellcheck disable=SC2086
adlar=$(grep -hoiE 'create (or replace )?function public\.[a-z_0-9]+' $TEMEL "$GOC" | sed -E 's/.*public\.//' | sort -u | paste -sd, -)
goc_adlari=$(grep -hoiE 'create or replace function public\.[a-z_0-9]+' "$GOC" | sed -E 's/.*public\.//' | sort -u | paste -sd, -)
ORIJINAL="$CIKTI/$AD-orijinal.sql"
psql_ -c "select pg_get_functiondef(p.oid) || ';' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = any (string_to_array('$adlar', ','))" >"$ORIJINAL"
geri_koy() {
  psql_ <"$GERI" || echo "[göç] GERI hata verdi" >&2
  psql_ <"$ORIJINAL"
  psql_ -c "do \$\$ declare f regprocedure; begin
              for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                       where n.nspname = 'public' and p.proname like 'zz_eski_%' loop
                execute 'drop function ' || f;
              end loop; end \$\$;"
  echo "[göç] geri alındı ($adlar)"
}
trap geri_koy EXIT

for dosya in $TEMEL; do psql_ <"$dosya"; done
echo "[göç] temel uygulandı: ${TEMEL:-yok}"

sekme_olc() {
  for s in $SEKMELER; do
    echo "[göç] $1 ${s%%:*}/${s##*:} × $KISI $(date +%T)"
    ORBIT_YUK_AD="$AD-$1-${s%%:*}-${s##*:}" bash "$DEPO/ops/yuk/kos.sh" "$TUR" sekme \
      ROL="${s%%:*}" SEKME_NO="${s##*:}" KISI="$KISI" SURE="$SURE" ZAMAN_ASIMI=60s >/dev/null 2>&1 \
      || echo "[göç] $1 $s: koşu hata verdi"
  done
}
sekme_olc once

psql_ -c "select regexp_replace(pg_get_functiondef(p.oid), 'FUNCTION public\.([a-z_0-9]+)\(', 'FUNCTION public.zz_eski_\1(') || ';'
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = any (string_to_array('$goc_adlari', ','))" | psql_
psql_ <"$GOC"
echo "[göç] uygulandı: $GOC"

if [ -n "$ESDEGER" ]; then
  RAPOR="$CIKTI/$AD-esdegerlik.txt"
  jq -r 'group_by(.rol)[] | .[:60][] | "\(.rol) \(.kimlik.kullanici)"' "$KOK/veri/hesaplar.json" >"$CIKTI/$AD-hesaplar.txt"
  {
    echo "create temp table hesap (rol text, kimlik uuid);"
    echo "copy hesap from stdin with (delimiter ' ');"
    cat "$CIKTI/$AD-hesaplar.txt"
    echo '\.'
    cat "$ESDEGER"
  } | docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 2>&1 | tee "$RAPOR"
  grep -q "SONUC .* fark=0" "$RAPOR" || { echo "[göç] eşdeğer değil, sonra ölçümü yapılmadı" >&2; exit 1; }
fi

sekme_olc sonra
if [ "${MERDIVEN_KOS:-0}" = 1 ]; then
  ORBIT_YUK_AD="$AD-merdiven" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"
fi
echo "[göç] bitti: $CIKTI/$AD-*"
