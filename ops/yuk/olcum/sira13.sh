#!/usr/bin/env bash
# 2026-12-17 akşam — Deney 2 (sorgu turu 2): sayımlar yetkiyi ve "bugün"ü bir kez sorar.
# Ölçüm (boş makine, tek çağrı): payment_overview_counts yönetici 571 → 12,7 ms,
# current_user_taught_student_ids 13 → 0,5–1 ms, student_attendance_counts (tek
# öğrenci) 61 → 12,6 ms. Sebep: satır başına küçük fonksiyon çağrısı ve tek öğrenci
# için bütün oturumları tarayan plan (sonuc-2026-12-17.md §10).
# Bu betik yükte etkiyi ölçer. YALNIZ test kurulumunda; sonunda eski tanımlar geri konur.
#   1. Tur L, merdiven 100/300/500 (önce; 1a sunucuda kurulu)
#   2. Göç 20270223000000 (kayda yazılmadan)
#   3. Aynı merdiven (sonra) + güvenlik taraması
#   4. Eski tanımlar geri, özetle doğrulanır, yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
D=$DEPO/ops/yuk/deney/sorgu2   # goc.sql = PR'daki göçün kopyası (git dışı, koşudan önce konur)
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra13] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra13] $ad bitti $(date +%T)"
}

# ONCE_VAR=1: tur kurulu ve "önce" ölçümü alınmışsa (yarıda kalan koşunun devamı) atlanır.
if [ "${ONCE_VAR:-0}" != 1 ]; then
(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra13] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p2-tur >$KOK/sonuclar/sira13-tur.log 2>&1 \
  || { echo "[sıra13] tur kurulamadı"; tail -5 $KOK/sonuclar/sira13-tur.log; exit 1; }
echo "[sıra13] tur L $(date +%T)"


kos p2-once merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s
fi

# Eski tanımları sakla, geri koymayı garantiye al.
psql_ <$D/ozet.sql >$D/ozet-once.txt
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
echo "[sıra13] saklanan fonksiyon: $saklanan / $beklenen"
[ "$saklanan" = "$beklenen" ] || { echo "[sıra13] eski tanımların hepsi saklanamadı, deney yapılmadı"; exit 1; }
geri_koy() {
  psql_ <$D/orijinal.sql >/dev/null && echo "[sıra13] eski tanımlar geri kondu $(date +%T)"
  # Geri konduğunun kanıtı: dört tanımın özeti deneyden öncekiyle aynı.
  psql_ <$D/ozet.sql >$D/ozet-sonra.txt
  cmp -s $D/ozet-once.txt $D/ozet-sonra.txt && echo "[sıra13] tanımlar deneyden önceki hâliyle aynı" \
    || echo "[sıra13] UYARI: tanımlar geri dönmedi (ozet-once/ozet-sonra)"
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA13-BITTI $(date '+%F %T')"
}
trap geri_koy EXIT

psql_ <$D/goc.sql >/dev/null && echo "[sıra13] göç uygulandı (kayda yazılmadı) $(date +%T)"
# Planlar bağlantıda saklandığı için PostgREST havuzu temiz başlasın.
docker restart supabase-rest >/dev/null; sleep 15

kos p2-sonra merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-6 >$KOK/sonuclar/guvenlik-6.log 2>&1
echo "[sıra13] güvenlik taraması bitti (kod $?) $(date +%T)"
