-- GERİ ALMA:
--   revoke insert (id) on public.students, public.exams,
--     public.homework_assignments, public.daily_feed_posts,
--     public.mistake_entries from authenticated;
-- Kaybolan: hiçbir veri. İstemci yeniden eskisi gibi kimliksiz ekler
-- (çift kayıt engeli devre dışı kalır; ekleme yine çalışır, çünkü istemci
-- `id` göndermezse varsayılan `gen_random_uuid()` kullanılır — bu göçten
-- önceki istemci de böyle çalışıyor).
--
-- R1b-2 — çift kayıt engeli (2026-12-13).
-- Karar: DECISION_LOG "Kesintide son veri tarayıcıda gösterilir (kişiye
-- bağlı, 12 saat); çift kayıt engeli ayrı adımda".
--
-- Sorun: kayıt sunucuya ulaşıp yazıldığı hâlde cevap kullanıcıya dönmezse
-- (süre sınırı, kopan bağlantı) ekran "kaydedilemedi" der; kullanıcı yeniden
-- "Kaydet"e basar ve aynı öğrenci, ödev, deneme ya da duyuru iki kez yazılır.
--
-- Çözüm: yeni kaydın kimliğini istemci bir kez üretir ve aynı formu yeniden
-- gönderirken aynı kimliği kullanır. İkinci deneme birincisi yazılmışsa
-- birincil anahtara çarpar (23505) ve istemci bunu "zaten kaydedildi" sayar.
-- Bunun için `authenticated` rolüne beş tablonun `id` sütununa ekleme izni
-- verilir. Başka hiçbir yetki değişmez: satırı kimin ekleyebileceğine yine
-- ekleme politikaları (RLS) karar verir.
--
-- Güvenlik notu: istemcinin seçtiği kimlik var olan bir satırınkiyle aynıysa
-- ekleme reddedilir; var olan satıra dokunulmaz, içeriği dönmez. Bu
-- tablolarda kurum kayıtları silinmez (arşivlenir; hesap silme adsızlaştırır),
-- yani eski bir kimlik yeniden kullanılamaz. Yanlış defteri kaydını öğrenci
-- silebilir; aynı kimlikle yeniden eklemek yalnız onun kendi defterine yazar.

grant insert (id) on public.students to authenticated;
grant insert (id) on public.exams to authenticated;
grant insert (id) on public.homework_assignments to authenticated;
grant insert (id) on public.daily_feed_posts to authenticated;
grant insert (id) on public.mistake_entries to authenticated;
