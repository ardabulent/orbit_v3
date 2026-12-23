#!/usr/bin/env bash
# 2026-12-18 — Deney 4 (sorgu turu 4): yoklama sayıları haftalık sayaçtan.
# Ölçüm (boş makine, tek çağrı): haftalık rapor yönetici 471 → 25 ms, öğrenci listesi
# devam sayıları (1.620) 1.164 → 53 ms, dikkat listesi 1.220 → 580 ms (sonuc-2026-12-17.md §12).
# "Önce" = sorgu 2 ve 3 kurulu hâl (#730, #731).
# YALNIZ test kurulumunda; sonunda eski tanımlar geri konur, sayaç kaldırılır.
#   1. Tur L; sorgu 2+3 göçleri (kayda yazılmadan); merdiven (önce)
#   2. Göç 20270225000000 (kayda yazılmadan); aynı merdiven (sonra)
#   3. Sayaç kayıtlardan sayılanla karşılaştırılır (yük yoklama yazdı) + güvenlik taraması
#   4. Üç fonksiyon geri, sayaç kaldırılır, özetle doğrulanır, yığın durur.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
L=$KOK/sonuclar/L
D=$DEPO/ops/yuk/deney/sorgu4   # goc2-4.sql = üç PR'ın göç kopyaları (git dışı, koşudan önce konur)
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra15] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@"
  kill $o 2>/dev/null; wait $o 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra15] $ad bitti $(date +%T)"
}

(cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra15] veritabanı açılmadı"; exit 1; }
bash ops/yuk/tur.sh L $L/p4-tur >$KOK/sonuclar/sira15-tur.log 2>&1 \
  || { echo "[sıra15] tur kurulamadı"; tail -5 $KOK/sonuclar/sira15-tur.log; exit 1; }
echo "[sıra15] tur L $(date +%T)"

# Sorgu 2+3 (birleşmiş / birleşmek üzere) kurulur: "önce" o hâl. Tur veriyi yeniden
# kurduğu için tanımlar her koşuda yeniden uygulanır (aynı tanımı yazar).
psql_ <$D/goc2.sql >/dev/null && psql_ <$D/goc3.sql >/dev/null \
  && echo "[sıra15] sorgu 2+3 göçleri uygulandı (önce) $(date +%T)"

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
echo "[sıra15] saklanan fonksiyon: $saklanan / $beklenen"
[ "$saklanan" = "$beklenen" ] || { echo "[sıra15] eski tanımların hepsi saklanamadı, deney yapılmadı"; exit 1; }
geri_koy() {
  psql_ <$D/sayac-geri.sql >/dev/null && psql_ <$D/orijinal.sql >/dev/null \
    && echo "[sıra15] sayaç kaldırıldı, eski tanımlar geri kondu $(date +%T)"
  # Geri konduğunun kanıtı: üç tanımın özeti ve sayacın yokluğu deneyden öncekiyle aynı.
  psql_ <$D/ozet.sql >$D/ozet-sonra.txt
  cmp -s $D/ozet-once.txt $D/ozet-sonra.txt && echo "[sıra15] tanımlar deneyden önceki hâliyle aynı" \
    || echo "[sıra15] UYARI: tanımlar geri dönmedi (ozet-once/ozet-sonra)"
  (cd $KOK/supabase && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
  echo "SIRA15-BITTI $(date '+%F %T')"
}
trap geri_koy EXIT

docker restart supabase-rest >/dev/null; sleep 15

kos p4-once merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

# Göç tek işlemde (supabase da öyle uygular): kilit + tetikleyiciler + ilk doldurma.
bas=$(date +%s%N)
docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 -1 <$D/goc4.sql >/dev/null \
  && echo "[sıra15] sorgu 4 göçü uygulandı (kayda yazılmadı) $(( ($(date +%s%N) - bas) / 1000000 )) ms $(date +%T)"
# Planlar bağlantıda saklandığı için PostgREST havuzu temiz başlasın.
docker restart supabase-rest >/dev/null; sleep 15

kos p4-sonra merdiven MERDIVEN=100,300,500 BASAMAK=4m ZAMAN_ASIMI=60s

psql_ <$D/sayac-dogrula.sql | sed 's/^/[sıra15] /'

source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-8 >$KOK/sonuclar/guvenlik-8.log 2>&1
echo "[sıra15] güvenlik taraması bitti (kod $?) $(date +%T)"
