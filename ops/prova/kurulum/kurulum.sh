#!/usr/bin/env bash
# H1 prova ortamının kurulum adımı (docker-compose.prova.yml → kurulum).
#
# 1. Depolama servisinin kendi şemasını kurmasını bekler (göçler kovaya yazar).
# 2. Göçleri sırayla uygular: Supabase CLI'nin yaptığı gibi her göç tek işlemde,
#    `supabase_migrations.schema_migrations`'a yazılır; uygulanmışlar atlanır
#    (ops/yuk/goc-yukle.sh'in ağ üzerinden çalışan ikizi).
# 3. Veritabanında kurum yoksa dört kurumlu sahte örnek veriyi yükler
#    (scripts/yerel-tohum-coklu.mjs, demo sitesiyle aynı veri).
# 4. Yönetici kart hesabıyla giriş yapılabildiğini ve profilin okunduğunu sınar.
# (2b: canlı bildirimin eşzamanlı bağlantı sınırını 2000'e çıkarır; T6.)
# Sonra boşta bekler; kapsayıcı yeniden başlarsa adımlar yeniden koşar ve
# yapılmış olanı atlar. Bir adım düşerse kapsayıcı hata koduyla çıkar.
#
# Kurtarma kipi (T4, 2026-12-21): PROVA_KURTARMA=evet ise yalnız 1–2 koşar.
# Veritabanı göçlerle kurulur ama boş kalır: gerçek felakette açılan yeni
# veritabanı gibi. Veri ve dosyalar ops/yedek/geri-yukle.sh ile yedekten gelir
# (ops/tatbikat/README.md). Boş veritabanında giriş sınanamaz; 4. adım da atlanır.
set -euo pipefail

log() { printf '[kurulum] %s\n' "$*"; }
dur() { printf '[kurulum] DURDU: %s\n' "$*" >&2; exit 1; }
psql_() { PGOPTIONS='-c client_min_messages=warning' psql -qtA -v ON_ERROR_STOP=1 "$@"; }

rm -f /tmp/kurulum-bitti

# 1.
for _ in $(seq 1 90); do
  var="$(psql_ -c "select to_regclass('storage.buckets') is not null" 2>/dev/null || true)"
  [ "$var" = "t" ] && break
  sleep 2
done
[ "$var" = "t" ] || dur "depolama şeması 3 dakikada kurulmadı"

# 2.
psql_ <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  name text,
  statements text[]
);
SQL
uygulanan="$(psql_ -c 'select version from supabase_migrations.schema_migrations')"
yeni=0
for dosya in supabase/migrations/*.sql; do
  ad="$(basename "$dosya" .sql)"
  surum="${ad%%_*}"
  grep -qx "$surum" <<<"$uygulanan" && continue
  psql_ --single-transaction -f "$dosya" >/dev/null || dur "$ad uygulanamadı"
  psql_ -c "insert into supabase_migrations.schema_migrations (version, name) values ('$surum', '${ad#*_}')"
  yeni=$((yeni + 1))
done
log "$yeni yeni göç uygulandı; toplam $(psql_ -c 'select count(*) from supabase_migrations.schema_migrations')"

# 2b. Canlı bildirim sınırı (T6, 2026-12-21). Realtime kendi kiracısını varsayılan
# 200 eşzamanlı bağlantıyla kurar; 700 kişilik yükte 201. kişi canlı bildirim
# alamaz (T2'de ops/yuk/tur.sh aynı ayarı elle yapıyordu). Kiracı satırı realtime
# açılınca oluşur. Realtime ayarı ilk dakikalarda kendi değeriyle ezebildiği için
# (tur.sh'ta görüldü) yazılan değer 1 dk sonra yeniden okunur, en çok üç deneme.
# Kurtarma kipinde de koşar: yedekten dönen sistemin de aynı sınıra ihtiyacı var.
CANLI_SINIR=2000
canli_psql() { PGUSER=supabase_admin psql_ "$@"; }
for _ in $(seq 1 60); do
  var="$(canli_psql -c 'select count(*) from _realtime.tenants' 2>/dev/null || true)"
  [ -n "$var" ] && [ "$var" != "0" ] && break
  sleep 5
done
{ [ -n "$var" ] && [ "$var" != "0" ]; } || dur "canlı bildirim kiracısı 5 dakikada oluşmadı"
okunan=""
for _ in 1 2 3; do
  canli_psql -c "update _realtime.tenants set max_concurrent_users = $CANLI_SINIR,
    max_joins_per_second = 1000, max_events_per_second = 5000, updated_at = now()" >/dev/null
  sleep 60
  okunan="$(canli_psql -c 'select min(max_concurrent_users) from _realtime.tenants')"
  [ "$okunan" = "$CANLI_SINIR" ] && break
done
[ "$okunan" = "$CANLI_SINIR" ] || dur "canlı bildirim sınırı yazılamadı (okunan: $okunan)"
log "Canlı bildirim sınırı: $CANLI_SINIR eşzamanlı bağlantı"

# PostgREST yeni tabloları ve fonksiyonları görsün.
psql_ -c "notify pgrst, 'reload schema'"

if [ "${PROVA_KURTARMA:-}" = "evet" ]; then
  log "Kurtarma kipi: örnek veri yüklenmedi, giriş sınanmadı ($(psql_ -c 'select count(*) from public.organizations') kurum)"
  log "Veri yedekten gelir: ops/yedek/geri-yukle.sh"
  touch /tmp/kurulum-bitti
  log "Hazır."
  exec sleep infinity
fi

# 3.
kurum="$(psql_ -c 'select count(*) from public.organizations')"
if [ "$kurum" = "0" ]; then
  [ -n "${ORBIT_YEREL_SIFRE:-}" ] || dur "ORBIT_YEREL_SIFRE (SERVICE_PASSWORD_TOHUM) boş"
  log "Veritabanı boş: sahte örnek veri yükleniyor (birkaç dakika)"
  node scripts/yerel-tohum-coklu.mjs
else
  log "$kurum kurum var: örnek veri atlandı"
fi

# 4.
no="$(grep -o 'admin: { loginNumber: "[0-9]*"' client/src/auth/demoSiteAccounts.ts | grep -o '[0-9]\+' || true)"
[ -n "$no" ] || dur "yönetici kart hesabı demoSiteAccounts.ts'te bulunamadı"
govde="$(jq -nc --arg e "$no@orbit.invalid" --arg p "$ORBIT_YEREL_SIFRE" '{email:$e,password:$p}')"
jeton="$(curl -sf -X POST "$API_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' -d "$govde" | jq -r '.access_token // empty')" \
  || dur "yönetici girişi başarısız"
[ -n "$jeton" ] || dur "yönetici girişi jeton döndürmedi"
profil="$(curl -sf "$API_URL/rest/v1/profiles?select=display_name&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $jeton" | jq -r 'length')" \
  || dur "profil okunamadı"
[ "$profil" = "1" ] || dur "yönetici kendi profilini göremedi"
log "Giriş sınandı: yönetici kart hesabı ($no) girdi, profil okundu"

touch /tmp/kurulum-bitti
log "Hazır."
exec sleep infinity
