#!/usr/bin/env bash
# T3 deneyi B (YALNIZ test kurulumu): "istek başına bir kez yetkilendirme".
#
#   A  bugünkü hâl + T3a-1 göçü (görülen sınıflar küme hâlinde)
#   B  A + b-tek-yetki.sql (okuttuğum sınıflar, ödev sayıları, öğretmen adları,
#      çevrim içi dersler küme hâlinde)
#
# Akış: tanımlar saklanır → T3a-1 uygulanır → ısınma → A merdiveni → eski
# tanımlar zz_eski_* adıyla kopyalanır → B uygulanır → eşdeğerlik (rol başına
# 60 hesap; her hesaba kendi kurumunun kimlikleri + başka kurumlardan 20
# kimlik, sızıntı da aransın) → B merdiveni → çıkışta (hata dahil) her şey
# geri konur. Depodaki ürün kodu değişmez.
#
# Kullanım (sunucuda, /opt/orbit-yuk/orbit içinde):
#   bash ops/yuk/deney/b.sh <tur> <t3a1.sql> [kos.sh argümanları]
# Ayarlar: AD (çıktı adı öneki, varsayılan "b"), B_SQL (B tanımları; varsayılan
# b-tek-yetki.sql — bir göç dosyası verilirse göçün önce/sonra ölçümü olur).
set -euo pipefail

TUR="${1:?tur}"
T3A1="${2:?T3a-1 göç dosyası}"
shift 2
KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
DEPO="$(cd "$(dirname "$0")/../../.." && pwd)"
CIKTI="$KOK/sonuclar/$TUR"
mkdir -p "$CIKTI"
AD="${AD:-b}"
B_SQL="${B_SQL:-$DEPO/ops/yuk/deney/b-tek-yetki.sql}"
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }

IMZALAR=(
  "public.current_user_visible_class_ids()"
  "public.current_user_teaching_class_ids()"
  "public.homework_completion_counts(uuid[])"
  "public.class_staff_names(uuid[])"
  "public.online_lessons(uuid[])"
)
ORIJINAL="$CIKTI/$AD-orijinal.sql"
: >"$ORIJINAL"
for imza in "${IMZALAR[@]}"; do
  psql_ -c "select pg_get_functiondef('$imza'::regprocedure)" >>"$ORIJINAL"
  printf ';\n' >>"$ORIJINAL"
done
geri_koy() {
  psql_ <"$ORIJINAL"
  psql_ -c "drop function if exists public.zz_eski_current_user_teaching_class_ids(); drop function if exists public.zz_eski_homework_completion_counts(uuid[]); drop function if exists public.zz_eski_class_staff_names(uuid[]); drop function if exists public.zz_eski_online_lessons(uuid[]);"
  echo "[b] eski tanımlar geri kondu"
}
trap geri_koy EXIT

psql_ <"$T3A1"
ORBIT_YUK_AD=$AD-isinma bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven MERDIVEN=25 BASAMAK=2m ZAMAN_ASIMI=60s
ORBIT_YUK_AD=$AD-merdiven-a bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"

# Eski tanımların kopyası (A hâli), sonra B.
psql_ -c "select pg_get_functiondef(oid) from pg_proc where oid in (
  'public.current_user_teaching_class_ids()'::regprocedure,
  'public.homework_completion_counts(uuid[])'::regprocedure,
  'public.class_staff_names(uuid[])'::regprocedure,
  'public.online_lessons(uuid[])'::regprocedure)" \
  | sed -E 's/FUNCTION public\.(current_user_teaching_class_ids|homework_completion_counts|class_staff_names|online_lessons)\(/FUNCTION public.zz_eski_\1(/; s/^\$function\$$/$function$;/' \
  | psql_
psql_ <"$B_SQL"

RAPOR="$CIKTI/$AD-esdegerlik.txt"
jq -r 'group_by(.rol)[] | .[:60][] | "\(.rol) \(.kimlik.kullanici)"' "$KOK/veri/hesaplar.json" >"$CIKTI/$AD-hesaplar.txt"
{
  echo "create temp table hesap (rol text, kimlik uuid);"
  echo "copy hesap from stdin with (delimiter ' ');"
  cat "$CIKTI/$AD-hesaplar.txt"
  echo '\.'
  cat <<'SQL'
do $$
declare
  h record; fark int := 0; toplam int := 0;
  kurumlar uuid[]; odevler uuid[]; siniflar uuid[]; satirlar uuid[];
  yeni jsonb; eski jsonb;
begin
  for h in select * from hesap loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', h.kimlik, 'role', 'authenticated')::text, true);
    kurumlar := public.current_user_scope_org_ids();
    odevler := array(select id from public.homework_assignments where organization_id = any (kurumlar) order by id limit 300)
            || array(select id from public.homework_assignments where organization_id <> all (kurumlar) order by id limit 20);
    siniflar := array(select id from public.classes where organization_id = any (kurumlar))
             || array(select id from public.classes where organization_id <> all (kurumlar) order by id limit 20);
    satirlar := array(select id from public.schedule_entries where organization_id = any (kurumlar) order by id limit 480)
             || array(select id from public.schedule_entries where organization_id <> all (kurumlar) order by id limit 20);
    toplam := toplam + 1;

    select to_jsonb(array(select x from unnest(public.current_user_teaching_class_ids()) x order by x)) into yeni;
    select to_jsonb(array(select x from unnest(public.zz_eski_current_user_teaching_class_ids()) x order by x)) into eski;
    if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK okuttuklarim % %', h.rol, h.kimlik; end if;

    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.homework_completion_counts(odevler) t;
    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_homework_completion_counts(odevler) t;
    if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK odev % %', h.rol, h.kimlik; end if;

    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.class_staff_names(siniflar) t;
    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_class_staff_names(siniflar) t;
    if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK ogretmen_adlari % %', h.rol, h.kimlik; end if;

    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.online_lessons(satirlar) t;
    select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_online_lessons(satirlar) t;
    if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK cevrimici % %', h.rol, h.kimlik; end if;
  end loop;
  raise notice 'SONUC hesap=% fark=%', toplam, fark;
  if fark > 0 then raise exception 'esdeger degil'; end if;
end $$;
SQL
} | docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 2>&1 | tee "$RAPOR"
grep -q "SONUC .* fark=0" "$RAPOR" || { echo "[b] eşdeğer değil, B ölçümü yapılmadı" >&2; exit 1; }

ORBIT_YUK_AD=$AD-merdiven-b bash "$DEPO/ops/yuk/kos.sh" "$TUR" merdiven "$@"
echo "[b] bitti: $CIKTI/$AD-merdiven-a ve $CIKTI/$AD-merdiven-b"
