#!/usr/bin/env bash
# T6 işlev testi: depodaki bütün pgTAP dosyalarını test kopyasının veritabanında koşar.
set -euo pipefail
# Tek tek dosya düşebilir; sayım sürsün diye psql dönüşü aşağıda elle tutulur.
set +e
KOK=/opt/orbit-yuk-prova; D=$KOK/orbit/supabase/tests/database; C=$KOK/sonuclar/islev/pgtap
rm -rf $C; mkdir -p $C
gec=0; kal=0; : > $C/ozet.txt
for f in $(ls $D/*.sql | sort); do
  ad=$(basename $f .sql)
  docker exec -i orbit-prova-yuk-db-1 psql -X -q -v ON_ERROR_STOP=1 -U postgres -d postgres -At < $f > $C/$ad.tap 2>&1
  kod=$?
  plan=$(grep -m1 -oE "^1\.\.[0-9]+" $C/$ad.tap | cut -d. -f3)
  okn=$(grep -cE "^ok [0-9]+" $C/$ad.tap); notok=$(grep -cE "^not ok [0-9]+" $C/$ad.tap)
  if [ $kod -eq 0 ] && [ "$notok" -eq 0 ] && [ -n "$plan" ] && [ "$okn" -eq "$plan" ]; then gec=$((gec+1)); else kal=$((kal+1)); echo "KALDI $ad kod=$kod plan=${plan:-?} ok=$okn notok=$notok" >> $C/ozet.txt; fi
done
echo "dosya: geçti=$gec kaldı=$kal" | tee -a $C/ozet.txt
