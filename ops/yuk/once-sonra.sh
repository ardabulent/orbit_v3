#!/usr/bin/env bash
# T3a: bir yetki fonksiyonu değişikliğinin önce/sonra ölçümü (YALNIZ test kurulumu).
#
#   1. Bugünkü tanım saklanır ve zz_eski_<ad> adıyla kopyalanır.
#   2. "Önce" merdiveni koşulur (bugünkü tanım).
#   3. Yeni tanım uygulanır; hesaplar.json'daki BÜTÜN hesaplarda yeni ve eski
#      sonuç karşılaştırılır. Tek fark varsa eski tanım geri konur, betik düşer.
#   4. "Sonra" merdiveni koşulur.
#   Klasör adlarında "merdiven" geçer: ozet.mjs yalnız onları basamaklara böler.
#   5. Çıkışta (hata dahil) eski tanım geri konur, kopya silinir.
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   bash ops/yuk/once-sonra.sh <tur> '<fonksiyon()>' <yeni.sql> <ad> [kos.sh argümanları]
# Örnek:
#   bash ops/yuk/once-sonra.sh L 'public.current_user_visible_class_ids()' \
#     /tmp/yeni.sql t3a1 MERDIVEN="25 50 100 200 300"
set -euo pipefail

TUR="${1:?tur}"
IMZA="${2:?fonksiyon imzası, ör. public.current_user_visible_class_ids()}"
YENI="${3:?yeni tanım dosyası}"
AD="${4:?ölçüm adı}"
shift 4
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

case "$IMZA" in
  *"()") ;;
  *) echo "[once-sonra] yalnız argümansız fonksiyonlar destekleniyor: $IMZA" >&2; exit 2 ;;
esac
DONUS=$(psql_ -c "select pg_get_function_result('$IMZA'::regprocedure)")
[ "$DONUS" = "uuid[]" ] || { echo "[once-sonra] dönüş tipi uuid[] değil: $DONUS" >&2; exit 2; }

KISA="${IMZA#public.}"; KISA="${KISA%()}"
ESKI_AD="public.zz_eski_${KISA}()"
ORIJINAL="$CIKTI/$AD-orijinal.sql"

psql_ -c "select pg_get_functiondef('$IMZA'::regprocedure)" >"$ORIJINAL"
printf ';\n' >>"$ORIJINAL"
geri_koy() {
  psql_ <"$ORIJINAL"
  psql_ -c "drop function if exists $ESKI_AD"
  echo "[once-sonra] eski tanım geri kondu"
}
trap geri_koy EXIT

# 2. Önce
ORBIT_YUK_AD="$AD-merdiven-once" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"

# 3. Yeni tanım + eşdeğerlik (bütün hesaplar, tek psql oturumunda)
sed "s/public\.${KISA}()/public.zz_eski_${KISA}()/" "$ORIJINAL" | psql_
psql_ <"$YENI"
RAPOR="$CIKTI/$AD-esdegerlik.txt"
jq -r '.[] | "\(.rol) \(.kimlik.kullanici)"' "$KOK/veri/hesaplar.json" >"$CIKTI/$AD-hesaplar.txt"
{
  echo "create temp table hesap (rol text, kimlik uuid);"
  echo "copy hesap from stdin with (delimiter ' ');"
  cat "$CIKTI/$AD-hesaplar.txt"
  echo '\.'
  cat <<SQL
do \$\$
declare h record; fark int := 0; toplam int := 0;
begin
  for h in select * from hesap loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', h.kimlik, 'role', 'authenticated')::text, true);
    toplam := toplam + 1;
    if (select array_agg(x order by x) from unnest(public.${KISA}()) x)
       is distinct from
       (select array_agg(x order by x) from unnest(public.zz_eski_${KISA}()) x) then
      fark := fark + 1;
      raise notice 'FARK % %', h.rol, h.kimlik;
    end if;
  end loop;
  raise notice 'SONUC toplam=% fark=%', toplam, fark;
  if fark > 0 then raise exception 'esdeger degil'; end if;
end \$\$;
SQL
} | docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 2>&1 | tee "$RAPOR"
grep -q "SONUC .* fark=0" "$RAPOR" || { echo "[once-sonra] eşdeğer değil, sonra ölçümü yapılmadı" >&2; exit 1; }

# 4. Sonra
ORBIT_YUK_AD="$AD-merdiven-sonra" bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"
echo "[once-sonra] bitti: $CIKTI/$AD-merdiven-once ve $CIKTI/$AD-merdiven-sonra"
