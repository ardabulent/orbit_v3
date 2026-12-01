-- Girişte "Gelişmeler" penceresi kullanıcının tercihidir (ana plan 4.16, 2026-12-01).
--
-- Kurum sahibi: "Bildirim zaten gönderiyoruz açıp kapatma olsun, eğer
-- kapatılırsa sağ üstteki bildirim butonunda kırmızı yuvarlak olsun … ve
-- giriş yapıldığında pop-up çıkmasın". Karar: tek anahtar (türe göre değil).
--
-- Tercih kişiye aittir ve yalnız sahibi değiştirir: `profiles_update_self`
-- politikası satırı sahibine sınırlıyor, yetki yalnız bu sütuna veriliyor.
-- Bildirimler kapalıyken de üretilir ve zile düşer; anahtar yalnız girişteki
-- pencereyi susturur. Okuma yetkisi tablo düzeyinde zaten var.
--
-- İz (audit) bırakılmaz: `profiles` bu kuraldan ölçülerek muaf
-- (`every_write_leaves_a_trace.test.sql`) — tek yazar kişinin kendisi.

alter table public.profiles
  add column show_updates_on_login boolean not null default true;

comment on column public.profiles.show_updates_on_login is
  'Girişte "Gelişmeler" penceresi açılsın mı (4.16). Kapalıyken bildirimler yine üretilir ve zilde görünür; yalnız pencere açılmaz. Yalnız sahibi değiştirir.';

grant update (show_updates_on_login) on public.profiles to authenticated;
