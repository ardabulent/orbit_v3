# Kurulum adımı: göçler (psql) ve sahte örnek veri (node, depodaki tohum betiği).
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client ca-certificates curl jq \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /orbit
COPY supabase/migrations supabase/migrations
COPY scripts/yerel-tohum-coklu.mjs scripts/
COPY scripts/yerel scripts/yerel
COPY client/src/auth/demoSiteAccounts.ts client/src/auth/
COPY ops/prova/kurulum/kurulum.sh ops/prova/kurulum/
CMD ["bash", "ops/prova/kurulum/kurulum.sh"]
