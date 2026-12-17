#!/usr/bin/env bash
# Sorgu turu 2: pahalı RPC'lerin boş makinede tek çağrı süresi; düz SQL olanlar
# ayrıca plpgsql'e çevrilmiş hâlde (begin..rollback, kalıcı değişiklik yok).
# Kullanım (sunucuda): bash profil.sh [HESAP_SAYISI]
set -uo pipefail
KOK=/opt/orbit-yuk; D="$(cd "$(dirname "$0")" && pwd)"; N="${1:-5}"
psql_() { docker exec -i supabase-db psql -U postgres -d postgres -qtA "$@"; }
# ad | rol | çağrı (:o öğrenci kimliği)
hedefler='payment_overview_counts|admin|select count(*) from public.payment_overview_counts()
student_progress_facts|student|select count(*) from public.student_progress_facts(:o)
student_progress_facts|parent|select count(*) from public.student_progress_facts(:o)
student_topic_success|student|select count(*) from public.student_topic_success(:o)
student_overview_counts|student|select count(*) from public.student_overview_counts(:o)
exam_goal_of|student|select count(*) from public.exam_goal_of(:o)
student_lessons_today|student|select count(*) from public.student_lessons_today(:o)
student_attendance_counts|parent|select count(*) from public.student_attendance_counts(array[:o])
report_attendance_weeks|admin|select count(*) from public.report_attendance_weeks(8, null)
report_attention_students|admin|select count(*) from public.report_attention_students(4)'
printf '%s\n' "$hedefler" | while IFS='|' read -r ad rol cagri; do
  for kip in once plp; do
    toplam=0; say=0
    for satir in $(jq -r --arg r "$rol" '[.[] | select(.rol==$r)][:'"$N"'][] | "\(.kimlik.kullanici),\(.kimlik.ogrenci // "")"' "$KOK/veri/hesaplar.json"); do
      k="${satir%%,*}"; o="${satir#*,}"
      # Not: "${x//:o/'$o'}" bash'te tırnakları düşürür; sed ile.
      c="$(printf '%s' "$cagri" | sed "s/:o/'$o'::uuid/g")"
      sure=$( { echo "begin;"
        [ "$kip" = plp ] && { echo "\\set adlar '{$ad}'"; cat "$D/cevir-adla.sql"; }
        cat <<SQL
select set_config('request.jwt.claims', json_build_object('sub', '$k', 'role', 'authenticated')::text, true);
set local role authenticated;
do \$\$ declare t0 timestamptz; n bigint; i int;
begin
  execute \$q\$$c\$q\$ into n;
  t0 := clock_timestamp();
  for i in 1..10 loop execute \$q\$$c\$q\$ into n; end loop;
  raise notice 'SURE % %', round((extract(epoch from clock_timestamp() - t0) * 100)::numeric, 2), n;
end \$\$;
rollback;
SQL
      } | psql_ 2>&1 | grep -o 'SURE.*' | head -1)
      [ -n "$sure" ] || { echo "HATA $ad $rol $kip"; continue; }
      set -- $sure; toplam=$(awk -v a="$toplam" -v b="$2" 'BEGIN{print a+b}'); say=$((say+1)); satirlar=$3
    done
    [ "$say" -gt 0 ] && printf '%-28s %-8s %-5s %8.2f ms  (satır %s, %s hesap)\n' "$ad" "$rol" "$kip" "$(awk -v a="$toplam" -v n="$say" 'BEGIN{printf "%.2f", a/n}')" "$satirlar" "$say"
  done
done
