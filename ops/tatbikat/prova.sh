#!/usr/bin/env bash
# T4 kötü gün tatbikatının prova araçları (2026-12-21). Tarif: ops/tatbikat/README.md.
#
#   bash ops/tatbikat/prova.sh tunel-ac            # prova veritabanına SSH tüneli
#   bash ops/tatbikat/prova.sh adres               # tünelden bağlantı adresi (yalnız dosyaya)
#   bash ops/tatbikat/prova.sh parmak-izi <dosya>  # her tablonun satır sayısı + özeti
#   bash ops/tatbikat/prova.sh yedek <klasör>      # gece yedeğiyle aynı komutlarla yedek
#   bash ops/tatbikat/prova.sh tunel-kapat
#
# Ortam:
#   PROVA_SUNUCU        ssh hedefi (kullanici@adres). Depoya yazılmaz.
#   PROVA_SSH_ANAHTARI  ssh anahtarı (varsayılan ~/.ssh/orbit_vps)
#   PROVA_ENV           PROVA_SERVICE_KEY satırını taşıyan dosya (depo dışında)
#   SUPABASE_CLI        supabase komutu (varsayılan: supabase)
#
# Neden tünel: ortak sunucuda dışarıya kapı açılmaz (ops/ortak-sunucu-yonergesi.md).
# Veritabanı yalnız bu bilgisayarın 127.0.0.1:15432'sine, şifreli SSH içinden gelir.
# Döküm ve psql Docker'da koşar; kapsayıcıdan bu bilgisayar host.docker.internal'dır.
#
# Gizli değerler ekrana yazılmaz: veritabanı şifresi sunucudaki kapsayıcıdan okunur
# ve yalnız $KASA altındaki 600 izinli dosyada durur.
set -euo pipefail

KAPI=15432
KASA="${TATBIKAT_KASA:-$HOME/.orbit-tatbikat}"
ANAHTAR="${PROVA_SSH_ANAHTARI:-$HOME/.ssh/orbit_vps}"
SB="${SUPABASE_CLI:-supabase}"
KOK="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

dur() { printf 'DUR: %s\n' "$*" >&2; exit 1; }
ssh_() {
  [ -n "${PROVA_SUNUCU:-}" ] || dur "PROVA_SUNUCU tanımlı değil (kullanici@adres)"
  ssh -i "$ANAHTAR" -o BatchMode=yes -o ConnectTimeout=15 "$PROVA_SUNUCU" "$@"
}

# Coolify her yayında kapsayıcıya yeni ad ve yeni iç adres verir; her seferinde sorulur.
db_kapsayici() {
  ssh_ 'docker ps --format "{{.Names}}" | grep "^db-esoxuyu7h7phvrq7tanyhsz0" | head -1'
}

adres() {
  [ -f "$KASA/db.env" ] || dur "önce: prova.sh tunel-ac"
  # shellcheck disable=SC1091
  . "$KASA/db.env"
  printf 'postgresql://%s:%s@host.docker.internal:%s/%s' \
    "$POSTGRES_USER" "$POSTGRES_PASSWORD" "$KAPI" "$POSTGRES_DB"
}

psql_() {
  MSYS_NO_PATHCONV=1 docker run --rm -i postgres:17-alpine \
    psql "$(adres)" -v ON_ERROR_STOP=1 -qtA "$@"
}

tunel_ac() {
  umask 077
  mkdir -p "$KASA"
  local db ip
  db="$(db_kapsayici)"
  [ -n "$db" ] || dur "prova veritabanı kapsayıcısı çalışmıyor (Coolify'da ortam açık mı?)"
  ip="$(ssh_ "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' $db" | awk '{print $1}')"
  ssh_ "docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $db" \
    | grep -E '^POSTGRES_(PASSWORD|USER|DB)=' > "$KASA/db.env"
  tunel_kapat >/dev/null 2>&1 || true
  ssh -i "$ANAHTAR" -o BatchMode=yes -o ExitOnForwardFailure=yes -f -N \
    -M -S "$KASA/tunel.sock" -L "127.0.0.1:$KAPI:$ip:5432" "$PROVA_SUNUCU"
  psql_ -c "select 'tünel açık: ' || (select count(*) from public.organizations) || ' kurum'" 2>/dev/null \
    || psql_ -c "select 'tünel açık (uygulama tabloları yok)'"
}

