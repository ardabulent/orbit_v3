#!/usr/bin/env bash
# T3 ek senaryoları (YALNIZ test kurulumu, 2026-12-15): testte olmayan gerçek
# davranışlar.
#
#   derse     700 öğrenci girer, ders saatinde 30 sn içinde "Derse katıl",
#             sekme gizlenir (yanıt süresi paketi), sonra Ödevler. Üç kez:
#               eski-aninda    bugünkü sunucu + bugünkü tarayıcı (paket hemen)
#               yeni-aninda    T3a-6 sunucu + paket hemen (yalnız sunucu etkisi)
#               yeni-yayilmis  T3a-6 sunucu + paket 0–90 sn içinde (T3a-6 tamamı)
#   ortakip   700 kişi 60 sn içinde girer; ORTAK_IP 0 (herkes ayrı), 50
#             (dershane başına bir ağ), 700 (hepsi tek ağ). Giriş sınırı.
#   yenileme  700 kişinin jetonu aynı dakikada yenilenir; ORTAK_IP 0 ve 50.
#
# Çıkışta (hata dahil) dersler silinir, T3a-6 geri alınır, eski tanım konur.
# Kullanım: T3A6=/opt/orbit-yuk/t3a6.sql bash ops/yuk/deney/ek-senaryolar.sh L
set -euo pipefail

TUR="${1:?tur}"
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
AD="${AD:-ek}"
T3A6="${T3A6:?T3a-6 göç dosyası}"
KISI="${KISI:-700}"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
mkdir -p "$CIKTI"
BURA="$(cd "$(dirname "$0")" && pwd)"

ORIJINAL="$CIKTI/$AD-orijinal.sql"
psql_ -c "select pg_get_functiondef('public.report_request_latency(jsonb)'::regprocedure) || ';'" >"$ORIJINAL"
geri_koy() {
  psql_ <"$BURA/derse-temizle.sql" || echo "[ek] ders temizliği hata verdi" >&2
  psql_ <"$BURA/t3a6-geri.sql" || echo "[ek] T3a-6 geri alma hata verdi" >&2
  psql_ <"$ORIJINAL" && echo "[ek] eski tanım geri kondu"
  rm -f "$KOK/veri/derse-dersler.json"
}
trap geri_koy EXIT

derse() {
  local ad="$1"
  shift
  psql_ <"$BURA/derse-temizle.sql"
  psql_ <"$BURA/derse-hazirla.sql" | tail -1 >"$KOK/veri/derse-dersler.json"
  echo "[ek] derse/$ad: $(jq 'length' "$KOK/veri/derse-dersler.json") sınıfa ders açıldı $(date +%T)"
  ORBIT_YUK_AD="$AD-derse-$ad" bash "$DEPO/ops/yuk/kos.sh" "$TUR" derse \
    KISI="$KISI" DERSLER=/veri/derse-dersler.json ZAMAN_ASIMI=60s "$@" || echo "[ek] derse/$ad hata verdi"
}

derse eski-aninda OLCUM_YAYMA=0
psql_ <"$T3A6"
echo "[ek] T3a-6 uygulandı"
derse yeni-aninda OLCUM_YAYMA=0
derse yeni-yayilmis OLCUM_YAYMA=1

for grup in 0 50 700; do
  echo "[ek] ortakip ORTAK_IP=$grup $(date +%T)"
  ORBIT_YUK_AD="$AD-ortakip-$grup" bash "$DEPO/ops/yuk/kos.sh" "$TUR" ortakip \
    KISI="$KISI" ORTAK_IP="$grup" ZAMAN_ASIMI=60s || echo "[ek] ortakip/$grup hata verdi"
done
for grup in 0 50; do
  echo "[ek] yenileme ORTAK_IP=$grup $(date +%T)"
  ORBIT_YUK_AD="$AD-yenileme-$grup" bash "$DEPO/ops/yuk/kos.sh" "$TUR" yenileme \
    KISI="$KISI" ORTAK_IP="$grup" ZAMAN_ASIMI=60s || echo "[ek] yenileme/$grup hata verdi"
done

# Özet: senaryo başına ana ölçüler.
for d in "$CIKTI/$AD"-*/; do
  [ -f "$d/k6-ozet.json" ] || continue
  printf '%s ' "$(basename "$d")"
  jq -r '[.metrics | to_entries[] | select(.key | test("^(katilma_suresi|olcum_paketi_suresi|giris_suresi|yenileme_suresi|sekme_suresi)$")) | "\(.key) p95=\(.value["p(95)"] | floor) n=\(.value.count)"] + [.metrics | to_entries[] | select(.key | test("^(hata_orani|sinir_reddi)$")) | "\(.key)=\(.value.value * 1000 | floor / 10)%"] | join(" · ")' "$d/k6-ozet.json"
done | tee "$CIKTI/$AD-ozet.txt"
echo "[ek] bitti: $CIKTI/$AD-ozet.txt"
