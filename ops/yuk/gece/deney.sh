#!/usr/bin/env bash
# T2 gece deneyi: "görülen sınıflar" fonksiyonu küme sorgusuyla yazılırsa
# kapasite ne kadar artar? YALNIZ test kurulumunda; sonunda eski hâli geri
# konur (göç değildir, depodaki ürün kodu değişmez).
#
#   1. Bugünkü tanım saklanır, aynısı zz_eski_gorulen_siniflar adıyla kopyalanır.
#   2. Yeni tanım uygulanır; dört rolden 20'şer hesapta eski ve yeni sonuç
#      karşılaştırılır. Tek fark varsa eski tanım geri konur, deney düşer.
#   3. Aynı merdiven (25→300 kişi) koşulur: sonuclar/<tur>/deney-merdiven.
#   4. Eski tanım geri konur.
#
# Kullanım (sunucuda): bash ops/yuk/gece/deney.sh <tur> [MERDIVEN=...]
set -euo pipefail

TUR="${1:?tur}"
shift
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
CIKTI="$KOK/sonuclar/deney"
mkdir -p "$CIKTI"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

psql_ -c "select pg_get_functiondef('public.current_user_visible_class_ids()'::regprocedure)" >"$CIKTI/orijinal.sql"
printf ';\n' >>"$CIKTI/orijinal.sql"
sed 's/public\.current_user_visible_class_ids()/public.zz_eski_gorulen_siniflar()/' "$CIKTI/orijinal.sql" | psql_
geri_koy() {
  psql_ <"$CIKTI/orijinal.sql"
  psql_ -c "drop function if exists public.zz_eski_gorulen_siniflar()"
  echo "[deney] eski tanım geri kondu"
}
trap geri_koy EXIT

psql_ <"$DEPO/ops/yuk/gece/deney-gorulen-siniflar.sql"

# Eşdeğerlik: her rolden 20 hesap.
fark=0
for rol in student parent teacher admin; do
  for k in $(jq -r --arg r "$rol" '[.[] | select(.rol==$r)][:20][] .kimlik.kullanici' "$KOK/veri/hesaplar.json"); do
    sonuc=$(psql_ <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$k', 'role', 'authenticated')::text, true);
select (select array_agg(x order by x) from unnest(public.current_user_visible_class_ids()) x)
       is not distinct from
       (select array_agg(x order by x) from unnest(public.zz_eski_gorulen_siniflar()) x);
rollback;
SQL
)
    sonuc=$(printf '%s' "$sonuc" | grep -E '^[tf]$' | tail -1)
    [ "$sonuc" = "t" ] || { echo "[deney] FARK: $rol $k"; fark=1; }
  done
done
[ "$fark" = 0 ] || { echo "[deney] eşdeğer değil, deney yapılmadı"; exit 1; }
echo "[deney] 80 hesapta eşdeğer"

# Tek sorgu süresi: öğrenci ders programı (önce ölçülen: ~60 ms).
ogr_k=$(jq -r '[.[] | select(.rol=="student")][0].kimlik.kullanici' "$KOK/veri/hesaplar.json")
psql_ <<SQL | grep -E "Execution Time" | tee "$CIKTI/tek-sorgu.txt"
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$ogr_k', 'role', 'authenticated')::text, true);
set local role authenticated;
explain (analyze) select count(*) from public.schedule_entries;
explain (analyze) select count(*) from public.schedule_entries;
rollback;
SQL

ORBIT_YUK_AD=deney-merdiven bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"
