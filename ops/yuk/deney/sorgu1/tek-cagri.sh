#!/usr/bin/env bash
# Deney 1a: test kurulumunda, her ölçüm begin..rollback içinde (kalıcı değişiklik yok).
set -euo pipefail
KOK=/opt/orbit-yuk; D="$(cd "$(dirname "$0")" && pwd)"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
for faz in once bp bpp; do
  for rol in admin teacher student parent; do
    for k in $(jq -r --arg r "$rol" '[.[] | select(.rol==$r)][:5][] .kimlik.kullanici' "$KOK/veri/hesaplar.json"); do
      { echo "begin;"
        case $faz in b) cat $D/b.sql;; bp) cat $D/b.sql $D/p.sql;; bpp) cat $D/b.sql $D/p.sql $D/p2.sql;; esac
        cat <<SQL
select set_config('request.jwt.claims', json_build_object('sub', '$k', 'role', 'authenticated')::text, true);
set local role authenticated;
create temp table g as select coalesce(array_agg(distinct class_id), '{}') as ids from public.schedule_entries where archived_at is null;
do \$\$
declare t0 timestamptz; n int; ids uuid[]; i int; b boolean; t1 numeric; t2 numeric;
begin
  select g.ids into ids from g;
  perform count(*) from public.class_staff_names(ids);
  t0 := clock_timestamp();
  for i in 1..20 loop select count(*) into n from public.class_staff_names(ids); end loop;
  t1 := extract(epoch from clock_timestamp()-t0)*50;
  t0 := clock_timestamp();
  for i in 1..20 loop b := public.current_user_must_change_password(); end loop;
  t2 := extract(epoch from clock_timestamp()-t0)*50;
  raise notice 'SONUC $faz $rol % % %', n, round(t1,2), round(t2,3);
end \$\$;
rollback;
SQL
      } | psql_ 2>&1 | grep -o 'SONUC.*' || true
    done
  done
done
