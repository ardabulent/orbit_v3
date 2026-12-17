#!/usr/bin/env bash
# 2026-12-17 öğleden sonra — Deney 1a (sorgu turu 1): yetki yardımcıları plpgsql.
# Ölçüm (boş makine, tek çağrı): class_staff_names 18 → 4 ms, kilit kontrolü 1,1 → 0,15 ms.
# Sebep: Postgres 17 düz SQL fonksiyonunun (security definer + search_path, içeri açılmaz)
# planını her çağrıda yeniden kurar; plpgsql planı bağlantı boyunca saklar.
# Bu betik yükte etkiyi ölçer. YALNIZ test kurulumunda; sonunda eski tanımlar geri konur.
#   1. Tur L, merdiven 100/300/500 (önce)
#   2. class_staff_names yeni gövde + current_user_* ve kilit zinciri plpgsql
#   3. Aynı merdiven (sonra) + güvenlik taraması (çevrilmiş hâlde)
#   4. Eski tanımlar geri, yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
D=$DEPO/ops/yuk/deney/sorgu1   # 2026-12-17 koşusunda $KOK/deney1a kopyasıydı
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra12] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra12] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p1-tur >$KOK/sonuclar/sira12-tur.log 2>&1 \
  || { echo "[sıra12] tur kurulamadı"; tail -5 $KOK/sonuclar/sira12-tur.log; exit 1; }
echo "[sıra12] tur L $(date +%T)"

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra12] $ad bitti $(date +%T)"
}

kos p1-once merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

# Eski tanımları sakla, geri koymayı garantiye al.
: >$D/orijinal.sql   # git dışı (deney çıktısı)
# İmza boşluk içerebilir ("timestamp with time zone"): satır satır okunur.
# (2026-12-17 koşusunda `for f in $(...)` kelimelere böldü; orbit_local_date saklanmadı
# ve elle geri kondu — TECRUBELER §4.)
psql_ <$D/hedef.sql | while IFS= read -r f; do
  # </dev/null: `docker exec -i` yoksa döngünün okuduğu listeyi yutar (2026-12-17 sıra 13:
  # 4 tanımdan 1'i saklandı, deney başlamadan durdu).
  psql_ -c "select pg_get_functiondef('$f'::regprocedure)" </dev/null >>$D/orijinal.sql
  printf ';\n' >>$D/orijinal.sql
done
saklanan=$(grep -c '^CREATE OR REPLACE FUNCTION' $D/orijinal.sql)
beklenen=$(psql_ <$D/hedef.sql | wc -l)
echo "[sıra12] saklanan fonksiyon: $saklanan / $beklenen"
[ "$saklanan" = "$beklenen" ] || { echo "[sıra12] eski tanımların hepsi saklanamadı, deney yapılmadı"; exit 1; }
geri_koy() {
  psql_ <$D/orijinal.sql >/dev/null && echo "[sıra12] eski tanımlar geri kondu $(date +%T)"
  psql_ -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname ~ '^current_user_'
      and p.prolang = (select oid from pg_language where lanname='plpgsql')" | sed 's/^/[sıra12] plpgsql kalan current_user_: /'
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA12-BITTI $(date '+%F %T')"
}
trap geri_koy EXIT

psql_ <$D/b.sql >/dev/null
psql_ <$D/cevir.sql 2>&1 | grep -E 'CEVRILDI|ATLANDI' | sed 's/.*NOTICE:  /[sıra12] /'
# Planlar bağlantıda saklandığı için PostgREST havuzu temiz başlasın.
docker restart supabase-rest >/dev/null; sleep 15

kos p1-sonra merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-5 >$KOK/sonuclar/guvenlik-5.log 2>&1
echo "[sıra12] güvenlik taraması bitti (kod $?) $(date +%T)"
