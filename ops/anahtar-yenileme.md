# Anahtar yenileme tarifi (C2b, 2026-12-12)

**Kimin işi:** kurum sahibi. Gizli anahtarlar ajanlara gösterilmez ve
ajanlarca girilmez (`AGENTS.md` kısıt 4). Bu belge yalnız **nerede ne var,
hangi sırayla yenilenir, nasıl doğrulanır** sorularını cevaplar.

**Ne zaman yenilenir:**

- bir anahtarın sızdığından şüphelenildiğinde (yanlışlıkla paylaşıldı,
  ekran görüntüsünde göründü, ekipten biri ayrıldı) — **hemen**;
- ilk gerçek kurum verisinden önce bir kez (bugünkü anahtarlar geliştirme
  döneminde birçok elden geçti);
- sonra yılda bir.

Kaynak: Supabase belgeleri "Migrating to publishable and secret API keys" ve
"JWT Signing Keys" (2026-12-12'de okundu).

---

## 1. Envanter — hangi gizli değer nerede

| Değer                                                     | Nerede tutuluyor                                                                                        | Kim kullanıyor                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Veritabanı parolası (canlı)                               | GitHub sırrı `SUPABASE_DB_URL` (adresin içinde)                                                         | Gece yedeği (`gece-yedegi.yml`)                |
| Veritabanı parolası (demo)                                | GitHub sırrı `DEMO_SUPABASE_DB_URL`                                                                     | Demo gece sıfırlaması                          |
| Demo gizli anahtarı (`sb_secret_…`)                       | GitHub sırrı `DEMO_SUPABASE_SECRET_KEY`                                                                 | Demo gece sıfırlaması                          |
| Canlı yedek gizli anahtarı (`sb_secret_…`, `gece-yedegi`) | GitHub sırrı `SUPABASE_SECRET_KEY` (2026-12-13)                                                         | Gece yedeği — dosyalar                         |
| E-posta (Resend) API anahtarı                             | Supabase → Edge Functions → Secrets `SMTP_PASSWORD`                                                     | Kurtarma e-postası, hata özeti, haftalık özet  |
| Robot doğrulaması gizli anahtarı                          | Supabase → Edge Functions → Secrets `TURNSTILE_SECRET_KEY`                                              | Şifremi unuttum, kurtarma e-postası, giriş     |
| Hata özeti parolası                                       | Edge Secrets `HATA_OZETI_PAROLASI` **ve** Vault `hata_ozeti_parolasi` (ikisi aynı)                      | Saatlik hata özeti                             |
| Yedek alarm adresi                                        | GitHub sırrı `HEALTHCHECKS_YEDEK_URL`                                                                   | Gece yedeği                                    |
| Eski tip `service_role` anahtarı ve JWT gizli anahtarı    | Supabase'in kendi içinde; Edge fonksiyonlarına `SUPABASE_SERVICE_ROLE_KEY` olarak kendiliğinden verilir | **17 Edge fonksiyonunun hepsi**                |
| Herkese açık anahtar (`sb_publishable_…`)                 | Cloudflare `orbit-v3` ortam değişkeni                                                                   | Tarayıcı — **gizli değil**, yenilemek gerekmez |

Yedek gizli anahtarı (`ORBIT-yedek-GIZLI-anahtar.asc`) bu tarifin dışındadır:
`ops/yedek/README.md`.

---

## 2. Bugün kesintisiz yenilenebilenler

Her biri tek başına yenilenir; sıra önemli değil. Her adımdan sonra
"doğrulama" sütunundaki şeyi yapın.

| Değer                       | Nasıl                                                                                                                                       | Doğrulama                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Veritabanı parolası (canlı) | Supabase → Project Settings → Database → **Reset database password**; yeni adresi `gh secret set SUPABASE_DB_URL`                           | Actions → "Gece yedeği" → Run workflow; yeşil bitmeli, Healthchecks "success"    |
| Veritabanı parolası (demo)  | Aynısı demo projesinde; `gh secret set DEMO_SUPABASE_DB_URL`                                                                                | Actions → "Demo veritabanını sıfırla" → Run workflow                             |
| Demo gizli anahtarı         | Demo projesi → Settings → API Keys → yeni secret key oluştur → `gh secret set DEMO_SUPABASE_SECRET_KEY` → **sonra** eskisini sil            | Demo sıfırlaması yeniden yeşil                                                   |
| Canlı yedek gizli anahtarı  | Canlı proje → Settings → API Keys → yeni secret key `gece-yedegi` → `gh secret set SUPABASE_SECRET_KEY` → **sonra** eskisini sil            | Gece yedeğini elle koştur; "Dosyalar: N dosya" satırı                            |
| Resend API anahtarı         | Resend → API Keys → yeni anahtar → Supabase Edge Secrets `SMTP_PASSWORD` → **sonra** Resend'de eskisini sil                                 | Ayarlar → Profil'den kurtarma e-postası kodu isteyin; posta gelmeli              |
| Turnstile gizli anahtarı    | Cloudflare → Turnstile → `ORBIT` → Rotate secret → Supabase Edge Secrets `TURNSTILE_SECRET_KEY`                                             | Giriş ekranında "Şifremi unuttum" çalışmalı (403 `human_check_failed` gelmemeli) |
| Hata özeti parolası         | Yeni 32+ karakter parola; **aynı anda** Edge Secrets `HATA_OZETI_PAROLASI` ve SQL Editor'de `vault.update_secret` ile `hata_ozeti_parolasi` | Bir sonraki saat başı hata özeti işi hatasız koşmalı (PLATFORM_SETTINGS §3.8)    |
| Yedek alarm adresi          | Healthchecks'te yeni kontrol ya da adres → `gh secret set HEALTHCHECKS_YEDEK_URL`                                                           | Gece yedeğini elle koştur; Healthchecks sinyali almalı                           |

---

## 3. Eski tip `service_role` ve JWT gizli anahtarı — önce kod değişikliği

**Neden ayrı:** eski tip `anon` ve `service_role` anahtarları projenin tek
JWT gizli anahtarından türetilir. Onları yenilemenin tek yolu JWT gizli
anahtarını yenilemektir ve bu **bütün kullanıcıların oturumunu düşürür**,
ayrıca o anahtarı okuyan her şeyi kırar. Bizim 17 Edge fonksiyonumuzun hepsi
`SUPABASE_SERVICE_ROLE_KEY` okuyor.

**Yeni yol:** Supabase, Edge fonksiyonlarına yeni tip anahtarları da veriyor
(`SUPABASE_SECRET_KEYS`). Fonksiyonlar bunu okuyacak şekilde değiştirilirse
`sb_secret_…` anahtarı tek başına, kesintisiz yenilenebilir ve eski anahtarlar
kapatılabilir.

**Sıra:**

1. **Kod (ajan, ayrı PR):** 17 fonksiyon `SUPABASE_SECRET_KEYS`'ten okur,
   yoksa eskisine düşer. Aynı PR'da **"Verify JWT" ayarı**: bugün 13
   fonksiyonda açık (`supabase/config.toml`, `verify_jwt = true`) ve belgeye
   göre imza anahtarı yenilenince bu ayar fonksiyonları kırabilir. Hepsi
   jetonu zaten kendisi doğruluyor (`auth.getUser`, jetonsuz istek 401), bu
   yüzden ayar kapatılıp bu doğrulamanın her fonksiyonda olduğu bir testle
   zorlanır. Yerelde ve CI'da sınanır. _Henüz yapılmadı — ROADMAP C2'nin
   kalanı (C2c)._

   > **Sonradan düzeltme (2026-12-12, C2c):** yapıldı. Sayı 13 değil
   > **12**ti. Fonksiyonlar anahtarı `_shared/apiKeys.ts` ile seçer (yeni tip
   > `default` varsa o, yoksa eski); 17'sinin hepsinde `verify_jwt = false`.
   > Jeton denetiminin yönetici istemcisinden önce geldiğini
   > `functionAuth.test.ts` zorlar; uçtan uca senaryo 17 on iki fonksiyonu
   > jetonsuz (401) ve sahte jetonla (403; 2026-12-26'dan beri 401) dener. Birleşince ve canlıya
   > çıkınca 2–4. adımlar yapılabilir. Canlıda eski anahtara bağlı başka bir
   > şey yok: zamanlanmış işler parolayla, site ve demo sıfırlaması yeni tip
   > anahtarla çalışıyor; eski anahtarı okuyan betikler yalnız yerelde.

2. **Panel (kurum sahibi):** Settings → API Keys'te `sb_secret_…` anahtarı
   olduğunu ve Edge Functions → Secrets'ta `SUPABASE_SECRET_KEYS`'in
   göründüğünü kontrol edin.
3. **JWT imza anahtarları (kurum sahibi):** Settings → JWT Keys → eski gizli
   anahtarı yeni sisteme aktarın; Supabase bir **bekleme (standby)** anahtarı
   üretir. "Rotate keys" ile ona geçin. Belgeye göre bu yolda **kimsenin
   oturumu düşmez**. **1. adım birleşip canlıya çıkmadan yapılmaz**
   ("Verify JWT" açık fonksiyonlar kırılabilir). Önce birleşmeden sonraki
   ilk canlı denemeyi bekleyin: Platform → Kurumlar açılıyor, yönetici bir
   üye ekleyebiliyor.
4. **Eski anahtarları kapatma (kurum sahibi, en son):** her şey bir hafta
   sorunsuz çalıştıktan sonra Settings → API Keys → Legacy → devre dışı.
   Geri alınması pahalıdır; acele edilmez.

Her adımdan sonra doğrulama: canlıda yönetici olarak girip bir üye ekleme
(hesap açma fonksiyonu), "Şifremi unuttum" ve Platform paneli.

---

## 4. Yeniledikten sonra

- `PLATFORM_SETTINGS.md`'ye tarih ve hangi değerin yenilendiği yazılır
  (değerin kendisi asla yazılmaz).
- Eski değerin bir yerde kalmadığı kontrol edilir: yerel `.env` dosyaları,
  şifre yöneticisi notları, sohbet geçmişleri.
