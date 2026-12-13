#!/usr/bin/env bash
# T2 yük testi: uygulamanın gerçek isteklerini, yükün basılacağı kurulumda
# kaydeder (`scripts/yuk/istek-katalogu.mjs`).
#
# Sunucuya tarayıcı kurulmaz: iş Microsoft'un Playwright kapsayıcısında
# koşar. Kapsayıcı depoyu bağlar, bağımlılıkları kurar, uygulamayı gerçek
# kipte derleyip 127.0.0.1:5173'te açar ve her rolle sekmeleri gezer.
#
# Çıktı: $KOK/veri/kayit.json (k6 bunu tekrarlar) ve depoda
# supabase/perf/yuk/katalog.json (kimliksiz belge).
#
# Kullanım (sunucuda, tohumla.sh'tan sonra): bash ops/yuk/kaydet.sh
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$KOK/ortam.sh"
SURUM="$(node -p "require('$DEPO/node_modules/@playwright/test/package.json').version" 2>/dev/null \
  || node -p "require('$DEPO/package.json').devDependencies['@playwright/test'].replace(/^[^0-9]*/, '')")"

docker run --rm --network host --ipc host \
  --cpuset-cpus 6,7 --memory 4g \
  -v "$DEPO:/depo" -v "$KOK/veri:/veri" -w /depo \
  -e API_URL -e ANON_KEY -e SERVICE_ROLE_KEY -e ORBIT_YEREL_SIFRE -e ORBIT_TOHUM_ORIGIN \
  -e CI=1 \
  "mcr.microsoft.com/playwright:v${SURUM}-noble" \
  bash -c '
    set -euo pipefail
    # Playwright imajında corepack yok; pnpm sürümü package.json dosyasından.
    PNPM="$(node -p "require(\"./package.json\").packageManager.split(\"+\")[0]")"
    npm install -g --silent "$PNPM" >/dev/null
    pnpm install --frozen-lockfile --silent
    # Önizleme de vite.config.ts dosyasını okur; aynı değişkenler ona da verilir.
    export VITE_DEPLOYMENT_ENV=production VITE_SUPABASE_URL="$API_URL" VITE_SUPABASE_ANON_KEY="$ANON_KEY"
    node node_modules/vite/bin/vite.js build --logLevel warn
    node node_modules/vite/bin/vite.js preview --port 5173 --host 127.0.0.1 --strictPort >/tmp/onizleme.log 2>&1 &
    for _ in $(seq 1 30); do curl -sf http://127.0.0.1:5173 >/dev/null && break; sleep 1; done
    curl -sf http://127.0.0.1:5173 >/dev/null || { cat /tmp/onizleme.log; exit 1; }
    node scripts/yuk/istek-katalogu.mjs /veri/kayit.json
  '
chmod 600 "$KOK/veri/kayit.json"
printf '[kayıt] tamam: %s\n' "$KOK/veri/kayit.json"
