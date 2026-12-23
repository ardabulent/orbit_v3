#!/usr/bin/env bash
until grep -q T3A2-BITTI /opt/orbit-yuk/sonuclar/t3a2.log 2>/dev/null; do sleep 30; done
echo "[sıra] T3a-2 bitti, tarama başlıyor $(date +%T)"
cd /opt/orbit-yuk/supabase && docker compose start >/dev/null 2>&1
cd /opt/orbit-yuk/orbit && bash ops/yuk/tur.sh L /opt/orbit-yuk/sonuclar/L/sekme1-tur >/dev/null 2>&1
UYGULA="/opt/orbit-yuk/t3a1.sql /opt/orbit-yuk/t3a2.sql" bash ops/yuk/sekme-tarama.sh L sekme1
echo "CIKIS=$?"
cd /opt/orbit-yuk/supabase && docker compose stop >/dev/null 2>&1
echo "SEKME-BITTI $(date +%T)"
