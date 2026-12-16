#!/usr/bin/env bash
# 2026-12-17 gece, sıra 9'dan sonra: guvenlik-3'ün "create-members-bulk 200"
# bulgusu test sunucusundaki Edge Function kopyasının eski olmasından (kur.sh
# kurulumda kopyalar, #723'ün 403 kapısı ve #725'in create-teachers-bulk'u
# kopyada yok). Sıra 9 bitince: işlevler depodan tazelenir (kur.sh'nin 3.
# adımıyla aynı), işlev kapsayıcısı yeniden başlar, tarama guvenlik-4 olarak
# yeniden koşar, yığın durur. Yalnız test kurulumunda.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
echo "[sıra10] bekliyor $(date '+%F %T')"
for _ in $(seq 1 600); do
  grep -q "SIRA9-BITTI" $KOK/sonuclar/sira9.log 2>/dev/null && break
  sleep 60
done
grep -q "SIRA9-BITTI" $KOK/sonuclar/sira9.log || { echo "[sıra10] sıra 9 10 saatte bitmedi, çıkılıyor"; exit 1; }
echo "[sıra10] başladı $(date +%T)"
for klasor in "$DEPO"/supabase/functions/*/; do
  ad="$(basename "$klasor")"
  rm -rf "$SB/volumes/functions/$ad"
  cp -a "$klasor" "$SB/volumes/functions/$ad"
done
echo "$(date +%F) sıra10: Edge Function kopyası depodan tazelendi" >>$KOK/taban.txt
(cd $SB && docker compose -f docker-compose.yml -f docker-compose.yuk.yml start >/dev/null 2>&1); sleep 40
(cd $SB && docker compose -f docker-compose.yml -f docker-compose.yuk.yml restart functions >/dev/null 2>&1); sleep 20
grep -c "adminMembership" $SB/volumes/functions/create-members-bulk/index.ts
ls $SB/volumes/functions | grep -c teachers-bulk
cd "$DEPO" && source $KOK/ortam.sh
node scripts/yuk/guvenlik/tarama.mjs $KOK/sonuclar/guvenlik-4 >$KOK/sonuclar/guvenlik-4.log 2>&1
echo "[sıra10] tarama bitti (kod $?) $(date +%T)"
head -12 $KOK/sonuclar/guvenlik-4/ozet.md
(cd $SB && docker compose -f docker-compose.yml -f docker-compose.yuk.yml stop >/dev/null 2>&1)
echo "SIRA10-BITTI $(date '+%F %T')"
