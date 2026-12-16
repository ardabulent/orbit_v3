#!/usr/bin/env bash
# Gece 1 (2026-12-16): Faz 1 düzeltmeleri + bekleme anatomisi + tekrar.
# Taban: T3a-1..6 kalıcı (main ile aynı). Her adım çıkışta veritabanını tabana döndürür.
KOK=/opt/orbit-yuk
DEPO=$KOK/orbit
SB=$KOK/supabase
L=$KOK/sonuclar/L
psql_() { docker exec -i supabase-db psql -U supabase_admin -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
MERD="MERDIVEN=25,50,100,200,300 BASAMAK=4m ZAMAN_ASIMI=60s"
cd "$DEPO" || exit 1
echo "[sıra] başladı $(date +%T) depo $(git log --oneline -1)"

# 1. T3b-1 bugünkü dersler: eşdeğerlik + ilgili sekmeler önce/sonra
bash ops/yuk/tur.sh L $L/t3b1-tur >/dev/null 2>&1
AD=t3b1 TEMEL="" GOC=$KOK/t3b1.sql GERI=ops/yuk/deney/t3b1-geri.sql ESDEGER=ops/yuk/deney/t3b1-esdeger.sql \
  SEKMELER="student:0 parent:0 teacher:7 admin:5 admin:7" bash ops/yuk/deney/goc-once-sonra.sh L
echo "T3B1-CIKIS=$? $(date +%T)"

# 2. T3b-2 deneme görünürlüğü
bash ops/yuk/tur.sh L $L/t3b2-tur >/dev/null 2>&1
AD=t3b2 TEMEL="" GOC=$KOK/t3b2.sql GERI=ops/yuk/deney/t3b2-geri.sql ESDEGER=ops/yuk/deney/t3b2-esdeger.sql \
  SEKMELER="teacher:0 student:4" bash ops/yuk/deney/goc-once-sonra.sh L
echo "T3B2-CIKIS=$? $(date +%T)"

# 3. İkisi birlikte: merdiven ×2 (havuz 40) + havuz 80, hepsinde bekleme örneklemesi; derse 700
bash ops/yuk/tur.sh L $L/t3b-tur >/dev/null 2>&1
ADLAR="today_lessons,my_lessons_today,student_lessons_today,exam_averages"
psql_ -c "select pg_get_functiondef(p.oid) || ';' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = any (string_to_array('$ADLAR', ','))" >$L/t3b-orijinal.sql
geri_koy() {
  psql_ <ops/yuk/deney/t3b1-geri.sql
  psql_ <$L/t3b-orijinal.sql && echo "[sıra] birlikte bölümü geri alındı $(date +%T)"
}
psql_ <$KOK/t3b1.sql && psql_ <$KOK/t3b2.sql && echo "[sıra] t3b1+t3b2 uygulandı $(date +%T)"

merdiven() {
  local ad=$1
  bash ops/yuk/bekleme-ornekle.sh $L/$ad-bekleme &
  local ornek=$!
  ORBIT_YUK_AD=$ad bash ops/yuk/kos.sh L merdiven $MERD
  kill $ornek 2>/dev/null; wait $ornek 2>/dev/null
  docker rm -f orbit-yuk-bekleme >/dev/null 2>&1
  echo "[sıra] $ad bitti $(date +%T)"
}
merdiven t3b-merdiven-1
merdiven t3b-merdiven-2
(cd "$SB" && ORBIT_YUK_REST_HAVUZ=80 docker compose up -d rest >/dev/null 2>&1); sleep 15
docker inspect supabase-rest --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^PGRST_DB_POOL=' | tee $L/t3b-havuz80.txt
merdiven t3b-merdiven-havuz80
bash ops/yuk/tur.sh L $L/t3b-tur2 >/dev/null 2>&1
docker inspect supabase-rest --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^PGRST_DB_POOL='

psql_ <ops/yuk/deney/derse-temizle.sql
psql_ <ops/yuk/deney/derse-hazirla.sql | tail -1 >$KOK/veri/derse-dersler.json
ORBIT_YUK_AD=t3b-derse bash ops/yuk/kos.sh L derse KISI=700 DERSLER=/veri/derse-dersler.json ZAMAN_ASIMI=60s
psql_ <ops/yuk/deney/derse-temizle.sql; rm -f $KOK/veri/derse-dersler.json
geri_koy
echo "BIRLIKTE-BITTI $(date +%T)"

# 4. Sekme taraması, bütün düzeltmeler açık (sekme1 ile kıyas)
bash ops/yuk/tur.sh L $L/sekme2-tur >/dev/null 2>&1
UYGULA="$KOK/t3b1.sql $KOK/t3b2.sql" GERI="ops/yuk/deney/t3b1-geri.sql" bash ops/yuk/sekme-tarama.sh L sekme2
echo "SEKME2-CIKIS=$? $(date +%T)"
cd "$SB" && docker compose stop >/dev/null 2>&1
echo "SIRA5-BITTI $(date +%T)"
