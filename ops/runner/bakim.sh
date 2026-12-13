#!/usr/bin/env bash
# Ortak sunucunun haftalık bakımı (M1, 2026-12-13). `ops/runner.md` — "Haftalık temizlik".
#
# systemd zamanlayıcısı `orbit-bakim.timer` her pazar 04:00 (Türkiye saati)
# koşturur. Yalnız güvenle silinebilecek şeyleri siler:
#   - etiketsiz (dangling) Docker imajları: hiçbir konteyner ve ad kullanmıyor;
#   - 7 günden eski Docker derleme önbelleği;
#   - çalıştırıcıların 14 günden eski kendi günlükleri (_diag);
#   - 30 günden eski sistem günlüğü ve apt'nin indirme önbelleği.
# Adı olan imajlara (ORBIT testlerinin Supabase imajları, Coolify ve ikinci
# kullanıcının uygulamaları) DOKUNMAZ: `docker system prune -a` bilerek yok.
set -euo pipefail

once=$(df -P / | awk 'NR==2{print $5}')
echo "== $(date -Is) bakım başladı, disk $once"

docker image prune -f
docker builder prune -f --filter until=168h
find /home/gh-*/runner/_diag -type f -mtime +14 -delete
journalctl --vacuum-time=30d
apt-get clean

sonra=$(df -P / | awk 'NR==2{print $5}')
echo "== $(date -Is) bakım bitti, disk $once -> $sonra"
