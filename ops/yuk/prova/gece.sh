#!/usr/bin/env bash
# T6 (2026-12-21): prova yük testinin gece sırasını kuyruğa yazar ve çalıştırıcıyı başlatır
# (ops/yuk/gece/kuyruk-calistir.sh; işler sırayla, her biri en çok 3 saat).
#
# Önkoşul: kur.sh bitti, kaydet.sh koştu (veri/hesaplar.json, veri/kayit.json var).
# Sıra T3'ün son testiyle aynı senaryolar (ops/yuk/olcum/sira21.sh), iki boyutta:
#   P  prova dosyasının kendi sınırları: merdiven + üç fırtına (dosya bugün ne kaldırır?)
#   M  müşteri sunucusu boyutu: merdiven + bütün fırtınalar + 60 dk dayanıklılık,
#      en sonda güvenlik taraması (veri bozabilir).
# "Kötü gün" yok: T3'te yük aracı bu makinede ~1.660 sanal kişide belleği doldurup öldü.
# Bitince yığın durdurulur (birimler kalır; sabah işlevsel testler aynı veriyle koşar).
#
# Kullanım (sunucuda, root): bash ops/yuk/prova/gece.sh [başlangıç saati, ör. 00:00]
set -euo pipefail
# shellcheck source=ops/yuk/prova/ortak.sh
source "$(dirname "$0")/ortak.sh"
BASLA="${1:-00:00}"
Q="$KOK/kuyruk"
for dosya in hesaplar.json kayit.json; do
  [ -f "$KOK/veri/$dosya" ] || dur "$dosya yok (kur.sh, kaydet.sh)"
done
[ "$(readlink -f "$KOK/orbit")" = "$DEPO" ] || dur "depo $KOK/orbit olmalı (çalıştırıcı oradan koşar)"
mkdir -p "$Q/bitti"
rm -f "$Q/DUR"
[ -z "$(find "$Q" -maxdepth 1 -name '*.sh' -print -quit)" ] || dur "kuyrukta bekleyen iş var: $Q"

is() { # $1 dosya adı, $2 komut
  printf '#!/usr/bin/env bash\nset -euo pipefail\n%s\n' "$2" >"$Q/$1"
}
K="bash ops/yuk/prova/olcerek-kos.sh"

is 000-bekle.sh "hedef=\$(date -d '$BASLA' +%s); simdi=\$(date +%s)
[ \"\$hedef\" -gt \"\$simdi\" ] || hedef=\$(date -d 'tomorrow $BASLA' +%s)
echo \"[gece] \$(date +%T) → $BASLA bekleniyor\"; sleep \$((hedef - simdi))"

# P: prova dosyasının kendi sınırları
is 100-tur-P.sh "bash ops/yuk/prova/boyut.sh prova P"
is 105-P-sonda-bosta.sh "bash ops/yuk/giris-sondasi.sh $KOK/sonuclar/P/bosta-sonda.csv & s=\$!; sleep 60; kill \$s"
is 110-P-merdiven.sh "$K P merdiven merdiven MERDIVEN=100,300,500,700 BASAMAK=5m"
is 120-P-giris.sh "SONDA=1 $K P giris giris KISI=700"
is 130-P-sonuc.sh "$K P sonuc sonuc KISI=700"
is 140-P-canli.sh "$K P canli canli KISI=700"

# M: müşteri sunucusu boyutu
is 200-tur-M.sh "bash ops/yuk/prova/boyut.sh m3 M"
is 205-M-sonda-bosta.sh "bash ops/yuk/giris-sondasi.sh $KOK/sonuclar/M/bosta-sonda.csv & s=\$!; sleep 60; kill \$s"
is 210-M-merdiven.sh "$K M merdiven merdiven MERDIVEN=100,300,500,700 BASAMAK=5m"
is 220-M-giris.sh "SONDA=1 $K M giris giris KISI=700"
is 230-M-sonuc.sh "$K M sonuc sonuc KISI=700"
is 240-M-yazma.sh "$K M yazma yazma KISI=700"
is 250-M-canli.sh "$K M canli canli KISI=700"
is 260-M-foto.sh "$K M foto foto KISI=700"
is 270-M-derse.sh "source ops/yuk/prova/ortak.sh
psql_admin <ops/yuk/deney/derse-temizle.sql >/dev/null
psql_admin <ops/yuk/deney/derse-hazirla.sql | tail -1 >$KOK/veri/derse-dersler.json
trap 'psql_admin <ops/yuk/deney/derse-temizle.sql >/dev/null; rm -f $KOK/veri/derse-dersler.json' EXIT
$K M derse derse KISI=700 DERSLER=/veri/derse-dersler.json"
is 280-M-yenileme.sh "$K M yenileme yenileme KISI=700 YENILEME_SN=120"
is 300-tur-M2.sh "bash ops/yuk/prova/boyut.sh m3 M"
is 310-M-dayaniklilik.sh "$K M dayaniklilik merdiven MERDIVEN=700 BASAMAK=60m"
is 400-M-guvenlik.sh "source $KOK/ortam.sh; node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik"
is 900-ozet.sh "node scripts/yuk/ozet.mjs $KOK/sonuclar >$KOK/ozet.md; echo \"[gece] özet: $KOK/ozet.md\""
is 990-durdur.sh "source ops/yuk/prova/ortak.sh; dc stop; touch $Q/DUR; echo \"[gece] yığın durduruldu \$(date +%T)\""

log "$(find "$Q" -maxdepth 1 -name '*.sh' | wc -l) iş kuyrukta; başlangıç $BASLA"
ORBIT_YUK_KOK="$KOK" setsid nohup bash "$DEPO/ops/yuk/gece/kuyruk-calistir.sh" >/dev/null 2>&1 </dev/null &
log "çalıştırıcı başladı (günlük: $Q/calistirici.log)"
