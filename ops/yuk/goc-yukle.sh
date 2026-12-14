#!/usr/bin/env bash
# T2 yük testi: depodaki göçleri kendi kurulan Supabase'e sırayla uygular.
#
# Supabase CLI'nin yaptığını yapar: her göç tek işlemde (transaction)
# uygulanır ve `supabase_migrations.schema_migrations`'a yazılır; ikinci
# koşuda uygulanmışlar atlanır. Bir göç düşerse durur ve adını söyler.
set -euo pipefail

DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
DB="${ORBIT_YUK_DB:-supabase-db}"
# Uyarı düzeyi: göçlerin "zaten var, atlanıyor" bildirimleri basılmaz.
psql_db() {
  docker exec -i -e PGOPTIONS='-c client_min_messages=warning' "$DB" \
    psql -U postgres -d postgres -qtA -v ON_ERROR_STOP=1 "$@"
}

psql_db <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  name text,
  statements text[]
);
SQL

uygulanan="$(psql_db -c 'select version from supabase_migrations.schema_migrations')"
yeni=0
for dosya in "$DEPO"/supabase/migrations/*.sql; do
  ad="$(basename "$dosya" .sql)"
  surum="${ad%%_*}"
  grep -qx "$surum" <<<"$uygulanan" && continue
  if ! psql_db --single-transaction -f - <"$dosya" >/dev/null; then
    printf '[göç] DURDU: %s uygulanamadı\n' "$ad" >&2
    exit 1
  fi
  psql_db -c "insert into supabase_migrations.schema_migrations (version, name) values ('$surum', '${ad#*_}')"
  yeni=$((yeni + 1))
done
toplam="$(psql_db -c 'select count(*) from supabase_migrations.schema_migrations')"
printf '[göç] %s yeni göç uygulandı; toplam %s\n' "$yeni" "$toplam"
