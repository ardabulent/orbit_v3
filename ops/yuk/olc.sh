#!/usr/bin/env bash
# T2 yük testi: senaryo boyunca sunucu ölçümü.
#
#   basla <klasor>  Postgres istatistiklerini sıfırlar, arka planda 5 sn'de
#                   bir ölçüm yazar:
#                     gruplar.csv  test edilen sistemin işlemci payı (izin
#                                  verilen çekirdeklere oranla) ve belleği
#                     kapsayici.csv  kapsayıcı başına işlemci ve bellek
#                     postgres.csv  bağlantı, etkin sorgu, kilit bekleyen
#   bitir <klasor>  ölçümü durdurur; en pahalı 10 sorguyu, önbellek isabet
#                   oranını ve özet satırını yazar.
set -euo pipefail

KOMUT="${1:?basla ya da bitir}"
KLASOR="${2:?sonuç klasörü}"
mkdir -p "$KLASOR"
# T6 (2026-12-21): prova kurulumunda kapsayıcı adları farklı; ortam.sh ikisini de verir.
DB="${ORBIT_YUK_DB:-supabase-db}"
DESEN="${ORBIT_YUK_KAPSAYICI_DESEN:-,supabase-|,realtime-|,mailpit}"
psql_db() { docker exec -i "$DB" psql -U supabase_admin -d postgres -qtA -F, -v ON_ERROR_STOP=1 "$@"; }

grup_yolu() { printf '/sys/fs/cgroup%s' "$(systemctl show -P ControlGroup "$1")"; }
cekirdek_say() {
  # "0-2" → 3, "0-1,4" → 3
  local toplam=0 parca
  IFS=, read -ra parcalar <<<"$(systemctl show -P AllowedCPUs "$1")"
  for parca in "${parcalar[@]}"; do
    if [[ "$parca" == *-* ]]; then toplam=$((toplam + ${parca#*-} - ${parca%-*} + 1))
    else toplam=$((toplam + 1)); fi
  done
  printf '%s' "$toplam"
}

olc_dongu() {
  local gruplar=(orbit-yuk.slice orbit-yuk-db.slice orbit-yuk-api.slice)
  # İşlemci yüzdesi örnekler arasındaki GERÇEK süreye bölünür. Önceden sabit 5 sn
  # varsayılıyordu; yükte docker stats ve psql döngüyü 7–10 sn'ye uzattığından değer
  # ~1,7 kat şişiyordu (%100'ü aşan "%161" gibi; ops/yuk/sonuc-2026-12-17.md §7).
  declare -A onceki onceki_us
  local g yol simdi simdi_us
  echo "zaman,grup,islemci_yuzde,bellek_mb" >"$KLASOR/gruplar.csv"
  echo "zaman,kapsayici,islemci_yuzde,bellek" >"$KLASOR/kapsayici.csv"
  echo "zaman,baglanti,etkin,kilit_bekleyen" >"$KLASOR/postgres.csv"
  while true; do
    simdi="$(date +%s)"
    for g in "${gruplar[@]}"; do
      yol="$(grup_yolu "$g")"
      local kullanim
      kullanim="$(awk '/^usage_usec/{print $2}' "$yol/cpu.stat")"
      simdi_us="$(date +%s%6N)"
      if [ -n "${onceki[$g]:-}" ]; then
        local cekirdek
        cekirdek="$(cekirdek_say "$g")"
        [ "$cekirdek" -gt 0 ] || cekirdek=8
        awk -v z="$simdi" -v g="$g" -v a="${onceki[$g]}" -v b="$kullanim" -v c="$cekirdek" \
          -v sure="$((simdi_us - onceki_us[$g]))" -v m="$(cat "$yol/memory.current")" \
          'BEGIN{printf "%s,%s,%.1f,%.0f\n", z, g, (b-a)/(sure*c)*100, m/1048576}' >>"$KLASOR/gruplar.csv"
      fi
      onceki[$g]="$kullanim"
      onceki_us[$g]="$simdi_us"
    done
    docker stats --no-stream --format "$simdi,{{.Name}},{{.CPUPerc}},{{.MemUsage}}" \
      | grep -E "$DESEN" | tr -d '%' >>"$KLASOR/kapsayici.csv"
    psql_db -c "select $simdi, count(*), count(*) filter (where state = 'active'),
                count(*) filter (where wait_event_type = 'Lock')
                from pg_stat_activity where backend_type = 'client backend'" >>"$KLASOR/postgres.csv"
    sleep 5
  done
}

case "$KOMUT" in
  basla)
    psql_db -c "select pg_stat_statements_reset(); select pg_stat_reset();" >/dev/null
    olc_dongu &
    echo $! >"$KLASOR/.olc.pid"
    printf '[ölç] başladı (%s)\n' "$KLASOR"
    ;;
  bitir)
    kill "$(cat "$KLASOR/.olc.pid")"
    rm -f "$KLASOR/.olc.pid"
    {
      echo "toplam_ms,cagri,ortalama_ms,satir,sorgu"
      psql_db -c "select round(total_exec_time)::bigint, calls, round(mean_exec_time::numeric, 2),
                  rows, regexp_replace(left(query, 300), '[\n,]+', ' ', 'g')
                  from pg_stat_statements order by total_exec_time desc limit 10"
    } >"$KLASOR/pahali-sorgular.csv"
    psql_db -c "select round(100.0 * sum(blks_hit) / nullif(sum(blks_hit) + sum(blks_read), 0), 2)
                from pg_stat_database" >"$KLASOR/onbellek-isabet.txt"
    awk -F, 'NR>1 && $2=="orbit-yuk.slice"{n++; s+=$3; if($3>m)m=$3; if($4>b)b=$4}
             END{printf "{\"islemci_ort\":%.1f,\"islemci_tepe\":%.1f,\"bellek_tepe_mb\":%d}\n", s/(n?n:1), m, b}' \
      "$KLASOR/gruplar.csv" >"$KLASOR/sunucu-ozet.json"
    printf '[ölç] bitti: %s\n' "$(cat "$KLASOR/sunucu-ozet.json")"
    ;;
  *) printf '[ölç] bilinmeyen komut: %s\n' "$KOMUT" >&2; exit 1 ;;
esac
