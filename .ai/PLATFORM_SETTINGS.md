# PLATFORM_SETTINGS.md — ORBIT

> Kod dışında, sağlayıcı panellerinden elle yönetilen ayarların kaydı. `supabase/config.toml` production'ı **yönetmez** — bkz. bölüm 1.

---

## 1. Bu dosya neden var

Projede aynı hata beş kez tekrarlandı: **repo bir şey söyledi, production başka şey yaptı.**

| #   | Repo ne diyordu                                              | Production ne yapıyordu                             | Nerede yakalandı   |
| --- | ------------------------------------------------------------ | --------------------------------------------------- | ------------------ |
| 1   | Migration fonksiyon yetkilerini `from public` ile kaldırıyor | `anon` ve `authenticated` EXECUTE yetkisi duruyordu | Issue #18          |
| 2   | `config.toml` → `enable_signup = false`                      | Yeni kayıt açıktı                                   | Issue #16 denetimi |
| 3   | `config.toml` → `minimum_password_length = 8`                | Minimum 6 idi                                       | Issue #16 denetimi |
| 4   | `WORK_LOG` → "Vercel Marketplace kurulumu yapılmadı"         | 16 sunucu değişkeni aktarılmıştı                    | Issue #16 denetimi |
| 5   | `config.toml` → `secure_password_change = true`              | Kapalıydı                                           | Issue #20 denetimi |

Kök neden tek ve basit:

> **`supabase/config.toml` yalnızca yerel geliştirme ortamını yönetir.**
> Supabase GitHub entegrasyonu production'a **sadece `supabase/migrations/` altındaki dosyaları** uygular. Auth ayarlarını, Edge Function secret'larını ve URL yapılandırmasını **uygulamaz**.

`90cd9a9` commit'i (PR #13) tam olarak bu yüzden başarısız oldu: `config.toml` içindeki `site_url` production adresine çevrildi, hiçbir etkisi olmadı, geri alındı — ve asıl sorun çözülmemiş kaldı. Site URL sonunda Issue #20 kapsamında panelden düzeltildi.

---

## 2. Hangi ayar nerede yaşar

| Alan                               | Kaynak                 | `config.toml` etkiler mi? | Repo'dan deploy edilir mi?                                        |
| ---------------------------------- | ---------------------- | ------------------------- | ----------------------------------------------------------------- |
| Tablo, fonksiyon, RLS, yetkiler    | `supabase/migrations/` | Yerelde evet              | ✅ `main`e merge ile otomatik                                     |
| Edge Function kodu                 | `supabase/functions/`  | —                         | ⚠️ Yalnızca `config.toml`'da kayıtlı olanlar (aşağıdaki nota bak) |
| Edge Function secret'ları          | Supabase paneli        | ❌                        | ❌ Elle                                                           |
| Auth sağlayıcı ve şifre politikası | Supabase paneli        | ❌                        | ❌ Elle                                                           |
| Site URL ve Redirect URL listesi   | Supabase paneli        | ❌                        | ❌ Elle                                                           |
| Oturum ömrü, rate limit            | Supabase paneli        | ❌                        | ❌ Elle                                                           |
| Uygulama ortam değişkenleri        | Vercel paneli          | ❌                        | ❌ Elle                                                           |
| Deployment koruması, domainler     | Vercel paneli          | ❌                        | ❌ Elle                                                           |
| Repo görünürlüğü, review kuralları | GitHub paneli          | ❌                        | ❌ Elle                                                           |
| GitHub Actions sırları             | GitHub paneli          | ❌                        | ❌ Elle (bkz. §3.6 — `SUPABASE_DB_URL`)                           |

> ⚠️ **Yeni bir Edge Function eklemek için `supabase/functions/` altına dizin açmak YETMEZ.**
>
> Supabase GitHub entegrasyonu yalnızca `supabase/config.toml` içinde `[functions.<ad>]` bölümü bulunan fonksiyonları deploy eder. Mevcut fonksiyonlar her merge'de güncellenir, ancak kayıtlı olmayan yeni bir dizin **sessizce yok sayılır**.
>
> **Altıncı drift vakası (2026-08-24):** `reset-admin-password` merge edildi, CI yeşil geçti, `bootstrap-organization` v26'ya güncellendi — ve yeni fonksiyon hiç oluşturulmadı. İstemci çağırdığında Supabase genel bir hata döndürdü ve panelde "Kurum oluşturulamadı" yazdı; hata mesajı bile alakasızdı çünkü kod tanınmayan bir koda düşüyordu.
>
> **Kural:** Yeni Edge Function ekleyen PR, aynı commit'te `config.toml`'a da satır ekler. `list_edge_functions` ile merge sonrası doğrulanır.

**Kural:** Yukarıdaki tabloda "Elle" yazan bir ayarı değiştiren kişi, aynı PR'da bu dosyayı da günceller. Ayar değişikliği kod değişikliği içermiyorsa yalnızca bu dosyayı değiştiren bir PR açılır.

---

## 3. Production envanteri

Supabase projesi `orbit` (`vlduktyygzfjpjdzuhxy`), organizasyon `ORBIT's Org` — Arda'nın kendi hesabı.
Son doğrulama: **2026-09-19**, hesap geçişi turu.

> 🔴 **Hesap geçişi (2026-09-19) — bu bölümdeki her kimlik değişti.**
>
> Ortaklık sona erdi ve üç platform da Arda'nın hesaplarına döndü. Eski kimlikler **artık geçerli değildir**; bir yerde `orbit-v3-topaz`, `xyxnyiadidjyalcphhfj` veya `Hamzabyrk/orbit_v3` görürseniz o satır bayattır.
>
> | Katman   | Eski                                      | Yeni                                                               |
> | -------- | ----------------------------------------- | ------------------------------------------------------------------ |
> | GitHub   | `Hamzabyrk/orbit_v3`                      | `ardabulent/orbit_v3` (**devir**, 218 PR + 105 issue korundu)      |
> | Supabase | `orbit-dershane` / `xyxnyiadidjyalcphhfj` | `orbit` / `vlduktyygzfjpjdzuhxy` (**yeni proje, temiz başlangıç**) |
> | Vercel   | `orbit-v3` / `ORBİT` takımı / `…-topaz`   | `orbit-v3` / `ardabulent911-3297s-projects` / `…-kappa`            |
>
> Veri taşınmadı. 72 göç yeni projeye uygulandı ve 72/72 doğrulandı; 8 Edge Function yayınlandı ve sekizinin de CORS davranışı tek tek ölçüldü.
>
> **Devrin sessizce kırdığı iki şey ölçüldü ve biri düzeltildi:**
>
> - `secret_scanning` ve `secret_scanning_push_protection` **kapanmıştı**. Devir bu ayarları taşımıyor. İkisi de geri açıldı — public repoda ücretsiz ve yanlışlıkla anahtar commit'lemeyi push anında durduruyorlar.
> - Supabase→GitHub ve Supabase→Vercel entegrasyonları **koptu**. Kopmaları beklenen ve doğru; GitHub App kurulumları hesaba bağlıdır, repoya değil. **GitHub entegrasyonu aynı gün yeniden kuruldu ve çalıştığı ölçülerek kabul edildi** (aşağı). Vercel env senkronizasyonu **bilinçli olarak kapalı kalıyor** — açıkken `SUPABASE_SERVICE_ROLE_KEY` dahil on altı sunucu değişkenini Vercel derleme ortamına basıyordu.

### ✅ Kurulum tamamlandı — bekleyen yok (2026-09-19)

Hesap geçişinin panel tarafı kapandı. Her satır `supabase config diff` ile ölçülerek doğrulandı.

| Ayar                      | Üretimdeki değer                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `enable_signup`           | **Kapalı**                                                                                                          |
| Site URL                  | `https://orbit-v3.ardaabulent71.workers.dev` (C1b 5. adım, 2026-12-05; önceden `https://orbit-v3-kappa.vercel.app`) |
| Redirect allowlist        | Dört satır, hepsi `/**` ekli                                                                                        |
| `minimum_password_length` | **8**                                                                                                               |
| `password_requirements`   | küçük + büyük harf + rakam                                                                                          |
| TOTP enroll / verify      | **Kapalı**                                                                                                          |
| Platform operatörü        | **1 `owner`**                                                                                                       |
| GitHub entegrasyonu       | **Açık ve uçtan uca doğrulandı** (aşağı)                                                                            |

#### `config diff`'te kalan altı fark — hiçbiri eksik değil

Bu liste, bir sonraki denetim `config diff` koşup altı satır görünce _"demek ki eksik kalmış"_ sanmasın diye yazıldı. Altısı da tek tek ölçüldü:

| Fark                           | Neden eksik değil                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `additional_redirect_urls`     | **Üretim doğru olan taraf.** Karşılaştırılan `config.toml` yerel geliştirme listesini tutuyor           |
| `site_url`                     | **Üretim doğru olan taraf.** Dosyadaki `127.0.0.1:5173` yerel yığın için                                |
| `email.otp_length`             | Üretimdeki **8** belgelenen değer (bölüm 3.1); dosyadaki 6 sapmış olan                                  |
| `email.max_frequency`          | Üretimdeki **1 dakika** dosyadaki 1 saniyeden güvenli; 1s yerel kolaylık                                |
| `email.secure_password_change` | Deponun kendi **kayıtlı güvenlik borcu** (K-12), taşımadan gelmiyor — bkz. bölüm 4                      |
| `sms.twilio.enabled`           | **Etkisiz.** Ölçüldü: telefonla OTP isteği `phone_provider_disabled` dönüyor, Twilio kimlik bilgisi yok |

⛔ **Bu farklar `config push` ile "kapatılmaya" çalışılmamalıdır.** Push, dosyanın bildirdiği her şeyi iter ve üretimin doğru olduğu iki satırı (Site URL, redirect listesi) bozar. Gerekçe bölüm 3 başındaki geçiş notunda.

#### GitHub entegrasyonu — çalıştığı ölçülerek kabul edildi

Üç kez üst üste doğrulandı: `main`'e merge → **20-45 saniye içinde** üretim göç uygulaması. Göç sayısı 73 → 74 → 75 diye ilerledi.

🔴 **İlk kurulum sessizce tutmamıştı ve bu ayrı bir ders oldu.** Panel bütün değerleri doğru gösteriyordu ama form kaydedilmemişti; hiçbir yerde bunu söyleyen bir uyarı yoktu. Okunabilir iz `list_branches` → `updated_at` alanıydı: entegrasyonun ilk kurulduğu ana donmuş duruyordu ve üç merge boyunca kıpırdamadı. Gerçekten bağlanınca sıçradı.

Olayın tamamı üç göçte saklı — `20260928000000` varsayım, `20260929000000` çürütme, `20260930000000` sebep — ve kural **K-30** olarak `AGENT_WORKFLOW.md`'ye yazıldı.

📌 **Entegrasyon PR'lara hiçbir kontrol basmıyor**, `supabase/` altına dokunan PR'larda bile (ölçüldü: #334, #335). Eski kurulumda görünen _"Supabase Preview — skipping"_ satırı bu kurulumda hiç gelmiyor. **Kontrolün yokluğu, entegrasyonun çalışmadığı anlamına gelmez** — çalıştığı yukarıdaki üç merge'le kanıtlandı.

📌 **Yedek yol her zaman geçerli:** CLI bağlıyken `supabase db push`. İlk 72 göçün tamamı o yoldan uygulandı. Entegrasyon sessizce koparsa tek çare odur, bu yüzden **bir göçten sonra göç sayısının gerçekten arttığı bir kez kontrol edilmelidir** (K-30).

### 3.1 Supabase — Authentication

| Ayar                      | Değer                                        | Doğrulama                                                  |
| ------------------------- | -------------------------------------------- | ---------------------------------------------------------- |
| Email sağlayıcı           | **Açık**                                     | API: giriş denemesi `invalid_credentials` döner            |
| Yeni kayıt (signup)       | **Kapalı**                                   | API: `signup_disabled`                                     |
| Minimum şifre uzunluğu    | **8**                                        | Panel — anonim sonda ile doğrulanamaz (aşağıdaki nota bak) |
| Şifre karmaşıklığı        | Küçük + büyük harf + rakam                   | Panel                                                      |
| Secure email change       | **Açık — açık kalacak** (bkz. aşağıdaki not) | Panel                                                      |
| Email OTP ömrü / uzunluğu | 3600 sn / 8 hane                             | Panel                                                      |
| Captcha koruması          | **Açık** — Cloudflare Turnstile (A4b, §3.10) | Panel                                                      |
| Sızmış şifre koruması     | Kapalı — **Pro plan gerektiriyor**           | Panel (bkz. bölüm 5)                                       |
| Oturum zaman aşımı        | Yapılandırılamıyor — Pro plan gerektiriyor   | Panel; `auth.sessions.not_after` boş                       |

> ℹ️ **`Secure email change` bilinçli olarak AÇIK kalır — kapatma önerisi ölçüm sonrası reddedildi.**
>
> Faz E0'da bu ayarın kapatılması önerilmişti: açıkken sentetik `@orbit.invalid` adresinden gerçek adrese geçiş imkânsız (eski kutuya da onay maili gidiyor, tek onay yetmiyor).
>
> Ancak ölçüm ikinci bir sonuç daha verdi: **ayar kapatılıp e-posta değiştirildiğinde sentetik adresle giriş `HTTP 400` dönüyor** — yani kişinin giriş numarası ölüyor. Kâğıda yazılıp dağıtılmış numara geçersizleşir.
>
> Bu yüzden tasarım değişti: **auth e-postası hiç değişmiyor.** Gerçek adres `profiles` içinde iletişim bilgisi olarak duruyor, kurtarma linkini `admin/generate_link` ile biz üretip biz gönderiyoruz. Ayar bizim yolumuza hiç girmediği için açık kalabiliyor ve hiçbir güvenlik ayarı zayıflatılmıyor.
>
> Bedeli, aşağıdaki bölüm 7'deki e-posta gönderim sağlayıcısının artık **isteğe bağlı değil zorunlu** olmasıdır. Ayrıntı: `DECISION_LOG.md` — "Auth e-postası hiç değişmez; kurtarma linkini biz üretir, biz göndeririz".

> ⚠️ **`Enable email provider` ile `Allow new users to sign up` ayrı ayarlardır ve karıştırılmamalıdır.**
>
> Birincisi `Auth Providers → Email` altındadır ve e-posta/şifre ile **giriş yapmayı** yönetir. İkincisi aynı sayfanın üstündeki `User Signups` bölümündedir ve yalnızca **yeni kayıt** açmayı yönetir.
>
> 2026-08-23'te kayıt kapatılmak istenirken sağlayıcı kapatıldı. Sonuç: hiç kimse şifreyle giriş yapamaz hâle geldi ve şifre sıfırlama akışı da çalışmadı. Kurucu yöneticinin erişimi yalnızca mevcut oturumu sayesinde sürdü.
>
> **Değiştirme sırası:** önce kayıt kapatılır, sonra sağlayıcı açılır. Ters sırada kısa süreli bir açık kayıt penceresi oluşur.
>
> **Eski doğrulama yöntemi yanıltıcıydı.** `email_provider_disabled` hata kodu hem sağlayıcı kapalıyken hem kayıt kapalıyken dönüyordu; ikisini ayırt edemiyordu. Doğru ayrım bölüm 6'daki güncel komutlardadır.
>
> Şifre politikası (minimum uzunluk, karmaşıklık) kayıt kapalıyken anonim olarak sondalanamaz; kayıt denemesi politika kontrolüne varmadan `signup_disabled` ile reddedilir. Politika ancak panelden veya gerçek bir şifre belirleme sırasında doğrulanabilir.

### 3.2 Supabase — URL yapılandırması

- **Site URL:** `https://orbit-v3-kappa.vercel.app` — ⏳ **henüz kurulmadı.** Üretimde hâlâ `http://localhost:3000` duruyor; bölüm 3 başındaki bekleyenler tablosuna bak.
- **Redirect URL listesi (7)** — ⏳ **üretimde boş.** Kurulması gereken liste:
  ```
  https://orbit-v3-kappa.vercel.app          + /**
  http://localhost:5173                       + /**
  http://127.0.0.1:5173                       + /**
  https://orbit-v3-*-ardabulent911-3297s-projects.vercel.app/**
  ```

> ⚠️ Site URL **`orbit-v3-ardabulent911-3297s-projects.vercel.app` olmamalıdır.** O adres Vercel SSO girişine 302 yönlendirir; auth e-postalarındaki bağlantılar kullanıcıyı Vercel login ekranına götürür ve şifre sıfırlama akışı kırılır. Çalışan public adres `orbit-v3-kappa.vercel.app`'tir (HTTP 200).
>
> `/**` ekleri gereklidir: eksiz kayıt yalnızca tam eşleşen adresi kabul eder, `.../reset-password` gibi bir yol eklenince eşleşme başarısız olur.
>
> Preview wildcard'ı `orbit-v3-*-ardabulent911-3297s-projects` biçimindedir. `orbit-*-v3-ardabulent911-3297s-projects` yazımı hiçbir preview adresiyle eşleşmez.

### 3.3 Supabase — Edge Functions

| Öğe                           | Değer                                                                                                                                                                                                                                                            | Doğrulama                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bootstrap-organization`      | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | API (2026-08-23)                                                                                                                                 |
| `change-member-role`          | `verify_jwt = true`                                                                                                                                                                                                                                              | v1.4-07'de eklendi (#280); bildirim kapısı mutasyonla doğrulandı                                                                                 |
| `remove-member`               | `verify_jwt = true`                                                                                                                                                                                                                                              | v1.4-07'de eklendi (#280); bildirim kapısı mutasyonla doğrulandı                                                                                 |
| `reset-admin-password`        | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | Issue #61 — `config.toml`'a kaydedildikten sonra deploy oldu                                                                                     |
| `delete-organization`         | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | Issue #63                                                                                                                                        |
| `create-member`               | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | Depoya 2026-08-26'da girdi (`da04ea1`); API (2026-09-19)                                                                                         |
| `create-members-bulk`         | `verify_jwt = true` — 2026-10-23 (ana plan 1.8). Toplu hesap açma: ad değil kayıt kimliği alır, yalnız hesabı olmayan öğrenci/veli kaydına açar; çağrı başına 10 öğrenci, 30 çağrı/saat. Birleşmeyle deploy edilir (`config.toml`)                               | Depoya 2026-10-23'te girdi                                                                                                                       |
| `reset-member-password`       | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | Depoya 2026-08-25'te girdi (`3287dde`); API (2026-09-19)                                                                                         |
| `switch-account`              | ACTIVE, `verify_jwt = true`                                                                                                                                                                                                                                      | Depoya 2026-09-14'te girdi (`9db69af`); API (2026-09-19)                                                                                         |
| `recovery-email`              | `verify_jwt = true`                                                                                                                                                                                                                                              | Depoya 2026-10-13'te girdi (#118); kurtarma adresine kod gönderir                                                                                |
| `request-password-reset`      | **`verify_jwt = false`** (bilinçli)                                                                                                                                                                                                                              | Depoya 2026-10-13'te girdi (#118); oturumsuz "Şifremi unuttum". Yanıt hesabın varlığını sızdırmaz, sınır SQL'de                                  |
| `saglik`                      | **`verify_jwt = false`** (bilinçli) — A3a, 2026-12-05. Dışarıdaki bekçi jetonsuz çağırır; veritabanına tek hafif sorgu gönderir, `{"ok":true}`/200 ya da `{"ok":false}`/503 döner; veri döndürmez, yazmaz. Yalnız GET/HEAD                                       | Yerelde: açık veritabanında 200, PostgREST durdurulunca 5 s'de 503 (2026-12-05). Birleşmeyle deploy edilir (`config.toml`)                       |
| `hata-ozeti`                  | **`verify_jwt = false`** (bilinçli) — A3c, 2026-12-05. Yalnız veritabanı zamanlayıcısı (`orbit-hata-ozeti` → pg_net) çağırır; kimlik `x-orbit-ozet-parolasi` başlığındaki ortak parola. Yalnız POST; parola yanlışsa 401 ve hiçbir şey okunmaz                   | Yerelde uçtan uca: parolasız 401, tetikleyici → 200 → yerel posta kutusunda özet, ikinci tetikleme `bos` (2026-12-05). Birleşmeyle deploy edilir |
| `SMTP_*` secret'ları          | `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASSWORD` (Gmail uygulama şifresi), `SMTP_FROM`, `SMTP_FROM_NAME=ORBIT`                                                                                                                          | **Kurum sahibi panelden girer**; ajan görmez. Yoksa iki fonksiyon `503 email_unavailable` döner                                                  |
| `TURNSTILE_SECRET_KEY` secret | Robot doğrulamasının gizli anahtarı (A4a, 2026-12-05). Tanımlıyken `request-password-reset` ve `recovery-email` jetonsuz isteği 403 `human_check_failed` ile reddeder; Cloudflare'e ulaşılamazsa 503 `human_check_unavailable`. Tanımlı değilse doğrulama kapalı | **Kurum sahibi panelden girer**; ajan görmez. Kurulum sırası ve doğrulama §3.9                                                                   |
| `ALLOWED_ORIGINS` secret      | `https://orbit-v3-kappa.vercel.app,https://orbit-v3.ardaabulent71.workers.dev` (C1b 3. adım, 2026-12-05; önceden yalnız Vercel adresi)                                                                                                                           | Origin sondası: yalnızca bu origin geçiyor                                                                                                       |

> **Sonradan düzeltme (2026-08-25):** Bu tablo uzun süre yalnızca `bootstrap-organization`'ı listeledi; diğer iki fonksiyon 2026-08-24'te canlıya çıktı ve tabloya işlenmedi. Yani bu dosya, tam olarak önlemek için var olduğu hatayı kendisi yaptı — bkz. bölüm 1. Issue #77 belge denetiminde yakalandı.
>
> **Bekleyen:** Bölüm 3'ün tamamı en son 2026-08-23'te canlı sistemden doğrulandı. O tarihten sonra Faz E1–E3 girdi, kurum oluşturuldu ve silindi, üç fonksiyon güncellendi. **Yeni bir uçtan uca doğrulama turu gerekiyor**; bölüm 6'daki komutlar bunun içindir.
>
> 🔴 **Sonradan düzeltme (2026-09-19) — tablo yine eksikti, aynı kusur ikinci kez.** Üretim salt okunur sorgulandı ve **sekiz** fonksiyon döndü; tablo **beşini** listeliyordu. Eksik üçü yukarı eklendi: `create-member`, `reset-member-password`, `switch-account`. Yani bu tablo, 2026-08-25'te _"tam olarak önlemek için var olduğu hatayı kendisi yaptı"_ diye kayda geçen hatayı **tekrar** yaptı (**K-08**). Kayıt: `ROADMAP` §4.23 B13.
>
> ✅ **Bölüm 3'ün doğrulanan kısmı (2026-09-19, salt okunur):** sekiz fonksiyonun sekizi de `ACTIVE` ve `verify_jwt = true`; **72/72 migration** depodaki dosyalarla birebir aynı (son damga `20260927000000`). **Doğrulanmayan kısım:** panel ayarlarının kendisi (Auth sağlayıcıları, oturum ayarları, `Require current password`) — bunlar API'den okunamıyor ve panel erişimi ekipte. Yani "uçtan uca tur" borcu **kapanmadı**, yalnız API'den okunabilen yarısı tazelendi.

> `ALLOWED_ORIGINS` bir güvenlik sınırı **değildir**, yalnızca CORS hijyenidir. Fonksiyon kodundaki kontrol `if (origin && ...)` biçiminde olduğu için `Origin` başlığı göndermeyen istemcilerde (curl, sunucu tarafı script) tamamen atlanır. Gerçek kapı operatör kontrolü ve `verify_jwt`'dir.
>
> Yerelde panel geliştirilirken (v1.1.2) bu değerin geçici olarak genişletilmesi gerekebilir.

### 3.3a Hız sınırları ve CORS — gözden geçirme (2026-10-25, ana plan 2.8)

Bütün sınırlar tek yerde. Değerler henüz gerçek kullanımla ölçülmedi; **ilk pilot kurumun ilk haftasından sonra** çağrı defteri (`internal_function_calls`, 7 gün) ve `rate_limited` cevaplarıyla yeniden bakılır. Bugünkü değerler tahmin değil, akışın kendisinden türetildi: bir yöneticinin bir saatte gerçekten yapabileceği iş.

| Katman                                  | Sınır                                                                                                                                                                                                                                                       | Nerede                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Edge Function, çağıran başına saatlik   | `switch-account` 120 · `create-member`, `change-member-role`, `remove-member` 60 · `reset-member-password`, `reset-admin-password`, `create-members-bulk` 30 · `bootstrap-organization`, `recovery-email` 10 · `delete-organization` 5 · listede olmayan 10 | `internal_begin_function_call`; her adın açıkça yazılı olmasını `functionRateLimits.test.ts` zorlar. `recovery-email` 2026-10-25'e kadar varsayılana düşüyordu, aynı değerle yazıldı (göç `20261119000000`)                                                                                                                                                  |
| Edge Function, tekrar koruması          | `idempotency-key` ile aynı istek ikinci kez yapılmaz                                                                                                                                                                                                        | aynı kapı                                                                                                                                                                                                                                                                                                                                                    |
| `request-password-reset` (oturumsuz)    | Kaynak başına saatte **10** istek (var olmayan numaralar dahil; kaynak bilinmiyorsa 100) · kişi başına saatte 3 · sistemde saatte 100 gönderim                                                                                                              | `internal_claim_password_reset`. Ortak kapıdan geçmez (çağıranı yok). Kaynak = Cloudflare'in `cf-connecting-ip` başlığı; veritabanına IP değil HMAC özeti gider, bir gün saklanır (`password_reset_sources`, göç `20261120000000`, ana plan 2.13). Canlıda başlığın gelip gelmediği: `select source_known, count(*) from password_reset_sources group by 1;` |
| `saglik` (oturumsuz, A3a)               | Kapıdan geçmez (kapı çağıranın kimliğine göre sayar); çağrı başına tek hafif sorgu, veri döndürmez. Bekçi 5 dakikada bir çağırır (ayda ~8.600)                                                                                                              | `functionRateLimits.test.ts` muafiyeti                                                                                                                                                                                                                                                                                                                       |
| `hata-ozeti` (oturumsuz, A3c)           | Kapıdan geçmez; zamanlayıcı saatte en çok bir kez çağırır, yalnız yeni hata varsa. Parolasız çağrı tek karşılaştırmada reddedilir                                                                                                                           | `functionRateLimits.test.ts` muafiyeti                                                                                                                                                                                                                                                                                                                       |
| Mesaj                                   | dakikada 30 — **kapalı (2026-12-05, U6):** birebir mesajlaşma kaldırıldı, fonksiyon kullanıcıya kapalı (`20261218000000`)                                                                                                                                   | `send_message`                                                                                                                                                                                                                                                                                                                                               |
| Maskottan soru (U6)                     | kişi başına günde **5** (Türkiye günü, bütün üyelikler), soru 500 karakter, tek cevap                                                                                                                                                                       | `ask_question` — danışma kilidiyle sayar (`20261217000000`)                                                                                                                                                                                                                                                                                                  |
| Ekran hata kaydı                        | çağıran başına saatte 30                                                                                                                                                                                                                                    | `report_client_error`                                                                                                                                                                                                                                                                                                                                        |
| Hesap bağlama kodu                      | 10 dakika geçerli                                                                                                                                                                                                                                           | `issue_account_link_code`                                                                                                                                                                                                                                                                                                                                    |
| Sorgu süresi (filtresiz okumanın freni) | `authenticated` **8 s**, `anon` **3 s**, `authenticator` 8 s + `lock_timeout` 8 s                                                                                                                                                                           | Supabase rol ayarı; 2026-10-25'te canlıdan okundu (`pg_roles.rolconfig`). Kendi kurumu içinde filtresiz okumanın (ölçülmüş 23 s) karşılığı budur: sorgu 8 saniyede kesilir                                                                                                                                                                                   |
| Giriş / kayıt / jeton yenileme          | GoTrue `[auth.rate_limit]`                                                                                                                                                                                                                                  | Panel; yerel değerler `config.toml`'da, canlı değerler panelde (salt okunur sorguyla okunamıyor)                                                                                                                                                                                                                                                             |

**CORS:** on bir fonksiyonun on biri `isAllowedOrigin` ile başlıyor ve izin başlıklarını yalnız tanınan origin'e yazıyor (`_shared/http.ts`). Canlı liste `ALLOWED_ORIGINS` secret'ı (yukarıda). Secret silinirse kodun varsayılanı yerel adresleri de içerir — bu bir güvenlik açığı değil, çünkü CORS bir güvenlik sınırı değil (yukarıdaki not); asıl kapı JWT ve fonksiyon içi yetki kontrolü.

### 3.4 Supabase — entegrasyonlar

| Entegrasyon                    | Durum                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub                         | ✅ **Açık** — `ardabulent/orbit_v3`, çalışma dizini repo kökü (`.`), production branch `main`, "Deploy to production" açık. **Merge sonrası göçler otomatik uygulanır.** ⚠️ Devirde kopmuştu ve 2026-09-19'da elle yeniden kuruldu; GitHub App kurulumları **hesaba** bağlıdır, repoya değil, o yüzden hiçbir repo transferi onları taşımaz.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Vercel                         | **Bağlantı yok (0 project connection).** Bilinçli — bkz. bölüm 3.5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Branching (preview veritabanı) | **Kullanılamıyor — Pro plan gerektiriyor.** Biz kapatmadık; organizasyon planı `free` olduğu için Supabase her PR'da atlıyor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `pg_cron` (zamanlanmış iş)     | ✅ **Göçle açılır (2026-10-23, `20261115000000`) — panelden açılmaz.** Tek iş: `orbit-saklama-temizligi`, her gün 00:00 UTC (03:00 TR), `internal_purge_expired_records()` — 30 günü dolan mesaj, mesaj bildirimi, boş sohbet, ekran hata kaydı ve e-posta defteri; 7 günden eski kapı defteri (`internal_function_calls`) satırları (2026-10-25, `20261118000000`); bir günden eski şifre sıfırlama kaynak özetleri (`password_reset_sources`, `20261120000000`). **2026-12-05 (U6, `20261217000000`):** 30 günü dolan maskot soruları (`faq_questions`, cevaplı ya da cevapsız) ve soru/cevap bildirimleri (`question`, `answer`) de silinir; makbuzda `faq_questions` sayısı. Görmek: `select jobname, schedule, active from cron.job;` · son koşular: `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;` · durdurmak: `select cron.unschedule('orbit-saklama-temizligi');` (insan işi). Silme izi: bir şey silinen gece platform denetim kaydına `platform.retention_purged` (yalnız sayılar; göç `20261116000000`). Karar: `DECISION_LOG.md` — "Uygulama içi mesajlar 30 gün saklanır". **2026-12-02 ikinci iş:** `orbit-haftalik-rapor-bildirimi`, her pazartesi 03:00 UTC (06:00 TR), `internal_notify_weekly_report()` — açık kurumların aktif üyelerine "Haftalık raporunuz hazır" (tür `weekly_report`), aynı hafta ikinci kez yazmaz; dışarıya bir şey göndermez. Durdurmak: `select cron.unschedule('orbit-haftalik-rapor-bildirimi');` (insan işi). İlk canlı koşu 2026-12-07 06:00 TR; sonucu yukarıdaki "son koşular" sorgusunda, yazılan bildirim sayısı `return_message`'ta. **2026-12-05 üçüncü iş (A3c):** `orbit-hata-ozeti`, saatte bir (23. dakika), `internal_trigger_error_digest()` — yeni ekran hatası yoksa `bos`, kasada adres/parola yoksa `ayarsiz`, varsa `pg_net` ile `hata-ozeti` fonksiyonunu çağırır ve `istendi` döner. Durdurmak: `select cron.unschedule('orbit-hata-ozeti');` (insan işi). |
| `pg_net` (HTTP isteği)         | ✅ **Göçle açılır (2026-12-05, `20261211000000`) — panelden açılmaz.** Yalnız `orbit-hata-ozeti` ve `orbit-haftalik-sorgu` (A3e, pazartesi 06:07 UTC) kullanır. İsteklerin sonucu: `select status_code, error_msg, created from net._http_response order by created desc limit 5;` (6 saat saklanır). Karar: `DECISION_LOG.md` — "A3c hata özeti"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

> ⚠️ **Birleştirme commit'indeki "Supabase Preview" kontrolü takılı kalabilir (2026-10-07'de ölçüldü).** 2026-09-19 ile 10-07 arasındaki 62 birleştirmenin 56'sında kontrol `success`. Göç taşıyan tek istisna **#425**: kontrol _"Waiting for branch action run to complete"_ durumunda kaldı ve hiç bitmedi. Sonraki birleştirmeler başarılıydı, ama raporları boştu ve neyi uyguladıklarını söylemiyordu. **Kontrol durumu göçün uygulandığının kanıtı değildir.** Kanıt, aşağıdaki salt-okuma sorgusudur. Kurum sahibi SQL Editor'de çalıştırır (ajanın üretim veritabanı erişimi yok); sonuç repodaki göç dosyası sayısıyla karşılaştırılır:
>
> ```sql
> select
>   (select count(*) from supabase_migrations.schema_migrations) as goc_sayisi,
>   (select max(version) from supabase_migrations.schema_migrations) as son_goc;
> ```
>
> 2026-10-07 sonucu: **100 · `20261025000000`**. Repo da 100; `migrationOrderIsMonotonic.test.ts` aynı sayıyı tutuyor. #425'in kilit kodu ayrıca `pg_proc.prosrc` üzerinden canlı görüldü.

