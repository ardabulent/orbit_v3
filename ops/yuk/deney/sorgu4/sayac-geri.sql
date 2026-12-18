-- sira15.sh: göç 20270225000000'ın yeni nesnelerini kaldırır (fonksiyonlar
-- orijinal.sql ile ayrıca geri konur). Kayıtlara dokunmaz.
drop table if exists public.attendance_weekly_counts cascade;
drop function if exists public.internal_attendance_records_count_weekly() cascade;
drop function if exists public.internal_attendance_sessions_count_weekly() cascade;
drop function if exists public.internal_apply_attendance_weekly_delta(jsonb);
drop function if exists public.internal_rebuild_attendance_weekly_counts(uuid);
