# Veritabanı: resmî imaj + paketin başlangıç dosyaları (ilk açılışta bir kez koşar).
FROM supabase/postgres:17.6.1.136
COPY ops/prova/db/realtime.sql /docker-entrypoint-initdb.d/migrations/99-realtime.sql
COPY ops/prova/db/webhooks.sql /docker-entrypoint-initdb.d/init-scripts/98-webhooks.sql
COPY ops/prova/db/roles.sql /docker-entrypoint-initdb.d/init-scripts/99-roles.sql
COPY ops/prova/db/jwt.sql /docker-entrypoint-initdb.d/init-scripts/99-jwt.sql
