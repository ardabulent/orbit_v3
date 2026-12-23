#!/usr/bin/env bash
# Çevirme öncesi/sonrası: argümansız current_user_* sonuçları her rolde 15 hesapta aynı mı.
set -euo pipefail
KOK=/opt/orbit-yuk; D="$(cd "$(dirname "$0")" && pwd)"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA "$@"; }
fns=$(psql_ -c "select string_agg(format('(select coalesce(to_jsonb(public.%I())::text, ''null''))', p.proname), ' || ''|'' || ' order by p.proname)
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname ~ '^current_user_' and p.pronargs = 0
    and p.prolang = (select oid from pg_language where lanname='sql') and not p.proretset")
adet=$(psql_ -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname ~ '^current_user_' and p.pronargs=0 and not p.proretset and p.prolang=(select oid from pg_language where lanname='sql')")
echo "argümansız fonksiyon: $adet"
fark=0; say=0
for rol in admin teacher student parent; do
  for k in $(jq -r --arg r "$rol" '[.[] | select(.rol==$r)][:15][] .kimlik.kullanici' "$KOK/veri/hesaplar.json"); do
    s=$( { echo "begin;"
      echo "select set_config('request.jwt.claims', json_build_object('sub', '$k', 'role', 'authenticated')::text, true);"
      echo "create temp table once as select $fns as v;"
      cat $D/b.sql $D/cevir.sql
      echo "select 'ESIT:' || ((select v from once) = ($fns))::text;"
      echo "rollback;"; } | psql_ 2>&1 | grep -o 'ESIT:.*' || echo "ESIT:hata")
    say=$((say+1)); [ "$s" = "ESIT:true" ] || { echo "FARK $rol $k $s"; fark=$((fark+1)); }
  done
done
echo "hesap=$say fark=$fark"
