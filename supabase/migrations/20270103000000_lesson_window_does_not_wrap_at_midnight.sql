-- Ders saati penceresi gece yarısında sarmalanmasın (2026-12-07).
--
-- `internal_qr_lesson_is_on` ve `internal_online_lesson_is_on` "başlangıçtan
-- 10 dakika önce ile ders bitişi arası" penceresini `time` üzerinde
-- hesaplıyordu. `time` 24 saatte sarar: 00:05'te başlayan dersin penceresi
-- `00:05 - 10 dk = 23:55` ile başlayıp boş kalıyordu; bitişi olmayan 23:30
-- dersinde `+1 saat` 00:30'a sarıyordu. Gerçek ders saatlerinde görülmez ama
-- Türkiye saatiyle 00:00–00:15 arasında koşan veritabanı testlerini
-- (QR yoklama, çevrim içi ders) kırıyordu; CI o saatte kırmızı yanardı.
--
-- Düzeltme: karşılaştırma tarih-saat üzerinde (bugünün tarihi + ders saati).
-- Başka hiçbir şey değişmedi; fonksiyonlar bugünkü tanımlarıyla yeniden
-- yazıldı, yetkileri korunur (`create or replace`).

CREATE OR REPLACE FUNCTION public.internal_qr_lesson_is_on(target_session_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.attendance_sessions as oturum
    join public.schedule_entries as satir
      on satir.class_id = oturum.class_id
     and satir.organization_id = oturum.organization_id
     and satir.starts_at = oturum.starts_at
     and satir.subject_id is not distinct from oturum.subject_id
     and satir.archived_at is null
     and satir.day_of_week = extract(isodow from public.orbit_today())::int
    where oturum.id = target_session_id
      and oturum.archived_at is null
      and oturum.session_date = public.orbit_today()
      and (now() at time zone 'Europe/Istanbul')
          between (public.orbit_today() + oturum.starts_at) - interval '10 minutes'
              and coalesce(public.orbit_today() + satir.ends_at,
                           public.orbit_today() + oturum.starts_at + interval '1 hour')
  );
$function$;

CREATE OR REPLACE FUNCTION public.internal_online_lesson_is_on(target_entry_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.schedule_entries as satir
    where satir.id = target_entry_id
      and satir.archived_at is null
      and satir.day_of_week = extract(isodow from public.orbit_today())::int
      and (now() at time zone 'Europe/Istanbul')
          between (public.orbit_today() + satir.starts_at) - interval '10 minutes'
              and coalesce(public.orbit_today() + satir.ends_at,
                           public.orbit_today() + satir.starts_at + interval '1 hour')
  );
$function$;
