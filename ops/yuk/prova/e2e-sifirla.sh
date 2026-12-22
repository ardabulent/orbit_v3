#!/usr/bin/env bash
# T6: test kopyasını boşaltır, yalnız göçlerle kurar, tek kurumlu tohumu (uçtan uca testlerin beklediği) yükler.
set -euo pipefail
K=/opt/orbit-yuk-prova; cd $K/orbit; source ops/yuk/prova/ortak.sh
dc down -v >/dev/null 2>&1
grep -q "^PROVA_KURTARMA=" $K/prova.env || echo "PROVA_KURTARMA=evet" >> $K/prova.env
trap "sed -i \"/^PROVA_KURTARMA=/d\" $K/prova.env" EXIT
dc up -d >/dev/null 2>&1
for i in $(seq 1 90); do [ "$(docker inspect -f "{{.State.Health.Status}}" $PROJE-kurulum-1 2>/dev/null)" = healthy ] && break; sleep 10; done
source $K/ortam.sh
node scripts/yerel-tohum.mjs 2>&1 | grep -E "kuruldu|^  (Yönetici|Öğrenci)"
