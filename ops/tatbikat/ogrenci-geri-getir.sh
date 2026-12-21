#!/usr/bin/env bash
# Kalıcı olarak silinmiş öğrencileri, bağlı bütün kayıtlarıyla, yedeğin açıldığı AYRI
# bir veritabanından hedefe geri koyar (ops/kurtarma.md §3.5, T4 B senaryosu 2026-12-21).
#
#   KAYNAK_DB_URL='postgresql://…'  # yedeğin açıldığı boş veritabanı (yerel)
#   HEDEF_DB_URL='postgresql://…'   # kaybın olduğu veritabanı
#   bash ops/tatbikat/ogrenci-geri-getir.sh <ogrenci-kimlikleri.txt>   # önce ön izleme
#   GERI_GETIR=evet bash ops/tatbikat/ogrenci-geri-getir.sh <dosya>   # yazar
#
# Kimlik dosyası: satır başına bir öğrenci kimliği (uuid).
#
# Hangi tablolar: öğrenciye yabancı anahtarla bağlı her tablo, onlara bağlı olanlar da
# (zincir veritabanının kendisinden okunur; yeni bir tablo eklenince betik değişmez).
# Kurum ayrımı için anahtarlar çoğunlukla iki sütunludur (organization_id, student_id);
# zincir, öğrencinin `id` sütununa eşlenen sütundan kurulur.
#
# Yazma tek işlemdir (ya hepsi ya hiçbiri) ve tetikleyicisiz yapılır: tetikleyicilerin
# tuttuğu özetler (haftalık yoklama sayısı vb.) da yedekten gelir. Hedefte aynı kimlikle
# kayıt varsa işlem düşer; yarım kurtarılmış bir öğrencinin üzerine yazılmaz.
# "Silmede boşalt" kuralıyla bağlı satırlar (form yanıtının dönüştüğü öğrenci) yeniden
# eklenmez; yalnız bağlantıları geri yazılır.
#
# Ajan kuralı: canlıda bu betiği ajan değil, kurum sahibi çalıştırır (AGENTS.md kısıt 2).
set -euo pipefail

kimlikler="${1:?Kullanım: ogrenci-geri-getir.sh <ogrenci-kimlikleri.txt>}"
: "${KAYNAK_DB_URL:?KAYNAK_DB_URL tanımlı değil}"
: "${HEDEF_DB_URL:?HEDEF_DB_URL tanımlı değil}"

is="$(mktemp -d)"
trap 'rm -rf "$is"' EXIT
grep -Eio '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' "$kimlikler" | sort -u > "$is/kimlik.txt"
adet=$(wc -l < "$is/kimlik.txt")
[ "$adet" -gt 0 ] || { echo "DUR: dosyada öğrenci kimliği yok" >&2; exit 1; }
liste=$(sed "s/.*/'&'/" "$is/kimlik.txt" | paste -sd, -)

# psql Docker'da; bu bilgisayardaki adresler kapsayıcıdan host.docker.internal'dır.
dizin="$is"
command -v cygpath >/dev/null 2>&1 && dizin="$(cygpath -w "$is")"
psql_() {
  local url="$1"; shift
  url="${url//@127.0.0.1:/@host.docker.internal:}"
  url="${url//@localhost:/@host.docker.internal:}"
  MSYS_NO_PATHCONV=1 docker run --rm -i -v "$dizin:/is" postgres:17-alpine \
    psql "$url" -v ON_ERROR_STOP=1 -qtA "$@"
}

# 1. Zincir: tablo, üst tablo, bağlantı sütunu, silme kuralı, derinlik.
psql_ "$KAYNAK_DB_URL" -F $'\t' > "$is/zincir.tsv" <<'SQL'
with ba as (
  select c.conrelid as t, c.confrelid as ust, a.attname::text as kol, c.confdeltype as kural
    from pg_constraint c
    cross join lateral unnest(c.conkey, c.confkey) as k(cocuk, ana)
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.cocuk
    join pg_attribute b on b.attrelid = c.confrelid and b.attnum = k.ana
   where c.contype = 'f' and b.attname = 'id' and c.conrelid <> c.confrelid
), z as (
  with recursive z(t, ust, kol, kural, d) as (
    select t, ust, kol, kural, 1 from ba where ust = 'public.students'::regclass
    union all
    select ba.t, ba.ust, ba.kol, ba.kural, z.d + 1 from z join ba on ba.ust = z.t
     where z.d < 4 and z.kural <> 'n')
  select * from z
)
select t::regclass, ust::regclass, kol, kural, d from z order by d, t::regclass::text;
SQL

