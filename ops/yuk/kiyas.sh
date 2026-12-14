#!/usr/bin/env bash
# T2 yük testi: turun işlemci ve disk gücünü ölçer. Sonuç, netcup'a özgü
# süreleri başka bir sağlayıcının makinesine çevirmeye yarar ("şu sunucu
# bundan %30 yavaş, öyleyse ...").
#
# Ölçüm, test edilen sistemin grubunun (`orbit-yuk.slice`) içinde koşar;
# yani turun çekirdek sınırını görür. `sysbench` ve `fio` gerekir
# (Debian: apt install sysbench fio).
#
# Kullanım: bash ops/yuk/kiyas.sh <sonuc-klasoru>
set -euo pipefail

KLASOR="${1:?sonuç klasörü}"
mkdir -p "$KLASOR"
for arac in sysbench fio jq; do
  command -v "$arac" >/dev/null || { printf '[kıyas] %s yok\n' "$arac" >&2; exit 1; }
done
icinde() { systemd-run --quiet --scope --slice=orbit-yuk.slice "$@"; }

cekirdek="$(nproc)"
tek="$(icinde sysbench cpu --threads=1 --time=20 run | awk '/events per second/{print $4}')"
cok="$(icinde sysbench cpu --threads="$cekirdek" --time=20 run | awk '/events per second/{print $4}')"

dosya="$(mktemp -d /var/tmp/orbit-kiyas.XXXX)"
disk="$(icinde fio --name=rastgele --directory="$dosya" --size=1G --rw=randrw --rwmixread=70 \
  --bs=8k --iodepth=32 --ioengine=libaio --direct=1 --runtime=30 --time_based --output-format=json \
  | jq '{okuma_iops: (.jobs[0].read.iops|floor), yazma_iops: (.jobs[0].write.iops|floor),
         okuma_p99_ms: (.jobs[0].read.clat_ns.percentile["99.000000"]/1e6)}')"
rm -rf "$dosya"

jq -n --argjson tek "$tek" --argjson cok "$cok" --argjson disk "$disk" \
  '{sysbench_tek_cekirdek_olay_sn: $tek, sysbench_tum_cekirdek_olay_sn: $cok, disk_8k: $disk}' \
  >"$KLASOR/kiyas.json"
printf '[kıyas] %s\n' "$(cat "$KLASOR/kiyas.json")"
