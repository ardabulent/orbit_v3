#!/usr/bin/env bash
# 2026-12-17 akşam — Deney 3 (sorgu turu 3): gelişim özeti ve taksit okuma kuralı.
# Ölçüm (boş makine, tek çağrı): student_progress_facts öğrenci 26,7 → 9,7 ms;
# yöneticinin öğrenci ödeme özeti (500) 350 → 56 ms, plan ödeme özeti 1.090 → 181 ms
# (sonuc-2026-12-17.md §11).
# "Önce" = sorgu 2 (#730) kurulu hâl: PR sorgu 2'nin üstüne kurulu.
# YALNIZ test kurulumunda; sonunda eski tanımlar ve kural geri konur.
#   1. Tur L; göç 20270223000000 (sorgu 2, kayda yazılmadan); merdiven (önce)
#   2. Göç 20270224000000 (kayda yazılmadan); aynı merdiven (sonra) + güvenlik taraması
#   3. Beş fonksiyon ve kural geri, özetle doğrulanır, yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
D=$DEPO/ops/yuk/deney/sorgu3   # goc2.sql, goc3.sql = iki PR'ın göç kopyaları (git dışı, koşudan önce konur)
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra14] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra14] $ad bitti $(date +%T)"
}

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra14] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p3-tur >$KOK/sonuclar/sira14-tur.log 2>&1 \
  || { echo "[sıra14] tur kurulamadı"; tail -5 $KOK/sonuclar/sira14-tur.log; exit 1; }
echo "[sıra14] tur L $(date +%T)"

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
echo "[sıra14] saklanan fonksiyon: $saklanan / $beklenen"
[ "$saklanan" = "$beklenen" ] || { echo "[sıra14] eski tanımların hepsi saklanamadı, deney yapılmadı"; exit 1; }
geri_koy() {
  psql_ <$D/orijinal.sql >/dev/null && psql_ <$D/kural-geri.sql >/dev/null \
    && echo "[sıra14] eski tanımlar ve kural geri kondu $(date +%T)"
  # Geri konduğunun kanıtı: beş tanımın ve kuralın özeti deneyden öncekiyle aynı.
  psql_ <$D/ozet.sql >$D/ozet-sonra.txt
  cmp -s $D/ozet-once.txt $D/ozet-sonra.txt && echo "[sıra14] tanımlar deneyden önceki hâliyle aynı" \
    || echo "[sıra14] UYARI: tanımlar geri dönmedi (ozet-once/ozet-sonra)"
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA14-BITTI $(date '+%F %T')"
}
trap geri_koy EXIT

psql_ <$D/goc2.sql >/dev/null && echo "[sıra14] sorgu 2 göçü uygulandı (önce = #730 kurulu) $(date +%T)"
docker restart supabase-rest >/dev/null; sleep 15

kos p3-once merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

psql_ <$D/goc3.sql >/dev/null && echo "[sıra14] sorgu 3 göçü uygulandı (kayda yazılmadı) $(date +%T)"
# Planlar bağlantıda saklandığı için PostgREST havuzu temiz başlasın.
docker restart supabase-rest >/dev/null; sleep 15

kos p3-sonra merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-7 >$KOK/sonuclar/guvenlik-7.log 2>&1
echo "[sıra14] güvenlik taraması bitti (kod $?) $(date +%T)"
