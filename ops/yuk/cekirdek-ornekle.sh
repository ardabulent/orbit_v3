#!/usr/bin/env bash
# Çekirdek başına doluluk örneklemesi (/proc/stat), 5 sn aralıkla.
# Kapsayıcı başına ölçüm işletim sisteminin ağ işini ve docker-proxy'yi saymaz
# (TECRUBELER.md §1.11); kapasite hesabı bu dosyadan yapılır.
# Kullanım: bash cekirdek-ornekle.sh <çıktı.csv>   (öldürülene kadar yazar)
# Sütunlar: zaman, cekirdek, user, nice, system, idle, iowait, irq, softirq, steal (birikimli tik)
set -euo pipefail
cikti="$1"
echo "zaman,cekirdek,user,nice,system,idle,iowait,irq,softirq,steal" >"$cikti"
while true; do
  t=$(date +%s)
  grep '^cpu[0-9]' /proc/stat | awk -v t="$t" '{print t","$1","$2","$3","$4","$5","$6","$7","$8","$9}' >>"$cikti"
  sleep 5
done
