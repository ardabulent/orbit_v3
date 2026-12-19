#!/usr/bin/env bash
# 2026-12-19 — T3 son testi: bütün iyileştirmeler (#706–#736) ana dalda, bütün
# senaryolar 700 kişiyle, uygulamanın 60 sn önbelleği taklit edilerek
# (ISTEMCI_ONBELLEK=1; kapasite kararı bu kipte, sonuc-2026-12-17.md §16).
# 17 Aralık tam ölçümüyle (§7) aynı senaryolar + derse katılma, jeton yenileme,
# fotoğraf, kötü gün ve 1 saatlik dayanıklılık. Önce güvenlik taraması.
# Büyük senaryolardan önce tur yeniden kurulur (TECRUBELER §1.12).
# Sonuç: sonuc-2026-12-17.md §17. YALNIZ test kurulumunda; kurum verisi yok.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
echo "[sıra21] başladı $(date '+%F %T')"
cd "$DEPO" || exit 1

bitir() {
  psql_ <ops/yuk/deney/derse-temizle.sql >/dev/null 2>&1; rm -f $KOK/veri/derse-dersler.json
  (cd $SB && docker compose stop >/dev/null 2>&1)
  echo "SIRA21-BITTI $(date '+%F %T')"
}
trap bitir EXIT

(cd $SB && docker compose start >/dev/null 2>&1); sleep 40
psql_ -c "select 1" >/dev/null || { echo "[sıra21] veritabanı açılmadı"; exit 1; }
bash ops/yuk/goc-yukle.sh 2>&1 | tail -2
echo "$(date +%F) sıra21: ana dal $(git log --oneline -1 | cut -c1-7) + göçler (son test)" >>$KOK/taban.txt

kos() { # $1 ad, gerisi kos.sh argümanları
  local ad=$1; shift
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme & local o=$!
  bash ops/yuk/cekirdek-ornekle.sh $L/$ad-cekirdek.csv & local c=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L "$@" ISTEMCI_ONBELLEK=1 ZAMAN_ASIMI=60s
  kill $o $c 2>/dev/null; wait $o $c 2>/dev/null; docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra21] $ad bitti $(date +%T)"
}
tur() {
  bash ops/yuk/tur.sh L $L/$1 >$KOK/sonuclar/sira21-$1.log 2>&1 \
    || { echo "[sıra21] tur kurulamadı"; tail -5 $KOK/sonuclar/sira21-$1.log; exit 1; }
  docker restart supabase-rest >/dev/null; sleep 15
  echo "[sıra21] tur $1 $(date +%T)"
}

# 1 · Güvenlik taraması (bütün T3 yetki değişikliklerinden sonra)
tur s-tur0
source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-4 >$KOK/sonuclar/guvenlik-4.log 2>&1
echo "[sıra21] güvenlik taraması bitti (kod $?) $(date +%T)"

# 2 · Fırtınalar: herkes aynı anda
tur s-tur1
kos s-giris giris KISI=700
kos s-sonuc sonuc KISI=700
kos s-yazma yazma KISI=700
kos s-canli canli KISI=700
kos s-foto foto KISI=700
tur s-tur2
psql_ <ops/yuk/deney/derse-temizle.sql >/dev/null
psql_ <ops/yuk/deney/derse-hazirla.sql | tail -1 >$KOK/veri/derse-dersler.json
kos s-derse derse KISI=700 DERSLER=/veri/derse-dersler.json
psql_ <ops/yuk/deney/derse-temizle.sql >/dev/null; rm -f $KOK/veri/derse-dersler.json
kos s-yenileme yenileme KISI=700 YENILEME_SN=120

# 3 · Kötü gün: 700 gezinir + 260 yazar + 700 canlı bağlantı + toplu duyuru, 15 dk
tur s-tur3
kos s-kotu kotu

# 4 · Dayanıklılık: 700 kişi, 60 dk
tur s-tur4
kos s-dayan merdiven MERDIVEN=700 BASAMAK=60m
