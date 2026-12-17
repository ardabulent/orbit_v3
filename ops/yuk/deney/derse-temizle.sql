-- derse-hazirla.sql'in açtığı dersleri, bağlantılarını ve katılımlarını siler;
-- yanıt süresi gönderim saatlerini sıfırlar (her koşu 4 dk sınırından
-- bağımsız başlasın). YALNIZ test kurulumu.
set session_replication_role = replica;
delete from public.online_lesson_joins
where entry_id in (select id from public.schedule_entries where title = 'T3 yük canlı dersi');
delete from public.online_lesson_links
where entry_id in (select id from public.schedule_entries where title = 'T3 yük canlı dersi');
delete from public.schedule_entries where title = 'T3 yük canlı dersi';
delete from public.request_latency_senders;
