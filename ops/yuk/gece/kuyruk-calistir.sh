#!/usr/bin/env bash
# T2 gece testi: kuyruk çalıştırıcısı.
#
# $KOK/kuyruk/ altındaki her `NNN-ad.sh` bir iştir; ad sırasıyla (sayıya
# göre) teker teker koşar. Biten iş günlüğüyle `bitti/` altına taşınır,
# sonucu `calistirici.log`'a yazılır. Kuyruk boşsa dakikada bir bakar; böylece
# gözetmen (ajan) gece boyunca araya yeni iş ekleyebilir. `DUR` dosyası
# konursa sıradaki işten önce durur.
#
# Tek iş en çok ORBIT_GECE_IS_SURESI saniye (varsayılan 3 saat) sürer.
#
# Kullanım (sunucuda): setsid nohup bash ops/yuk/gece/kuyruk-calistir.sh &
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
Q="$KOK/kuyruk"
SURE="${ORBIT_GECE_IS_SURESI:-10800}"
mkdir -p "$Q/bitti"
gunluk() { printf '%s %s\n' "$(date '+%F %T')" "$*" >>"$Q/calistirici.log"; }

gunluk "çalıştırıcı başladı (pid $$)"
while true; do
  if [ -f "$Q/DUR" ]; then gunluk "DUR görüldü, çıkılıyor"; exit 0; fi
  is="$(find "$Q" -maxdepth 1 -name '*.sh' -printf '%f\n' | sort -V | head -1)"
  if [ -z "$is" ]; then sleep 60; continue; fi
  ad="${is%.sh}"
  gunluk "BAŞLADI $ad"
  bas="$(date +%s)"
  set +e
  (cd "$KOK/orbit" && timeout --kill-after=60 "$SURE" bash "$Q/$is") >"$Q/bitti/$ad.log" 2>&1
  kod=$?
  set -e
  mv "$Q/$is" "$Q/bitti/$is"
  gunluk "BİTTİ $ad kod=$kod süre=$(($(date +%s) - bas))sn"
  # Tur ayarı ya da kilit düşerse sonraki işler yanlış boyutta koşar: dur.
  case "$ad" in
    *tur-* | *kilidi*) [ "$kod" = 0 ] || { touch "$Q/DUR"; gunluk "KRİTİK iş düştü ($ad), DUR konuldu"; } ;;
  esac
done