> **"Supabase Preview — skipping" her PR'da görünür ve bir arıza değildir.** GitHub entegrasyonu bağlı, ancak Branching ücretli planda. Doğrulama: `list_branches` yalnızca production `main` kaydını döndürüyor, hiç preview branch'i yok; organizasyon planı `free`.
>
> **Kaybımız:** PR'lar migration'ları geçici bir kopya veritabanında denemiyor.
>
> **Yerine koyduğumuz:** CI'daki `Tenant RLS` işi (`.github/workflows/supabase-ci.yml`) her PR'da `supabase start` ile sıfırdan bir veritabanı kuruyor, tüm migration'ları uyguluyor ve pgTAP testlerini çalıştırıyor. Ayrıca `Yıkıcı Migration Kontrolü` değişen migration dosyalarını tarıyor. Aynı korumayı ücretsiz sağlıyorlar.

### 3.5 Vercel

Proje `orbit-v3`, Arda'nın `ardabulent911-3297s-projects` Hobby kapsamında.

| Ayar                                               | Değer                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ortam değişkenleri                                 | Yalnızca `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY`, **üç ortamın üçünde de** (production, preview, development). Altısı da **elle** eklendi (2026-09-19, hesap geçişi) ve hiçbir entegrasyon tarafından yönetilmiyor. Anahtar `sb_publishable_…` biçiminde; bkz. bölüm 4                                                                                                                      |
| Public production adresi                           | `https://orbit-v3-kappa.vercel.app`                                                                                                                                                                                                                                                                                                                                                                 |
| `orbit-v3-ardabulent911-3297s-projects.vercel.app` | Vercel SSO korumalı, auth akışlarında **kullanılmaz**                                                                                                                                                                                                                                                                                                                                               |
| Preview deployment koruması                        | **Etkin** — preview adresleri Vercel SSO gerektiriyor (2026-08-23'te doğrulandı, bkz. bölüm 5)                                                                                                                                                                                                                                                                                                      |
| Preview derlemeleri **demo modunda** çalışır       | `VERCEL_ENV=preview` → `runtime.ts` `isDemoMode = deploymentEnvironment !== "production"`. Preview'da Supabase'e **hiç istek gitmez**; giriş ekranı rol seçtirir, şifre `demo123`, kimlik sahtedir — **Sonradan düzeltme (2026-12-04, A2):** demo girişi artık dört rol kartıyla şifresizdir, `demo123` kaldırıldı. Sonuç: **auth, RLS ve platform paneli preview'da doğrulanamaz** (bkz. bölüm 5). |
| Güvenlik başlıkları                                | `vercel.json` ile repodan yönetilir — CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy. HSTS'i Vercel kendisi ekler.                                                                                                                                                                                                                                               |
| SPA rewrite                                        | `vercel.json` — **bilinen rotalar tek tek yazılı**, catch-all değil (#146). Catch-all her yola `HTTP 200` döndürüyordu, `/olmayan-sayfa` ve `/robots.txt` dahil. Bedeli: rota listesi `App.tsx` ile ikizlenir; iki tarafta da karşılıklı yorum var                                                                                                                                                  |

> Supabase→Vercel env senkronizasyonu **kapalı tutulmalıdır.** Açıkken projeye `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_PASSWORD` dahil 16 sunucu değişkeni basılmıştı. Uygulama bir Vite SPA'dır; bunların hiçbirini okumaz. Değerler istemci bundle'ına sızmamıştı (Vite yalnızca `VITE_` önekli değişkenleri açar), ancak build ortamına erişilebilir durumdaydılar.
>
> Yalnızca `VITE_` önekli değişkenler tarayıcıya ulaşır ve bu nedenle **`VITE_` önekli hiçbir değişkene gizli bir değer konulamaz.**

### 3.5a Vercel — demo sitesi (`orbit-demo`, A2, 2026-12-04)

Herkese açık, veritabanına bağlı olmayan demo sitesi. Karar: `DECISION_LOG.md` — "A2: deneme veritabanı kurulmaz; …".

| Ayar               | Değer                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Proje              | `orbit-demo`, aynı Hobby kapsamı, aynı depo (`ardabulent/orbit_v3`)                                                          |
| Production dalı    | **`demo`** (main değil). `main`'e birleştirme demoyu değiştirmez                                                             |
| Ortam değişkenleri | **Yalnız** `ORBIT_DEMO_SITE=1` (Production). `VITE_SUPABASE_*` **girilmez** — girilirse derleme durur (`resolveDemoBuild`)   |
| Adres              | **https://orbit-demo-ten.vercel.app** (2026-12-04). Herkese açık; tanıtım sitesindeki "Demoyu dene" buraya bağlanır          |
| Önizlemeler        | Bu projede önizleme gerekmez; `demo` dışındaki dallar için "Ignored Build Step" ile kapatılabilir                            |
| Güncelleme         | Kurum sahibi istediğinde `demo` dalı `main`'e getirilir (`git push origin main:demo`); Vercel kendiliğinden yeniden yayınlar |

> ⏳ **Kurulum bekliyor (2026-12-04):** proje panelden açılınca bu satır silinir, adres yazılır.
>
> **Sonradan düzeltme (2026-12-04, aynı gün):** kurulum bitti, ilk yayın `demo` dalından çıktı (`d07adc4`). Panelden okunan durum: depo bağlı; production dalı `demo` (ilk açılışta `main` gelir, elle değiştirildi); `ORBIT_DEMO_SITE` Production + Preview'da, Supabase değişkeni yok; koruma **Standard Protection** — yayın adresi girişsiz açılır, `*-hash` önizleme adresleri Vercel girişi ister (oturumsuz `curl` ile 200 doğrulandı). Denetim: dört rol tek tıkla açıldı; yönetici panelinde beş sekme gezildi, giden 24 isteğin hepsi demo adresinin kendisine (veritabanına ya da dışarıya istek yok); pakette canlı proje adresi yok. Ignored Build Step kurulmadı (isteğe bağlı).

> **Sonradan düzeltme (2026-12-04, akşam):** "Ortam değişkenleri" satırı geçersiz. Demo sitesi artık demo veritabanına bağlı gerçek uygulama (§3.5b); `orbit-demo` projesine `ORBIT_DEMO_SITE=1` yanında `VITE_SUPABASE_URL` = `https://rkvlfqqhmgoygslvtchn.supabase.co` ve `VITE_SUPABASE_ANON_KEY` = demo projesinin publishable anahtarı girilir. Adres demo projesi değilse ya da canlıysa derleme durur (`resolveBuildFlavor`). Supabase→Vercel entegrasyonu **kullanılmaz** (servis anahtarını da basar; §2 notu).

### 3.5b Supabase — demo veritabanı (`rkvlfqqhmgoygslvtchn`, A2, 2026-12-04)

Demo sitesinin arkasındaki ayrı, ücretsiz proje. İçinde yalnız sahte örnek veri var, her gece sıfırlanır (`.github/workflows/demo-sifirla.yml`). Karar: `DECISION_LOG.md` — "A2 düzeltmesi".

| Ayar                     | Değer / kim yapar                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proje                    | `rkvlfqqhmgoygslvtchn`, Frankfurt, ücretsiz plan; kurum sahibi açtı (2026-12-04)                                                                                                                               |
| Herkese açık anahtar     | `sb_publishable_U71QhENu8gP5U4iEu-4OEA_Fz4B1-sh` — gizli değil; demo sitesinin paketinde ve `demo-sifirla.yml`'de açık                                                                                         |
| Tablolar ve fonksiyonlar | Supabase GitHub entegrasyonu, **production dalı `demo`** (canlı `main`'den alır). Kurum sahibi panelden bağlar                                                                                                 |
| Demo işareti             | SQL Editor'da bir kez: `create role orbit_demo_isareti nologin;` — sıfırlama betiği bu rolü görmezse hiçbir şey silmez. Canlıda **açılmaz**                                                                    |
| Edge Function sırrı      | `ALLOWED_ORIGINS` = `https://orbit-demo-ten.vercel.app` (Edge Functions → Secrets). Kurum sahibi girer. 2026-12-05'ten beri yanında `https://orbit-demo.ardaabulent71.workers.dev` (C1b 4. adım, §3.11)        |
| Auth                     | Authentication → Sign In / Providers: **Allow new users to sign up** kapalı (canlıyla aynı; hesapları yalnız tohum açar). Kurum sahibi                                                                         |
| GitHub sırları           | `DEMO_SUPABASE_DB_URL` (Session pooler adresi, şifreli) ve `DEMO_SUPABASE_SECRET_KEY` (`sb_secret_…`). Kurum sahibi `gh secret set` ile girer; değerler ajana gösterilmez                                      |
| Kart hesapları           | İlk kurum (Atlas YKS): 10001000 yönetici, 10001001 öğretmen, 10001011 öğrenci, 10001021 veli; şifre `client/src/auth/demoSiteAccounts.ts`. Operatör şifresi her kurulumda rastgele                             |
| Kilitler (2026-12-05)    | Panel ayarı değil: gece işi tohumdan sonra `scripts/demo/kilitler.sql` koşar (örnek kayıt silinmez, örnek hesap değişmez). Sıfırlamadan önce yüklenen dosyalar silinir. Karar: DECISION_LOG "A2 demo koruması" |

> ⏳ **Kurulum bekliyor (2026-12-04):** yukarıdaki panel adımları ve ilk sıfırlama (Actions → "Demo veritabanını sıfırla" → Run workflow). Bitince bu not "Sonradan düzeltme" ile kapatılır.
>
> **Sonradan düzeltme (2026-12-05):** kurulum bitti. Kurum sahibi panel adımlarını ve iki GitHub sırrını girdi (sırlar web arayüzünden, Settings → Secrets and variables → Actions). `demo` dalı `55f652c`'ye (#560) getirildi; GitHub entegrasyonu 144 göçün ve 11 sunucu fonksiyonunun hepsini demo projesine kurdu (ajan salt okunur `list_migrations` ile saydı). İlk sıfırlama elle başlatıldı (run `47423388042`): dört adım da yeşil; uzak veritabanında tohum ~757 sn sürdü (yerelde ~74 sn). Tarayıcı denetimi: dört kartın dördü girdi; yönetici 14, öğretmen 12, öğrenci 8, veli 9 sekmenin hepsi içerikle açıldı, hiçbirinde hata metni yok; giden isteklerin hepsi demo sitesine ve demo veritabanına, canlıya tek istek yok; konsolda hata yok. `orbit-demo`'da `VITE_SUPABASE_*` yalnız Production'da ("config" türü); `ORBIT_DEMO_SITE`'ın Preview işareti kaldırıldı — Preview'da açık kalırsa adres olmadığı için PR önizlemeleri kırmızı yanar. Telefon genişliği (390/360 px) yayındaki sitede denenemedi (tarayıcı penceresi büyütülmüş, site iframe'e girmiyor); aynı kod yerelde denetlenmişti.

### 3.6 GitHub

| Ayar                      | Değer                                                                                                                                                                                                                                                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Görünürlük                | **Private** (2026-12-02; 2026-08-23'ten beri public'ti)                                                                                                                                                                                                                                  |
| `main` review zorunluluğu | **Uygulanıyor** — 2026-12-02'de gizliye alınınca yeniden ölçüldü: `branches/main` → `protected: true`, klasik koruma uç noktası "Pro'ya geçin" değil "korumasız" diyor (Free planda gizli depoda ruleset uygulanmaz). Kurum sahibi panelden teyit etti (2026-12-02): `main-koruma` etkin |
| `CODEOWNERS`              | `* @ardabulent` — tek sahip                                                                                                                                                                                                                                                              |
| Arda'nın repo izni        | `ADMIN` — ayarları ve ruleset'i değiştirebilir                                                                                                                                                                                                                                           |

**Advanced Security (2026-09-07'de açıldı — Hamza).** Uzun süre beşi de kapalıydı; bölüm 5'teki 🔴 kayıt buydu ve artık kapandı.

| Özellik                           | Durum                                   | Nasıl doğrulandı                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Dependency graph`                | ✅ Açık                                 | `dependency-graph/sbom` okunuyor — 447 kayıt (npm + 6 GitHub Action)                                                                                                                                                                                                                                                                                                                                                                                    |
| `Dependabot alerts`               | ✅ Açık                                 | `dependabot/alerts` → `200` + boş liste (kapalıyken `403` döner)                                                                                                                                                                                                                                                                                                                                                                                        |
| `Dependabot security updates`     | ✅ Açık                                 | Ekran görüntüsü — uç nokta `admin` istiyor, API'den okunamıyor                                                                                                                                                                                                                                                                                                                                                                                          |
| `Grouped security updates`        | ✅ Açık                                 | Ekran görüntüsü — aynı sebeple API'den okunamıyor                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Private vulnerability reporting` | ✅ Açık                                 | `private-vulnerability-reporting` → `{"enabled":true}`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Secret Protection`               | ⛔ Kapandı (2026-12-02)                 | Gizli depoda ücretli (GitHub Secret Protection). **Yerine:** `ci.yml` → "Gizli Anahtar Taraması" (gitleaks v8.30.1, yalnız değişen commit'ler; yanlış alarmlar `.gitleaksignore`). `secret-scanning/alerts` → "Secret scanning is disabled". Eski kayıt: **Devirde kapanmıştı, 2026-09-19'da geri açıldı.** API: `security_and_analysis.secret_scanning = enabled`                                                                                      |
| `Push protection`                 | ⛔ Kapandı (2026-12-02)                 | Aynı sebep. Eski kayıt: **Devirde kapanmıştı, 2026-09-19'da geri açıldı.** API: `secret_scanning_push_protection = enabled`. Gizli anahtar içeren commit **push anında** durur                                                                                                                                                                                                                                                                          |
| `CodeQL` (advanced setup)         | ✅ Koşuyor, **yüklemesiz** (2026-12-02) | Gizli depoda kod taraması yüklemesi ücretli (`code-scanning/alerts` → "not enabled"). `codeql.yml` analizi `upload: never` ile koşar; bulgu varsa iş kırmızı biter, bulgular iş özetine yazılır. Eski kayıt: `codeql.yml` (v1.2-20); son üç koşum `success`. **Sonradan düzeltme (2026-12-04):** her PR'da (yalnız belge değiştirenler hariç) + pazartesi haftalık + elle; `push: main` kalktı — Actions dakikasının yarısı buraydı (`ALTYAPI.md` §4-b) |
| `Copilot Autofix`                 | ✅ Açık                                 | Ekran görüntüsü — CodeQL uyarılarına düzeltme **önerir**, PR açmaz                                                                                                                                                                                                                                                                                                                                                                                      |
| `Automatic dependency submission` | ⬜ Kapalı                               | **Kasıtlı.** Derleme anında çözülen ekosistemler (Gradle/Maven) için; bizde `pnpm-lock.yaml` var ve graph onu zaten okuyor                                                                                                                                                                                                                                                                                                                              |
| `AI findings` (Preview)           | ⬜ Kapalı                               | **Zaten çalışamaz** — CodeQL'in _default_ kurulumunu şart koşuyor, bizde _advanced_ var                                                                                                                                                                                                                                                                                                                                                                 |
| `Dependabot malware alerts`       | ✅ Açık                                 | **Hamza açtı (2026-09-07).** API'den okunamıyor — `security_and_analysis` alanı `admin` istiyor ve boş dönüyor; doğrulama Hamza'nın eyleminde                                                                                                                                                                                                                                                                                                           |

**Actions sırları ve zamanlanmış görevler (2026-10-07).** Depo bugüne kadar hiç sır kullanmıyordu (CI yer tutucu değerlerle derliyor). İlk sır gece yedeği için eklendi.

| Ayar                           | Değer                                                                                                                | Nasıl doğrulandı                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_DB_URL` sırrı        | **Session pooler** adresi (`postgres.<proje-kodu>@aws-0-eu-central-1.pooler.supabase.com:5432`). Kurum sahibi girdi. | `gh secret list`. Değer ajana hiç gösterilmedi; biçimi `gece-yedegi.yml`'in "Bağlantı adresi doğru biçimde mi" adımı **şifreyi yazmadan** denetliyor (#446). **2026-10-12:** ikinci kullanıcısı `saglik-kontrolu.yml` (yarım saatte bir, salt okunur işlemle boyut ve hata sayısı okur; **2026-12-02:** dosya deposu boyutu ve sahipsiz ödev dosyası sayısı da). |
| `HEALTHCHECKS_YEDEK_URL` sırrı | Healthchecks.io sinyal adresi (A3b, 2026-12-05; §3.8). Kurum sahibi girer. Yoksa yedek alınır, alarm çalışmaz        | `gh secret list`. Değer ajana gösterilmez                                                                                                                                                                                                                                                                                                                        |
| `Gece Yedeği` görevi           | Her gece 03:17 (TR) + elle tetiklenebilir. Şifreli ek, 90 gün. Ayrıntı `ops/yedek/README.md`                         | İlk başarılı koşu `37675839709` (2026-10-07): 81 KB; ek indirilip `gpg --list-packets` ile alıcının kurum sahibinin şifreleme alt anahtarı (`305D8E2CB73DC5DC`) olduğu görüldü, düz metin yok.                                                                                                                                                                   |
| Yedek açık anahtarı            | `ops/yedek/yedek-acik-anahtar.asc`, parmak izi `DDFBC73D9FD813DF768415AD861D7B71C62AC28E`                            | Kurum sahibi `anahtar-uret.sh` ile kendi bilgisayarında üretti. **Gizli anahtar kurum sahibinin masaüstünde** — bilinçli MVP kararı (`DECISION_LOG`), ajanlar dokunmaz (`AGENTS.md` kısıt 4).                                                                                                                                                                    |

> ⚠️ **İlk kurulumda üç tuzak yaşandı, üçü de artık görevin kendisinde yakalanıyor:** (1) "Direct connection" adresi IPv6'dır ve GitHub koşucuları IPv6'ya çıkamaz → `Network is unreachable`. (2) Supabase örneğindeki `[YOUR-PASSWORD]` yazısının köşeli parantezleri şifreye dahil edildi → `password authentication failed`. (3) Python'ın `urlsplit`'i köşeli parantezi IPv6 sanıp çöküyor; kontrol onu ayrıştırmadan önce yakalıyor.

> ⚠️ **Sayfadaki butonlar durumu değil, tıklayınca olacak eylemi yazar.** `Disable` yazan satır **açık** demektir. Bu okuma hatası bir kez yapıldı; tabloyu güncelleyen kişi butona değil bu sütuna baksın.

---

### 3.7 Dağıtım mimarisi — bugünkü ve hedef

⚠️ **İkisi karıştırılmamalı.** `vps.docx` ve onun etrafındaki tartışma **hedef** mimariyi anlatıyor; aşağıdaki ilk sütun **bugün çalışan** sistemdir.

|                                          | **Bugünkü (çalışıyor)**                        | **Hedef (karara bağlı)**                   |
| ---------------------------------------- | ---------------------------------------------- | ------------------------------------------ |
| Frontend                                 | **Vercel** — statik Vite SPA                   | **Hetzner** + Docker + Caddy — yine statik |
| Veritabanı, Auth, RLS, Realtime, Storage | **Supabase Cloud** (Frankfurt, `eu-central-1`) | **Değişmiyor** — Supabase Cloud            |
| Edge Function                            | Supabase (Deno)                                | Değişmiyor                                 |
| Arka plan işçisi                         | **Yok**                                        | Hetzner — bildirim/hatırlatma geldiğinde   |

**Backend sunucumuz yok ve Hetzner'a geçmek bir backend doğurmaz.** Repoda `server/` klasörü, `start` script'i ve hiçbir sunucu çatısı (Express/Fastify/Nest/Koa) yoktur — ölçüldü. Hetzner'ın işi Vercel'in bugün yaptığı işin aynısıdır: statik dosya sunmak.

Backend'i doğuracak olan barındırma değil, **kimse ekranın başında değilken çalışması gereken iş** — yani bildirim ve hatırlatma. Bkz. `ROADMAP.md` §4.7, kontrol noktası **v1.5-01**.

Taşınma kararı ve tetikleyicisi için: `DECISION_LOG.md` — "Sistem taşınabilir kurulur; sağlayıcı bir tercih, bağımlılık değildir".

#### "Kendi sunucumuza geçelim" iki farklı şeydir

⚠️ **Bu ayrım karıştırılırsa karar da yanlış verilir.** İkisinin kod maliyeti arasında dağlar kadar fark var ve fark ölçüldü (2026-09-10).

|                       | Frontend | Veritabanı + Auth                                | **Kod değişikliği** |
| --------------------- | -------- | ------------------------------------------------ | ------------------- |
| **A · Bugün**         | Vercel   | Supabase Cloud                                   | —                   |
| **B · Hedef**         | Hetzner  | Supabase Cloud                                   | **Yok**             |
| **C · Her şey bizde** | Hetzner  | **Hetzner'da self-hosted Supabase** (Docker)     | **Yok**             |
| **D · Supabase'siz**  | Hetzner  | Hetzner'da **düz Postgres + kendi backend'imiz** | **Çok büyük**       |

**C kodu değiştirmiyor.** Supabase açık kaynaktır ve Docker ile kendi sunucumuzda ayağa kalkar: Postgres, GoTrue (Auth), PostgREST, Realtime, Storage, Kong. Uygulamanın gördüğü arayüz **birebir aynıdır**; değişen tek şey `client/src/lib/supabaseClient.ts`'teki adrestir. Zaten CI'da her PR'da bu yığın `supabase start` ile Docker'da ayağa kalkıyor ve pgTAP testleri orada koşuyor — yani self-hosted Supabase'i günde defalarca çalıştırıyoruz.

C'nin bedeli **kod değil sorumluluktur**: yedekleme ve **test edilmiş** geri yükleme, PITR, Postgres/GoTrue/PostgREST yamaları, bağlantı havuzu, izleme ve nöbet. Bkz. `DECISION_LOG` — "Sistem taşınabilir kurulur", "Bedeli — açıkça kabul ediliyor" paragrafı.

**D bir taşınma değil, backend yazma projesidir.** Ölçülen yüzey:

| Supabase parçası   | Bizdeki kullanım (2026-09-10)                                                         | D'de karşılığı                                                                     |
| ------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **PostgREST**      | **46 tablo sorgusu + 9 RPC = 55 çağrı yeri** (test dışı)                              | 55 çağrı yerinin tamamı yeniden yazılır **ve** onları karşılayacak bir API yazılır |
| **GoTrue (Auth)**  | 16 çağrı / 7 metot · **21 migration** `auth` şemasına dokunuyor · 3 admin API çağrısı | Kimlik doğrulama sistemi sıfırdan yazılır                                          |
| **Realtime**       | 1 kanal                                                                               | Kendi WebSocket sunucumuz                                                          |
| **Edge Functions** | 5 fonksiyon, 5 çağrı yeri                                                             | Kendi API sunucumuza taşınır                                                       |
| **Storage**        | **0** — yalnız ölü `documents.ts` (#148)                                              | Kayıp yok                                                                          |

> **Sonradan düzeltme (2026-12-02, 4.19):** Storage artık kullanılıyor: `homework-files` deposu (gizli, dosya başına 10 MB, PDF/JPG/PNG/DOCX) ödev eklerini tutuyor. İstemci `storage-js` yerine standart HTTP uç noktalarını (`client/src/lib/fileStorage.ts`) kullanıyor; S3 uyumlu her depoya taşınabilir. Yetki `storage.objects` üzerindeki üç kuralda (göç `20261202000000`). Kurum silinince dosyaları `delete-organization` Storage API ile siler; `saglik-kontrolu.yml` depo boyutunu (alarm 700 MB, ücretsiz plan 1 GB) ve sahipsiz dosya sayısını (uyarı) raporlar.

> **Sonradan düzeltme (2026-12-03, 4.21 B):** ikinci depo `mistake-photos`: gizli, yalnız JPG, dosya başına 512 KB; yanlış defteri fotoğrafları. Fotoğraf tarayıcıda ~300 KB'a küçültülür, öğrenci başına en çok 200. Yetki `storage.objects` üzerindeki üç kuralda (göç `20261208000000`). `delete-organization` kurum klasörünü iki depoda da siler. `saglik-kontrolu.yml` sahipsiz dosyayı iki depo için toplar; depo boyutu ölçümü zaten bütün depoları kapsıyor.

`auth.users` şemanın içine gömülüdür: `students.auth_user_id` ve `guardians.auth_user_id` ona yabancı anahtarla bağlıdır ve öğrenci/veli RLS zincirinin tamamı bu bağa dayanır. **Kimlik sistemini değiştirmek şemanın yarısını ilgilendirir.**

> **Sonuç:** "her şey bizde olsun" isteğinin karşılığı **C**'dir, D değil. D'nin maliyeti ise zamanla **büyür** — çağrı yeri sayısı her CRUD dilimiyle artar (v1.4 on dört dilim getiriyor) ve kesinti bütçesi kurum sayısı arttıkça daralır. C'nin maliyeti ise sabittir: bugün de üç yıl sonra da sıfır kod değişikliği, yalnız kesinti penceresi daralır.
>
> Yani beklemek bizi D'ye mahkûm etmiyor; **C her zaman açık kalıyor.**

#### Taşınma günü kırılacaklar

Bu liste bir plan değil, **bugün ölçülmüş bağımlılıklardır**. Taşınma gündeme geldiğinde tek tek karşılanmalıdır; unutulan her satır sessizce değil, **görünür biçimde** kırar — ama yanlış yerde aranır.

| Ne                                    | Bugünkü değer                                                                                                                    | Taşınırsa                                                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `ALLOWED_ORIGINS` secret              | `https://orbit-v3-kappa.vercel.app` (tek origin); 2026-12-05'ten beri yanında `https://orbit-v3.ardaabulent71.workers.dev` (C1b) | Güncellenmezse **üye ekleme, kurum kurma ve şifre sıfırlama Edge Function'ları CORS'ta durur**                                 |
| `isAllowedOrigin` (`_shared/http.ts`) | Tam eşleşmeli `Set` — **joker yok**                                                                                              | Kurum başına alt alan adı seçilirse desen desteği gerekir. ⛔ Naif `endsWith` kontrolü `kotu-orbit.com.tr` adresini kabul eder |
| Supabase Auth **Site URL**            | `https://orbit-v3.ardaabulent71.workers.dev` (2026-12-05'ten beri; önceden Vercel)                                               | Güncellenmezse **şifre sıfırlama ve davet e-postalarındaki bağlantılar eski adrese gider**                                     |
| Auth redirect allowlist               | `*.vercel.app` desenleri                                                                                                         | Yeniden yazılmalı                                                                                                              |
| Güvenlik başlıkları                   | `vercel.json` — CSP + 4 başlık                                                                                                   | **Caddy yapılandırmasına taşınmalı**; HSTS'i bugün Vercel ekliyor, o da elle gelir                                             |
| SPA rewrite                           | `vercel.json` — **yalnız dört yol** (`sifre-sifirla`, `sifre-belirle`, `platform`, `404`), catch-all **değil** (#146)            | Caddy'de birebir aynısı gerekir. ⛔ Alışıldık genel `try_files` yazmak #146'yı geri getirir: her yola `HTTP 200`               |
| Otomatik yayın                        | `main`'e push → Vercel                                                                                                           | GitHub Actions + SSH ile kendimiz                                                                                              |
| PR başına preview                     | Vercel otomatik                                                                                                                  | Kendimiz kurmalıyız — bkz. bölüm 5, preview açığı                                                                              |
| Migration'ların uygulanması           | GitHub → Supabase entegrasyonu                                                                                                   | Supabase Cloud'da kalırsa **değişmez**                                                                                         |

> **Veri yerleşimi bununla çözülmez.** Hetzner'in veri merkezleri Almanya, Finlandiya, ABD ve Singapur'dadır; **Türkiye yoktur.** Frankfurt'tan Falkenstein'a geçmek KVKK açısından yatay bir harekettir. Bkz. bölüm 5, "Kişisel veri Frankfurt'ta".
>
> Yine de bir şey değişir ve bu KVKK envanterini (v1.5-02) ilgilendirir: bugün veriye erişimi olan zincirde **Supabase Inc. (ABD şirketi)** vardır. Self-host edilirse zincirde yalnız donanımı sağlayan Hetzner (Alman şirketi) kalır ve onun veriye erişimi yoktur. Konum değişmez, **veri işleyen zinciri kısalır**.

### 3.8 Dışarıdan izleme — UptimeRobot (A3a), Healthchecks.io (A3b) ve hata özeti (A3c), 2026-12-05

Karar: `DECISION_LOG.md` — "A3 izleme". GitHub'ın zamanlanmış işleri sözünü tutmadığı için (`ALTYAPI.md` §2b) "site açık mı" sorusunu dışarıdaki bir servis sorar. **Hesap ve izleyicileri kurum sahibi kurar** (`AGENTS.md` kısıt 4); ajan yalnız tarif eder.

| Öğe                          | Değer                                                                                                          | Durum                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Hesap                        | UptimeRobot ücretsiz plan (50 izleyici, 5 dakikalık aralık; ticari kullanıma açık)                             | ✅ kuruldu, panelden doğrulandı (2026-12-05)                          |
| İzleyici 1 — site            | HTTP(s), `https://orbit-v3-kappa.vercel.app/`, 5 dk                                                            | ✅ Up                                                                 |
| İzleyici 2 — veritabanı      | HTTP(s), `https://vlduktyygzfjpjdzuhxy.supabase.co/functions/v1/saglik`, 5 dk; 200 dışı her yanıt kesinti      | ✅ Up; canlıda `{"ok":true}` (ilk ölçüm ortalama 1,16 s)              |
| İzleyici 3 — demo            | HTTP(s), `https://orbit-demo-ten.vercel.app/`, 5 dk                                                            | ✅ Up                                                                 |
| İzleyici 4 — Cloudflare      | HTTP(s), `https://orbit-v3.ardaabulent71.workers.dev/`, 5 dk, aynı e-posta uyarısı (C1b 3. adım, 2026-12-05)   | ✅ Up                                                                 |
| İzleyici 5 — Cloudflare demo | HTTP(s), `https://orbit-demo.ardaabulent71.workers.dev/`, 5 dk, aynı e-posta uyarısı (C1b 4. adım, 2026-12-05) | ✅ Up                                                                 |
| Uyarı alıcısı                | Yalnız kurum sahibinin e-postası; olaylar "Down" ve "Up"                                                       | ✅ hesabın e-postası, UptimeRobot raporları ulaşıyor (son 2026-12-02) |
| Durum sayfası                | **Yok** (kurum sahibi kararı)                                                                                  | —                                                                     |

- **Ne yapar, ne yapmaz:** yalnız bu adresleri açar; hiçbir şey yazmaz, hiçbir veriyi okumaz. Sağlık adresi veri döndürmez.
- **Yurt dışına aktarım:** UptimeRobot'a kişisel veri gitmez; yalnız herkese açık adreslerimiz ve kurum sahibinin uyarı e-postası.
- **Taşınabilirlik (kısıt 6):** izleme düz HTTP isteği; servis değişirse ya da Hetzner'e geçilirse yalnız adresler yeniden girilir.
- Aynı hesapta ORBIT dışı, duraklatılmış bir izleyici daha var (`pt-vault.onrender.com`); kurum sahibinin başka işi, dokunulmaz.
- GitHub "Sağlık Kontrolü" görevi 2026-12-05'te günde bire indi (06:07 TR); bekçinin göremediği sınırları ölçer (veritabanı ve depo boyutu, sahipsiz dosya).
- **Yayındaki sürüm (2026-12-05, C1b):** aynı görev Cloudflare canlı ve demo sitesinin `/surum.json` dosyasını okur, `main`'in son commit'iyle karşılaştırır. Farklıysa ve son commit 30 dakikadan eskiyse kırmızı yanar (GitHub e-postası): derleme kırılmış, site eski sürümde kalmış demektir; UptimeRobot bunu göremez. Dosyayı her derleme üretir (`hostingConfig.ts` `renderVersionFile`). Vercel'e bakılmaz (demo projesi `main`'i yayına almıyor, 6. adımda kapanacak). Yerel deneme 2026-12-05: yeni commit uyarı verdi (çıkış 0), eski commit alarm verdi (çıkış 1).

**Healthchecks.io — "dün yedek alınmadı" alarmı (A3b).** Gece yedeği bitince sinyal gönderir (başarıda adresin kendisi, hatada `/fail`). Sinyal hiç gelmezse e-posta.

| Öğe           | Değer                                                                        | Durum                                                                             |
| ------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Hesap         | Healthchecks.io ücretsiz "Hobbyist" (20 iş)                                  | ✅ açıldı (2026-12-05)                                                            |
| İş            | Ad "ORBIT gece yedeği"; **Period 1 gün, Grace 12 saat**                      | ✅ ekran görüntüsünden doğrulandı                                                 |
| Uyarı alıcısı | Yalnız kurum sahibinin e-postası (hesabın e-postası)                         | ✅                                                                                |
| GitHub sırrı  | `HEALTHCHECKS_YEDEK_URL` = işin sinyal adresi (`https://hc-ping.com/<uuid>`) | ✅ 2026-12-05 09:42 UTC eklendi; elle koşuda "Yedek alarmına bildirildi: success" |

- **Neden 12 saat tolerans:** GitHub zamanlanmış işi 03:17'de değil, saatlerce kayarak koşuyor. 2026-11-27 – 12-05 arasındaki sekiz koşunun aralarındaki boşluk 23,2 – 31,7 saat (`gh run list --workflow gece-yedegi.yml`). 24 + 2 saat her hafta boş alarm verirdi; 24 + 12 = 36 saatte bir yedek gelmezse alarm.
- **Sır yoksa:** yedek yine alınır, koşu sarı uyarı yazar. Adres `https://hc-ping.com/` ile başlamıyorsa sinyal gönderilmez.
- **Yurt dışına aktarım:** sinyal boş bir istektir; veri, yedek ya da kişisel bilgi taşımaz.
- **Taşınabilirlik:** Healthchecks.io açık kaynak; Hetzner'e kendi kopyası kurulabilir, yalnız sır değişir.

**Saatlik hata özeti (A3c).** Veritabanı saatte bir yeni ekran hatası var mı diye bakar; varsa `hata-ozeti` fonksiyonu kurum sahibine gruplu, seviyeli bir e-posta atar. Kararlar: `DECISION_LOG.md` — "A3c hata özeti". **Dört değer kurum sahibinin işi**; ikisi aynı parola:

| Öğe           | Nerede                                                                                                                                        | Değer                                                                                       | Durum               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------- |
| Parola        | Supabase → Edge Functions → Secrets: `HATA_OZETI_PAROLASI`                                                                                    | En az 32 karakterlik rastgele dizi (ör. şifre yöneticisinin ürettiği, yalnız harf ve rakam) | ⏳ A3c-1 birleşince |
| Alıcı         | Supabase → Edge Functions → Secrets: `HATA_OZETI_ALICI`                                                                                       | Kurum sahibinin e-postası                                                                   | ⏳                  |
| Parolanın eşi | Supabase → SQL Editor: `select vault.create_secret('<aynı parola>', 'hata_ozeti_parolasi');`                                                  | Yukarıdakiyle birebir aynı                                                                  | ⏳                  |
| Adres         | Supabase → SQL Editor: `select vault.create_secret('https://vlduktyygzfjpjdzuhxy.supabase.co/functions/v1/hata-ozeti', 'hata_ozeti_adresi');` | Fonksiyonun adresi (sır değil, ama zamanlayıcı kasadan okur)                                | ⏳                  |

- **Kurulum doğrulaması (salt okuma):** `select status, return_message, start_time from cron.job_run_details where command like '%error_digest%' order by start_time desc limit 5;` — `bos` (yeni hata yok), `ayarsiz` (kasada değer eksik), `istendi` (fonksiyon çağrıldı). `istendi` sonrası fonksiyonun yanıtı: `select status_code from net._http_response order by created desc limit 1;` — 200 gönderildi, 204 özet boş, 401 parolalar farklı, 503 alıcı/SMTP eksik.
- **Durdurmak:** `select cron.unschedule('orbit-hata-ozeti');` (insan işi). Parolayı değiştirmek: Vault'ta `vault.update_secret` ve fonksiyon sırrı birlikte.
- **Demo veritabanında kasa boş kalır:** iş her saat `bos`/`ayarsiz` döner, e-posta gitmez.
- **Haftalık yavaş sorgu özeti (A3e, 2026-12-05):** `orbit-haftalik-sorgu` her pazartesi 06:07 UTC (09:07 TR) aynı fonksiyonu `{"rapor":"haftalik-sorgu"}` gövdesiyle çağırır. **Yeni sır ya da ayar yok:** yukarıdaki parola, alıcı ve kasa kayıtları kullanılır. Doğrulama (salt okuma): `select status, return_message, start_time from cron.job_run_details where command like '%weekly_query%' order by start_time desc limit 3;` — `istendi` ya da `ayarsiz`. Durdurmak: `select cron.unschedule('orbit-haftalik-sorgu');`. Supabase'in `pg_stat_statements` sayaçları **sıfırlanmaz** (panelin "Query Performance" ekranı da onları okur); haftalık fark `query_stats_snapshot` fotoğrafından hesaplanır.
- **Yurt dışına aktarım yok:** e-posta mevcut Gmail SMTP'den gider; içinde kişi kimliği yok, yalnız sayı, kurum adı, sayfa yolu, sürüm.

### 3.9 Robot doğrulaması — Cloudflare Turnstile (A4a, 2026-12-05)

"Şifremi unuttum" ve Ayarlar'daki "Doğrulama kodu gönder" robot doğrulamasından geçer. Kutu görünmezdir; Cloudflare kişiden emin olmazsa formda tek bir onay kutusu çıkar. Karar: `DECISION_LOG.md` — "A4 robot doğrulaması". Giriş ve şifre değiştirme A4b'de (Supabase Auth'un kendi ayarıyla).

İki anahtar var: **site anahtarı** herkese açıktır ve derlemeye girer; **gizli anahtar** yalnız Edge Function sırrıdır. İkisi de kurum sahibinin işidir.

**Sıra önemlidir.** Gizli anahtar önce girilirse, site anahtarı olmayan yayındaki sürüm jeton göndermez ve her "Şifremi unuttum" isteği 403 alır (bilinçli: belirsiz durumda kilitli tarafta kalınır).

| Adım | Nerede                                                 | Ne                                                                                                                                                                                                                                                                                                                                                       |
| ---- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Cloudflare → Turnstile → Add widget                    | Ad: `ORBIT`. Hostname: `orbit-v3-kappa.vercel.app` (C1b ve C1'de yeni adresler eklenir). Widget Mode: **Managed**. Ön ayar (pre-clearance): kapalı                                                                                                                                                                                                       |
| 2    | Vercel → `orbit-v3` → Settings → Environment Variables | `VITE_TURNSTILE_SITE_KEY` = site anahtarı, yalnız **Production**. Değer derlemeye gömüldüğü için ardından **Redeploy** gerekir                                                                                                                                                                                                                           |
| 3    | Canlı site → "Şifremi unuttum"                         | Sayfa açılır, istek her zamanki gibi gider (gizli anahtar henüz yok, sunucu jetonu yok sayar). Tarayıcı konsolunda `[humanCheck]` uyarısı olmamalı                                                                                                                                                                                                       |
| 4    | Supabase → Edge Functions → Secrets                    | `TURNSTILE_SECRET_KEY` = gizli anahtar                                                                                                                                                                                                                                                                                                                   |
| 5    | Doğrulama                                              | Jetonsuz istek reddedilmeli: `curl -s -w ' %{http_code}' -X POST https://vlduktyygzfjpjdzuhxy.supabase.co/functions/v1/request-password-reset -H 'Content-Type: application/json' -H 'apikey: <yayımlanabilir anahtar>' -d '{"identifier":"00000000"}'` → `{"error":"human_check_failed"} 403`. Ardından canlı sitede "Şifremi unuttum" normal çalışmalı |

- **Geri almak:** Supabase'te `TURNSTILE_SECRET_KEY` silinir; fonksiyonlar doğrulamasız eski hâline döner. Site anahtarı kalsa da zararı yok (jeton gönderilir, yok sayılır).
- **Demo sitesi (`orbit-demo`) ve demo veritabanı:** iki anahtar da **girilmez**; doğrulama orada kapalıdır.
- **Yerel deneme:** Cloudflare'in yayımladığı test anahtarları (her zaman geçen / her zaman kalan; değerleri `.env.example`'da). Gerçek anahtar yerelde kullanılmaz.
- **Güvenlik başlıkları:** `vercel.json` CSP'sine `script-src` ve `frame-src` için `https://challenges.cloudflare.com` eklendi (canlı ve demo). C1b'de `_headers` dosyasına taşınır.
- **Yurt dışına aktarım:** kutu açıldığında ziyaretçinin IP adresi ve tarayıcı bilgisi Cloudflare'e (ABD şirketi) gider. Pilot öncesi aydınlatma metnine yazılır (C3).
- **Sonradan ek (2026-12-05, C1b 3. adım):** `ORBIT` kutusuna ikinci adres eklendi: `orbit-v3.ardaabulent71.workers.dev`. Doğrulama: yeni adreste kutu kendiliğinden jeton üretiyor; eklenmeden önce Cloudflare 110200 (adres izinli değil) veriyordu.
- **Kurulum durumu (2026-12-05):** kurum sahibi beş adımı sırasıyla yaptı. Cloudflare'de `ORBIT` kutusu (yalnız `orbit-v3-kappa.vercel.app`); Vercel'de site anahtarı (Production) ve yeniden yayın: canlı paketin `useHumanCheck` parçasında site anahtarı ve Cloudflare adresi görüldü; Supabase canlıda `TURNSTILE_SECRET_KEY`. Doğrulama: jetonsuz istek 15:01 UTC'de 403 `human_check_failed`, kurum sahibinin gerçek sayfadan isteği 15:02 UTC'de 200 ve sıfırlama e-postası geldi (Supabase fonksiyon kayıtları).

> **Sonradan düzeltme (2026-12-05):** 5. adımdaki `"identifier":"00000000"` örneği, gizli anahtar yanlış girilmişse doğrulamayı geçer ve canlıda kaynak sayacına bir satır yazar. Yazmayan sürüm: `-d '{"identifier":"abc"}'` (ayrıca `-H 'Authorization: Bearer <yayımlanabilir anahtar>'`). Biçimi geçersiz kimlik doğrulamadan **sonra**, hiçbir yazma yapılmadan 400 `invalid_input` ile döner; anahtar etkinse cevap 403 `human_check_failed`, değilse 400'dür. Kurulum bu sürümle doğrulandı.

### 3.10 Robot doğrulaması — giriş ve şifre değiştirme (A4b, 2026-12-05)

Giriş ekranı ve Ayarlar → Güvenlik → "Şifremi değiştir" (mevcut şifre bir girişle doğrulanır) aynı Turnstile kutusunu kullanır. Burada kararı **Supabase Auth** verir: kendi fonksiyonumuz yok. Aynı Cloudflare kutusu, aynı gizli anahtar.

**Sıra önemlidir.** Ayar, A4b'nin istemcisi canlıya çıkmadan açılırsa yayındaki sürüm jeton göndermez ve **kimse giriş yapamaz** (400 `captcha_failed`).

| Adım | Nerede                                                       | Ne                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | GitHub                                                       | A4b PR'ı birleşir; Vercel yayını **Ready** olur (site anahtarı §3.9'dan zaten tanımlı, ayrıca yeniden yayın gerekmez)                                                                                                                                                                                                                                                                                                           |
| 2    | Canlı site → giriş                                           | Gizli pencerede giriş normal çalışmalı. Ayar henüz kapalıyken Supabase jetonu yok sayar                                                                                                                                                                                                                                                                                                                                         |
| 3    | Supabase (canlı) → Authentication → Bot and Abuse Protection | **Enable CAPTCHA protection**: açık (panel adresi `/dashboard/project/<proje>/auth/protection`). Provider: **Cloudflare Turnstile**. Secret: §3.9'daki gizli anahtar. Kaydet                                                                                                                                                                                                                                                    |
| 4    | Doğrulama                                                    | Jetonsuz giriş reddedilmeli: `curl -s -w ' %{http_code}' -X POST 'https://vlduktyygzfjpjdzuhxy.supabase.co/auth/v1/token?grant_type=password' -H 'apikey: <yayımlanabilir anahtar>' -H 'Content-Type: application/json' -d '{"email":"yok@orbit.invalid","password":"x"}'` → `captcha_failed` ve 400. Ayar kapalıysa aynı istek `invalid_credentials` döner; olmayan hesapla yazma olmaz. Ardından gizli pencerede gerçek giriş |

- **Etkilenmeyenler** (Supabase Auth kaynağı `internal/api/api.go` ve `middleware.go`, 2026-12-05'te okundu; yerelde ölçüldü): açık oturumların yenilenmesi (`refresh_token` muaf; yerelde jetonsuz 200), hesap değiştirme (`switch-account` `/verify` kullanır, o uç noktada doğrulama yok), servis anahtarıyla yapılan yönetici çağrıları (`generateLink`, hesap açma; yönetici rolü muaf), demo sitesi (ayrı veritabanı, ayar orada açılmaz). Ayar `/signup`, `/recover`, `/otp`, `/magiclink` uç noktalarını da kapsar; istemci bunları kullanmıyor.
- **Kurulum durumu (2026-12-05):** #576 yayına çıktıktan sonra (canlı paket `index-CVMVvIQO.js`, `captcha_failed` eşlemesi ve site anahtarı görüldü) kurum sahibi ayarı açtı. Doğrulama (Supabase kayıtları): olmayan hesapla jetonsuz giriş 15:34:54 UTC'de 400 `captcha_failed`; kurum sahibinin gizli penceredeki gerçek girişi 15:35:31 UTC'de 200. Panel yolu menüde bulunamadı; doğrudan adres çalıştı: `https://supabase.com/dashboard/project/vlduktyygzfjpjdzuhxy/auth/protection`.
- **Bedeli:** Cloudflare kutusu yüklenemezse (Cloudflare kesintisi, betiği engelleyen ağ ya da eklenti) giriş yapılamaz; ekranda "Robot doğrulaması yüklenemedi" ya da Supabase'in 500'ü üzerine "Şu an giriş yapılamıyor" yazar. Açık oturumlar sürer.
- **Geri almak:** aynı paneldeki captcha ayarı kapatılır; giriş hemen jetonsuz çalışır. İstemci jeton göndermeye devam eder, yok sayılır.
- **Yerel deneme:** `supabase/config.toml`'da `[auth.captcha]` geçici olarak `enabled = true`, `provider = "turnstile"`, `secret` = Cloudflare'in test gizli anahtarı; `supabase stop && supabase start`. Bitince geri alınır, commit'lenmez.

### 3.11 Cloudflare Workers — canlı site (C1b, 2026-12-05)

Geçiş süresince Vercel'in yanında ikinci barındırma. Kimse bu adrese yönlendirilmez; Site URL, e-posta bağlantıları ve sağlık kontrolü hâlâ Vercel'dedir (geçiş planı: `DECISION_LOG.md` — "C1b: Cloudflare Workers").

| Ayar                                                                                               | Değer                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker                                                                                             | **`orbit-v3`** (`wrangler.json`'daki `name` ile aynı olmalı; test zorlar)                                                                                                                                        |
| Depo                                                                                               | `ardabulent/orbit_v3`, üretim dalı `main`; GitHub izni yalnız bu depoya                                                                                                                                          |
| Build command                                                                                      | `pnpm run build`                                                                                                                                                                                                 |
| Deploy command                                                                                     | `npx wrangler deploy`                                                                                                                                                                                            |
| Root directory                                                                                     | `/`                                                                                                                                                                                                              |
| **Build** variables (Settings → Builds → Variables and secrets; üstteki "Runtime variables" DEĞİL) | `VITE_SUPABASE_URL` = canlı proje adresi · `VITE_SUPABASE_ANON_KEY` = yayımlanabilir anahtar (herkese açık, düz metin) · `VITE_TURNSTILE_SITE_KEY` = §3.9'daki site anahtarı · `ORBIT_YAYIN` = `production`      |
| Önizlemeler                                                                                        | Kapalı: `wrangler.json` `preview_urls: false` **ve** Settings → Builds → **Previews Base** → "Builds for Preview branches" kapalı (açıkken her PR dalı değişkensiz derlenip PR'da kırmızı yanıyordu, 2026-12-05) |

- **Değişkenler girilmeden derleme durur ve durmalıdır:** ilk derleme (2026-12-05) `vite.config.ts`'in "VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlı olmalıdır" kapısında kırıldı; hiçbir şey yayınlanmadı.
- **`ORBIT_YAYIN` neden var:** Cloudflare'in derleme değişkenlerine güvenilmiyor (belgeleri tutarsız); bu değişken derlemeye "yayın derlemesi" der, CSP kapısını açar ve sürüm damgasını git'ten okutur.
- **Kurulum kaydı (2026-12-05):** derleme değişkenleri önce yanlışlıkla Runtime bölümüne girildi; Builds'e taşındı, Runtime'dakiler silindi. Bu iki panel işlemini ajan yaptı: kurum sahibinin bu iki işe özel, tek seferlik istisnasıyla (`AGENTS.md` kısıt 2 geçerli kalır).
- **Geri almak:** Worker silinir (Settings → Danger zone). Vercel'e dokunulmaz.

**3. adım — yeni adres izin listelerine eklendi (2026-12-05).** Eski adresler aynen duruyor; hiçbir şey çıkarılmadı. Site URL hâlâ Vercel.

| Nerede                                                                | Eklenen                                                                                                         | Doğrulama                                                                                                                                                                                                                |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cloudflare → Turnstile → `ORBIT` → Hostnames                          | `orbit-v3.ardaabulent71.workers.dev` (yanında `orbit-v3-kappa.vercel.app`)                                      | Yeni adreste kutu jeton üretiyor, 110200 yok                                                                                                                                                                             |
| Supabase (canlı) → Authentication → URL Configuration → Redirect URLs | `https://orbit-v3.ardaabulent71.workers.dev/**` (toplam 5: Vercel, iki yerel adres, Vercel önizleme deseni, bu) | Panelden okundu                                                                                                                                                                                                          |
| Supabase (canlı) → Edge Functions → Secrets → `ALLOWED_ORIGINS`       | `https://orbit-v3-kappa.vercel.app,https://orbit-v3.ardaabulent71.workers.dev`                                  | Panelin özeti beklenen değerle aynı (yazmadan önce eski özet belgedeki tek-adres değeriyle tuttu). Yazmayan ön kontrol isteği (`OPTIONS bootstrap-organization`): Vercel kaynağı 204, yeni adres 204, yabancı kaynak 403 |
| UptimeRobot                                                           | İzleyici 4 (§3.8)                                                                                               | İlk ölçüm Up, 207 ms                                                                                                                                                                                                     |

- **Geri almak:** her satır tek ayar; eklenen adres silinir. `ALLOWED_ORIGINS` yalnız Vercel adresine döndürülür.

**4. adım — demo Worker `orbit-demo` (2026-12-05).** Aynı depodan ikinci Worker; demo veritabanına bağlı, örnek verili demo sitesinin Cloudflare kopyası. Vercel'deki `orbit-demo-ten.vercel.app` yanında çalışır; gece sıfırlama değişmez (yalnız demo veritabanını sıfırlar, siteye bağlı değil).

| Ayar                           | Değer                                                                                                                                                                                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Worker                         | **`orbit-demo`** (`wrangler.demo.json`'daki `name`; test zorlar)                                                                                                                                                                                                                                 |
| Depo, dal, kök                 | Canlıyla aynı: `ardabulent/orbit_v3`, `main`, `/`                                                                                                                                                                                                                                                |
| Build command                  | `pnpm run build`                                                                                                                                                                                                                                                                                 |
| Deploy command                 | **`npx wrangler deploy --config wrangler.demo.json`** (varsayılan `wrangler.json` canlı Worker'ındır)                                                                                                                                                                                            |
| **Build** variables            | `VITE_SUPABASE_URL` = demo proje adresi (`https://rkvlfqqhmgoygslvtchn.supabase.co`) · `VITE_SUPABASE_ANON_KEY` = demo projenin yayımlanabilir anahtarı · `ORBIT_YAYIN` = `production` · `ORBIT_DEMO_SITE` = `1`. **`VITE_TURNSTILE_SITE_KEY` girilmez** (demoda robot doğrulaması kapalı, §3.9) |
| Önizlemeler                    | Kapalı: `preview_urls: false` ve Previews Base → "Builds for Preview branches" kapalı                                                                                                                                                                                                            |
| Demo veritabanı izin listeleri | Yeni adres demo `ALLOWED_ORIGINS`'e eklenir (§3.5b); UptimeRobot'a izleyici. Demo Supabase'in Redirect URLs listesi **boş** (Vercel demosu da yok): demoda e-posta bağlantısı akışı kullanılmıyor, eklenmez                                                                                      |

- **Derleme kendini korur:** `ORBIT_DEMO_SITE=1` iken canlı veritabanı adresi verilirse derleme durur (`resolveBuildFlavor`); CSP yalnız demo veritabanına izin verir (`_headers`, `hostingConfig.ts`).
- **Yerel ölçüm (2026-12-05):** demo derlemesi `wrangler.demo.json` ile yerelde açıldı, Vercel demo sitesiyle `karsilastir.mjs` karşılaştırıldı: 12 yolun durum kodları ve CSP dışı bütün başlıklar aynı. Tek fark CSP'de: Vercel demo sitesi A4'ün Turnstile satırlarını taşımıyor, çünkü **Vercel `orbit-demo` projesi `main` derlemelerini yayına almıyor** (son derlemeler `target: null`, yani önizleme; demo adresi eski bir derlemede). Cloudflare kopyası depodaki `vercel.json` demo CSP'siyle aynı (test zorlar). Vercel demo projesine dokunulmadı; 6. adımda kapanacak.
- **Geri almak:** `orbit-demo` Worker'ı silinir. Vercel demo sitesine dokunulmaz.
- **Kurulum durumu (2026-12-05):** Worker kuruldu, adres **https://orbit-demo.ardaabulent71.workers.dev**. İlk derleme değişkenler girilmeden koştu ve `vite.config.ts` kapısında durdu (beklenen, hiçbir şey yayınlanmadı); değişkenler Settings → Builds'e girildi, ikinci derleme yayınlandı. Previews Base → "Builds for Preview branches" kapalı (panelden okundu). Demo `ALLOWED_ORIGINS` = `https://orbit-demo-ten.vercel.app,https://orbit-demo.ardaabulent71.workers.dev` (yazmadan önce eski özet tek-adres değeriyle tuttu, yeni özet beklenenle aynı). UptimeRobot izleyici 5 (§3.8).
- **Doğrulama (2026-12-05):** `karsilastir.mjs` Vercel demosuna karşı: 12 yolun durum kodları aynı, CSP dışı başlıklar aynı (CSP farkı yukarıdaki eski Vercel derlemesinden). Yayındaki paket: demo veritabanı adresi var, canlı veritabanı adresi ve Turnstile anahtarı yok. Demo fonksiyonuna yazmayan ön kontrol isteği (`OPTIONS bootstrap-organization`): Vercel demosu 204, yeni adres 204, yabancı kaynak 403. Tarayıcıda rol kartıyla giriş: örnek kurum ve veriler yüklendi, konsolda hata yok. Aynı birleşmenin yeniden derlediği canlı Worker'da canlı Vercel'e karşı fark yok.
- ⚠️ **Cloudflare `wrangler.json` adını değiştiren PR açabilir:** panel, `wrangler.json`'daki `orbit-v3` adını `orbit-demo` yapmayı öneriyor ve bunun için kendiliğinden PR açabileceğini yazıyor. Böyle bir PR **birleştirilmez, kapatılır**: canlı Worker'ı bozar. `hostingConfig.test.ts` o PR'da kırmızı yanar.
- **Healthchecks.io değişmez:** oradaki tek iş gece yedeğinin sinyalidir (GitHub → Healthchecks); barındırmaya bağlı değil.

**5. adım — ana adres Cloudflare (2026-12-05).** Vercel siteleri açık kalır; izin listelerindeki Vercel adresleri silinmez (6. adımda).

| Nerede                                                               | Önce                                 | Sonra                                                                                            |
| -------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Supabase (canlı) → Authentication → URL Configuration → **Site URL** | `https://orbit-v3-kappa.vercel.app`  | `https://orbit-v3.ardaabulent71.workers.dev` (panelden okundu; Redirect URLs 5 adres, değişmedi) |
| GitHub → depo → About → Website                                      | `https://orbit-v3-kappa.vercel.app/` | `https://orbit-v3.ardaabulent71.workers.dev/` (`gh repo view` ile okundu)                        |
| `saglik-kontrolu.yml` `SITE_URL`                                     | Vercel                               | Cloudflare canlı                                                                                 |
| `demo-sifirla.yml` `ORBIT_TOHUM_ORIGIN`                              | Vercel demosu                        | Cloudflare demosu (demo `ALLOWED_ORIGINS`'te, 4. adım)                                           |
| `scripts/hata-coz.mjs` varsayılan site                               | Vercel                               | Cloudflare canlı                                                                                 |
| `_shared/http.ts` yedek origin listesi (yalnız sır yoksa)            | yerel + Vercel                       | yerel + Cloudflare canlı + Vercel                                                                |

- **Şifre sıfırlama bağlantısı Site URL'e bağlı değil:** `request-password-reset` bağlantıyı isteğin geldiği sitenin adresiyle kurar (`redirectTo: <origin>/sifre-belirle`); Cloudflare'den isteyen Cloudflare bağlantısı, Vercel'den isteyen Vercel bağlantısı alır. İkisi de Redirect URLs listesinde. Site URL yalnız listede olmayan bir adres istendiğinde yedektir.
- **Bulgu ve düzeltme — `hata-coz.mjs`:** betik A4'ten beri yeniden derlemeye robot doğrulamasının site anahtarını vermiyordu; anahtar pakete gömülü olduğu için dosya adları tutmuyor ve betik **hiçbir sürümü çözemiyordu** (Vercel ve Cloudflare paketinde aynı sonuç). Anahtar artık canlı paketten okunuyor (herkese açık değer). Doğrulama: `5ca73e9` yeniden derlendi, `index-Bix3SEdX.js` canlıdakiyle aynı çıktı. Dikkat: betik derlemeleri sürüm başına önbelleğe alır (`%TEMP%/orbit-hata-coz/<sha>`); düzeltmeden önce derlenmiş bir sürüm varsa klasörü silin.
- **Geri almak:** Site URL ve depo adresi tek ayar; dosyalar tek PR.

## 4. ⛔ Bilinçli olarak KAPALI bırakılan ayarlar — açmadan önce oku

Aşağıdaki ayarlar "eksik" görünür ama **kapalı olmaları kasıtlıdır.** Şartı sağlanmadan açılırsa **ekibin tamamı sistemden kilitlenir.**

**Ortak gerekçe:** Kurucu yöneticinin e-posta/şifre girişi çalışmıyor (gizli sekme testiyle doğrulandı). Erişimi, süresi dolmayan tek bir davet oturumuna bağlı. UI'da şifre belirleme veya sıfırlama ekranı yok ve ikinci bir kullanıcı hesabı bulunmuyor.

| Ayar                                      | Neden kapalı                                                                                                                                                                                                                                 | Açılma şartı                                                                                                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Require current password when updating`  | **Hâlâ kapalı.** Şifre kurtarma akışıyla etkileşimi denenmedi: kurtarmada kullanıcının oturumu vardır ama eski şifresini bilmez. Yanlışsa tek kurtarma mekanizması kırılır.                                                                  | İkinci ekip üyesinin hesabı açıldıktan sonra, iki hesapla test edilerek                                                                                          |
| `Secure password change`                  | **2026-08-23'te açıldı.**                                                                                                                                                                                                                    | —                                                                                                                                                                |
| Oturum zaman aşımı (inactivity / timebox) | **Supabase Pro plan gerektiriyor**, ücretsiz katmanda açılamıyor. Bkz. bölüm 5.                                                                                                                                                              | Pro plana geçiş veya istemci tarafı hareketsizlik sayacı                                                                                                         |
| JWT secret rotasyonu                      | **Şart A yetmez.** Production'daki anon anahtarı JWT secret ile imzalanmış eski format bir JWT'dir; secret döndürülürse o anahtar geçersiz olur ve uygulama, Vercel değişkeni güncellenip yeniden deploy edilene kadar **tamamen çalışmaz**. | Önce Vercel'deki `VITE_SUPABASE_ANON_KEY` yeni format `sb_publishable_` anahtarıyla değiştirilmeli ve deploy doğrulanmalı; rotasyon ancak ondan sonra güvenlidir |
| `service_role` anahtarı rotasyonu         | Eski format anahtarlar JWT secret'a bağlı olduğu için yukarıdaki kesinti riskini paylaşır.                                                                                                                                                   | JWT rotasyonu için gereken hazırlık tamamlandıktan sonra                                                                                                         |

**Anahtar biçimi şartı (2026-09-04): sağlandı.** JWT ve `service_role` rotasyonunun önündeki koşul _"önce Vercel'deki `VITE_SUPABASE_ANON_KEY` yeni format `sb_publishable_` anahtarıyla değiştirilmeli ve deploy doğrulanmalı"\_ idi. Yapıldı (#151):

- Değişken Vercel'de `sb_publishable__JuT64…` ile değiştirildi ve Production yeniden deploy edildi.
- Canlı paket tarandı: yeni anahtar **1 kez var**, eski `eyJhbGciOiJIUzI1NiI` **0 kez** — eski anahtar production'dan tamamen çıktı.
- Gerçek hesapla giriş ve panel erişimi doğrulandı.

**Bu iki rotasyonu artık bloke eden bir şart yok**, ancak ikisi de hâlâ **karar** gerektiriyor: rotasyon açık oturumları düşürür ve `service_role` anahtarını okuyan Edge Function ortamı da yeniden yapılandırılmalıdır. Ayrıca **legacy `anon` anahtarı bilinçli olarak aktif bırakıldı** — geri dönüş yolu olarak. Devre dışı bırakmak ayrı ve geri alınması pahalı bir adımdır.

> **Ayrışma nasıl oluştu (kayda geçiyor, çünkü tekrarlanabilir bir kalıp):** legacy anon JWT proje kurulurken üretildi (`iat` = 2026-08-16), Vercel değişkeni 2026-08-21'de o günkü değerle eklendi ve bir daha dokunulmadı; yerel `.env` sonradan, Supabase panelinin artık yeni biçimi gösterdiği bir dönemde kuruldu. Aynı olgu iki yerde tutuldu, biri güncellendi, ikizi bırakıldı — `AGENT_WORKFLOW.md` **K-06**.

**Şart A:** v1.1.2 kapsamındaki şifre belirleme/sıfırlama akışı production'da çalışır durumda olmalı **ve** her iki ekip üyesinin de e-posta/şifre ile giriş yapabildiği doğrulanmış olmalıdır.

**Şart A durumu (2026-08-25): sağlandı.** Şifre sıfırlama akışı production'da uçtan uca çalıştı, kurucu yönetici kendi şifresiyle giriş yaptı ve ikinci ekip üyesinin (Arda Bülent) hesabı da açıldı — aşağıdaki operatör tablosuna bakın, iki operatör de aktif. İki hesap gerektirdiği için bekleyen `Require current password` testinin önündeki engel kalktı.

> **Sonradan düzeltme (2026-08-25):** Bu satır 2026-08-24'te _"İkinci ekip üyesinin hâlâ hesabı yoktur"_ diyordu ve aynı gün hesap açıldığında güncellenmedi; altı satır aşağıdaki operatör tablosuyla açıkça çelişir hâle geldi. Issue #77 belge denetiminde yakalandı.
>
> **Bu nedenle bölüm 4'teki beş ertelenmiş ayar artık şarta değil, karara bağlıdır.** Açılmadan önce her biri tek tek gözden geçirilmelidir; özellikle JWT secret ve `service_role` rotasyonu açık oturumları düşürür.

> Yukarıdaki tablonun "Ortak gerekçe" paragrafı, kurucu yöneticinin girişinin çalışmadığı döneme aittir. **Sonradan düzeltme (2026-08-24):** o sorun çözüldü; şifre belirleme ve sıfırlama ekranları production'da mevcut ve çalışıyor. Ayarların kapalı kalma sebebi artık "giriş kırık" değil, **ikinci hesabın bulunmaması**.

### Ek envanter — platform operatörleri (2026-08-24)

| Bilgi                 | Değer                                                                                                                                                                                                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Aktif operatör sayısı | **1** — Arda Bülent (`owner`, `active`), 2026-09-19 hesap geçişi bootstrap'ıyla eklendi. Eski projede 2 vardı; temiz başlangıç yapıldığı için yeniden kuruldu. **Bootstrap self-referanslıdır:** `created_by` kendi `user_id`'sidir, çünkü ilk operatörü doğuracak bir operatör yoktur. Doğrulama: o kullanıcı gibi `current_user_is_platform_operator()` → `true` |
| Nasıl eklendi         | Supabase `service_role` ile elle `insert`. Panelde operatör ekleme yolu **yoktur** ve olmayacaktır; ilk kayıt için operatör ekleyecek operatör bulunmadığından bu bir defalık istisnadır (Issue #43).                                                                                                                                                              |
| Denetim kaydı         | `platform_audit_events` id=1, `platform.operator_added`. `actor_user_id` **NULL** — işlemi yapan bir oturum yoktu; gerçeği `metadata.method = manual_service_role` alanı taşıyor.                                                                                                                                                                                  |
| Bekleyen              | Yok. Kurucu ekibin ikisi de operatör; sonraki eklemeler yine `service_role` ile ve denetim kaydıyla yapılır                                                                                                                                                                                                                                                        |

Şart sağlandığında bu bölüm güncellenir ve ayarlar bölüm 3'e taşınır.

---

## 5. Kabul edilmiş açıklar

Bilinen, kapatılmayan ve **bilinçli olarak kabul edilen** durumlar. Her denetimde yeniden tartışılmasın diye kayıtlıdır.

| Açık                                                                                | Neden kapatılmıyor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Yeniden değerlendirme tetikleyicisi |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Sızmış şifre koruması kapalı                                                        | Supabase Pro plan gerektiriyor; sıfır bütçe hedefiyle çelişiyor. Supabase advisor bunu kalıcı olarak WARN'lar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Pro plana geçiş                     |
| `current_user_has_membership` `authenticated` rolüne açık                           | RLS policy'lerinin tamamı bu fonksiyonu çağırıyor; yetki kaldırılırsa tenant okuma akışı kırılır. Fonksiyon içeride `auth.uid()` kullandığı için çağıran yalnızca kendi üyeliğini sorgulayabilir. Advisor bunu kalıcı olarak WARN'lar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | — (tasarım gereği)                  |
| 🔴 **`authenticated_security_definer_function_executable` — 31 bulgu, kaydı yoktu** | **Eklendi 2026-09-16.** Yukarıdaki satır bu kategorinin **birini** açıklıyor; canlı advisor **31** bulgu döndürüyor ve geri kalan 30'u hiçbir yerde kayıtlı değildi. Yani §5'in varlık sebebi ("her denetimde yeniden tartışılmasın") bu kategoride çalışmıyordu. **Kategori mimarinin zorunlu sonucudur:** RLS politikası ifadeleri çağıran kullanıcının yetkisiyle koşar, dolayısıyla politikada kullanılan her yardımcının `authenticated`'a **açık olması gerekir**. Dizi ve kimlik alan dördü (`class_staff_names`, `feed_post_authors`, `exam_participant_count`, `platform_organization_stats`) gövde gövde okundu: **dördü de çağıranın kapsamını içeride çözüyor, dördü de `search_path` sertleştirmeli, dördü de fail-closed.** Yapılacak iş kod değiştirmek değil, kategoriyi kabul etmekti. ⬆️ **2026-09-18: 31 → 40.** `student_homework_ratios` (v1.5-17, #308) bu aileye beşinci üyeyi ekledi ve aynı ölçütlerle yazıldı — kapsamı içeride, `search_path = ''`, fail-closed, ve kapsamın **kesişim** olduğu 14 pgTAP iddiasıyla sınanıyor. 🔴 Bu satırın önemi artıyor: `ROADMAP` `v1.5-18` ağır okuma yollarını **bilinçli olarak** bu desene taşıyacak, yani sayı daha da yükselecek. Kategori bir açık değil; ama her yeni üye **kendi sızma testleriyle** gelmek zorunda, çünkü `definer` RLS'i atlıyor ve kiracı duvarını elle yazıyor. ⬆️ **2026-12-04:** `my_guardian_names()` aileye katıldı (öğrenci profil kartında velinin adı) — kapsamı içeride (çağıranın kendi öğrenci kaydı), `search_path = ''`, anon'a kapalı, 6 pgTAP iddiası; `guardians` satırı telefonu taşıdığı için açılmadı. |

Aynı gün ikinci artış: `student_attendance_counts` ve `student_latest_exam_scores` (`v1.5-18` 1/3, #310) de `definer` oldu. Bu ikisinde yetki **iki tablonun politikalarının kesişimi** olarak yazıldı ve eşdeğerliği ölçüldü: eski (RLS'e dayanan) gövdeler geri konduğunda aynı 17 pgTAP iddiasının 17'si de geçiyor. ⛔ `student_payment_summaries` bilinçli olarak **dışarıda** — emsal `20260908050000`.

Aynı gün üçüncü artış: `current_user_admin_org_ids` (`v1.5-18` 2/3, #312). Bu bir **yetki kararı değil**, yetki kararının kurum düzeyindeki üst kümesi; politikada `current_user_has_membership`'in **yanında** duruyor ve şube kapsamı hâlâ onda. Tek işi planlayıcıya indeksle durabileceğini söylemek: reddedilen okuma **3.125 → 0,28 ms**. ⚠️ Mantıksal olarak gereksiz olduğu için **davranışsal bir test kaldırılmasını göremiyor**; karşılığı `refused_read_stays_cheap.test.sql`'in yapısal iddiası ve bu mutasyonla doğrulandı.

Aynı gün dördüncü artış: `current_user_member_org_ids` eklendi, `report_exam_averages` ve `payment_overview_counts` `definer` oldu (`v1.5-18` 3/3, #314). Yerel şemada ölçülen toplam **38**.

**Sonradan güncelleme (2026-10-07):** Yerel şemada ölçülen toplam artık **98** (`select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef`). Analiz turunun (2026-10-03…07) eklediği `definer` fonksiyonlar: `homework_completion_counts` (#437), `mark_exam_absent` / `restore_exam_result` / `internal_exam_for_result_writer` (#433), `report_client_error` / `list_client_error_reports` (#443). Aradaki artışın geri kalanı arayüz fazında; tek tek sayılmadı. Hepsinin kilit davranışı kendi pgTAP dosyasında ölçülüyor ve `function_grants.test.sql` her `definer`'ın `search_path`'ini sabitlediğini denetliyor. Bu satır artık "hepsi kayıtlı" iddiası taşımıyor — tek tek dökümü yok; güvencesi kapılardır.

**Sonradan güncelleme (2026-10-21):** Yerel şemada `definer` fonksiyon sayısı **141**; bunların **74**'ü `authenticated` tarafından çağrılabilir (`has_function_privilege`). Canlı advisor'ın bu kategoride saydığı sayı da **74** (2026-10-18 depo denetimi). Başlıktaki 31 ve yukarıdaki 38/98 o günlerin ölçümüdür; büyüme analiz turu ve sonraki dilimlerin `definer` + `visible` CTE kalıbından gelir. Her yeni üye için soru aynı kalır: kilit şartı (**K-25**) gövdede var mı?

**Sonradan güncelleme (2026-12-04, Y4):** yerel şemada `definer` fonksiyon sayısı **164**, `authenticated`'ın çağırabildiği **83** (aynı sorgular). Canlı advisor sayısı bu turda okunmadı; birleşmiş bütün göçler canlıda olduğu için aynı çıkması beklenir — tahmin, ölçüm değil (**K-03**).

🔴 **Ve bu kategori artık bir açık ihtimali taşıyor, kabul edilmiş bir uyarı olmanın ötesinde.** Aynı turda ölçüldü: `definer` kalıbına taşınan beş fonksiyonun beşi de politikalardaki `must_change_password` kilidini **atlıyordu** — RLS tutuyordu, elle yazılan yetki tutmuyordu (ayrıntı `ROADMAP` §4.19, kural **K-25**). Yani bu satıra yeni bir üye eklendiğinde sorulacak soru "tasarım gereği mi" değil: **taklit ettiği politikanın her şartını taşıyor mu, ve bunu sınayan bir test var mı?**

Aynı gün beşinci artış: `current_user_scope_org_ids` (`v1.5-19`, #317). Bu da bir yetki kararı değil, **bütün okuma politikalarının** kurum düzeyindeki üst kümesi; on tabloya eklenen `restrictive` ön süzgeç onu çağırıyor. 🔴 Ve bu satırın uyarısı aynı gün **işe yaradı**: o on politikanın ilk hâli şifre kilidini taşımıyordu ve `password_lock_boundary.test.sql` düşerek yakaladı (`ROADMAP` §4.20). | — |
| **`max_rows` PostgREST tavanı belgede hiç geçmiyordu** | **Eklendi 2026-09-16.** `supabase/config.toml` `max_rows = 1000` diyor ama o dosya **yerel geliştirme** yapılandırmasıdır; **üretimdeki değer doğrulanmadı.** ~~Bugün zararsız — istemcideki varsayılan tavanların hepsi 50-200 arası, yani altında.~~ **Ölçüldü 2026-09-17 (`ROADMAP` §4.17): zararsız değil, bugün zarar veriyor.** "Tavanların hepsi altında" ölçütü yalnız **kullanıcıya gösterilen listelere** bakıyordu; `loadStudentHomeworkRatios` ise bir **türetme zinciri** kuruyor ve tavan orada doluyor — kullanıcının listesi 100 satırda kalırken arkadaki teslim sorgusu 1.000'e dayanıyor ve ödev kolonu **etiketiyle birlikte kayboluyor**. Yani `DECISION_LOG` — "sayfalama imleçlidir; sessiz kesme yoktur" kararıyla çelişki **teorik değil, yaşanıyor**. ⚠️ Kayıtsız bir tavan, tavanın kendisinden tehlikelidir: kimse onu aramaz. | ✅ **DOĞRULANDI 2026-09-18 (`v1.5-09`): üretimde `max_rows = 1000`.** Arda panelden okudu; `supabase/config.toml`'daki yerel değerle **aynı**, yani kodda duran varsayım doğruydu — ama artık varsayım değil, **tarihli bir ölçüm** (**K-10**). Kodun doğrudan okuyamadığı da ölçüldü: proje düzeyi bir PostgREST ayarı, rol yapılandırmalarında `pgrst.db_max_rows` **yok** ve Management API dışında yolu yok — yeniden doğrulama yolu **Supabase → Settings → API → Max rows** olarak kayda geçti. 🔴 **Asimetri:** tehlikeli yön değerin yanlış olması değil **düşürülmesi**. `homeworkService`'in iki iç adımı tavanını açıkça `POSTGREST_MAX_ROWS` olarak istiyor; üretimdeki tavan düşerse istemcinin `rows.length === limit` karşılaştırması tutmaz ve **"kesilme yok"** der — eksik veri tam sanılır. Yükseltmenin faydası yok, hiçbir okuma 1000'den fazlasını istemiyor. 🔴 Ve `v1.5-09` bu arada başka bir şey buldu: sayı "hiçbir belgede geçmiyor" değildi, **kodda varsayılmıştı** (`POSTGREST_MAX_ROWS = 1000`, `homeworkService.ts` içinde). `lib/postgrestLimits.ts`'e taşındı ve doğrulanamayan dış ayar, doğrulanabilir bir iç özelliğe bağlandı: hiçbir varsayılan tavan o sayıya **eşit veya üstünde** olamaz, çünkü o noktada `truncated` bayrağı hangi tarafın kestiğini söylemez (`postgrestLimits.test.ts`) |
| `workspace_documents` RLS açık, policy yok — **Sonradan düzeltme (2026-10-12): tablo kaldırıldı (#148, göç `20261028000000`), açık kapandı** | "Belgeler" özelliği production'da işlevsiz. Güvenli ama bozuk. Tablo yetkileri de kaldırıldığı için çift korumalı. | Özelliğin yeniden ele alınması (v1.6) |
| Preview adresleri Vercel SSO arkasında | Bir açık değil, mevcut durumun kaydıdır. Önceki denetimde "preview koruması kapalı, adresi bilen herkes demo şifresiyle girebilir" değerlendirmesi yapılmıştı; bu **yanlıştı**. 2026-08-23'te doğrulandı: preview adresleri `302` ile Vercel SSO'ya yönlendiriyor. Demo şifresiyle dışarıdan erişim riski yok. Bedeli, preview'ı incelemek için o Vercel takımına ait bir oturum gerekmesi. | Ekip dışı bir gözden geçirene preview göstermek gerekirse |
| `main` merge'ü ikinci kişiye bağlı — **artık kuralın kendisinden** | 2026-09-05'te `required_approving_review_count` **0'dan 1'e** çekildi (Hamza). Kural artık doğrudan bir onay istiyor; dolaylı bir parametreye dayanmıyor. Repoda iki işbirlikçi var ve GitHub kimsenin kendi PR'ını onaylamasına izin vermiyor, dolayısıyla her merge fiilen **diğer kişinin** onayını gerektiriyor. | **Ekip üyelerinden biri uzun süre erişilemez olursa** — o durumda `DECISION_LOG.md`'deki "Stabilizasyon fazında tek kişilik merge'e sınırlı izin" kaydı gözden geçirilir |
| Auth, RLS ve platform paneli preview'da doğrulanamıyor | Preview derlemeleri demo modunda çalışıyor (bkz. bölüm 3.5); Supabase'e hiç istek gitmediği için giriş, yetki ve panel davranışı preview'da denenemiyor. Bunun bedeli somut: **bu tür değişikliklerin tek doğrulama yeri production.** CSP hatası 2026-08-23'te tam olarak preview'da yakalanmıştı; auth tarafında o ağ yok. Bugün kabul ediliyor çünkü demo modu satış sunumunun temeli ve preview'ı gerçek moda almak, preview'ı gerçek veritabanına bağlamak demek. | ⚠️ **Tetikleyici 2026-09-10'da ateşlendi ve yeniden kuruldu.** v1.4-00 açılışında değerlendirildi: v1.3 boyunca bu açığın ölçülen maliyeti **sıfır** oldu — doğrulama canlı probe (`begin; … rollback;`), pgTAP ve tarayıcıda gerçek oturumla yapılıyor ve üçü de preview'a ihtiyaç duymuyor. **Açık kapatılmadı, doldurulmadı da.** Yeni tetikleyici: **v1.4 kapanışı** — o sürüm ilk kez yazma yolları getiriyor ve geri alınamaz bir hatanın maliyeti okumadakinden farklıdır. Bkz. `DECISION_LOG` — "Preview'da doğrulanamayan yüzeyler açık kalır" |

| Auth e-postaları Supabase'in paylaşımlı SMTP'siyle gönderiliyor | Davet, şifre sıfırlama ve e-posta doğrulama mailleri Supabase'in yerleşik servisinden çıkıyor. Supabase bu servisi **production için uygun olmadığını açıkça belirterek** sunuyor: saatlik gönderim limiti çok düşük ve teslimat garantisi yok, spam klasörüne düşmesi olağan. İki kişilik ekip testleri için yeterli. | **Pilot kuruma açılmadan önce.** Kurum yöneticilerine gönderilen davet ve sıfırlama maillerinin ulaşmaması, ilk müşteride öğrenilecek bir hata olmamalı. Seçenekler bölüm 7'de. |
| Oturum zaman aşımı yapılandırılamıyor | Supabase'de `inactivity timeout` ve `time-box` ayarları Pro plan gerektiriyor; ücretsiz katmanda oturumlar süresiz yenilenmeye devam ediyor. Gerçek tehdit modelimiz dershanenin ortak bilgisayarında açık bırakılan tarayıcıdır; buna karşı istemci tarafında hareketsizlik sayacı etkilidir ve bedavadır. Dürüst sınırı: bu gerçek bir güvenlik kontrolü değildir — token'ı ele geçirmiş bir saldırgan istemci kodunu yok sayar. Açık bırakılmış tarayıcıya karşı ise işe yarar. | **Sayaç yazıldı (#128 · #143), açık daraldı ama kapanmadı.** Ücretsiz karşılığı artık production'da çalışıyor; kalan boşluk sunucu tarafında oturumların hâlâ süresiz yenilenmesidir. Pro plana geçilirse sunucu tarafı ayar tercih edilmelidir |
| Kişisel veri Frankfurt'ta (eu-central-1) tutuluyor | KVKK'da kişisel verinin yurt dışına aktarılması ayrı bir rejime tabidir. Bu teknik bir hata değil, **kayda geçmemiş bir karardır**. Bir dershaneye satış yapılırken "verilerim nerede tutuluyor" sorusu kesinlikle gelecektir ve ürün **çocuk verisi** işlediği için ağırlığı yüksektir. Bugün gerçek müşteri verisi bulunmadığı için acil değildir. | **Şart:** ilk gerçek kurum verisi girmeden önce. **Kontrol noktası:** v1.5 KVKK envanteri açılışı — orada çözülmezse pilot açılamaz. **Sahibi:** Arda. Seçenekler aşağıda. **Sonradan düzeltme (2026-10-23): karar kayda geçti** — şimdilik Supabase / Frankfurt ile devam (`DECISION_LOG.md` — "Veri şimdilik Supabase'de (Frankfurt) kalır"). Açık, kayıtlı bir karara dönüştü; KVKK envanteri ve aydınlatma metni ayrıca sürer. |
| **Hesabı olmayan kişilerin telefonu tutuluyor (`guardians.phone`)** | v1.4-10'da eklendi (2026-09-12). **Yeni bir veri kategorisi değil** — telefon `profiles.phone` olarak zaten işleniyordu; değişen şey artık **giriş hesabı olmayan** kişilerin de telefonunun tutulması. Gerekçe yazılı: `PROJECT_STATE` MVP madde 2 "Veli Telefonu" sözü veriyor ve velilerin çoğunun hesabı olmayacak (`DECISION_LOG`). Aydınlatma metni ve saklama süresi bu sütunu **adıyla** kapsamalı; veli, kendisi hesap açmamış olsa bile ilgili kişidir. | **v1.5-02** (KVKK envanteri) — envantere `guardians.phone` satırı olarak girmeli |
| Google Fonts, Google'ın sunucularından yükleniyor | `client/src/index.css:2` fontları `fonts.googleapis.com` üzerinden çekiyor. Bu, siteyi açan **her ziyaretçinin IP adresinin Google'a gitmesi** demektir. GDPR kapsamında Alman mahkemeleri bunu ihlal saymıştı; KVKK GDPR'ı model aldığı ve ürün çocuk verisi işlediği için aynı değerlendirme muhtemeldir. Bugün kapatılmadı çünkü fontları kendi sunucumuzda barındırmak ayrı bir iştir ve CSP düzeltmesiyle karıştırılmamalıdır. 🎯 **Gerekçe 2026-09-16'da ikiye çıktı (`ROADMAP` §4.16): bu bir performans işi de.** CSS `@import url()` **seri** çalışıyor — uygulama CSS'i iner, ayrıştırılır, `@import` görülür, sonra `fonts.googleapis.com`, sonra `fonts.gstatic.com`: **metin görünmeden üç ardışık tur.** Üstelik `client/index.html`'de font için `preconnect` **yok** (tek `preload` logo için konmuş). Yani kendi sunucumuza almak gizlilik açığını ve üç turu **aynı işle** kapatıyor. ✅ Ölçüldü: üç ailenin üçü de gerçekten kullanılıyor (`DM Sans` gövde, `Manrope` başlık, `Plus Jakarta Sans` yüzeyler) — kırpılacak font yok, kırpılacak olan tur sayısı. | ~~Pilot kuruma açılmadan önce; fontlar `client/public/` altına indirilip `@import` kaldırılmalı, ardından CSP'den `fonts.googleapis.com` ve `fonts.gstatic.com` çıkarılmalı~~ **Sonradan düzeltme (2026-10-23): kapandı (ana plan 2.2).** Fontlar `@fontsource-variable/*` paketleriyle (OFL, sürüm sabit) derlemeye giriyor ve siteyle aynı adresten iniyor; `@import url()` kalktı, CSP'den iki Google adresi çıktı. `client/public/`'e elle indirme yerine paket seçildi (kurum sahibi kararı): sürümü Dependabot izler. |
| **Advisor 33 "indekssiz foreign key" (INFO) diyor — altısı gerçekti, kapandı** | **Sayı düzeltmesi (2026-09-16):** başlık **35** diyordu, canlı advisor bugün **33** dönüyor. Taban ölçüsü bir kez yazılıp bırakılınca eskiyor (**K-06**); sayı değiştiğinde yeniden tartışılmaması için buraya işlendi. Gerekçe aynen geçerli: 2026-09-06'da **karşılaştırılarak** ölçüldü. Advisor, FK'nin sütun listesiyle **birebir başlayan** bir indeks arıyor; v1.2'nin tenant sınırını tutan bileşik FK'lerinin (`(session_id, organization_id)` gibi) hepsini bu yüzden işaretliyor. Oysa o FK'lerin **öncü sütununda zaten indeks var** (`attendance_records_session_idx`, `class_enrollments_class_idx`, …) ve FK denetiminin yaptığı arama için bu fazlasıyla yeterli — bir oturumun otuz kaydı, bir sınıfın otuz öğrencisi vardır. **29'u eklemek gereksiz indeks yaratacaktı:** her yazmada bakım maliyeti taşır ve advisor'da bu kez `unused_index` olarak geri dönerdi. Gerçekten indekssiz olan **altı** arama v1.2-18'de kapandı ve hiçbiri v1.2 iş tablosu değildi — hepsi v1.1 ve platform ekseninden kalmaydı. | **Kapandı (v1.2-18).** Advisor sayaci **35'te kalmaya devam edecek** ve bu beklenen sonuçtur; sayının düşmesi değil, **öncü sütun indeksinin korunması** izlenmeli. Yeni bir bileşik FK eklenirse öncü sütununda indeks olup olmadığı sorulur |
| 🔴 **`unused_index` — 21 bulgu (INFO), kaydı yoktu** | **Eklendi 2026-09-18 (`v1.5-09`).** Kategori bu belgede yalnızca bir **tahmin** olarak anılıyordu (v1.2-18: _"29 indeks eklersek advisor'a `unused_index` olarak geri döner"_). Bugün gerçek bir kategori ve kaydı yoktu — yani 31 bulguluk definer kategorisiyle **aynı kusur sınıfı**: kayıtsız bir kategori, §5'in varlık sebebi olan _"listede olmayan uyarı çıkarsa incele"_ kuralını işlemez hâle getiriyor (**K-08**). **Kategori bugün beklenen sonuçtur ve sebebi tek cümle: üretim veritabanı boş.** 21 indeksin hiçbiri "gereksiz" değil; hiçbiri **henüz kullanılmadı**, çünkü onları kullanacak sorgu hiç koşmadı — işaretlenenler arasında `installments_due_idx` (vade taraması), `homework_submissions_student_idx` (teslim sayımı) ve `profiles_person_idx` (hesap bağı) gibi **ölçülmüş** sorgular için bilinçle eklenmiş indeksler var. ⚠️ İzlenecek ölçüt sayının düşmesi değil: **pilot gerçek veri ürettikten sonra** bu listede kalan bir indeks, o zaman gerçekten sorgusu olmayan bir indekstir ve o noktada tartışılır. Bugün silinmesi, ölçüm turlarının (§4.17-§4.20) eklediği indeksleri geri almak olurdu. | **Taban ölçüsü.** Pilot sonrası yeniden okunur; o güne kadar sayının hareketi beklenen ve kapatılacak bir açık değil |
| **17 × `multiple_permissive_policies` (WARN) — taban ölçüsü** | **Sayı düzeltmesi (2026-09-16):** başlık **16** diyordu, bugün **17**. 🔴 **Ve bu kaydın sonucu hiçbir yerde yazılı değildi:** bu satır maliyetin _varlığını_ anlatıyor ama **ölçekleme duvarının bu olduğunu** söylemiyordu. Karşılığı `ROADMAP` §4.12'ye yazıldı — "Ölçekleme duvarı kullanıcı sayısı değil, satır başına yetki hesabıdır". Gerekçe aynen geçerli: Tasarımın doğrudan sonucu: politikalar **rol başına** ayrı yazılıyor (`_select_admin`, `_select_teacher`, `_select_student`, `_select_guardian`) ve Postgres aynı tablo/rol/işlem üçlüsündeki izin veren politikaların **hepsini her satır için** değerlendiriyor; her biri de bir `security definer` yardımcı çağırıyor (**15 yardımcı, satır başına**). Politikaları tek bir `or` zincirinde birleştirmek uyarıyı kaldırırdı ama her tabloda kimin neyi neden gördüğünü okunamaz hale getirirdi — v1.2 boyunca en çok işe yarayan şey bu ayrımn kendisiydi. ~~**Tablolar bugün boş, dolayısıyla yük testi anlamsız**; bu sayılar gerçek veri geldiğinde karşılaştırılacak **tabandır**, kapatılacak bir açık değil.~~

🔴 **Ölçüldü 2026-09-17 (`ROADMAP` §4.17) ve sonuç bu satırın beklentisinin tersi.** Bir dershane-yılı tohumlanıp `EXPLAIN (ANALYZE, BUFFERS)` koşuldu: aynı sorgu RLS altında **1.567×** yavaş (9.407 ms ↔ 6,1 ms), **satır başına 47 buffer** yalnızca "bu kişi bunu görebilir mi" sorusu için. Yani bu bir taban ölçüsü değil, **bugünkü en büyük performans kalemi**.

**Sonradan düzeltme (2026-10-25, ana plan 5.1):** satır başına yetki çağıran son 22 okuma kuralı da sorgu başına hesaplanan dizilere geçti ve kalan altı çoklu kural tek kurala indi (göç `20261122000000`). Yeni kuralın bu kalıba dönmesini `reads_authorized_once.test.sql` katalogdan engelliyor. Bu satırın anlattığı maliyet okuma kurallarında artık yok; yazma kuralları ve RPC'ler satır başı fonksiyonları kullanmaya devam ediyor (ölçülmedi, ayrı iş).

Ve bu satırın önerdiği çözüm de ölçüldü: **işe yaramıyor.** _"Yardımcıları `stable` önbelleğinden daha iyi yararlanacak biçimde yeniden yazmak"_ argüman alan yardımcılar için mümkün değil — argüman satırdan geldiği için önbellek devreye girmiyor. `COST` ipucuyla planlayıcıyı ucuz kontrolü öne almaya zorlamak da denendi ve **`Filter` ifadesi harfi harfine aynı kaldı** (7.175 → 7.198 ms).

✅ **İşe yarayan, politikaları birleştirmek de değil** (admin'de 23×, öğretmende 0): deponun kendi kaçış kalıbı — `security definer` + yetkiyi girdi başına **bir kez** çözen `visible` CTE (`class_staff_names` deseni). Ölçüm: **348×** (9.407 → 27 ms), üç sızma testi geçti. Yani bu satırın _"politika birleştirmek değil"_ sezgisi doğruydu, ardından önerdiği alternatif yanlıştı. Karşılığı `ROADMAP` `v1.5-18`. | **Gerçek veri girdikten sonra ölçülür** (v1.5-01 kabul testi). O gün sorgu planları bakılır; yavaşlık ölçülürse çözüm politika birleştirmek değil, yardımcıları `stable` önbelleğinden daha iyi yararlanacak biçimde yeniden yazmaktır |
| **`khroma@2.1.0` lisans beyan etmiyor** | v1.2-20'nin lisans envanteri ölçtü: üretim bağımlılıkları arasında **bir paketin `package.json`'ında lisans alanı yok** (`pnpm licenses list` çıktısında `Unknown`). Lisanssız bir paket hukuken **en riskli türdür** — lisans yoksa hiç izin verilmemiş demektir. Paket bir renk yardımcısı ve `mermaid` üzerinden dolaylı geliyor. CI kontrolü bunun üzerine **düşmüyor**: bugün kapatmak bütün işi durdurur ve bu bir **karar**, mekanik bir düzeltme değil. Uyarı her CI koşumunda görünür kalıyor. | ✅ **Kapandı (2026-10-25, ana plan 5.5).** Paket 2026-09-07'de (68ac85c) kullanılmayan `streamdown` ile birlikte depodan çıkmıştı; üretim lisans listesinde "Unknown" kalmadı. Artık kapı: `.github/scripts/check-licenses.mjs` lisansı bilinmeyen paketi uyarı değil hata sayar, CI düşer |
| ✅ **GitHub gelişmiş güvenlik özellikleri — AÇILDI (2026-09-07)** | **Kapandı.** Beş anahtarın beşi de Hamza tarafından açıldı ve doğru sırayla: `Dependency graph` → `alerts` → `security updates` → `grouped` → `private vulnerability reporting`. Üçü API'den, ikisi ekran görüntüsünden doğrulandı; envanter **bölüm 3.6**'da. Yanında beklenmedik üç kazanç çıktı: `Secret Protection`, `Push protection` ve `CodeQL` de açıkmış. Push protection özellikle değerli — depo public olduğu için "yanlışlıkla anahtar commit'lemek" en pahalı hata sınıfımızdı, artık push **anında** duruyor. **Ölçüm anı önemliydi:** anahtarlar araç zinciri sıfır açığa indikten _sonra_ açıldı, dolayısıyla ilk koşum sessiz geçti ve bundan sonra gelen her uyarı gerçekten yeni sinyal. Ters sırada açılsaydı on altı açık için bir yığın PR dökülürdü — **K-20**'nin Dependabot'ta öğrettiği dersin aynısı. | **Bekleyen yok.** Son eksik olan `Dependabot malware alerts` de aynı gün açıldı. Kapsadığı boşluk gerçekti: normal alerts _"paketinde bilinen açık var"_ der, bu ise _"kullandığın sürüm kötü niyetli çıktı"_ der — npm'de meşru bir paketin ele geçirilip içine zararlı kod konması. Ortada CVE olmadığı için `pnpm audit`'in sıfır demesi o durumda hiçbir şey ifade etmez, dolayısıyla bu ayrı bir sinyal. **Durumu API'den okunamıyor** (`security_and_analysis`, `admin` alanı); bir sonraki denetim bunu ölçmeye çalışıp 404'e takılmasın diye yazıldı — doğrulama yolu ekran görüntüsüdür |
| **Geliştirme araç zincirinde 16 bilinen açık** — ✅ kapandı | **Sonradan güncelleme (2026-10-21):** `pnpm audit` tüm ağaçta **sıfır** (2026-10-18 denetimi ve bugün yeniden ölçüldü); aşağıdaki iki açık bağımlılık güncellemeleriyle kapandı. Satır geçmiş için duruyor. **Sonradan güncelleme (2026-10-07):** `pnpm audit --prod` → **sıfır**; tüm ağaçta **2** (1 yüksek: `source-map-js` <1.2.2, `vite`→`postcss` ve `@tailwindcss/node` üzerinden; 1 orta: `postcss-selector-parser` <7.1.6, `@tailwindcss/typography` üzerinden). İkisi de derleme zamanında, özel hazırlanmış bir kaynak haritası/seçici ile CPU tüketimi — kullanıcıya giden pakette değil. Analiz turunda (2026-10-03) tüm ağaç **sıfır** ölçülmüştü; bu iki uyarı sonradan yayımlandı ve Dependabot'un alanında. Hangi güncellemenin 16'yı sıfıra indirdiği tek tek izlenmedi. Kayıt aşağıda olduğu gibi duruyor (K-11). 2026-09-07'de `pnpm audit` ile ölçüldü: **üretim bağımlılıklarında sıfır**, geliştirme bağımlılıklarında **16** (1 kritik, 6 yüksek, 8 orta, 1 düşük). Hepsi derleme ve geliştirme sunucusu araçlarında: `vite` dev sunucusunun `server.fs.deny` atlatmaları, `vitest` UI sunucusu (kullanmıyoruz), `rollup`, `esbuild`, `picomatch`, `@babel/core`. **Kullanıcıya giden pakette hiçbiri yok** — maruziyet, `pnpm dev` çalışırken bir geliştirici makinesinden dosya okunabilmesi. Düzeltme haritası ölçüldü: `vite ≥ 7.3.5` hepsini kapatıyor (**7.x içinde minör**), `vitest ≥ 3.2.6` ise **major** ve 163 testi etkiliyor. | ✅ **Kapandı (v1.2-23, 2026-09-07): 16 → 0.** Üç ölçülmüş adımda: `vite 7.1.9 → 7.3.6` (16→8), `pnpm.overrides` ile `rollup ≥ 4.59.0` ve `@babel/core ≥ 7.29.6` (8→6), `vitest 2.1.9 → 3.2.6` (6→0). **Tahminim yanlış çıktı ve kayda geçiyor:** vitest major'ını "163 testi etkiler, ayrı karar" diye ayırmıştım; ölçüldüğünde yerine geçen bir yükseltme oldu — 163/163 test değişmeden geçti, süre 7s → 2.2s. Üretim bağımlılıkları öncesinde de sonrasında da sıfırdı. Bu açıkların **elle arayarak** bulunmuş olması, `Dependabot alerts` anahtarının somut karşılığıydı; anahtar artık açık |
| **`internal_function_calls` kurum silmede temizlenmiyor** | v1.2-17'de eklenen kapı defteri `organization_id` **taşımıyor** — çünkü kavramsal olarak tenant kaydı değil, çağıran başına bir çağrı günlüğü (platform operatörünün çağrısının kurumu yoktur). Sonucu: `internal_delete_organization` onu **görmüyor**, dolayısıyla silinen bir kurumun üyelerine ait satırlar kalıyor ve `outcome` alanında **giriş numarası** taşıyorlar. 2026-09-07'de ölçüldü: tablo **boş** (0 satır), yani bugün somut bir kalıntı yok. Giriş numarası bir kimlik belirteci, kimlik bilgisi değil — şifre asla saklanmıyor. | ✅ **Kapandı (v1.4-00, #261).** İkinci seçenek uygulandı: giriş numarası üç fonksiyonun özetinden de çıkarıldı (`create-member`, `reset-member-password`, `reset-admin-password`), geriye `member_created` / `password_reset` bayrakları kaldı. Temizlik adımı **reddedildi** — kurum taşımayan bir tabloyu silme fonksiyonuna tanıtmak tablonun kavramını bozardı. Kayıp yok: giriş numarası = kurum kodu + `person_code`, ikisi de yöneticiye açık; kalıcı kayıt zaten `audit_events` ve `platform_audit_events`'te ve ikisi de kurumla birlikte gidiyor. **Yerel yığında gerçek zincirle ölçüldü:** çağrıdan sonra defterdeki satır `{"member_created": true}`. Kural artık kapı: `supabase/tests/deployment/functionCallLedger.test.ts` her Edge Function'ın özet argümanını okuyup kimlik belirteci arıyor (**K-19** — yorum kapı değildir) |
| ✅ **eslint-plugin-react-hooks v7 — AÇILDI (2026-09-09), bu kayıt artık geçersiz** | **Sonradan düzeltme (2026-09-16):** Bu satır bir açık olarak duruyordu ve **yanlış bilgi veriyordu.** Ölçüldü: **v7.1.1 yüklü**, üç yeni kuralın üçü de (`set-state-in-effect`, `refs`, `purity`) **`error`** seviyesinde etkin ve `eslint .` **0 sorun** dönüyor. #196 2026-09-09'da kapandı (`aae1d52` — "v7 açıldı ve `<StrictMode>` devreye girdi"). On ihlal düzeltilmiş. `ROADMAP` §4.6 satır 325 ve §4.9 satır 1056 da aynı şeyi eskimiş anlatıyordu. **Eski metin, kaydı kaybolmasın diye altta duruyor:** Yükseltme (#196) denendi ve `quality-gate`'i kırdı. Sebep yapılandırma değil: v7 **üç yeni kural** getiriyor ve mevcut kod on yerde ihlal ediyor — `set-state-in-effect` (8), `refs` (1), `purity` (1). İhlaller **hata değil**: kod çalışıyor, kural fazladan render ve türetilebilir state gibi kalıpları işaret ediyor. Ama düzeltmesi satır değil **efekt yeniden yazımı** ve ikisi kimlik katmanında (`AuthProvider`, `useIdleTimeout`). | **Kontrol noktası v1.3-02.** Sebep çift işten kaçınmak: v1.3-01 `educationData.ts`'i gerçek servislere çeviriyor, v1.3-02 yükleme/hata durumlarını ekliyor — yani bu efektlerin çoğu **zaten yeniden yazılacak**. Şimdi düzeltip v1.3'te bir daha dokunmak aynı işi iki kez yapmak olur. #196 o güne kadar **açık bırakılıyor**; efektler yeni kurallara göre yazıldıktan sonra yükseltme tek seferde geçer |
| **CodeQL zorunlu kontrol DEĞİL** | Ruleset'in zorunlu kontrolleri: `quality-gate`, `Yıkıcı Migration Kontrolü`, `Tenant RLS`. CodeQL PR'larda koşuyor (2026-12-02'den beri Security sekmesine yazmıyor, bulgu iş özetinde) ama **merge'ü engellemiyor** — sayfadaki "Security alert severity level: High or higher" eşiği de bu yüzden bugün işlevsiz, o eşik ancak CodeQL zorunlu kontrol olursa devreye girer. **Bilinçli:** aracın bugüne kadarki tüm bulgusu iki taneydi ve **ikisi de yanlış alarmdı** (aşağıdaki satır). Zorunlu olsaydı #204'ü gerçek bir sebep olmadan kilitlerdi. Sık sık haksız kilitleyen bir kapı, insanlara kapıyı baypas etmeyi öğretir ve `quality-gate`'in anlamını da aşındırır. | **Yanlış alarm oranı düşünce yeniden konuşulur.** Somut ölçüt: art arda gelen bulguların çoğunluğu gerçek çıkmaya başlarsa. Değişiklik ruleset'te olduğu için **Hamza'da** |
| **İki CodeQL `high` uyarısı — kaynağında kapatıldı** | `js/insecure-randomness`, iki dosyada: `MemberCreateDialog.tsx` ve `SettingsMembersSection.tsx`. `Math.random()` bir `temporaryPassword` alanına akıyordu. **Uyarı doğruydu, sömürülebilir değildi** ve bu ayrım ölçülerek kuruldu: satırlar `demoMode` dalında, üretim derlemesi alındı ve pakette bayrağın `Ob=!1` olarak sabitlendiği, `demoMode:Ob` ile context'e o değerin girdiği görüldü — dal pakette **var ama ulaşılamaz**. (Rollup dalı eleyemiyor çünkü değer React context'inden geçiyor; `__ORBIT_DEMO_MODE__` sabiti yalnızca `runtime.ts`'te katlanıyor.) Yine de "false positive" diye **susturulmadı**, kaynağı silindi: rastgeleliğin hiçbir faydası yoktu — değer ekrana basılıp atılıyor, hiçbir şeyin kimliğini doğrulamıyor. Ortak sabit `DEMO_TEMPORARY_PASSWORD` (**K-06**). Gerçek şifre sunucuda, `crypto.getRandomValues` ile üretiliyor. | **Kapandı (v1.2-24).** Bir sonraki denetim aynı yolu baştan yürümesin diye sabitin başına gerekçe yazıldı. ⚙️ Yan bulgu: pakette `Math.random`'lu 56 karakterlik bir üreteç daha var — **bizim değil**, Supabase auth istemcisinin PKCE yedeği ve yalnız `crypto` hiç yoksa devreye giriyor; CodeQL de onu işaretlememiş |
| `set_updated_at` `anon`'a açık | SECURITY DEFINER değil ve `trigger` tipi döndürdüğü için trigger bağlamı dışında çağrılamıyor; risk oluşturmuyor. Acil bir güvenlik düzeltmesinde gereksiz yüzey değiştirmemek için Issue #18 kapsamı dışında bırakıldı. | — |

---

## 6. Doğrulama komutları

Envanterin hâlâ geçerli olduğunu sınamak için. `<ANON_KEY>` yerine public publishable anahtar konur.

```bash
URL=https://vlduktyygzfjpjdzuhxy.supabase.co
KEY=<PUBLIC_PUBLISHABLE_KEY>

# 1) E-posta saglayicisi ACIK olmali.
#    Beklenen: invalid_credentials
#    Sorunluysa: email_provider_disabled  -> saglayici kapali, kimse giris yapamaz
curl -s -X POST "$URL/auth/v1/token?grant_type=password" -H "apikey: $KEY"   -H "Content-Type: application/json"   -d '{"email":"kontrol@example.com","password":"YanlisSifre123"}'

# 2) Yeni kayit KAPALI olmali.
#    Beklenen: signup_disabled
#    email_provider_disabled donuyorsa saglayici da kapali demektir; 1. komutla ayirt edin.
curl -s -X POST "$URL/auth/v1/signup" -H "apikey: $KEY"   -H "Content-Type: application/json"   -d '{"email":"kontrol@example.com","password":"Xk9mQw2zPl"}'

# 3) Sifre sifirlama CALISMALI. Beklenen: HTTP 200
#    Var olmayan bir adres kullanilir; e-posta gonderilmez ve hesap varligi sizdirilmaz.
curl -s -o /dev/null -w "%{http_code}
" -X POST   "$URL/auth/v1/recover?redirect_to=https%3A%2F%2Forbit-v3-kappa.vercel.app%2Fsifre-belirle"   -H "apikey: $KEY" -H "Content-Type: application/json"   -d '{"email":"bulunmayan-adres-kontrol@example.com"}'

# 4) anon ayricalikli RPC'leri cagiramamali -> 42501
curl -s -X POST "$URL/rest/v1/rpc/internal_bootstrap_organization"   -H "apikey: $KEY" -H "Authorization: Bearer $KEY"   -H "Content-Type: application/json"   -d '{"organization_name":"a","organization_slug":"a","branch_name":"a","admin_user_id":"00000000-0000-0000-0000-000000000000","actor_user_id":"00000000-0000-0000-0000-000000000000"}'

curl -s -X POST "$URL/rest/v1/rpc/current_user_is_platform_operator"   -H "apikey: $KEY" -H "Authorization: Bearer $KEY"   -H "Content-Type: application/json" -d '{}'

# 5) anon hicbir tabloyu okuyamamali -> 42501
for t in organizations branches organization_memberships profiles audit_events          platform_operators platform_audit_events workspace_documents; do
  printf "%-26s " "$t"
  curl -s "$URL/rest/v1/$t?select=*&limit=1" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" | head -c 60
  echo
done

# 6) Guvenlik basliklari yerinde olmali
curl -s -D - -o /dev/null https://orbit-v3-kappa.vercel.app/   | grep -iE "content-security-policy|x-frame-options|x-content-type-options|referrer-policy|strict-transport"

# 7) SPA rotalari dogrudan acilabilmeli -> hepsi 200
for p in / /sifre-sifirla /sifre-belirle; do
  printf "%-16s %s
" "$p" "$(curl -s -o /dev/null -w '%{http_code}' https://orbit-v3-kappa.vercel.app$p)"
done
```

### GitHub güvenlik anahtarları — `admin` olmadan doğrulama (2026-09-07)

Uzun süre "doğrulanamadı" yazıyordu ve sebebi yanlış uç noktaydı. `vulnerability-alerts`
**açıkken de kapalıyken de `404`** döndürür eğer çağıran `admin` değilse; yani hiçbir
şey ayırt etmez. Aşağıdakiler `push` yetkisiyle çalışır ve **durumu gerçekten söyler.**

```bash
R=ardabulent/orbit_v3

# 1) Dependabot alerts ACIK mi?  200 + liste = acik.  403 = kapali.
gh api "repos/$R/dependabot/alerts?state=all&per_page=1"

# 2) Dependency graph ACIK mi?  Paket sayisi donuyorsa acik.
gh api "repos/$R/dependency-graph/sbom" -q '.sbom.packages | length'

# 3) Private vulnerability reporting
gh api "repos/$R/private-vulnerability-reporting"        # {"enabled":true}

# 4) CodeQL bulgulari (Security sekmesindekilerle ayni)
gh api "repos/$R/code-scanning/alerts?state=open" \
  -q '.[] | "\(.rule.security_severity_level) \(.rule.id) \(.most_recent_instance.location.path)"'

# 5) main uzerinde ZORUNLU olan kontroller gercekte hangileri?
gh api "repos/$R/rulesets" -q '.[] | "\(.id) \(.name)"'
gh api "repos/$R/rulesets/<ID>" \
  -q '.rules[] | select(.type=="required_status_checks")
      | .parameters.required_status_checks[].context'

# 6) Kendi yetkimiz (404'lerin sebebini ayirt etmek icin)
gh api "repos/$R" -q '.permissions'
```

> `security updates`, `grouped security updates` ve `secret-scanning/alerts`
> **`admin` gerektirir**; bunlar bu komutlarla ölçülemez, ekran görüntüsüyle
> doğrulanır. Hangi satırın nasıl doğrulandığı **bölüm 3.6** tablosunda yazılı.

### `main` korumasının gerçekte neye dayandığı (2026-09-05'te ölçüldü)

> ✅ **Sonradan düzeltme (2026-09-05): bu bölümün ürettiği sonuç doğruydu, ama açıklaması YANLIŞTI — ve şart bu arada sağlandı.**
>
> **Şart sağlandı.** `required_approving_review_count` **0'dan 1'e** çekildi (Hamza, 2026-09-05 02:43 +03). Koruma artık dolaylı bir parametreye değil doğrudan kuralın kendisine dayanıyor. Aşağıdaki "kırılganlık" maddesi **tarihseldir**; bugün geçerli değil.
>
> **Açıklama yanlıştı.** Aşağıda, iki kişilik merge kuralının `require_extra_approval_for_unattributed_changes` sayesinde işlediği yazıyor. **Ölçüm bunu çürüttü.** PR #171, `Co-Authored-By: Claude` taşıyan commit'lerle, ayar değişiminden **84 saniye sonra** (23:44:54Z; ayar 23:43:30Z) ve **tam bir onayla** merge edildi. Parametre bizim PR'larımıza uygulansaydı gereken onay 1 + 1 = 2 olurdu ve repoda yalnızca iki işbirlikçi olduğu için merge **imkânsız** olurdu. GitHub belgesindeki ifade harfiyen doğruymuş: parametre, **Copilot'ın açtığı** PR'ları kapsıyor; commit'lerinde yapay zekâ ortak-yazarı bulunan PR'ları değil.
>
> **Peki 2026-09-04'te Arda neden merge edemiyordu?** Bilinmiyor ve ölçülmedi. Doğru cevap "şu sebeptendi" değil, **"ölçmedik"**. Üçüncü bir teori üretmek, ilk ikisini üreten hatanın aynısı olurdu. Artık önemi de yok: kural açıkça yazıldığı için sebep ne olursa olsun sonuç garanti.
>
> **Bu bölümün asıl dersi bu satırlarla birlikte tamamlanıyor.** Aynı soruda iki kez yanıldım: önce tek bir alana bakıp "kural yok" dedim, sonra düzeltirken **başka bir tek alana** bakıp yanlış bir mekanizma uydurdum. İkisinin ortak hatası aynı: bir sistemin nasıl davrandığını **davranışını ölçmeden**, yapılandırmasını okuyarak açıklamak. Doğru kanıt, ayarın değeri değil, ayar değiştikten sonra gerçekleşen merge'ün kaç onayla gerçekleştiğiydi.

Bu bölüm bir ayarı tarif etmiyor, bir **kırılganlığı** kayda geçiriyor.

`gh api repos/ardabulent/orbit_v3/rulesets/21804350` çıktısı:

| Parametre                                         | Değer                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `required_approving_review_count`                 | **1** _(2026-09-05'te 0'dan çekildi; 2026-09-07'de yeniden ölçüldü)_ |
| `require_extra_approval_for_unattributed_changes` | **true**                                                             |
| `required_status_checks`                          | `quality-gate`, `Yıkıcı Migration Kontrolü`, `Tenant RLS`            |
| `bypass_actors`                                   | **yok** — kural Hamza'ya da aynen uygulanıyor                        |

Klasik `branches/main/protection` uç noktası **404** döner; bu repoda koruma bir **ruleset**'tir ve o uç nokta ruleset'leri görmez. Koruma yok sanmak buradan doğar.

> 🔴 **Bu paragraf 2026-09-19'da ÇÜRÜTÜLDÜ. Aşağıdaki bölüm tamamı tarihseldir; bugünkü durum için bölüm 3'e bakın.**
>
> Devirden sonra `admin` yetkisi gelince görüldü ki **`main` üzerinde ruleset'in yanında ayrı bir klasik dal koruması da duruyordu** ve o **1 onay** istiyordu. GitHub ikisini birden uygular ve en katı olanı geçerli sayar.
>
> Yani **404 "koruma yok" demek değildi; "senin yetkin yok" demekti.** Bu uç nokta `admin` olmayan bir çağırana, koruma var olsa bile 404 döner. Yukarıdaki cümle o 404'ü yanlış okudu ve üstüne bir teori kurdu.
>
> **Sonucu ölçülebilirdi ve ölçüldü:** 2026-09-19'da `required_approving_review_count` **0** yapıldı, `require_extra_approval_for_unattributed_changes` **false** yapıldı, ve PR'lar **yine** `BLOCKED` kaldı. Engel klasik kuraldı. Silinince altı PR'ın altısı da açıldı.
>
> 📌 **Bu, bölüm 5'te _"onay sayısı 0'ken Arda'nın neden merge edemediği bilinmiyor, üçüncü bir teori uydurulmasın"_ diye duran soruyu kapatır.** Cevap üçüncü bir teori değil, hiç bakılmamış ikinci bir katmandı.
>
> ⚠️ **Denetleyenin ilk teorisi de yanlıştı ve o da kayda geçiyor:** engelin `require_extra_approval_for_unattributed_changes` olduğu söylenmişti. O ayar kapatıldı ve PR'lar yine engelliydi — teori ölçümle çürüdü. Aynı hata iki kez yapıldığı için ders ayrı yazılıyor: **yetkisiz bir çağıranın 404'ü bir ölçüm değildir.**

**Kural neden yine de işliyor:** ikinci parametre, kişiye atfedilmemiş değişiklik içeren PR'larda gereken onay sayısını yapılandırılanın **bir üstüne** çıkarır. 0 + 1 = 1. Commit'lerimiz `Co-Authored-By: Claude Opus 5` satırı taşıdığı için her PR'ımız o sınıfa giriyor. Nitekim son PR'ların hepsinde `reviewDecision: APPROVED` görünüyor — yani bir onay gerçekten aranmış ve alınmış.

⚠️ **Kırılganlık ve sahibi (K-12).** Koruma, commit mesajlarımızın **tesadüfi bir özelliğine** dayanıyor. `Co-Authored-By` satırı bir gün düşerse — attribution ayarı değişir, biri elle commit atar, araç sürümü değişir — ek onay şartı da düşer ve **temel sayı 0 olduğu için tek kişi kendi PR'ını merge edebilir hâle gelir.** Hiçbir hata görünmez; kural sessizce gevşer. Ve bu repoda `main`'e merge, migration'ları **production veritabanına** uygular.

- **Şart:** commit'ler `Co-Authored-By` taşımayı bırakırsa **veya** iki kişilik merge kuralının açıkça garanti edilmesi istenirse.
- **Kontrol noktası:** `required_approving_review_count` **1** yapılır. Bu, kuralı parametreye değil doğrudan kuralın kendisine bağlar. Değişikliği yalnızca repo admini (Hamza) yapabilir; Arda'nın `admin` yetkisi yok.
- **Bedeli — bilinerek yazılıyor:** sayı 1 olduğunda kural **simetrik** hâle gelir. GitHub bir kişinin kendi PR'ını onaylamasına izin vermediği için, iki kişilik ekipte bu "biri yoksa hiçbir şey merge edilemez" demektir. Bugün Arda için zaten böyle; değişecek olan, **Hamza'nın da kendi PR'ını tek başına merge edememesi.** Karşılığı `DECISION_LOG.md` — "Stabilizasyon fazında tek kişilik merge'e sınırlı izin" kaydıyla birlikte değerlendirilmeli.

**Neden bu satır yazıldı:** 2026-09-04'te `required_approving_review_count: 0` görülüp "iki kişi kuralı fiilen yok" sonucuna varıldı ve bu **yanlıştı** — kural işliyordu, sadece başka bir parametreden. Tek bir alana bakıp bitmiş saymanın maliyeti buydu. Doğru sonuç ölçümle değil, kuralı günlük olarak yaşayan kişinin itirazıyla ortaya çıktı.

### Onay tazeliği — iki ayar kapalı (2026-09-07'de ölçüldü)

`gh api repos/ardabulent/orbit_v3/rulesets/21804350` çıktısından, yukarıdaki tablonun sormadığı iki parametre:

| Parametre                              | Değer     | Ne demek                                                 |
| -------------------------------------- | --------- | -------------------------------------------------------- |
| `dismiss_stale_reviews_on_push`        | **false** | Onay alındıktan sonra atılan commit'ler onayı düşürmüyor |
| `require_last_push_approval`           | **false** | Son push'un ayrıca onaylanması gerekmiyor                |
| `strict_required_status_checks_policy` | **false** | PR, merge'den önce `main` ile güncel olmak zorunda değil |

**Pratikte:** küçük bir değişiklik için onay alınır, sonra aynı PR'a başka commit'ler eklenir ve **eski onayla** merge edilir. Kimse kural ihlal etmez; kural bunu zaten kabul ediyor.

Bu repoda ağırlığı normalden fazla, çünkü `main`'e merge yalnızca kod yayımlamıyor: Supabase entegrasyonu **migration'ları production veritabanına uyguluyor.** Onaylanan diff ile uygulanan diff aynı olmak zorunda değil.

- **Şart:** iki kişilik gözden geçirmenin _onaylanan şeyi_ garanti etmesi istenirse.
- **Kontrol noktası:** `dismiss_stale_reviews_on_push` ve `require_last_push_approval` **true** yapılır. Yalnızca repo admini (Hamza) yapabilir.
- **Bedeli — bilinerek yazılıyor:** onay sonrası her düzeltme yeni bir onay turu demek. İki kişilik ekipte bu gecikme üretir; küçük bir yazım düzeltmesi bile karşı tarafı bekletir. Bugünkü hız ile teslim kapısının (`ROADMAP.md` §6) verdiği söz arasında bir tercih; şimdilik **hız seçilmiş durumda ve bu kayıt onu bilinçli hale getiriyor** (**K-12**).
- **`strict_required_status_checks_policy` ayrı değerlendirilir:** açılması her PR'ı merge öncesi rebase'e zorlar ve Dependabot PR'larında bu sürekli yeniden koşum demektir. Bugünkü akışta bedeli faydasından büyük görünüyor; ölçülmedi.

Kaynak: 2026-09-07 otomasyon turu, `ROADMAP.md` §4.9.

### Yurt dışına aktarım — bugünkü mekanizmalar (2026-09-04'te güncellendi)

Yukarıdaki tablodaki "açık rıza, taahhütname veya yeterlilik kararı" ifadesi **eksiktir**: 6698 sayılı Kanun'un 9. maddesi 12.03.2024'te değişti ve **01.06.2024'te yürürlüğe girdi**. Rejim GDPR'a yaklaştı; artık dört yol var:

| Yol                        | Ne gerekiyor                                                                   | Bize uygunluğu                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Yeterlilik kararı          | Kurul ilgili ülke/sektör için karar vermiş olmalı                              | Bugün pratikte dayanılabilir bir karar yok                                                           |
| **Standart sözleşme**      | Kurul'un yayımladığı şablon imzalanır, **5 iş günü içinde** Kurul'a bildirilir | **En uygulanabilir yol** — Kurul izni beklenmez. Bize uyan model: _Veri Sorumlusundan Veri İşleyene_ |
| Bağlayıcı şirket kuralları | Şirketler topluluğu için, Kurul onaylı                                         | İki kişilik ekibe uygun değil                                                                        |
| Taahhütname                | Kurul **izni** gerekiyor                                                       | Uzun sürer                                                                                           |

**Doğrulanmamış varsayım — pilot öncesi test edilmeli:** Supabase'in (veya taşınırsak Hetzner'in) Kurul'un Türkçe standart sözleşme şablonunu imzalayıp imzalamayacağı **bilinmiyor**. İkisi de yabancı sağlayıcı; kendi DPA'ları var ama KVKK şablonu ayrı bir belgedir. Bu, avukatla değil **sağlayıcıyla** çözülecek bir sorudur ve cevabı hayır ise geriye Türkiye'de barındırma kalır.

**Hetzner bu satırı çözmez.** Hetzner'in veri merkezleri Nürnberg ve Falkenstein (Almanya), Helsinki (Finlandiya), Ashburn ve Hillsboro (ABD) ve Singapur'dadır; **Türkiye yoktur.** Frankfurt'tan Falkenstein'a geçmek hukuken yatay bir harekettir. Taşınabilirlik ile veri yerleşimi **iki ayrı konudur** ve birbirinin yerine geçmez; bkz. `DECISION_LOG.md` — "Sistem taşınabilir kurulur; sağlayıcı bir tercih, bağımlılık değildir".

**Hukuki metinlerin kendisi bu belgeye kopyalanmıyor** (K-06): kaynak Kurul'un yayınıdır ve mevzuat değişir. Buradaki tablo yalnızca hangi yolun bize uyduğunu söyler.

> 🔴 **Yeni projenin advisor tabanı (2026-09-19, hesap geçişi) — dördü tuttu, ikisi ayrıştı.**
>
> Temiz kurulumun eski üretimle aynı profili verip vermediği ölçüldü. Bu, göçlerin gerçekten aynı şemayı ürettiğinin bağımsız kanıtı.
>
> | Kategori                                             | Eski üretim | Yeni proje | Durum                     |
> | ---------------------------------------------------- | ----------- | ---------- | ------------------------- |
> | `authenticated_security_definer_function_executable` | 40          | **40**     | ✅ birebir                |
> | `rls_enabled_no_policy`                              | 3           | **3**      | ✅ birebir, aynı üç tablo |
> | `unindexed_foreign_keys`                             | 33          | **33**     | ✅ birebir                |
> | `multiple_permissive_policies`                       | 17          | **17**     | ✅ birebir                |
> | `unused_index`                                       | 21          | **67**     | ⚠️ ayrıştı                |
> | `auth_leaked_password_protection`                    | 1           | **yok**    | ⚠️ ayrıştı                |
>
> 📌 **`unused_index` 21 → 67 bir gerileme değil, boş veritabanının işaretidir.** Bu lint indeksin **hiç kullanılmamış** olmasına bakar. Eski üretim aylarca sorgu aldı, 46 indeks en az bir kez kullanıldı ve listeden düştü. Yeni projede hiç sorgu koşmadı, dolayısıyla her indeks kullanılmamış görünüyor. Uygulama kullanıldıkça sayı kendiliğinden erir. **Bir sonraki denetim bu satırı "yeni açık" sanmasın diye yazıldı** — karşılaştırma ancak benzer kullanım geçmişi olan iki proje arasında anlamlıdır.
>
> ⚠️ **`auth_leaked_password_protection`'ın kaybolmasının sebebi bilinmiyor ve uydurulmayacak.** Eski projede 1 WARN olarak dönüyordu ve gerekçesi "Pro plan gerektiriyor" diye kayıtlıydı. Yeni projede lint hiç görünmüyor. İki hesabın planı da `free`. Neden dönmediği **ölçülmedi**; bir sonraki advisor turunda tekrar bakılsın. Ayarın kendisi hâlâ kapalı olabilir — bu kutu lintin yokluğunu kaydediyor, ayarın açıldığını değil.
>
> ✅ **Şema sayımı (SQL ile, 2026-09-19):** 30 tablo · 83 fonksiyon · 121 RLS politikası · **RLS açık tablo 30/30**. Veri sıfır: 0 kurum, 0 kullanıcı, 0 operatör.

> ✅ **Taze ölçüm 2026-09-18 (`v1.5-09` · #321), üretimde.** Advisor iki eksende **altı kategori / 115 bulgu** dönüyor ve altısının da kaydı artık bu bölümde:
>
> | Eksen      | Kategori                                             | Seviye | Bugün                                                                          |
> | ---------- | ---------------------------------------------------- | ------ | ------------------------------------------------------------------------------ |
> | Güvenlik   | `authenticated_security_definer_function_executable` | WARN   | **40**                                                                         |
> | Güvenlik   | `rls_enabled_no_policy`                              | INFO   | **3** (`account_link_codes`, `internal_function_calls`, `workspace_documents`) |
> | Güvenlik   | `auth_leaked_password_protection`                    | WARN   | **1** (Pro plan)                                                               |
> | Performans | `unindexed_foreign_keys`                             | INFO   | **33**                                                                         |
> | Performans | `unused_index`                                       | INFO   | **21**                                                                         |
> | Performans | `multiple_permissive_policies`                       | WARN   | **17**                                                                         |
>
> 📌 **`v1.5-18`'in on `as restrictive` politikası `multiple_permissive_policies`'i BÜYÜTMEDİ** ve bu beklenen sonuçtu: kısıtlayıcı politikalar izin veren politikalarla aynı listede sayılmıyor. Yani kiracı ön süzgeci eklenirken advisor tabanı bozulmadı — ölçüm bunu doğruladı.
>
> 📌 **Beklenen değişim (2026-10-12, mesajlaşma PR'ı, göç `20261031000000`) — merge sonrası ölçülecek:** `authenticated_security_definer_function_executable` **7** artar: `internal_my_membership_id` ve altı mesaj/bildirim fonksiyonu (`list_message_contacts`, `list_conversations`, `start_conversation`, `send_message`, `mark_conversation_read`, `mark_notifications_read`); her biri kendi içinde çağıranı denetler, `anon` çağıramaz. `realtime.messages`'a ikinci okuma kuralı eklendi: **"kullanici kendi kanalini dinler"** (`user:<auth.uid()>`); kurum kanalı kuralı aynen.
>
> 📌 **Beklenen değişim (2026-10-12, teknik borç PR'ı) — merge sonrası ölçülecek:** `rls_enabled_no_policy` bir azalır (`workspace_documents` düştü). `authenticated_security_definer_function_executable` **12** artar: okuma kurallarının sorgu başına hesapladığı on iki yeni `current_user_*_ids()` dizisi (göç `20261027000000`). Bunlar `current_user_scope_org_ids` ile aynı türdendir — yetki kararı vermez, kullanıcının kendi kapsamını döndürür; `anon` çağıramaz (pgTAP `list_authorized_once`). `multiple_permissive_policies` **düşmeli**: on iki tabloda rol başına kurallar teke indi.
>
> 📌 **Beklenen değişim (2026-10-25, ana plan 5.1, göç `20261122000000`) — merge sonrası canlıda ölçülecek:** `multiple_permissive_policies` **6 → 0** (`class_teachers`, `exam_absences`, `exam_section_results`, `organizations`, `payment_plans`, `substitute_assignments` tek okuma kuralına indi). `authenticated_security_definer_function_executable` **+1** (`current_user_visible_branch_ids`, `current_user_*_ids` ailesiyle aynı kalıp; −1 de 5.5'te `exam_ranking` kaldırıldığı için düşmüştü). Yerel eşdeğerlik: 130 kullanıcı × 15 tablo, fark 0; aynı 1950 sorgu 5,5 → 2,3 sn.

> **Sonradan düzeltme (2026-11-24, göç `20261123000000`):** `current_user_visible_branch_ids` kaldırıldı, yerine `current_user_org_wide_member_org_ids` ve `current_user_member_branch_ids` geldi (şube eklemenin geri okuması, DECISION_LOG 5.1 kaydı). `authenticated_security_definer_function_executable` bu göçle bir artar (−1 +2); aynı kalıp, bilinçli.
>
> ✅ **Ölçüldü (2026-10-25, #504 merge sonrası, canlı danışman):** performans listesinde `multiple_permissive_policies` **yok** (6 → 0) ve `auth_rls_initplan` yok; kalan yalnız iki INFO kategorisi: `unindexed_foreign_keys` 45, `unused_index` 54 (ana plan 5.4, veri büyüyünce). Salt okunur katalog sorgusu da aynı: satır değeriyle yetki çağıran okuma kuralı 0, birden çok okuma kuralı olan tablo 0.
>
> 📌 **`rls_enabled_no_policy` üçünün üçü de tasarım gereği:** üçü de yalnız `service_role` veya `definer` fonksiyon üzerinden okunuyor, `authenticated` hiç politika almıyor. Politika eklemek, bugün kapalı olan bir yolu açmak olurdu.

> ✅ **Ölçüldü (2026-12-03, 4.14–4.21 sonrası toplu kontrol, canlı danışman):** yeni bir **kategori** yok, yalnız sayılar yeni tablolarla büyüdü.
>
> | Kategori                                             | 2026-12-03 |
> | ---------------------------------------------------- | ---------- |
> | `authenticated_security_definer_function_executable` | **82**     |
> | `rls_enabled_no_policy`                              | **6**      |
> | `auth_leaked_password_protection`                    | **1**      |
> | `auth_insufficient_mfa_options`                      | **1**      |
> | `unindexed_foreign_keys`                             | **55**     |
> | `unused_index`                                       | **62**     |
>
> - **Güvenlik tanımlı fonksiyonlar (82):** okuma kurallarının yardımcıları ve sonuç/yoklama/mesaj gibi yetkisini kendisi denetleyen işlemler. 4.20'nin `record_exam_answer_sheets`'i de bunlardan biri.
> - **Kuralsız tablolar (6):** `account_link_codes`, `client_error_reports`, `email_deliveries`, `internal_function_calls`, `password_reset_sources`, `recovery_email_challenges`. Hepsi yalnız sunucu ya da güvenlik tanımlı fonksiyonla okunur; politika eklemek kapalı bir yolu açmak olurdu.
> - **İndekssiz anahtarlar (55):** `(x, organization_id)` biçimli bileşik kurum anahtarları. Tek sütun (`x`) indeksi ayrıca var; `scan_wave_fixes` tek sütunlu anahtarların indeksini zorluyor.
> - **Kullanılmayan indeksler (62):** örnek verili ve trafiği az bir canlıda beklenen.
> - **Yeni görünen `auth_insufficient_mfa_options`:** panel ayarı. İki adımlı girişin açılması kurum sahibinin kararı; bu kontrolde bulgu olarak raporlandı, ayar değiştirilmedi.
>
> ✅ **Bağımsız olarak yeniden ölçüldü (2026-09-19, gerçek kullanım turu · `ROADMAP` §4.23): altı kategorinin altısı da birebir aynı** — 40 / 3 / 1 / 33 / 21 / 17. Yani bu kutu güncel ve taban tutuyor.
>
> ⚠️ **Ve o turun kendi hatası buraya kayda geçiyor, çünkü tekrarlanabilir:** denetleyen ilk okumada _"belgede 27, üretimde 44 — taban bayat"_ diye yazmıştı. Yanlıştı; **2026-09-11 tarihli geçmiş satır** güncel sanılmıştı. Bu bölüm geçmiş ölçümleri bilinçli olarak saklıyor (**K-11**) ve bu, okuyanın _"hangi satır bugünü anlatıyor"_ sorusunu sormasını zorunlu kılıyor. Kural: bu bölümde bir sayı okuyan **önce tarihe bakar**; en taze kutu en üsttedir.

**Pasif güvenlik taraması — ilk kez ölçüldü (2026-09-19).** OWASP ZAP baseline (yalnız pasif; aktif tarama paylaşımlı örnekte yasak):

| Hedef                         | Sonuç                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Üretim (8 URL)                | **0 FAIL · 60 PASS · 7 WARN**                                                                                                                                                                                                        |
| Yerel geliştirme sunucusu     | **0 FAIL · 66 PASS · 1 WARN**                                                                                                                                                                                                        |
| Üretimdeki 7 WARN'ın dağılımı | CSP `style-src 'unsafe-inline'` (Tailwind/Radix satır içi stil üretiyor) · statik varlıklarda `Access-Control-Allow-Origin: *` ×4 (Vercel CDN varsayılanı) · `Cross-Origin-Embedder-Policy` yok ×2 · önbellek yönergeleri ×3 (bilgi) |

Yedisi de **bilgi düzeyinde** ve hiçbiri kimlik/yetki yüzeyine dokunmuyor; kayda geçmelerinin sebebi bir sonraki taramanın **yeni** bir satır çıkarıp çıkarmadığının anlaşılabilmesi. Aynı turda güvenlik başlıklarının altısı da canlıda tek tek doğrulandı (HSTS 2 yıl + `includeSubDomains` + `preload` dahil) — `PROJECT_STATE` §6.1'in kaydı **tutuyor**.

Ayrıca Supabase security advisor düzenli olarak kontrol edilmelidir. **2026-09-04'te ölçülen taban: 8 uyarı**, hepsi beklenen:

| Uyarı                                | Seviye | Neden kalıcı                                                                                                                   |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `workspace_documents` policy yokluğu | INFO   | Özellik ölü; tablo yetkisi de yok, çift korumalı (#148 → v1.6-01)                                                              |
| `current_user_administers_person`    | WARN   | Aşağıdaki altı satırın hepsi aynı lint: `0029`, "`authenticated` bu `SECURITY DEFINER` fonksiyonu çağırabiliyor"               |
| `current_user_has_membership`        | WARN   | RLS politikalarının tamamı çağırıyor; içeride `auth.uid()` kullandığı için çağıran yalnızca kendi üyeliğini sorgulayabilir     |
| `current_user_has_recovery_channel`  | WARN   | Yalnızca çağıranın kendi durumunu döndürür                                                                                     |
| `current_user_is_platform_operator`  | WARN   | Yalnızca çağıranın kendi durumunu döndürür                                                                                     |
| `current_user_must_change_password`  | WARN   | Yalnızca çağıranın kendi durumunu döndürür; okunamadığında `true` döner (fail-closed)                                          |
| `platform_organization_stats`        | WARN   | Operatör olmayan çağırana veri değil `null` döner                                                                              |
| `current_user_teaches_class`         | WARN   | v1.2-02'de eklendi. Yalnızca çağıranın kendi kapsamını döndürür: "ben bu sınıfa giriyor muyum"                                 |
| `current_user_attends_class`         | WARN   | v1.2-02'de eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_teaches_student`       | WARN   | v1.2-02'de eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_guards_student`        | WARN   | v1.2-03'te eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_guards_class`          | WARN   | v1.2-03'te eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_owns_student_record`   | WARN   | v1.2-04'te eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_can_record_attendance` | WARN   | v1.2-04'te eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `exam_ranking`                       | WARN   | v1.2-05'te eklendi. Yetkiyi içeride çözer; yetkisiz çağırana boş küme, yetkisiz satırlarda maskelenmiş kimlik döner            |
| `current_user_can_see_payment_plan`  | WARN   | v1.2-06'da eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                |
| `current_user_owns_membership`       | WARN   | v1.2-09'da eklendi. Kişisel kayıtların sahiplik kapısı; yalnızca çağıranın kendi kapsamını döndürür                            |
| `current_user_teaches_guardian`      | WARN   | v1.3'te eklendi. Yalnızca çağıranın kendi kapsamını döndürür                                                                   |
| `class_staff_names`                  | WARN   | v1.3'te eklendi. Yetkiyi içeride çözer; kapsamı olmayan çağırana boş küme döner                                                |
| `exam_participant_count`             | WARN   | v1.3'te eklendi. Sınavın kendi sayısını döndürür, okuyanın gördüğü satırların değil                                            |
| `link_student_account`               | WARN   | v1.4-00'da eklendi (#261). Çağıranın kurum/şube yöneticisi olduğunu içeride sınar; değilse `42501`                             |
| `unlink_student_account`             | WARN   | v1.4-00'da eklendi (#261). Aynı kapı                                                                                           |
| `link_guardian_account`              | WARN   | v1.4-00'da eklendi (#261). Aynı kapı                                                                                           |
| `unlink_guardian_account`            | WARN   | v1.4-00'da eklendi (#261). Aynı kapı                                                                                           |
| `record_attendance`                  | WARN   | v1.4-03'te eklendi (#268). Yetkiyi içeride sorar (`current_user_can_record_attendance` + şifre kilidi); değilse `42501`        |
| `record_exam_results`                | WARN   | v1.4-04'te eklendi (#270). Yetkiyi içeride sorar (kurum yöneticisi **veya** sınavın sınıfını okutan öğretmen); değilse `42501` |
| Sızmış şifre koruması kapalı         | WARN   | Pro plan gerektiriyor                                                                                                          |

**Bu listenin dışında bir uyarı çıkarsa incelenmelidir.**

> ⚠️ **Taban 2026-09-10'da yeniden ölçüldü ve belgedeki sayı sapmıştı: 19 değil 22.** Dağılım — **19** × `0029`, 1 × sızmış şifre koruması, 2 × `rls_enabled_no_policy`. Sapmanın sebebi bulundu: v1.3 üç yeni `SECURITY DEFINER` fonksiyonu `authenticated`'a açtı (`current_user_teaches_guardian`, `class_staff_names`, `exam_participant_count`) ve hiçbiri bu tabloya işlenmedi. Aşağıdaki "ders" tam olarak bunu söylüyordu ve **ikinci kez** atlandı; üçü de yukarıdaki tabloya eklendi.
>
> ✅ **Merge sonrası ölçüldü (2026-09-11, PR #269): 27 — tahminin aynısı, ikinci kez.** Dağılım: **24** × `0029` + 1 × sızmış şifre + 2 × `rls_enabled_no_policy`. Artan tek satır `record_attendance`; v1.4-02'nin `audit_row_change`'i **çıkmadı** ve bu beklenendi — tetikleyici fonksiyonu, `authenticated`'a `execute` verilmedi. Aynı turda `20260911010000` migration'ının üretimde uygulandığı da doğrulandı.
>
> ✅ **Merge sonrası ölçüldü (2026-09-11, PR #271): 28 — tahminin aynısı, üçüncü kez.** Dağılım: **25** × `0029` + 1 × sızmış şifre + 2 × `rls_enabled_no_policy`. `record_exam_results` listede çıktı; `enforce_exam_score_within_max` **çıkmadı** — `revoke all` tuttu, tıpkı v1.4-00'daki `membership_may_be_linked` gibi. Üç kez üst üste tutan bir tahmin, bu sayının artık kör bir sayaç değil **bileşimi bilinen bir taban** olduğunu söylüyor.
>
> ⛔ **Aşağıdaki tahmin gerçekleşti; kayıt geçmiş olarak bırakıldı (K-11).**
>
> 📌 **v1.4-04 için tahmin: 28.** `record_exam_results` `authenticated`'a açık ve listede **çıkmalı** (yetki kontrolü fonksiyonun içinde, `42501` ile); `enforce_exam_score_within_max` **çıkmamalı** — `revoke all` uygulandı ve tetikleyici fonksiyonu. **Bu bir tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#270 merge edildikten sonra** (**K-12**).
>
> ✅ **Merge sonrası ölçüldü (2026-09-10, PR #262): 26 — tahminin aynısı.** Dağılım: **23** × `0029` + 1 × sızmış şifre + 2 × `rls_enabled_no_policy`. Dört yeni fonksiyon (`link_/unlink_student_account`, `link_/unlink_guardian_account`) listede çıktı ve bu bilinçli — yetki kontrolü fonksiyonun içinde, `42501` ile. Beşincisi `membership_may_be_linked` **çıkmadı**: `revoke all` tuttu. Tahminin doğrulanması ayrıca şunu söylüyor: bu sayı artık kör bir sayaç değil, bileşimi bilinen bir taban.
>
> 📌 **v1.4-08 için tahmin: değişmez (28).** Dilim yeni fonksiyon açmıyor; iki mevcut `internal_*` fonksiyonunun gövdesini değiştiriyor ve ikisi de `authenticated`'dan revoke edilmiş durumda kalıyor. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#282 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-07 için tahmin: değişmez (28).** İki yeni fonksiyon `security definer` ama `authenticated`'dan **revoke** edildi ve yalnız `service_role`'a verildi — `0029` lint'i yalnız `authenticated`'ın çağırabildiklerini sayıyor. Aynı gerekçe v1.4-00'ın `membership_may_be_linked`'inde ve v1.4-04'ün `enforce_exam_score_within_max`'inde ölçülerek doğrulanmıştı. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#280 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-06 için tahmin: değişmez (28).** Dilim bir sütun, bir kısmi indeks, üç RPC gövdesi ve dört denetim tetikleyicisi ekliyor. Üç RPC **zaten listede değil** ve olmamalı: hiçbiri `security definer` değil (`DECISION_LOG` — ödeme yalnız yönetici ve velinin; definer olsaydı öğretmene açılırdı). **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#277 merge edildikten sonra** (**K-12**).
>
> ✅ **28 dokuzuncu kez ölçüldü (2026-09-13, v1.4 ara denetimi açılışında).** Dağılım değişmedi: **25** × `0029` + 1 × sızmış şifre + 2 × `rls_enabled_no_policy` (`internal_function_calls`, `workspace_documents`). Bu ölçüm bir merge sonrası değil, bir **denetim turunun taban okuması**.
>
> ✅ **28 on birinci kez ölçüldü (2026-09-13, #286 merge sonrası).** v1.4-09'un iki yeni `security definer` fonksiyonu (`enforce_single_default_branch`, `enforce_branch_is_empty_before_archive`) listede **çıkmadı** — tahmin tuttu. Üretimde ayrıca doğrulandı: `has_function_privilege('authenticated', …, 'execute')` ikisi için de **false**.
>
> ✅ **28 on ikinci kez ölçüldü (2026-09-13, #287 merge sonrası).** `enforce_subject_is_unused_before_archive` listede **çıkmadı** — `revoke` tuttu. Bu turda advisor API'si yerine lint'lerin hesaplandığı **şema olguları** ölçüldü: `0029` için 25, `rls_enabled_no_policy` için 2 (`internal_function_calls`, `workspace_documents`), üçüncüsü dokunulmamış bir Auth ayarı.
>
> ✅ **29 ölçüldü (2026-09-13, #289 merge sonrası) — bilerek bozulan tahmin tam beklenen yerde bozuldu.** Dağılım: **26** × `0029` + 1 sızmış şifre + 2 × `rls_enabled_no_policy`. `feed_post_authors` listede, üç kardeşiyle (`class_staff_names`, `exam_ranking`, `exam_participant_count`) birlikte.
>
> ✅ **29 iki kez daha ölçüldü (2026-09-13, #291 ve #293 merge sonrası).** İkisinde de migration yoktu; sayı beklendiği gibi sabit kaldı.
>
> ✅ **30 ölçüldü (2026-09-14, #294/#295/#296/#297 merge sonrası) — bilerek bozulan tahmin yine tam beklenen yerde bozuldu.** Dağılım: **27** × `0029` + 1 sızmış şifre + 2 × `rls_enabled_no_policy`. `current_user_can_record_homework` listede; ikinci migration'ın sütunu ve tetikleyicisi hiçbir uyarı üretmedi.
>
> ✅ **34 ölçüldü (2026-09-14, #300 merge sonrası) — düzeltilmiş tahmin tuttu.** Şema olguları: `0029` için **30** (üç yeni definer fonksiyon listeye girdi), `rls_enabled_no_policy` için **3** (`workspace_documents`, `internal_function_calls`, `account_link_codes`), artı 1 sızmış şifre. Tahminin ilk hâli (32) yanlıştı ve yanlışlığı **merge''den önce** görüldü, çünkü sayı tahmin edilmeyip türetilmişti.
>
> ✅ **34 ölçüldü (2026-09-14, #301 merge sonrası) — tahmin tuttu.** `internal_begin_account_switch` listede **çıkmadı**; üretimde ayrıca doğrulandı: `has_function_privilege('authenticated', …)` **false**. `internal_*` kalıbı (revoke + yalnız `service_role`) dördüncü kez ölçülmüş oldu.
>
> ✅ **35 ölçüldü (2026-09-14, #302 merge sonrası) — tahmin tuttu.** `0029` için **31**, `rls_enabled_no_policy` için 3, artı 1 sızmış şifre. `my_linked_accounts` listede ve olması gerekiyor: menünün okuduğu satırlar çağıranın RLS''inde yok. Üretimde ayrıca doğrulandı — `authenticated` çalıştırabiliyor, **`anon` çalıştıramıyor**.
>
> 📌 **v1.4-17'nin istemci PR''ı için tahmin: değişmez (35).** Dilimin bu yarısında **migration yok**; çıktı yalnız istemci kodu ve vitest. Test advisor üretmez.
>
> 📌 **v1.4-17 (üçüncü PR) için tahmin: 34 → 35.** `my_linked_accounts()` `security definer` **ve** `authenticated`''a açık olmak zorunda: menünün okuduğu satırlar (`organization_memberships`, `organizations`) çağıranın RLS''inde yok. Alternatifi `organization_memberships`''e politika eklemekti ve reddedildi — o politika üyeliğin tüm satırını açardı. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **üçüncü PR merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-17 (ikinci PR) için tahmin: değişmez (34).** Tek yeni fonksiyon `internal_begin_account_switch` ve `authenticated`''dan **revoke** edilip yalnız `service_role`''a veriliyor — `0029` yalnız `authenticated`''ın çağırabildiklerini sayıyor. Aynı gerekçe `internal_change_member_role` ve `internal_remove_member`''da ölçülerek doğrulanmıştı. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **ikinci PR merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-17 (ilk PR) için tahmin: 30 → 34.** Üç yeni `security definer` + `authenticated` fonksiyon (`current_user_shares_person`, `issue_account_link_code`, `link_accounts`) `0029`'u 27'den **30**'a çıkarır; `account_link_codes` RLS''i açık ve politikasız olduğu için `rls_enabled_no_policy` 2'den **3**'e çıkar (`internal_function_calls` ve `workspace_documents` ile aynı kalıp). Artı 1 sızmış şifre = **34**.
>
> 🔴 **Bu, tasarımda söylediğim sayının düzeltmesi.** Tasarımı sunarken "30 → 32" demiştim ve **iki uyarıyı saymamıştım**: üçüncü fonksiyonu (`issue_account_link_code`) ve politikasız tablonun kendi lint''ini. Sayı tahmin edilmedi, **türetildi** — ve türetme yazılmadığında yanlış olduğu ancak merge sonrası görülürdü. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **bu dilimin ilk PR''ı merge edildikten sonra** (**K-12**).
>
> ✅ **30 ölçüldü (2026-09-14, #298 merge sonrası) — tahmin tuttu.** Dağılım: **27** × `0029` + 1 sızmış şifre + 2 × `rls_enabled_no_policy`. Üç yeni rapor fonksiyonu listede **çıkmadı**. Üretimde ayrıca tek tek doğrulandı: üçü de `prosecdef = false`, `authenticated` çalıştırabiliyor, **`anon` çalıştıramıyor**. Yani `security invoker` kalıbı artık ölçülmüş bir tabandır: toplam fonksiyonu advisor sayısını büyütmeden yazılabilir.
>
> 📌 **v1.4-16 için tahmin: değişmez (30).** Dilim üç yeni fonksiyon ekliyor ama üçü de **`security invoker`** — `0029` lint'i yalnız `security definer` olanları sayıyor. Ölçülmüş emsal: `payment_overview_counts`, `student_attendance_counts` ve `student_latest_exam_scores` da invoker ve **hiçbiri listede değil**. Sayı 31 olursa bu kalıbı yanlış okudum demektir. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#278'in PR'ı merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-15 için tahmin: 29 → 30.** `current_user_can_record_homework(uuid)` `security definer` **ve** `authenticated`'a açık olmak zorunda: RLS politikası içinden `homework_assignments` satırına bakıyor ve politika kendisi o tablonun RLS'ine tabi olurdu. `current_user_can_record_attendance` tam olarak bu yüzden listede ve bu fonksiyon onun aynası. Dilimin ikinci migration'ı yalnız bir sütun ve tetikleyici ekliyor; ikisi de `0029` üretmez. Beklenen dağılım: **27** × `0029` + 1 + 2. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#294 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-13 için tahmin: değişmez (29).** Dilimin **migration'ı yok** — şema eksiksizdi. Çıktı yalnız bir pgTAP testi; test advisor üretmez.
>
> 🔴 **v1.4-12 için tahmin: 28 → 29. Sayı BİLEREK artıyor ve on iki turluk seri burada bitiyor.**
>
> Sebep `feed_post_authors(uuid[])`: `security definer` **ve** `authenticated`'a açık olmak **zorunda**, çünkü işi tam olarak "RLS'in vermediği bir veriyi kontrollü biçimde vermek". `profiles` bir öğrenciye, veliye veya öğretmene başka bir üyenin adını vermiyor (bilinçli sınır, #228); duyurunun yazarının adı ise görünmek zorunda. `class_staff_names`, `exam_ranking` ve `exam_participant_count` aynı ailedendir ve üçü de o 25'in içinde.
>
> ⚠️ **Artışın kendisi bir uyarı değil, artışın açıklanamaması uyarıdır.** Bu satır o açıklamadır: beklenen yeni dağılım **26** × `0029` + 1 sızmış şifre + 2 × `rls_enabled_no_policy`. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#288 merge edildikten sonra** (**K-12**). Merge sonrası 29'dan **başka** bir sayı çıkarsa, fark bu fonksiyon değildir ve ayrıca incelenir.
>
> 📌 **v1.4-11 için tahmin: değişmez (28).** Dilim bir yeni `security definer` fonksiyon açıyor (`enforce_subject_is_unused_before_archive`) ama tetikleyici fonksiyonu ve `revoke all … from public, anon, authenticated` uygulandı. Kalanı `subjects` üzerindeki denetim/yayın tetikleyicileri; tetikleyici `0029` üretmez. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#287 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4 ara denetimi migration'ı için tahmin: değişmez (28).** Tur yeni fonksiyon açmıyor: `class_teachers` ve `schedule_entries`'e denetim/yayın tetikleyicileri takıyor ve `platform_organization_stats`'ı `create or replace` ile genişletiyor. O fonksiyon **zaten 25'in içinde** — yeniden yazılması sayıyı değiştirmez, çünkü lint fonksiyonun varlığını ve yetkisini sayıyor, gövdesini değil. Tetikleyici fonksiyonları `authenticated`'a açık değil. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **ara denetim PR'ı merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-09 için tahmin: değişmez (28).** Dilim iki yeni `security definer` fonksiyon açıyor (`enforce_single_default_branch`, `enforce_branch_is_empty_before_archive`) ama ikisi de **tetikleyici fonksiyonu** ve ikisinde de `revoke all ... from public, anon, authenticated` var — `0029` yalnız `authenticated`'ın REST üzerinden çağırabildiklerini sayıyor. Aynı gerekçe v1.4-00'ın `membership_may_be_linked`'inde, v1.4-04'ün `enforce_exam_score_within_max`'inde ve v1.4-07'nin iki `internal_*` fonksiyonunda **ölçülerek** doğrulandı. Dilimin RLS politikaları da lint üretmez: o lint fonksiyon sayıyor, politika değil. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#284 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-10 için tahmin: değişmez (28).** Dilim yeni bir `SECURITY DEFINER` fonksiyon açmıyor: bir sütun, bir RLS politikası ve `guardians` + `student_guardians` için denetim/yayın tetikleyicileri ekliyor. RLS politikası `0029` lint'ini üretmez — o lint fonksiyonları sayıyor, politikaları değil. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#275 merge edildikten sonra** (**K-12**).
>
> 📌 **v1.4-05 için tahmin: değişmez.** Dilim yeni bir `SECURITY DEFINER` fonksiyon açmıyor; `homework_assignments`'a yalnız denetim ve yayın tetikleyicileri takıyor. Tetikleyici fonksiyonları (`audit_row_change`, `broadcast_organization_change`) `authenticated`'a açık değil ve zaten listede yoklar. **Tahmindir, ölçüm değil** (**K-03**). Sahibi: denetleyen. Kontrol noktası: **#273 merge edildikten sonra** (**K-12**).
>
> ✅ **Önceki taban 2026-09-07'de ölçülmüştü: 19.** Dağılım — 16 × `0029` (yukarıdaki `SECURITY DEFINER` listesi), 1 × sızmış şifre koruması (Pro plan, §5'te kabul edilmiş), 2 × `rls_enabled_no_policy`.
>
> Sayı v1.2 boyunca **18** idi ve v1.2-17'de **19** oldu. Artan şey `internal_function_calls`: RLS açık, politika **yok** — ve bu bilinçli. O tabloyu yalnızca `service_role` okuyup yazıyor; RLS açık + politika yok = `authenticated` ve `anon` için kapalı. İkinci `rls_enabled_no_policy` öteden beri `workspace_documents` (§5'te kabul edilmiş ölü tablo).
>
> ⚠️ **Ders:** v1.2-17 tabanı bir artırdı ve kayıt güncellenmedi; fark v1.2-22 kapanış denetiminde yakalandı. `SECURITY DEFINER` bir fonksiyon veya politikasız bir tablo ekleyen dilim, bu sayıyı da günceller.
>
> ✅ **17 sayısı doğrulandı (2026-09-05, v1.2-06/07/08 merge edildikten sonra).** `current_user_can_see_payment_plan` listede çıktı; v1.2-07 ve v1.2-08 yeni `authenticated` fonksiyonu eklemedi, beklendiği gibi. Ayrıca ölçüldü: `authenticated`'a açık **sıfır** trigger fonksiyonu var — `set_attendance_recorder` ve `set_homework_assigner` üzerindeki revoke'lar tutuyor.
>
> ✅ **16 sayısı da doğrulanmıştı (v1.2-05 merge edildikten sonra).**
>
> ✅ **15 sayısı da doğrulanmıştı (v1.2-04 merge edildikten sonra).** İki yeni yoklama yardımcısı listede çıktı; `set_attendance_recorder` **çıkmadı** — trigger fonksiyonu olduğu için `authenticated`'a hiç açılmamıştı ve revoke'un tuttuğunu bu doğruluyor. **v1.2-05 ile beklenen sayı 16** (`exam_ranking`) — **henüz doğrulanmadı**, merge sonrası advisor yeniden çalıştırılmalı.
>
> ✅ **13 sayısı da doğrulanmıştı (v1.2-03 merge edildikten sonra).** İki yeni veli yardımcısı listede çıktı, beklenmeyen uyarı yok. **v1.2-04 ile beklenen sayı 15** (iki yeni yoklama yardımcısı) — **henüz doğrulanmadı**, merge sonrası advisor yeniden çalıştırılmalı.
>
> ✅ **11 sayısı da doğrulanmıştı (v1.2-02 merge edildikten sonra).** Advisor çalıştırıldı; üç yeni yardımcının üçü de listede çıktı ve beklenmeyen tek bir uyarı yok. **v1.2-03 ile beklenen sayı 13** (iki yeni veli yardımcısı) — bu sayı **henüz doğrulanmadı**, merge sonrası advisor yeniden çalıştırılmalı.
>
> ⚠️ **Sayı önce 8'den 11'e çıkmıştı (v1.2-02).** RLS politikalarının çağırdığı her `SECURITY DEFINER` yardımcı bu uyarıyı üretiyor; üç yeni kapsam yardımcısı da üretecek. **Üç satır beklentidir, ölçüm değil** — merge sonrası advisor çalıştırılarak doğrulanmalıdır. Yardımcıların `authenticated`'a açık olması zorunlu: RLS politikası onları çağıranın yetkisiyle değerlendiriyor, yetki kaldırılırsa kapsam çözümü kırılır (`current_user_has_membership` satırındaki gerekçenin aynısı).

**Sonradan düzeltme (2026-09-04):** Bu liste önceden **üç** uyarı sayıyordu ve yanlıştı — advisor sekiz döndürüyordu. Sebep bizim bir değişikliğimiz değil: Supabase'in `0029` lint'i genişledi ve artık `authenticated` tarafından çağrılabilen **her** `SECURITY DEFINER` fonksiyonunu işaretliyor, yalnızca `current_user_has_membership`'i değil. Altısı da tek tek okundu; hepsi tasarım gereği. Eski liste yerinde bırakılmadı çünkü bir envanter değil **kontrol listesiydi**: "listede olmayan uyarı çıkarsa incele" kuralı, listenin eksik olduğu her gün işlemez hâle geliyordu.

---

## 7. Auth e-posta gönderimi — seçenekler ve kısıtlar

Şu an Supabase'in paylaşımlı SMTP'si kullanılıyor. Aşağıdaki üç yol değerlendirildi; **karar henüz verilmedi**, verildiğinde `DECISION_LOG.md`'ye ADR olarak yazılacaktır.

### A. Kişisel Gmail hesabı (SMTP)

Supabase paneline `smtp.gmail.com:587` ve bir **Gmail Uygulama Şifresi** girilir. Hesap şifresi değil; Uygulama Şifresi ayrı üretilir ve iki adımlı doğrulama açık olmalıdır.

- ✅ Bugün kurulabilir, ek maliyet yok, Gmail'in SPF/DKIM kayıtları teslimatı makul tutar
- ✅ Supabase'in saatlik limiti devreden çıkar; limit artık Gmail'inki olur (günlük birkaç yüz mail)
- ⚠️ **Gönderen adresi kişisel olur.** Dershane yöneticisi "ORBIT şifre sıfırlama" mailini bir şahsın Gmail adresinden alır; kurumsal görünmez ve spam ihtimalini artırır.
- ⚠️ Uygulama Şifresi Supabase ayarlarında saklanır. Sızarsa o hesap adına **mail gönderilebilir** (okunamaz — Uygulama Şifresi yalnızca SMTP kapsamındadır).
- ⚠️ Google, otomatik/toplu gönderimi kendi kullanım şartlarında teşvik etmiyor; hesap kısıtlanabilir.

### B. İşlemsel e-posta sağlayıcısı, alan adı olmadan

Brevo veya Mailjet gibi servisler, alan adı sahibi olmadan **doğrulanmış bir gönderen e-posta adresi** ile gönderime izin verir (ücretsiz katmanlarda günlük birkaç yüz mail).

- ✅ Gerçek işlemsel altyapı: teslimat raporu, bounce yönetimi, DKIM
- ✅ Kişisel Gmail hesabı riske girmez
- ⚠️ Gönderen adresi yine kişisel bir adres olur; kurumsal görünüm sağlamaz

### C. Kendi alan adı + işlemsel sağlayıcı

`orbit.app` benzeri bir alan adı alınır, DNS'e SPF/DKIM kayıtları eklenir, Resend/SendGrid/Brevo üzerinden `destek@...` adresinden gönderilir.

- ✅ Tek profesyonel çözüm; teslimat, güven ve marka açısından doğru olan bu
- ⚠️ Alan adı yıllık ücret gerektirir (sıfır bütçe hedefiyle çelişen tek madde)

### Değerlendirme

A ve B, pilot öncesi geçici çözümlerdir; ikisi de gönderen adresi sorununu çözmez. C, ticarileşme kapısıyla (`ROADMAP.md` v2.0) birlikte ele alınmalıdır.

**Hangisi seçilirse seçilsin, Supabase'in yerleşik SMTP'si ilk gerçek kurum davetinden önce terk edilmelidir.**

### Karar (2026-10-13) — A seçildi, ORBIT adresine geçilecek

Kurum sahibi **A**'yı seçti (kendi Gmail'i, uygulama şifresi) ve ORBIT için adres alınınca değiştirilecek. Kayıt: `DECISION_LOG.md` — "E-posta Edge fonksiyonlarından SMTP ile gider".

| Nerede                                             | Ne                                                                        | Ne taşır                                                                                                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase → Authentication → Emails → SMTP Settings | `smtp.gmail.com:587`, gönderen adı `ORBIT`, kullanıcı başına 60 sn aralık | GoTrue'nun kendi e-postaları: gerçek adresli hesabın sıfırlaması. **Kuruldu ve canlıda denendi (2026-10-13).** Saatlik e-posta sınırı kendiliğinden 30'a çıktı |
| Supabase → Edge Functions → Secrets                | `SMTP_*` (bölüm 3.3) — **port 465**                                       | Edge fonksiyonlarının e-postaları: kurtarma kodu ve numarayla girenin sıfırlama bağlantısı. Edge'den 587 kapalı                                                |

ORBIT adresine geçerken iki satır da güncellenir; kodda değişiklik yok.

> **Gönderim defteri (2026-10-14, göç `20261103000000`):** her e-posta `email_deliveries`'e bir satır yazar — hesap, tür (kurtarma kodu / şifre sıfırlama), sonuç, sebep. Adres, kod ve bağlantı tutulmaz; 30 günden eski satırlar **bir sonraki gönderimde** silinir. **Sonradan düzeltme (2026-10-21):** _"30 gün sonra silinir"_ diyordu; arka planda çalışan bir temizlik yok, gönderim olmazsa eski satırlar kalır. Gerçek saklama süresi işi ana planın Faz 2'sinde (saklama süreleri). Kurum yöneticisi Ayarlar → Üyeler'de her üyenin kurtarma adresi olup olmadığını ve son e-postasının sonucunu görür. Fonksiyon kayıtları ücretsiz planda ~1 gün tutulduğu için kalıcı iz burasıdır.
>
> **Teşhis (2026-10-14):** Edge gönderiminin sonucu fonksiyon kayıtlarında okunur (Supabase → Edge Functions → Logs). Başarı `[mailer] gönderildi` yazar; hata takıldığı adımı taşır: `smtp_timeout_connect` (sunucuya ulaşılamadı), `smtp_535` (kullanıcı adı ya da uygulama şifresi yanlış), `smtp_timeout_greeting` vb. İlk canlı denemede (2026-10-14) e-posta gönderilmiş ama **Spam**'e düşmüştü; kayıtta iz yoktu çünkü başarı yazılmıyordu ve bu, gönderimin takıldığı yanlış teşhisine yol açtı. Ayrıca süre sınırı bağlanma adımını kapsamıyordu — bağlanamayan bir gönderim gerçekten iz bırakmadan kaybolurdu.

### Tavsiye (2026-08-26) — henüz karar değil

**Şimdi kurulmasın.** E4'ün maddelerinin çoğu maili beklemiyor ve mailsiz yarısı zaten yapıldı (#95 · #96 · #97 · #98). Sağlayıcı yalnızca **doğrulama ve kurtarma linkinin gönderimi** için gerekli.

Vakti geldiğinde **B (Brevo/Mailjet, alan adsız)**, A'ya (kişisel Gmail) tercih edilmeli. A'nın tek avantajı on dakikalık kurulum; karşılığında Supabase ayarlarına kişisel bir Gmail uygulama şifresi konur ve sızarsa **o kişi adına mail gönderilebilir**. B ücretsiz katmanda bounce yönetimi ve DKIM veriyor, kişisel hesabı riske atmıyor.

**Ama asıl mesele gönderen adresi ve bu, şifre sıfırlama maili için sıradan bir marka sorunu değil.** Dershane yöneticisi "şifrenizi sıfırlayın" bağlantısını kişisel bir Gmail adresinden alırsa, ona **oltalama e-postasına güvenmeyi öğretmiş oluruz**. Pilot gerçekleştiğinde C'ye (kendi alan adı) geçilmesinin asıl gerekçesi budur; marka görünümü ikincildir.
