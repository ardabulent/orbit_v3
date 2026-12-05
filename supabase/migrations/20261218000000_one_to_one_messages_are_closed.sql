-- U6, 3. PR: birebir mesajlaşma kapanır (karar 2026-12-05, kurum sahibi).
--
-- Yerine maskottaki tek cevaplı soru formu geldi (20261217000000). Gerekçe:
-- mesajlaşma sohbete dönüşür; öğretmen ile öğrencinin kimsenin görmediği
-- birebir yazışması dershane için çocuk güvenliği riski; özellik fiilen
-- kullanılmıyordu (canlı, 2026-12-05: 1 mesaj).
--
-- Bu göç hiçbir şey silmez; yalnız kapıları kapatır:
--   * beş fonksiyonun çağrı yetkisi kalkar (sohbet başlatma, gönderme,
--     listeleme, kişi listesi, okundu işaretleme);
--   * iki tablonun okuma yetkisi kalkar (yazma zaten yoktu).
-- Kalan mesajlar ve mesaj bildirimleri gece temizliğiyle 30 günde kendiliğinden
-- gider (`internal_purge_expired_records`). Tablolar ve fonksiyonlar ayrı bir
-- PR'da kaldırılır; o zamana kadar geri açmak tek göçtür.
--
-- `internal_can_message` KALIR: soru formundaki "Öğretmenim" listesi ve
-- `ask_question` "öğretmen ailenin bir sınıfını okutuyor" kuralını ondan alır.
-- Zaten kullanıcıya kapalıydı (yalnız güvenlik tanımlı fonksiyonlar çağırır).

revoke execute on function public.start_conversation(uuid) from authenticated;
revoke execute on function public.send_message(uuid, text) from authenticated;
revoke execute on function public.list_conversations() from authenticated;
revoke execute on function public.list_message_contacts() from authenticated;
revoke execute on function public.mark_conversation_read(uuid) from authenticated;

revoke select on public.conversations from authenticated;
revoke select on public.messages from authenticated;

comment on table public.conversations is
  'KAPALI (2026-12-05, U6): birebir mesajlaşma kaldırıldı; kullanıcı okuyamaz, fonksiyonlar kapalı. Kalan satırlar gece temizliğiyle 30 günde gider; tablo ayrı bir PR''da kaldırılır.';
comment on table public.messages is
  'KAPALI (2026-12-05, U6): birebir mesajlaşma kaldırıldı; kullanıcı okuyamaz, fonksiyonlar kapalı. Kalan satırlar gece temizliğiyle 30 günde gider; tablo ayrı bir PR''da kaldırılır.';