tunel_kapat() {
  # Yalnız bu betiğin açtığı tüneli kapatır (kontrol soketinden).
  if [ -S "$KASA/tunel.sock" ]; then
    ssh -S "$KASA/tunel.sock" -O exit "${PROVA_SUNUCU:-x}" 2>/dev/null && echo "tünel kapandı"
  else
    echo "açık tünel yok"
  fi
}

# Her tablo için: ad, satır sayısı, satırların sıralı metninin md5'i. Önce ve sonra
# alınan iki dosya `diff` ile karşılaştırılır; fark yoksa veri birebir aynıdır.
parmak_izi() {
  local cikti="${1:?Kullanım: prova.sh parmak-izi <dosya>}"
  psql_ -F $'\t' > "$cikti" <<'SQL'
select format(
  'select %L, count(*), md5(coalesce(string_agg(t::text, %L order by t::text), %L)) from %I.%I t',
  schemaname || '.' || tablename, E'\n', '', schemaname, tablename)
from pg_tables
where schemaname in ('public', 'auth')
order by schemaname, tablename
\gexec
select 'storage.objects', count(*),
       md5(coalesce(string_agg(bucket_id || '/' || name || ' ' || coalesce(metadata->>'size', '?')
                               || ' ' || coalesce(metadata->>'mimetype', '?'), E'\n'
                               order by bucket_id, name), ''))
  from storage.objects;
SQL
  echo "$(wc -l < "$cikti") tablo → $cikti"
}

# .github/workflows/gece-yedegi.yml'in "Yedeği al", "Dosyaları al", "Bütünlük
# listesi" ve "Şifrele" adımlarıyla aynı komutlar; yalnız kaynak provadır.
yedek() {
  local hedef="${1:?Kullanım: prova.sh yedek <klasör>}"
  [ -f "${PROVA_ENV:-}" ] || dur "PROVA_ENV dosyası yok (PROVA_SERVICE_KEY için)"
  local anahtar
  anahtar="$(grep '^PROVA_SERVICE_KEY=' "$PROVA_ENV" | cut -d= -f2-)"
  [ -n "$anahtar" ] || dur "PROVA_ENV içinde PROVA_SERVICE_KEY yok"
  local is
  is="$(mktemp -d)"
  trap 'rm -rf "$is"' RETURN
  umask 077
  mkdir -p "$is/yedek" "$hedef"
  (
    cd "$is/yedek"
    local url
    url="$(adres)"
    "$SB" db dump --db-url "$url" -f roles.sql --role-only
    "$SB" db dump --db-url "$url" -f schema.sql
    "$SB" db dump --db-url "$url" -f data.sql --use-copy --data-only --schema auth,public
    for tablo in '"auth"."users"' '"public"."organizations"' '"public"."students"'; do
      grep -q "^COPY $tablo" data.sql || dur "yedekte $tablo yok; yedek eksik"
    done
    echo "Boyutlar: $(du -h roles.sql schema.sql data.sql | tr '\n' ' ')"

    psql_ -F $'\t' \
      -c "select bucket_id, name, coalesce(metadata->>'mimetype', '') from storage.objects order by bucket_id, name" \
      > dosya-listesi.tsv
    if [ -s dosya-listesi.tsv ]; then
      DEPO_URL="https://prova-api.orbitk12.com" DEPO_ANAHTARI="$anahtar" \
        python "$KOK/ops/yedek/dosyalar.py" indir dosya-listesi.tsv files
    else
      echo "Depoda dosya yok."
      mkdir -p files && : > files/LISTE.tsv
    fi
    rm dosya-listesi.tsv

    { sha256sum roles.sql schema.sql data.sql; find files -type f -print0 | sort -z | xargs -0 -r sha256sum; } > SHA256SUMS
    echo "Arşivdeki dosya sayısı: $(wc -l < SHA256SUMS)"
  )
  local dosya
  dosya="$hedef/orbit-yedek-prova-$(date -u +%Y%m%d-%H%M).tar.gz.gpg"
  tar -C "$is/yedek" -czf - . \
    | gpg --batch --yes --trust-model always \
        --recipient-file "$KOK/ops/yedek/yedek-acik-anahtar.asc" \
        --encrypt -o "$dosya"
  echo "Şifreli yedek: $dosya ($(du -h "$dosya" | cut -f1))"
}

case "${1:-}" in
  tunel-ac) tunel_ac ;;
  tunel-kapat) tunel_kapat ;;
  adres) adres ;;
  psql) shift; psql_ "$@" ;;
  parmak-izi) parmak_izi "${2:-}" ;;
  yedek) yedek "${2:-}" ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