# Bir tablonun hangi satırları: üst zinciri kimliklere kadar izleyen alt sorgu.
secim() {
  local tablo="$1" ust kol
  if [ "$tablo" = "students" ]; then echo "id in ($liste)"; return; fi
  read -r ust kol < <(awk -F'\t' -v t="$tablo" '$1==t {print $2, $3; exit}' "$is/zincir.tsv")
  echo "$kol in (select id from $ust where $(secim "$ust"))"
}

# Sütunlar: üretilen (generated) sütunlar kopyalanamaz.
sutunlar() {
  psql_ "$KAYNAK_DB_URL" -c "select string_agg(quote_ident(attname), ',' order by attnum)
    from pg_attribute where attrelid = 'public.$1'::regclass and attnum > 0
     and not attisdropped and attgenerated = ''"
}

echo "1/3 Yedekten okunuyor ($adet öğrenci)"
: > "$is/yaz.sql"
: > "$is/ozet.txt"
for tablo in students $(awk -F'\t' '$4!="n" {print $1}' "$is/zincir.tsv" | awk '!g[$0]++'); do
  kos="$(sutunlar "$tablo")"
  psql_ "$KAYNAK_DB_URL" -c "\\copy (select $kos from public.$tablo where $(secim "$tablo")) to '/is/$tablo.csv' csv"
  n=$(wc -l < "$is/$tablo.csv")
  printf '%s\t%s\n' "$tablo" "$n" >> "$is/ozet.txt"
  [ "$n" -gt 0 ] && echo "\\copy public.$tablo ($kos) from '/is/$tablo.csv' csv" >> "$is/yaz.sql"
done
# "Silmede boşalt" bağlantıları: yalnız sütun geri yazılır.
while IFS=$'\t' read -r tablo _ kol _ _; do
  psql_ "$KAYNAK_DB_URL" -F $'\t' -c "select id, $kol from public.$tablo where $kol in ($liste)" > "$is/bag-$tablo.tsv"
  n=$(grep -c . "$is/bag-$tablo.tsv" || true)
  printf '%s (bağlantı)\t%s\n' "$tablo" "$n" >> "$is/ozet.txt"
  while IFS=$'\t' read -r id deger; do
    echo "update public.$tablo set $kol = '$deger' where id = '$id' and $kol is null;" >> "$is/yaz.sql"
  done < "$is/bag-$tablo.tsv"
done < <(awk -F'\t' '$4=="n"' "$is/zincir.tsv")

column -t -s $'\t' "$is/ozet.txt"

echo "2/3 Hedef denetleniyor"
var=$(psql_ "$HEDEF_DB_URL" -c "select count(*) from public.students where id in ($liste)")
[ "$var" = "0" ] || { echo "DUR: hedefte bu öğrencilerden $var tanesi zaten var." >&2; exit 1; }

if [ "${GERI_GETIR:-}" != "evet" ]; then
  echo "Ön izleme bitti; hiçbir şey yazılmadı. Yazmak için GERI_GETIR=evet."
  exit 0
fi

echo "3/3 Hedefe yazılıyor (tek işlem, tetikleyicisiz)"
psql_ "$HEDEF_DB_URL" --single-transaction \
  -c 'set session_replication_role = replica' \
  -f /is/yaz.sql \
  -c 'set session_replication_role = origin' \
  -c 'select public.internal_exam_totals_rebuild()'
# Son satır: tetikleyicisiz yazma deneme toplamlarını (kurum ortalaması) güncellemez;
# geri-yukle.sh gibi aynı işlemde baştan sayılır. T4'te bu satır unutulunca toplamlar
# yanlış kaldı ve parmak izi farkı gösterdi (2026-12-21).
psql_ "$HEDEF_DB_URL" -c "select 'hedefte şimdi ' || count(*) || ' / $adet öğrenci' from public.students where id in ($liste)"
