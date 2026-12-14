#!/usr/bin/env bash
# T2 gece testi: pahalı sorguların gerçek çalışma planı (EXPLAIN ANALYZE),
# yük kurumundaki bir öğrencinin ve bir velinin kimliğiyle (RLS dahil).
# Yalnız okur; her plan geri alınan bir işlemde çıkarılır.
#
# Çıktı: $KOK/sonuclar/explain/<rol>.txt
set -euo pipefail

KOK="${ORBIT_YUK_KOK:-/opt/orbit-yuk}"
CIKTI="$KOK/sonuclar/explain"
mkdir -p "$CIKTI"
H="$KOK/veri/hesaplar.json"

plan() {
  local rol="$1" kullanici="$2" ogrenci="$3"
  docker exec -i supabase-db psql -U supabase_admin -d postgres -qAt <<SQL >"$CIKTI/$rol.txt" 2>&1
\\pset pager off
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$kullanici', 'role', 'authenticated')::text, true);
set local role authenticated;
\\echo '### exam_averages (kurumun bütün denemeleri)'
explain (analyze, buffers, timing off, summary on)
select * from public.exam_averages(array(
  select id from public.exams where organization_id = (select organization_id from public.students where id = '$ogrenci')
    and archived_at is null order by exam_date desc limit 100));
\\echo '### student_lessons_today'
explain (analyze, buffers, timing off, summary on) select * from public.student_lessons_today('$ogrenci');
\\echo '### student_overview_counts'
explain (analyze, buffers, timing off, summary on) select * from public.student_overview_counts('$ogrenci');
\\echo '### attendance_records (öğrencinin yoklaması)'
explain (analyze, buffers, timing off, summary on)
select r.id, r.status, s.session_date from public.attendance_records r
  join public.attendance_sessions s on s.id = r.session_id
 where r.student_id = '$ogrenci' order by s.session_date desc limit 200;
\\echo '### homework_assignments (öğrencinin sınıfları)'
explain (analyze, buffers, timing off, summary on)
select * from public.homework_assignments
 where class_id in (select class_id from public.class_enrollments where student_id = '$ogrenci')
   and archived_at is null order by due_date desc limit 100;
\\echo '### schedule_entries'
explain (analyze, buffers, timing off, summary on)
select * from public.schedule_entries
 where class_id in (select class_id from public.class_enrollments where student_id = '$ogrenci')
   and archived_at is null;
rollback;
SQL
}

ogr_k=$(jq -r '[.[] | select(.rol=="student")][0].kimlik.kullanici' "$H")
ogr_o=$(jq -r '[.[] | select(.rol=="student")][0].kimlik.ogrenci' "$H")
veli_k=$(jq -r '[.[] | select(.rol=="parent")][0].kimlik.kullanici' "$H")
veli_o=$(jq -r '[.[] | select(.rol=="parent")][0].kimlik.ogrenci' "$H")
plan ogrenci "$ogr_k" "$ogr_o"
plan veli "$veli_k" "$veli_o"
grep -E "^###|Execution Time" "$CIKTI"/*.txt
