#!/usr/bin/env bash
# Bir RPC'nin bugünkü ve aday gövdesini aynı hesaplarla karşılaştırır: süre
# (10 çağrı ortalaması) ve sonuç (aynı mı). Aday begin..rollback içinde kurulur.
# Kullanım (sunucuda): bash karsilastir.sh <rol> <aday.sql> "<çağrı, :o = öğrenci>" [hesap=5]
set -uo pipefail
KOK=/opt/orbit-yuk; rol="$1"; aday="$2"; cagri="$3"; N="${4:-5}"
psql_() { docker exec -i supabase-db psql -U postgres -d postgres -qtA "$@"; }
fark=0; declare -A top=( [bugun]=0 [aday]=0 ); say=0
for satir in $(jq -r --arg r "$rol" '[.[] | select(.rol==$r)][:'"$N"'][] | "\(.kimlik.kullanici),\(.kimlik.ogrenci // "")"' "$KOK/veri/hesaplar.json"); do
  k="${satir%%,*}"; o="${satir#*,}"
  c="$(printf '%s' "$cagri" | sed "s/:o/'$o'::uuid/g")"
  for kip in bugun aday; do
    cikti=$( { echo "begin;"; [ "$kip" = aday ] && cat "$aday"
      cat <<SQL
select set_config('request.jwt.claims', json_build_object('sub', '$k', 'role', 'authenticated')::text, true) \g /dev/null
set local role authenticated;
select 'SONUC ' || md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from ($c) as t;
do \$\$ declare t0 timestamptz; i int; begin
  -- Değer okunur: count(*) tek değerli fonksiyonu hiç çağırmıyordu (2026-12-17, §11).
  perform md5(coalesce(string_agg(t::text, '|'), '')) from ($c) as t;
  t0 := clock_timestamp();
  for i in 1..10 loop perform md5(coalesce(string_agg(t::text, '|'), '')) from ($c) as t; end loop;
  raise notice 'SURE %', round((extract(epoch from clock_timestamp() - t0) * 100)::numeric, 2);
end \$\$;
rollback;
SQL
    } | psql_ 2>&1)
    sure=$(grep -o 'SURE [0-9.]*' <<<"$cikti" | cut -d' ' -f2)
    sonuc=$(grep -o 'SONUC [0-9a-f]*' <<<"$cikti" | cut -d' ' -f2)
    [ -n "$sure" ] || { echo "HATA ($kip, $k): $(grep -m1 ERROR <<<"$cikti")"; continue 2; }
    top[$kip]=$(awk -v a="${top[$kip]}" -v b="$sure" 'BEGIN{print a+b}')
    eval "sonuc_$kip=$sonuc"
  done
  say=$((say+1))
  [ "$sonuc_bugun" = "$sonuc_aday" ] || { fark=$((fark+1)); echo "FARK: $k"; }
done
[ "$say" -gt 0 ] && awk -v r="$rol" -v n="$say" -v b="${top[bugun]}" -v a="${top[aday]}" -v f="$fark" \
  'BEGIN{printf "%-8s %d hesap: bugün %.2f ms → aday %.2f ms; sonucu farklı hesap: %d\n", r, n, b/n, a/n, f}'
