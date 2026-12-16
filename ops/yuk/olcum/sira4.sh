#!/usr/bin/env bash
# Sıra: T3a-2 (koşuyor) → T3a-2+3+4 → T3a-5 → ek senaryolar (derse/ortakip/yenileme) → sekme taraması.
until grep -q T3A2-BITTI /opt/orbit-yuk/sonuclar/t3a2.log 2>/dev/null; do sleep 30; done
echo "[sıra] T3a-2 bitti $(date +%T)"
cd /opt/orbit-yuk/orbit && git fetch -q origin && git merge -q --ff-only origin/test/t3-deney && echo "[sıra] depo $(git log --oneline -1)"
git show origin/perf/t3a-5-deneme-ortalamalari:supabase/migrations/20270209000000_exam_averages_read_a_running_total.sql > /opt/orbit-yuk/t3a5.sql
git show origin/perf/t3a-6-olcum-yazimi:supabase/migrations/20270210000000_response_times_spread_their_writes.sql > /opt/orbit-yuk/t3a6.sql
cd /opt/orbit-yuk/supabase && docker compose start >/dev/null 2>&1
cd /opt/orbit-yuk/orbit && bash ops/yuk/tur.sh L /opt/orbit-yuk/sonuclar/L/t3a234-tur >/dev/null 2>&1
AD=t3a234 B_SQL=/opt/orbit-yuk/t3a234.sql bash ops/yuk/deney/b.sh L /opt/orbit-yuk/t3a1.sql MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s
echo "T3A234-CIKIS=$?"
echo "T3A234-BITTI $(date +%T)"
bash ops/yuk/tur.sh L /opt/orbit-yuk/sonuclar/L/t3a5-tur >/dev/null 2>&1
AD=t3a5 TEMEL="/opt/orbit-yuk/t3a1.sql /opt/orbit-yuk/t3a234.sql" GOC=/opt/orbit-yuk/t3a5.sql \
  GERI=ops/yuk/deney/t3a5-geri.sql ESDEGER=ops/yuk/deney/t3a5-esdeger.sql MERDIVEN_KOS=1 \
  bash ops/yuk/deney/goc-once-sonra.sh L MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s
echo "T3A5-CIKIS=$?"
echo "T3A5-BITTI $(date +%T)"
bash ops/yuk/tur.sh L /opt/orbit-yuk/sonuclar/L/ek-tur >/dev/null 2>&1
T3A6=/opt/orbit-yuk/t3a6.sql bash ops/yuk/deney/ek-senaryolar.sh L
echo "EK-CIKIS=$?"
echo "EK-BITTI $(date +%T)"
bash ops/yuk/tur.sh L /opt/orbit-yuk/sonuclar/L/sekme1-tur >/dev/null 2>&1
UYGULA="/opt/orbit-yuk/t3a1.sql /opt/orbit-yuk/t3a234.sql /opt/orbit-yuk/t3a5.sql /opt/orbit-yuk/t3a6.sql" \
  GERI="ops/yuk/deney/t3a5-geri.sql ops/yuk/deney/t3a6-geri.sql" \
  bash ops/yuk/sekme-tarama.sh L sekme1
echo "SEKME-CIKIS=$?"
cd /opt/orbit-yuk/supabase && docker compose stop >/dev/null 2>&1
echo "SEKME-BITTI $(date +%T)"
