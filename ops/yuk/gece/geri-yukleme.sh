#!/usr/bin/env bash
# T2 gece testi: yedek alma ve geri yükleme süresi (kurtarma süresi hedefi
# için ölçüm). Gece yedeğinin aynısı (pg_dump -Fc) alınır, aynı Postgres'te
# ayrı bir veritabanına (geri_test) geri yüklenir, satır sayıları
# karşılaştırılır, sonra geri_test ve yedek dosyası silinir.
#
# Yalnız sahte verili test kurulumunda. Kurum verisi yoktur.
# Çıktı: $KOK/sonuclar/geri-yukleme/sonuc.txt
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
CIKTI="$KOK/sonuclar/geri-yukleme"
mkdir -p "$CIKTI"
DB=supabase-db
# Kendi kurulumda postgres süper kullanıcı değil; veritabanı açmak ve
# geri yüklemek supabase_admin ister.
psql_() { docker exec -i "$DB" psql -U supabase_admin -qtA "$@"; }

{
  echo "# yedek"
  bas=$(date +%s)
  docker exec "$DB" pg_dump -U supabase_admin -d postgres -Fc -f /tmp/geri-test.dump
  echo "pg_dump: $(($(date +%s) - bas)) sn, boyut $(docker exec "$DB" du -h /tmp/geri-test.dump | cut -f1)"
  echo "veritabanı boyutu: $(psql_ -d postgres -c "select pg_size_pretty(pg_database_size('postgres'))")"

  echo "# geri yükleme"
  psql_ -d postgres -c "drop database if exists geri_test" >/dev/null
  psql_ -d postgres -c "create database geri_test" >/dev/null
  bas=$(date +%s)
  # Supabase'in kendi şemaları (auth, storage…) rollere bağlı; hatalar sayılır.
  hata=$(docker exec "$DB" pg_restore -U supabase_admin -d geri_test --no-owner -j 4 /tmp/geri-test.dump 2>&1 | grep -c "error" || true)
  echo "pg_restore: $(($(date +%s) - bas)) sn, hata satırı: $hata"

  echo "# karşılaştırma (asıl | geri yüklenen)"
  for t in students guardians attendance_records exam_section_results homework_submissions notifications audit_events; do
    a=$(psql_ -d postgres -c "select count(*) from public.$t")
    b=$(psql_ -d geri_test -c "select count(*) from public.$t" 2>/dev/null || echo yok)
    echo "$t: $a | $b"
  done
} 2>&1 | tee "$CIKTI/sonuc.txt"

psql_ -d postgres -c "drop database if exists geri_test" >/dev/null
docker exec "$DB" rm -f /tmp/geri-test.dump
