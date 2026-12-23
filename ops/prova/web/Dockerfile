# Uygulama: ön yüz prova API'sine bağlı derlenir, Caddy ile sıkıştırmalı sunulur.
# Güvenlik başlıkları ve bilinen yollar canlıyla aynı kaynaktan üretilir
# (`client/src/lib/hostingConfig.ts` → `dist/Caddyfile`).
FROM node:22-bookworm-slim AS derle
WORKDIR /orbit
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_TURNSTILE_SITE_KEY
ENV VITE_DEPLOYMENT_ENV=production \
    ORBIT_YAYIN=production \
    ORBIT_PROVA=1 \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY
RUN pnpm build

FROM caddy:2.10-alpine
COPY --from=derle /orbit/dist /srv
RUN mv /srv/Caddyfile /etc/caddy/Caddyfile && rm -f /srv/_headers /srv/_redirects
