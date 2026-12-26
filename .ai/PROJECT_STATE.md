# PROJECT_STATE.md — ORBIT

> Ürün tanımı, roller, teknoloji yığını ve klasör yapısı burada yaşar. Giriş noktası ve hangi soru için hangi dosyanın okunacağı: kökteki `AGENTS.md`.
>
> **Durum:** ONAYLI MVP MİMARİSİ (Keşif Mülakatı Tamamlandı).

---

## 1. Ürün Tanımı & MVP Kapsamı

**ORBIT** — Devlet kısıtlılıkları gerektirmeyen özel eğitim kurumları (LGS/YKS kurs merkezleri, butik etüt merkezleri, özel dil kursları) için tasarlanmış; müşteri görüşmeleri ve saha doğrulaması için optimize edilmiş yalın CRM, sınıf ve öğrenci yönetim platformu.

### 🎯 MVP (Faz 1) Kapsamı:

1. **Sınıf & Grup Yönetimi:** Sınıf adı, program türü, mentor öğretmen ve öğrenci kontenjanı. ⚠️ **Derslik bu maddeden çıkarıldı (v1.4-02, 2026-09-11):** derslik sınıfın değil **ders programının** özelliğidir — aynı sınıf farklı saatlerde farklı derslikte olabilir. Karşılığı **v1.4-11**'de (`DECISION_LOG` — "Kontenjan sınıfın, derslik programın özelliğidir").
2. **Öğrenci Yönetimi:** Ad-Soyad, Öğrenci No, Sınıf, Telefon, Veli Adı, Veli Telefonu.
3. **Müşteri Doğrulama Odaklı Rol Arayüzü:** Auth bariyeri olmadan 4 farklı rol (Admin, Öğretmen, Öğrenci, Veli) arasında tek tıkla geçiş yapılabilen, saha testine ve demo sunumlarına uygun arayüz. ⚠️ **Sonradan düzeltme (2026-09-19):** bu madde **v1.0'ı** anlatıyor ve v1.1'den beri geçerli değil. Rol geçişi kaldırıldı; rol artık `organization_memberships` satırından ve gerçek Supabase oturumundan geliyor. Rolleri tek tıkla gezen arayüz yalnız **demo modunda** var (`__ORBIT_DEMO_MODE__`, üretim paketinde sabit `false`) ve orada da giriş ekranındaki rol kartlarıyla sınırlı. Aynı kişinin iki gerçek hesabı arasındaki geçiş ayrı bir özelliktir ve şifre ister (`v1.4-17`).
4. **İzole Mock Veri Katmanı:** Müşteriye sunum yaparken kurumun dolu gözükmesini sağlayan, `isMock: true` olarak bayraklanmış ve istendiğinde tek tıkla sıfırlanabilen gerçekçi örnek veriler. ⚠️ **Sonradan düzeltme (2026-09-19):** `isMock` bayrağı hiç var olmadı; ayrım **derleme zamanında** yapılıyor (`educationData.ts` her ihracı `isDemoMode ? demo : []` kalıbında sarıyor, #144). Gerçek modda bu katman **boş dizi**; demo veri kümesi üretim paketinden eleniyor. 🔴 **Ve bunun bir bedeli ölçüldü (`ROADMAP` §4.23 B3):** Genel Bakış ekranları hâlâ bu katmandan besleniyor, yani gerçek kurumda kalıcı olarak `0` gösteriyorlar — kurumlar boşken doğru olan bu davranış, veri girilince yalana döndü (**K-28**). Düzeltmesi `v1.5-22`.

### 🚫 Faz 1 Kapsam Dışı (Non-Goals):

- Karmaşık Auth / Şifreleme (Müşteri görüşmeleri aşamasında gereksiz sürtünmeyi önlemek için)
- n8n / Zapier webhook entegrasyonları
- Otomatik SMS / WhatsApp / E-posta gönderim API'leri
- Online ödeme ağ geçitleri (Iyzico, Stripe vb.)

---

## 2. Ekip Dinamiği & Geliştirme Kültürü

- **Ekip:** ~~1 Kişi (Arda)~~ **İki geliştirici** (kurucu Arda Bülent + yazılımcı ortak, 2026-10-19) ve YZ ajanları. Kim ne yapar: `CONTRIBUTING.md`. _(Sonradan düzeltme 2026-10-21.)_
- **Kullanılan YZ Araçları:** Claude Code, Codex, Antigravity.
- **Hedef Takvim:** ~~Birkaç gün içinde Vercel üzerinde yayına çıkacak MVP.~~ **Sonradan düzeltme (2026-12-04):** canlı 2026-08'den beri yayında; ilk gerçek kurumla açılış hedefi **sekiz haftalık pilot planı** (2026-12-03, `ROADMAP.md` §4.27 "Sıra kararı (2026-12-03)"). Bütçe ilkesi orada: önce ücretsiz, Supabase Pro yalnız tetikleyicide (C4).
- **Bütçe:** 0₺ (Tamamen ücretsiz katmanlar). ⚠️ **Bu kısıt v1.5'te karara açıldı (2026-09-16):** `ROADMAP` §4.12'nin tetikleyici tablosu _"Supabase Pro → ilk gerçek kurum verisi girmeden önce"_ diyor ve ölçüldü — organizasyon planı bugün `free`, yani **otomatik yedek de PITR de yok.** İkisi birlikte doğru olamaz; karar `v1.5-08`'e bağlandı. Pilot, gerçek çocuk verisini geri dönüşü olmayan bir veritabanına koymak demektir.
- **Çalışma Prensibi:** Tek doğruluk kaynağı (`.ai/`), tür önekli dal, PR, bir insan onayı ve birleştirme (squash şartı 2026-12-04'te kalktı). Kurallar: `CONTRIBUTING.md` ve `AGENTS.md`.
- **Karar Alma İlkesi (Graph-First):** Herhangi bir kod yazılmadan önce problem 6 Boyutlu Graf Haritası (Teknik Tipler/State/DB, Ticari Bütçe, Hata/Fallback, KVKK/Gizlilik, Pik Yük/Darboğaz, Güvenlik) olarak analiz edilir; risk varsa proaktif itiraz (pushback) yapılır.

---

## 3. Kullanıcı Rolleri & Erişim Modeli (RBAC)

1. **Kurum Yöneticisi (admin):** Kurum genel görünümü, tüm sınıflar, tüm öğrenciler, yoklama ve operasyon ayarları.
2. **Öğretmen (teacher):** Kendi sınıfları, ders programı, yoklama alma, öğrenci listeleri.
3. **Öğrenci (student):** Kendi sınıfı, kişisel ders programı, sınav ve ödev görünümü.
4. **Veli (parent):** Bağlı öğrencinin devam durumu, ders programı ve kurum duyuruları.

---

## 4. Teknoloji Yığını (Stack)

> **Sonradan düzeltme (2026-09-16):** Bu listenin sürüm numaraları dört yerde eskimişti (Vite 7.1, TypeScript 5.9, Vitest 2.1, ESLint 9) ve aşağıdakiler **yüklü paketlerden okunarak** düzeltildi. Sebep yapısaldı ve kayda geçiyor: `AGENTS.md`'nin "Belgeyi güncel tutmak" listesinde **bağımlılık/yığın değişikliği için bir satır yok** — yani bu bölümü güncelleyecek bir tetikleyici hiç tanımlanmamıştı. Dependabot sürümleri yükseltiyor, burayı kimse güncellemiyor (**K-06** + **K-21**).

> **Sonradan düzeltme (2026-10-23):** kayıt denetiminde yüklü paketlerden ve test koşusundan yeniden okundu. Eskimiş dört bilgi düzeltildi: Vite 7.3 → **8.3**, React 19.2 → **19.3**, test sayıları (2026-09-18 → 2026-10-23), "gerçek veri Faz 3'te" (2026-08-29'dan beri canlıda gerçek oturum ve veri). Eklenti satırı da düzeltildi: #496 `pgcrypto`/`uuid-ossp`/`pg_stat_statements`'ı "göçle açılan" diye yazmıştı; üçü Supabase'in varsayılanı, göçle açılan tek eklenti `pg_cron`. Bu satırın bir daha eskimemesi için göçlerdeki her `create extension` ve `cron.schedule`'ın burada adıyla geçmesini `supabase/tests/deployment/extensionsAreDocumented.test.ts` zorlar.

- **Frontend:** Vite 8.4 + React 19.3 + TypeScript 6.0 (2026-12-04'te yüklü paketlerden okundu)
- **Yönlendirme:** `wouter` 3.13 (~~pnpm patch: `patches/wouter@3.7.1.patch`~~ — **sonradan düzeltme 2026-12-04:** yama ve `patches/` klasörü artık yok)
- **UI & Stil:** Radix UI + Tailwind CSS v4 + shadcn/ui (`components.json`) + Lucide Icons + Sonner Toast
- **Yazı tipleri:** `@fontsource-variable/dm-sans`, `/manrope`, `/plus-jakarta-sans` 5.3.0 — siteyle aynı adresten (2026-10-23, #494; Google Fonts kalktı)
- **Postgres eklentileri:** Supabase varsayılanı `pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault` · **göçle açılan:** `pg_cron` (2026-10-23, #495), `pg_net` (2026-12-05, A3c: veritabanının saatlik hata özeti için sunucu fonksiyonunu çağırması)
- **Zamanlanmış işler (`pg_cron`):** `orbit-saklama-temizligi` — her gün 00:00 UTC, 30 günü dolan kayıtları siler ve sildiğini platform denetim kaydına yazar (#495, #496; U5a 2026-12-07: form yanıtları 1 yıl, gönderim denemeleri 1 gün; D1 2026-12-13: okunmuş bildirim 90 gün, okunmamış 1 yıl, denetim kaydı 1 yıl; D1b: geçen eğitim yılının 26 haftası dolmuş yoklama ayrıntısı `attendance_monthly_summaries`'e aylık sayı olarak döner; süreler `retention_rules` tablosundan okunur) · `orbit-saklama-uyarisi` — ayın 1'i 06:00 UTC (09:00 TR), önümüzdeki 35 günde süresi dolacak denetim kaydı ve form yanıtı varsa kurum geneli yöneticiye bildirim (tür `retention`, D1 2026-12-13); ayrıntı `PLATFORM_SETTINGS.md` §3.4 · `orbit-haftalik-rapor-bildirimi` — her pazartesi 03:00 UTC (06:00 TR), açık kurumların aktif üyelerine "Haftalık raporunuz hazır" bildirimi, haftada bir kez (2026-12-02) · `orbit-hata-ozeti` — saatte bir (23. dakika), yeni ekran hatası varsa `hata-ozeti` fonksiyonu kurum sahibine gruplu, seviyeli e-posta atar; yoksa hiçbir şey yapmaz (A3c, 2026-12-05); yavaşlayan işlem de bu e-postaya girer (A3d) · `orbit-odeme-hatirlatmasi` — her gün 06:00 UTC (09:00 TR), ödenmemiş taksit için veliye uygulama içi hatırlatma: vadeden 3 gün önce, vade günü, gecikmede bir kez; kurum kapatabilir (U7, 2026-12-06) · `orbit-haftalik-sorgu` — pazartesi 06:07 UTC (09:07 TR), aynı fonksiyondan en çok süre harcayan 10 sorgunun haftalık e-postası; `pg_stat_statements` sayaçlarının haftalık fotoğrafıyla farkı (A3e, 2026-12-05) · `orbit-kurulum-erisimi-suresi` — her saatin 17. dakikası, süresi dolan ORBIT kurulum erişimlerini kapatır (üyelik askıya, oturumlar kapanır, giriş kalıcı engellenir; K2b, 2026-12-07)
- **PDF okuma:** `pdfjs-dist` 6.5 (Mozilla, Apache-2.0) — yalnız "Yeni öğretim yılı" bölümünde, PDF seçilince yüklenir; programın metnini tarayıcıda çıkarır, dosya hiçbir yere gönderilmez (PR D, 2026-12-24, kurum sahibi onayladı: "Metin + PDF, tarayıcıda")
- **QR çizimi:** `qrcode-generator` 2.0.4 (MIT, bağımlılıksız) — yalnız QR yoklamada tahtadaki kodu çizer; ağa çıkmaz (U8, 2026-12-06, kurum sahibi onayladı)
- **Form / Doğrulama:** `react-hook-form` + `zod`
- **Yapay zekâ:** `@anthropic-ai/sdk` 1.20.0 (geliştirme bağımlılığı; sürümü `_shared/deps.ts` ile eşit tutulur) — yalnız `ai-student-insight`, `ai-institution-insight` (YZ2), `ai-similar-questions` (YZ3, 2026-12-13), `ai-explain-question` (C3, 2026-12-24) ve `ai-curriculum-review` (PR D, 2026-12-24) sunucu fonksiyonları kullanır, istemciye girmez (6.6, 2026-12-12, kurum sahibi onayladı)
- **Supabase istemcisi:** `@supabase/auth-js`, `postgrest-js`, `functions-js`, `realtime-js` 2.119 — `supabase-js` yerine alt paketler; dosya depolama (`storage-js`) hiç yüklenmez, canlı kanal yalnız panelin parçasında (2026-11-30, ana plan 4.4; karar `DECISION_LOG.md` "Supabase istemcisi alt paketlerden kurulur")
- **Sunucu State:** `@tanstack/react-query` v5 · `@tanstack/react-query-persist-client` 5.108 (R1b-1, 2026-12-13, kurum sahibi onayladı): kişiye bağlı 12 saatlik tarayıcı kopyası, IndexedDB'ye kendi bağdaştırıcımızla (`lib/offlineCopy/`)
- **Veri Saklama:** Supabase Postgres (eu-central-1, Frankfurt — karar: `DECISION_LOG.md` "Veri şimdilik Supabase'de (Frankfurt) kalır"), yetki RLS'te; demo kipi yerel örnek veriyle çalışır
- **Test:** Vitest 5.1 — 158 dosya, **1540 test** + pgTAP **116 dosya, 1623 iddia** (2026-12-04'te koşuldu; önceki ölçüm 2026-10-25: 134/1399 + 100/1451) + HTTP zincir testleri (`create_member_chain.sh`, `bulk_accounts_chain.mjs`)
- **Uçtan uca test:** `@playwright/test` 1.66 (geliştirme bağımlılığı; yalnız Chromium) — `e2e/`, dört rolün 14 senaryosu ve her testin arkasında anormallik nöbetçisi; her PR'da `Uçtan Uca Testler` iş akışı, yerel Supabase + tohumla (T1, 2026-12-11, kurum sahibi onayı; ayrıntı `e2e/README.md`)
- **Edge Functions:** ~~12~~ ~~13~~ ~~15~~ ~~16~~ ~~17~~ ~~18~~ ~~19~~ ~~20~~ ~~21~~ 22 (Deno; 2026-12-24 PR D: `ai-curriculum-review` · C3: `ai-explain-question` · 2026-12-13 6.6 YZ3: `ai-similar-questions` · YZ2: `ai-institution-insight` · 2026-12-12 6.6: `ai-student-insight` · 2026-12-07 U5a: `form-public` · K2b: `setup-access` · **sonradan düzeltme 2026-12-06:** G1a-1 `first-login` sayılmamıştı, G1b-1 `create-guardian-account` eklendi) — kimlik ve hesap işleri, bir de oturumsuz sağlık adresi `saglik` (A3, 2026-12-05: dışarıdaki bekçi veritabanının cevap verip vermediğine bakar); liste `supabase/functions/` · **2026-12-05 (A3c):** zamanlayıcının parolayla çağırdığı `hata-ozeti` (saatlik hata özeti e-postası; metni `_shared/errorDigestMail.ts`)
- **Göçler:** 143 (2026-12-04; 2026-10-25'te 128; birleşince canlıyla eşit, sayıyı `migrationOrderIsMonotonic.test.ts` tutar)
- **Kod Kalitesi:** ESLint 10 (flat config) + typescript-eslint + eslint-plugin-react-hooks **v7** (üç yeni kural `error` seviyesinde etkin, 2026-09-09'da açıldı) + eslint-plugin-react-refresh
- **CI/CD & Dağıtım:** GitHub Actions + Vercel (`https://orbit-v3-kappa.vercel.app`)
  > **Sonradan düzeltme (2026-12-07):** barındırma 2026-12-05'ten beri Cloudflare Workers (`orbit-v3`, `orbit-demo`); Vercel'in Git bağlantısı kurum sahibinin kararıyla kesiliyor (her PR'da derleme sınırına takılıp kırmızı yanıyordu).
- **Paket Yöneticisi:** pnpm (v10.4.1)

---

## 5. Klasör Yapısı

> `e2e/` (T1, 2026-12-11): Playwright uçtan uca testleri — `ortam.ts` (yalnız yerel Supabase), `nobetci.ts` (her testte anormallik denetimi), `hesaplar.ts` (tohum hesapları, oturum yükleme), `oturumlar.setup.ts` ve rol dosyaları (`*.e2e.ts`). Yapılandırma kökte `playwright.config.ts`. Kılavuz: `e2e/README.md`.

> `cloudflare/` (GH7, 2026-12-07): demo sitesinin kapısı — `demo-kapisi.ts` (`orbit-demo` Worker'ının girişi, `wrangler.demo.json` `main`) ve `demoGate.ts` (ortak ad/şifre, imzalı çerez, kapı sayfası; testi yanında). Sırlar (`DEMO_KAPI_AD`, `DEMO_KAPI_SIFRE`, `DEMO_KAPI_IMZA`) Cloudflare panelinde; biri eksikse kapı kapalı kalır.

> `ops/arayuz/tasma-denetimi.js` (2026-10-15): tarayıcı konsoluna yapıştırılan taşma denetimi — her ekranı 390/768/1024/1280 px'te açar, sayfayı yana taşıranı yazar. `ops/yedek/` gece yedeklerinin tarifi (2026-12-13'ten beri dosyalar da: `dosyalar.py`). **2026-12-13 (adım 8):** `ops/kurtarma.md` kötü gün tarifi (7.4), `ops/acilis.md` kurum açılış tarifi ve hazır mesajlar (C3), `ops/hukuk/` hukuk metinleri eksik listesi ve aydınlatma taslağı (hukukçu onayı bekler; kurum adı yazılmaz). **2026-12-13 (M1):** `ops/README.md` otomatik sistemin haritası (ne ne zaman koşar, e-posta gelirse ne yapılır; `opsBelgesi.test.ts` her iş tanımının ve `pg_cron` işinin orada geçmesini zorlar); `ops/ortak-sunucu-yonergesi.md` ortak sunucuyu paylaşma kuralları ve giriş tarifi; `ops/runner.md` kendi çalıştırıcılarımızın gözlemi, eşikleri ve geri dönüş yolu; `ops/runner/` sunucuya kurulu haftalık bakım betiği ve systemd dosyaları; `scripts/runner/` haftalık çalıştırıcı karnesi (`kurallar.mjs`, `rapor.mjs`) ve nöbet (`nobet.mjs`); `scripts/denetim/veritabani.sql` haftalık canlı veritabanı denetimi (`veritabani-denetimi.yml`, salt okunur). **2026-12-13 (T2a):** `ops/yuk/` yük testi takımı: ortak sunucuya kendi kurulan Supabase (`kur.sh`, `sil.sh`, `docker-compose.yuk.yml`), boyut turları (`tur.sh`), ölçüm (`olc.sh`, `kiyas.sh`), koşum (`kos.sh`), tohum (`tohumla.sh`) ve istek kaydı (`kaydet.sh`); tarif `ops/yuk/README.md`. `supabase/perf/yuk/` k6 senaryoları (kaydı tekrarlar; `katalog.json` kimliksiz istek belgesi). `scripts/yuk/` hesap listesi, istek kaydı (Playwright), özetleyici. `scripts/yerel/yukProfili.mjs` örnek veri üreticisinin `ORBIT_TOHUM_PROFIL=yuk` profili (1000 öğrenci, ders yılı). Sınama `supabase/tests/deployment/yukTakimi.test.ts`.

```
client/src/
├── components/
│   ├── ui/                 # Radix/shadcn UI bileşenleri (vendored). Sayı yazılmaz: "53" diyordu, gerçek çok daha azdı (K-06)
│   ├── education/          # ORBIT Eğitim Çekirdek Ekranları (rol/sayfa bazlı bölünmüş)
│   │   ├── types.ts          # Student/ClassGroup/ScheduleItem/Automation/PaymentRow
│   │   ├── demoData.ts       # YALNIZ demo verisi — üretim paketinde elenir (#144)
│   │   ├── educationData.ts  # Demo/üretim ayrımının tek kapısı: üretimde boş döner
│   │   ├── shared.tsx        # Badge, StatCard, PageHeader vb. paylaşılan UI parçaları
│   │   ├── LoginScreen.tsx   # EducationLoginScreen — form, alan uyarıları, kalıcı hata kutusu (Y5)
│   │   ├── DemoLoginScreen.tsx # Demo girişi: dört rol kartı, şifresiz; demo sitesinde demo DB hesabına, sahte veri kipinde role girer; canlı pakete girmez (A2)
│   │   ├── LoginShowcase.tsx # Giriş ekranının tanıtım paneli, telefondaki koyu üst bant ve ilk giriş notu; sayı taşımaz (K-03)
│   │   ├── StudentDetail.tsx # Öğrenci profil çekmecesi
│   │   ├── EducationPlatform.tsx # Kompozisyon kökü: durum, sekme yönlendirmesi, yerleşim (2026-10-25'te bölündü, ana plan 5.3)
│   │   ├── useEducationLists.ts # Bütün liste sorguları ve türetmeler; sorgu yalnız onu kullanan sekmede çalışır
│   │   ├── useRecordActions.ts # Öğrenci/sınıf/veli: arşivle–geri al, hesap bağla, veli bağla
│   │   ├── EducationSidebar.tsx / EducationTopBar.tsx / UnsavedChangesDialog.tsx # Kenar menü, üst çubuk, ayrılma uyarısı
│   │   ├── dashboards/       # AdminDashboard, TeacherDashboard, StudentDashboard, ParentDashboard
│   │   ├── guardianChild/    # Veli çocuk seçicisi: üst çubukta, bütün veli sekmelerinde geçerli (#423)
│   │   ├── mascot/           # Maskot (U6): sağ alttaki yardım düğmesi ve paneli; SSS okuma (rol süzgeçli, aramalı), yöneticinin SSS düzenlemesi, soru formu, Sorularım, Gelen sorular
│   │   ├── profile/          # Ortada açılan profil kartı ve role özel özeti (pilot planı Y2)
│   │   ├── weekly/           # Haftalık Rapor sekmesi: rol başına haftalık özet + bu haftanın planı (4.18)
│   │   ├── familyTabLoading.ts # Liste yalnız onu kullanan sekme açıkken / rolün menüsünde varsa okunur (#441; personel de 2026-10-25, ana plan 5.2)
│   │   ├── activeSectionMemory.ts # Açık sekme yenilemede korunur (C-01)
│   │   ├── lazyPages.ts      # Sekmeler ihtiyaç anında yüklenir (paket bölme)
│   │   │   (pages/substitutePeriods.ts: vekilliği kurum saatiyle süren/yaklaşan/geçmiş diye ayırır, #369)
│   │   └── pages/            # StudentsPage, ClassesPage, AttendancePage, ... SettingsPage vb.
│   │                         #   QueryLoadAlert: pencerenin listesi okunamazsa uyarı + kayıt kilidi
│   │                         #   SettingsMembersSection + MemberCreateDialog: üye tablosu ve ekleme
│   ├── credentials/        # Giriş fişi: bir kez göster, yazdır. Operatör ve kurum
│   │                       #   yöneticisi aynı bileşeni kullanır; ikinci kopya yok
│   ├── auth/               # AuthShell (+ AuthAlert, AuthFieldError) + SetPasswordScreen, ForgotPasswordScreen,
│   │                       #   ForcePasswordChangeScreen (ilk giriş kilidi), AccountSwitchMenu,
│   │                       #   useHumanCheck (robot doğrulama kutusu, A4a)
│   ├── educationAccess.ts  # Rol bazlı yetki matrisi (RBAC)
│   ├── educationAccess.test.ts # Vitest yetki testleri
│   ├── OrbitMark.tsx       # Logo / Marka bileşeni
│   ├── ChoiceSelect.tsx    # Seçim kutusu: telefonda ortada açılan liste, bilgisayarda <select> (2026-12-23)
│   ├── DateField.tsx       # Tarih alanı: telefonda kendi ay takvimi, bilgisayarda <input type="date">
│   ├── TimeField.tsx       # Saat alanı: telefonda saat/dakika düğmeleri, bilgisayarda <input type="time">
│   ├── FileDropZone.tsx    # Dosya alanı: tek görünüm, bilgisayarda sürükle-bırak, türe göre süzme
│   ├── PhotoPicker.tsx     # Fotoğraf: telefonda "Fotoğraf çek" + "Galeriden seç", bilgisayarda FileDropZone
│   ├── picker/             # Üç seçicinin ortak parçaları: pencere, telefon kontrolü, gerçek alana yazma, tarih/saat hesapları
│   ├── choiceOptions.ts    # Seçim kutusunun seçeneklerini <option> çocuklarından okur
│   └── ErrorBoundary.tsx   # React Hata Yakalayıcı
├── auth/                   # Kimlik katmanı — servis modülleri, bileşen değil
│   ├── AuthProvider.tsx    # Oturum, şifre kurtarma ayrıştırması, demo kimliği
│   ├── AuthContext.ts / useAuth.ts  # Context tanımı ve tüketici hook'u
│   ├── authService.ts      # loadMembershipIdentity / loadPlatformOperatorIdentity
│   ├── accountLinkService.ts # Kişi kaydı, bağlama kodu üretme/bağlama, kardeş hesaplar, geçiş
│   ├── recoveryService.ts # Kurtarma adresi (kod gönder/doğrula/kaldır) ve numarayla şifremi unuttum (2026-10-13)
│   ├── turnstile.ts        # Robot doğrulaması: Turnstile betiğini yükler; site anahtarı yoksa kapalı (A4a, 2026-12-05)
│   ├── types.ts            # AuthIdentity — üyelik ve platform operatörlüğü iki bağımsız eksen
│   ├── loginIdentifier.ts  # Giriş numarası ↔ sentetik adres; giriş ekranına bağlı (E3)
│   ├── firstLoginService.ts # İlk giriş (G1a, 2026-12-06): şifre alanında 6 karakterlik kurum kodu → `first-login` → tek kullanımlık oturum → zorunlu şifre belirleme
│   ├── loginErrors.ts      # Giriş hatasının sebebi ve Türkçe mesajı, biçim denetimi; kayıtlı olmayan numara ayrı mesaj almaz (Y5)
│   ├── passwordPolicy.ts   # Şifre kuralları, Türkçe harflerle uyumlu
│   ├── passwordChange.ts   # Kişinin kendi isteğiyle şifre değiştirmesi ve denetim kaydı (2026-09-29)
│   ├── secondFactorService.ts # İki adımlı giriş (TOTP): aç, kapat, girişte kod; kodsuz oturum tespiti (C2a, 2026-12-11)
│   ├── idleTimeout.ts / useIdleTimeout.ts  # 30 dk hareketsizlik sayacı
│   ├── sessionEvents.ts    # Supabase auth olaylarının ayrıştırılması
│   ├── profileContactService.ts  # İletişim bilgisi ve kurtarma kanalı (E4)
│   ├── deploymentEnvironment.ts  # ⚠️ Üretim/demo ayrımının TEK kaynağı — `vite.config.ts` de
│   │                             #   bunu import eder; karar iki yerde yazılmasın diye (K-06)
│   └── runtime.ts          # isDemoMode — preview derlemeleri demo modundadır

> **Sonradan düzeltme (2026-09-16):** Bu ağaçta **dokuz modül eksikti** — `education/` altında altı (`homeworkService`, `guardianService`, `subjectService`, `classTeacherService`, `feedService`, `dayPlanService`) ve `auth/` altında üç (`sessionEvents`, `profileContactService`, `deploymentEnvironment`). Altısı v1.4'ün kendi dilimleriyle geldi ve `AGENTS.md` bu bölümü **her PR'ın yükümlülüğü** yapmasına rağmen hiçbiri işlenmedi (**K-08**). En kritik eksik `deploymentEnvironment.ts`'ti: sahte verinin kullanıcıya gitmemesini sağlayan kararın tek kaynağı, ve sıfırdan bir oturuma başlayan ajanın "dosyalar nerede" diye baktığı haritada adı geçmiyordu.
>
> 🔴 **Sonradan düzeltme (2026-09-19) — aynı kusur ÜÇÜNCÜ kez:** `lib/` satırında `postgrestLimits.ts` ve `cspConnectSrc.ts` eksikti. İkisi de `v1.5-09`'da (#321) eklendi — yani yukarıdaki düzeltmeden **iki gün sonra**, ve o düzeltmenin kendisi "bir daha olmasın" diye yazılmıştı. İkisi de sıradan yardımcı değil: biri platformun tamamına ait tavanın tek kaynağı, diğeri bir kapının denetleyicisi. Kayıt `ROADMAP` §4.23 B13. **Bu üçüncü tekrar, kuralın kapıya bağlanmadıkça işlemediğini gösteriyor** — `AGENTS.md` bu bölümü her PR'ın yükümlülüğü yapıyor (**K-08**) ve üç kez atlandı; kapı adayı: `client/src/**` altındaki modül sayısı ile bu ağaçtaki satır sayısını karşılaştıran bir dağıtım testi.
├── education/              # Eğitim alanının veri katmanı (v1.3-01) — bileşen değil
│   ├── studentService.ts   # Öğrenci listesi; Student nesnesinin kurulduğu TEK yer (K-06)
│   ├── classService.ts / scheduleService.ts / attendanceService.ts
│   ├── qrAttendanceService.ts # QR yoklama (U8, 2026-12-06): turu aç/kapat, tahtadaki kod, kodla katılım; imza ve denetim sunucuda. Ekranı `components/education/qr/`
│   ├── qrCheckIn.ts        # Okutulan `/?yoklama=` kodu adresten silinir, girişe kadar sekme belleğinde bekler (en çok 2 dk); sonuç penceresi açıkken Gelişmeler bekler (U8)
│   ├── availabilityService.ts # Öğretmen uygunluğu (U2, 2026-12-06): "uygun değilim" aralıkları ekle/kaldır, yönetici listesi, ders formunun kaydetmeden önceki çakışma/uygunluk uyarısı. Ekranı `components/education/availability/`
│   ├── availability.ts     # Uygunluğun saf hesapları: ders aralığa düşüyor mu (sunucudaki `internal_lesson_minutes` kuralı), "Salı 13:00–18:00"
│   ├── generatorApplyService.ts # Ders programı oluşturucunun önerisini programa yazma ve son uygulamayı geri alma (U3c, 2026-12-06); tek sunucu işlemi, yalnız yönetici
│   ├── generatorSetupService.ts # Ders programı oluşturucunun girdileri (U3a, 2026-12-06): kurumun ders saatleri çizelgesi, sınıfın haftalık ders saatleri ve varsayılan dersliği. Ekranı `components/education/generator/`
│   ├── timetable.ts        # Ders saatleri çizelgesinin saf hesapları: günün ders saatleri (öğle arası dahil), haftalık kapasite, kaydetmeden önceki denetim
│   ├── scheduleGenerator.ts # Ders programı oluşturucunun hesabı (U3b, 2026-12-06): üç senaryo (dengeli / öğretmen dostu / sabah ağırlıklı), sınıf-öğretmen-derslik çakışmasız yerleştirme, uygunluk yumuşak tercih; tarayıcıda, hiçbir şey yazmaz
│   ├── onlineLessonService.ts # Çevrim içi ders (U1, 2026-12-06): bağlantı gir/kaldır, "Derse katıl", yoklama ipucu; adres yalnız ders saatinde döner; U1b öğretmenin kalıcı odası (Ayarlar → `SettingsOnlineSection`). Ekranı `components/education/online/`
│   ├── classStaffNames.ts  # Öğretmen/vekil adları (`class_staff_names`); dört servisin ortak kaynağı (2026-10-12)
│   ├── roomService.ts      # Derslikler: liste, ekleme, paylaşım, kapatma (v1.5-15, 2026-10-12); ekranı `pages/RoomsTab.tsx`, doluluk `pages/roomOccupancy.ts`
│   ├── netImport.ts        # Deneme sonucu dosyadan: başlık/sütun tahmini, numarayla eşleşme (v1.5-16, 2026-10-12); ekranı `pages/NetImportDialog.tsx`
│   ├── archiveService.ts   # Arşivdeki öğrenci/sınıf/veli/sınav listesi ve geri alma (B20, 2026-10-12); ekranı `pages/SettingsArchiveSection.tsx`
│   ├── aiInsightService.ts # Yapay zekâ öğrenci analizi (6.6 YZ1, 2026-12-12): son analiz (RLS), `ai-student-insight` çağrısı, gizle/göster; kart `components/education/ai/AiStudentInsightCard.tsx`, kurallar `supabase/functions/_shared/aiInsight.ts`; YZ sunucu fonksiyonunu çağıran ortak `invokeAiFunction` burada
│   ├── aiInstitutionInsightService.ts # Yapay zekâ kurum analizi (6.6 YZ2, 2026-12-13): son analiz (RLS, yalnız yönetici), `ai-institution-insight` çağrısı; kart `components/education/ai/AiInstitutionInsightCard.tsx` (Yapay Zekâ sekmesi; 2026-12-23'e kadar Raporlar), kurallar `supabase/functions/_shared/aiInstitutionInsight.ts`
│   ├── aiSimilarQuestionsService.ts # Yapay zekâ benzer soru (6.6 YZ3, 2026-12-13): defter kaydının son soruları (RLS, defteri görenler), `ai-similar-questions` çağrısı (yalnız sahibi, günde 5, fotoğraf onayla); bileşen `components/education/ai/AiSimilarQuestions.tsx` (MistakeEntryCard), kurallar `supabase/functions/_shared/aiSimilarQuestions.ts`; kurum içi soru havuzu (2026-12-24): konu sorudan bulunur (deftere yazılır), önce havuz (görülmemiş, doğrulanmış; yapay zekâ çağrılmaz), üretilen sorular kör çözülür, tutmayan düzeltilir ya da basamak baştan üretilir; kurallar `_shared/aiQuestionPool.ts`, düzeltme akışı `_shared/aiQuestionRepair.ts`
│   ├── questionPoolFeedbackService.ts # Havuz sorusu geri bildirimi (C2, 2026-12-24): favori, zorluk, hata bildirimi (iki öğrenci → gizlenir, `pool_report` bildirimi), öğretmen/yönetici incelemesi; yazma SQL fonksiyonlarıyla; bileşenler `components/education/ai/PoolQuestionList.tsx`, `PoolQuestionActions.tsx`, `FavoriteQuestions.tsx`, `ReportedQuestions.tsx`
│   ├── questionPoolAdminService.ts # Yöneticinin Soru Havuzu sekmesi (2026-12-24): süzgeçli liste (Yayında, Onay bekleyen, Bildirilen, Arşiv), Excel şablonu ve dosyadan satırlar, `import_pool_questions` (ön izleme, hata varsa hiçbiri yazılmaz, onay bekler), `manage_pool_questions` (onayla, arşivle, yayına al); bileşenler `components/education/pool/QuestionPoolPage.tsx`, `PoolImportPanel.tsx`
│   ├── questionExplainService.ts # "Anlamadım" (C3, 2026-12-24): soruya kayıtlı açıklamalar (RLS, havuz sorusunun okuma kuralı), `ai-explain-question` çağrısı (yalnız soruyu çözen öğrenci, günde 10 yeni açıklama; kayıtlı açıklama yapay zekâ çağırmaz), `confusing_questions` (öğretmen/yönetici, en çok "anlamadım" denen 20 soru); bileşenler `components/education/ai/ExplainButton.tsx`, `QuestionExplanation.tsx`, `ConfusingQuestions.tsx`; kurallar `supabase/functions/_shared/aiQuestionExplain.ts`
│   │                       # Yapay Zekâ sekmesi (2026-12-23): `components/education/ai/AiPage.tsx` (rol başına düzen), `ai/aiTab.ts` (menüde yalnız `ai_insights` açıkken; sekmeyi açma bağlamı), `ai/AiTabLink.tsx` (Raporlar, Takip ve Sınavlar'daki eski kartların yerindeki bağlantı)
│   ├── curriculumService.ts # Müfredat ve kapsam (2026-12-24): ulusal konu listesi (YKS TYT/AYT, LGS; alt konu, `curriculum_topics`, göçle değişir, kod silinmez) + kurum ayarı (kapsam, dönem) + kuruma özel konu; yalnız yönetici yazar. Bölüm `components/education/ai/CurriculumSettings.tsx` (Yapay Zekâ sekmesi)
│   ├── curriculumReviewService.ts # Yeni öğretim yılı (PR D, 2026-12-24): `ai-curriculum-review` çağrısı (yönetici programı ders ders yükler, yapay zekâ "yeni / programda yok / kapsamı değişti" önerir), bekleyen öneriler (RLS, yalnız yönetici), `decide_curriculum_suggestions`; konusu değişen havuz soruları `pool_topic_review` / `resolve_pool_topic_review` (taşı / kalsın / arşivle); bileşenler `ai/CurriculumYearReview.tsx`, `pool/PoolTopicReview.tsx`; kurallar `supabase/functions/_shared/aiCurriculumReview.ts`
│   ├── erasureService.ts   # Kişinin verisini kalıcı silme (7.3, 2026-12-12): önizleme (`erasure_preview`), silme (`erase-person`); onay penceresi `pages/ErasePersonDialog.tsx` (Arşiv ve Üyeler'den açılır)
│   ├── examService.ts / paymentService.ts / reportService.ts
│   ├── homeworkService.ts / homeworkSubmission (v1.4-05, v1.4-15)
│   ├── homeworkAttachmentService.ts # Ödev ekleri: tür/boyut denetimi, yükle–kaydet, kaldır, süreli bağlantı (ana plan 4.19)
│   ├── opticalDat.ts        # Optik .dat: şablonla ayrıştırma, kitapçık anahtarı, değerlendirme, ekrandaki kural notu (ana plan 4.20)
│   ├── opticalDetect.ts     # Optik sihirbaz: örnek dosyadan şablon tahmini (numara, ad, kitapçık, dersler, anahtar satırı), 2026-12-23
│   ├── opticalTemplateService.ts # Optik form şablonlarını oku/kaydet/arşivle; saklanan tarifi denetler (ana plan 4.20)
│   ├── opticalImport.ts     # Optik aktarma: ders eşleme, aynı numaralı satır seçimi, elle anahtar, Excel eşleştirmesine bağlama (ana plan 4.20)
│   ├── opticalTap.ts        # Optik sihirbaz: satıra dokunarak alan düzeltme (sütun numarası yazılmaz), 2026-12-23
│   ├── answerSheetService.ts # Optik cevap kâğıdı: kaydet (RPC), oku, anahtarla soru soru karşılaştır (ana plan 4.20 C)
│   ├── examTopicService.ts / topicRanges.ts # Sınavın soru→konu dağılımı (KB1, 2026-12-12): bölüm ve kitapçık başına aralıklar, yapıştırılan metni ayrıştırma, başka denemeden kopyalama, konu önerisi; ekranı `pages/ExamTopicsDialog.tsx`. KB2: öğrencinin konu başarısı (`student_topic_success`), kartı `pages/TopicSuccessCard.tsx` (öğrenci/veli Sınavlar, Takip öğrenci profili). KB3: denemenin konu tablosu (`exam_topic_success`), `pages/ExamTopicTable.tsx` (sonuç tablosunun altında)
│   ├── progressSummary.ts   # Gelişim özeti (4.8 R1, 2026-12-12): `student_progress_facts` sayılarından kural cümleleri (dikkat listesi eşikleri); kartı `pages/ProgressSummaryCard.tsx`, öğrenci/veli Sınavlar ekranı ve Takip profili
│   ├── institutionAverageService.ts # Öğretmenin kurum ortalamasıyla karşılaştırması (4.8 R2, 2026-12-12): kurum/şube geneli denemelerin bütün sonuçlarının ortalaması, ≥5 sonuç; tablosu `pages/InstitutionAverageTable.tsx` (Raporlar, yalnız öğretmen)
│   ├── mistakeNotebookService.ts # Yanlış soru defteri: kayıt ekle/düzenle/arşivle, konu önerisi, optik kâğıtlarından "deftere ekle" önerileri (ana plan 4.21)
│   ├── mistakePhoto.ts      # Defter fotoğrafını tarayıcıda JPG ~300 KB'a küçültür (ana plan 4.21 B)
│   ├── guardianService.ts  # Veli kaydı ve öğrenci–veli bağı (v1.4-10)
│   ├── subjectService.ts / classTeacherService.ts  # Ders ve öğretmen ataması (v1.4-11)
│   ├── branchSuggestions.ts # Ders atamada branş önerisi (K1c): dersin branşındaki öğretmenler, tek adayın ön seçimi, "Branştan ata" planı; ekranı `pages/ClassTeachersDialog.tsx` + `pages/BranchAssignPanel.tsx`
│   ├── setupWizard.ts / useSetupStatus.ts # Kurulum sihirbazı (K2a): `organization_setup_status` sayımlarından 10 adım (tamam / eksik var / yapılacak) ve gideceği sayfa; ekranı `pages/SetupWizardSection.tsx` (Ayarlar → Kurulum), Genel Bakış kartı `dashboards/SetupProgressCard.tsx`
│   ├── classResourceService.ts # Sınıf kaynakları (U4a): YouTube / Drive bağlantıları; liste bağlantı taşımaz, "Aç" oynatma adresini sunucudan ister; U4b: yüklenen belgeler (`class-files`, beş dakikalık bağlantı); ekranlar `components/education/resources/`; 2026-12-26: personelin bütün sınıflardaki kaynakları (`staff_class_resources`) ve ad/ders düzenleme (`update_class_resource`) — `StaffResourcesPage.tsx`, `StaffResourceAddDialog.tsx` (birden çok sınıfa ekleme), `StaffResourceEditDialog.tsx`, `staffResources.ts`
│   ├── formService.ts / publicFormService.ts # Formlar (U5a): şablonlar (bursluluk, ön kayıt, anket), kaydet/aç/kapat, yanıtlar ve CSV; girişsiz form `form-public` üzerinden; ekranlar `components/education/forms/` (Kayıt ve Ödemeler → Formlar; U5b öğrenciye çevirme ve anket özeti) ve `components/forms/` (`/form?k=`; U5b `/basvuru` durum sorgulama)
│   ├── teacherImport.ts    # Toplu öğretmen aktarma (K1b): dosyadan ad + branş, yazım hatası önerisi, `preview_teacher_import`, önce bekleyen öğretmen (`stage_teacher_import`), hesaplar `create-teachers-bulk` ile 10'arlı (2026-12-17; eskiden öğretmen başına `create-member`); ekranı `pages/TeacherImportSection.tsx`, yarım kalan aktarma `pages/PendingTeachersPanel.tsx`
│   ├── teacherDirectoryService.ts # Öğretmenler sekmesi (2026-12-26): `teacher_directory` tek okumada branş, sınıf, haftalık yük, uygunluk, oda var mı, görev, bugünkü vekillik (yalnız yönetici). Ekran `components/education/teachers/` (liste + ayrıntı; Ekle ve içe aktar, Görevlendirme, Çevrim içi odalar Ayarlar'dan taşındı)
│   ├── teacherSubjectService.ts # Öğretmenin branşı (2026-12-06): kurumun branş haritası, branşları değiştirme (yalnız yönetici, yalnız öğretmen rolü). Seçici `TeacherSubjectPicker` listede olmayan dersi de ekler
│   ├── myGuardiansService.ts # Öğrencinin kendi velilerinin adları (`my_guardian_names` RPC) — profil kartı
│   ├── myTeachingService.ts  # Öğretmenin kendi sınıfları, dersleri ve rehberlikleri — profil kartı (pilot planı Y2)
│   ├── feedService.ts      # Günlük akış (v1.4-12)
│   ├── dayPlanService.ts   # Gün planı: görev ve takvim (v1.4-13)
│   ├── educationQueries.ts # Toplayıcı: queries/ altını dışa aktarır; yeni hook buraya değil konu dosyasına (2026-10-25)
│   ├── queries/            # React Query hook'ları konu başına: educationKeys ([alan, kaynak, kapsam]), roster, schedule,
│   │                       #   exam, payment, homework, attendance, feed, report, overview, tracking
│   ├── weekDays.ts         # Hafta yedi gün; ISO 1–7 ↔ etiket dönüşümünün tek kaynağı
│   ├── trDate.ts           # Türkçe tarih biçimlendirici + getOrbitToday (takvim gününün tek kaynağı)
│   ├── attendanceStatus.ts # Yoklama durumu eşlemesi
│   ├── studentAttendanceWeeks.ts # Öğrencinin haftalık devam sayıları, haftalık sayaçtan (`attendance_weekly_counts`); Haftalık Rapor (T3 sorgu 5, 2026-12-18)
│   ├── studentClassScope.ts # Öğrencinin aktif sınıfları ve şubesi tek istekte; sınav ve ödev görünümü paylaşır (`queries/studentClassScopeQuery.ts`, T3 son test, 2026-12-19)
│   ├── turkishSearch.ts    # Türkçe arama: `search_fold` / `turkish_name_key`'in istemci ikizi (#429)
│   ├── substituteService.ts # Vekil öğretmen: aç, iptal et, listele (#369)
│   ├── scheduleTemplateService.ts # Ders programı şablonu: kaydet, sınıflara ata, ön izle (#417)
│   ├── paymentSchedule.ts  # Peşinat + eşit taksit tablosu hesabı; kayıt `save_payment_plan` (#415)
│   ├── importFile.ts / importDraft.ts / importNormalize.ts # İçe aktarma: dosya okuma (.xlsx ≤ 300 KB, CSV),
│   │                       #   ekran taslağı, sınıf eşleme ve Türkçe büyük harf düzeltme (#419, #421)
│   ├── examAbsenceService.ts # "Sınava girmedi" işareti: koy, geri al (#433)
│   ├── examNetService.ts   # Sınav listesi ve deneme netleri (ders bölümü, doğru/yanlış → net)
│   ├── examScoring.ts      # Net kuralı yardımcıları: netli mi (ceza 0 dahil), LGS/YKS/Kurum içi etiketi, kural cümlesi
│   ├── studentImport.ts / importMapping.ts # Toplu öğrenci aktarımı (`import_students`) ve sütun eşleme (2026-09-29, 10-01)
│   ├── studentImportUndo.ts      # Son aktarımı geri al (`student_import_batches`, `undo_last_student_import`; 2026-12-21)
│   ├── newStudentFlow.ts   # "Yeni öğrenci" tek akışı: öğrenci + veli + sınıf (karar 2026-09-28)
│   ├── bulkAccounts.ts     # Toplu hesap açma: `create-members-bulk`, 10'arlı partiler (1.8, 2026-10-23); ekranı `pages/BulkAccountsDialog.tsx`, fişler `credentials/PrintableSlipSheet.tsx`
│   ├── accountForRecord.ts / useOpenAccountForRecord.ts # Var olan öğrenci/veli kaydına hesap aç + bağla; liste fiş kapanınca tazelenir (1.7, 2026-10-23). Ekranı `pages/AssignAccountPopover.tsx` (öğrenci + veli ortak), pencere sayfada sabit: `OpenAccountHost.tsx` + `openAccountRequest.ts` → `OpenAccountDialog.tsx`
│   ├── examGoalService.ts  # "Sınavım" kartı (GH8 = eski 4.22): öğrencinin hedef sınavı, okul/bölüm; hedef net `student_targets` toplam satırıyla tek kayıt (`exam_goal_of`, `save_my_exam_goal`); ekranı `components/education/examGoal/`
│   ├── overviewService.ts  # Yönetici Genel Bakış kartlarının verisi
│   ├── overviewTrendsService.ts # Yönetici Genel Bakış "Son haftalar" grafikleri: 8 haftalık devam, son 6 deneme neti, 6 aylık tahsilat (`admin_overview_trends`; ekranı `dashboards/OverviewTrendsPanel.tsx`, GH2)
│   ├── attentionReasons.ts # Dikkat listesindeki öğrencinin nedenleri, ekranda okunacak haliyle
│   ├── trackingService.ts  # Raporlar → Takip: `tracking_student_metrics` ham sayıları + kurum varsayılan sınırları (2026-11-24)
│   ├── studentTargetService.ts # Hedef net (`student_targets`): oku, tek upsert ile yaz; kaldırma değeri boşaltır (4.10b). Ekranı `pages/tracking/StudentTargetsEditor.tsx`, öğrenci/veli `pages/StudentTargetsCard.tsx`
│   ├── followupNoteService.ts # Takip notu ve görüşme kaydı: liste `student_followup_notes_list` (yazar adıyla), ekle, düzelt, arşivle (4.10c). Ekranı `pages/tracking/FollowupNotes.tsx` + `FollowupNoteForm.tsx`
│   ├── tracking/           # Takip'in saf hesabı: ölçüt tanımları (trackingMetrics), bant/genel durum/sıra (trackingBands),
│   │                       #   kişisel son seçim (trackingPrefs, tarayıcıda); ekranı `pages/tracking/`
│   ├── reportCsv.ts        # Sınıf karşılaştırması → Excel'in Türkçe ayarında açılan CSV (biçim kuralları `lib/turkishCsv.ts`)
│   ├── dataExportService.ts # Kurum verisini dışa aktarma: 6 küme (D1: + denetim kaydı) → Excel/CSV; önce denetim kaydı (`record_data_export`), sonra dosya (2026-10-24)
│   ├── dataRetentionService.ts # Ayarlar → Veri ve Saklama: süreler, yaklaşan silmeler, son temizlik/yedek, dosya alanı (`organization_data_overview`, D1 2026-12-13)
│   └── studentExamService.ts / studentHomeworkService.ts # Öğrenci ve velinin sınav ve ödev görünümü (karar 2026-09-28)
├── audit/                  # Kurum denetim kaydı
│   ├── auditService.ts     # İmleçli sayfalama; sıra sütunu `id`, `created_at` DEĞİL
│   └── auditQueries.ts     # useInfiniteQuery
├── communication/          # Uygulama içi bildirim, SSS ve maskottan soru (birebir mesajlaşma 2026-12-05'te kaldırıldı, U6)
│   ├── demoReadState.ts    # Demo sitesinde okundu bilgisi yalnız sekmede; okunmamış sorguları onu süzer (GH1b, #574)
│   ├── notificationService.ts # Zil: son 30 bildirim, okunmamış sayısı, okundu işaretleme
│   ├── updates.ts          # Girişteki "Gelişmeler" penceresi: okunmamışları türe göre grupla, oturumda bir kez (4.11). Ekranı `components/education/UpdatesDialog.tsx`
│   ├── updatesSession.ts   # Çıkışta (`SIGNED_OUT`) "Gelişmeler gösterildi" işaretlerini siler; okunmamışlar her girişte gösterilir (2026-12-07)
│   ├── faqService.ts       # Sık sorulan sorular (U6, 2026-12-05): oku, ekle, düzelt, arşivle; rol süzgeci ve Türkçe arama saf fonksiyonlarda. Ekranı `components/education/mascot/`
│   ├── faqStarterEntries.ts # "Hazır sorularla başla": cevapsız taslak sorular (hazır cevap yok)
│   ├── paymentReminderService.ts # Velilere ödeme hatırlatması kurum ayarı (U7): oku / aç-kapat; hatırlatmayı veritabanındaki zamanlanmış iş yazar
│   ├── questionService.ts  # Maskottan soru (U6, 2. PR): sor, cevapla, Sorularım, Gelen sorular, soru alıcısı; günde 5 / 500 karakter denetimi (asıl sınır SQL'de)
│   └── communicationQueries.ts # Kullanıcıya özel anahtarlar (`communication`); SSS anahtarı kurumla
├── realtime/               # Kurum kanalı aboneliği (v1.3-05)
│   ├── useOrganizationChannel.ts  # `org:<id>` özel kanalı; tek abonelik, tek yer
│   ├── realtimeMapping.ts  # Tablo → sorgu anahtarı eşlemesi (K-06)
│   ├── useUserChannel.ts   # Kişiye özel `user:<id>` kanalı; dürtünce mesaj/bildirim tazelenir
│   ├── useLiveChannels.ts  # İki kanal + hat tutumu tek yerde; platform yalnız bunu çağırır (R1)
│   ├── liveConnectionPolicy.ts # Gizli sekmede 5 dk sonra hattı bırak, kopuşta ~2 dk'lık yedek kontrol (R1)
│   ├── connectionNotice.ts # Kopma uyarısının metni ve kuralı (v1.5-12, 2026-10-12)
│   └── ConnectionBanner.tsx # İnternet/canlı kanal kopunca üstteki uyarı
├── settings/               # Ayar ekranlarının sorgu katmanı
│   └── settingsQueries.ts  # Üyeler, şubeler, kişi iletişim bilgisi
├── organization/           # Dershane tarafının veri katmanı — kurum yöneticisinin gördüğü
│   ├── linkableMembers.ts  # "Giriş hesabı ata" listesi: yalnız hiçbir kayda bağlı olmayan hesaplar (#405)
│   ├── branchService.ts    # Şubeler: listeleme, ekleme, varsayılan şube, arşiv
│   ├── memberMailService.ts # Üyelerin kurtarma e-postası durumu ve son gönderim sonucu (adresin kendisi değil; 2026-10-14)
│   ├── accountListService.ts # Hesap durumu (G1a-2): hesabı yok / ilk giriş bekliyor / girdi; dağıtılacak öğretmen ve öğrenci listeleri (Türkçe Excel CSV, başında kurum kodu). Ekranı Ayarlar → Hesaplar
│   ├── firstLoginCodeService.ts # Kurumun ilk giriş kodu (G1a): yönetici okur ve değiştirir
│   ├── setupAccessService.ts # ORBIT kurulum erişimi, kurum tarafı (K2b): açık erişim ve kapatma; şeridi `components/education/SetupAccessBanner.tsx`
│   ├── guardianAccountService.ts # Veli hesabı (G1b-1): öğrenci ya da yönetici açar (`create-guardian-account`), durum okuma; kartı `components/education/GuardianAccountCard.tsx`
│   ├── memberService.ts    # Kurum üyeleri: listeleme, şifre sıfırlama ve "İlk girişe döndür" (G1a), üye oluşturma, şubeler.
│                           #   Giriş numarası kurulumu ve sıralama saf fonksiyonlarda
│   ├── staffDutyService.ts # Görevlendirme (GH5): yöneticinin öğretmene verdiği görevler (`staff_duties_of`, `assign_staff_duty`, `remove_staff_duty`); Y1'den (2026-12-11) beri ödeme görevleri, Y2'den beri tüm sınıflar görevi (yalnız okuma) yetki verir; duyuru ve program Y3'e kadar kayıt. Kendi görevleri: `my_staff_duties` (`loadMyDuties`). Ekranı `pages/SettingsDutiesSection.tsx`
│   ├── dutyAccess.ts       # Y1: görevin arayüz karşılığı (`paymentAccessFor`: none/view/manage/admin). Yalnız deneyim; yetki SQL'de
│   ├── useMyDuties.ts      # Y1: öğretmenin kendi geçerli görevleri (React Query); okunamazsa boş liste, menü açılmaz
│   ├── teachingScope.ts    # Y2: öğretmenin YAZABİLDİĞİ kapsam (`my_teaching_scope`: okuttuğu sınıf ve öğrenciler); `canWriteClass` / `canWriteStudent`. Bağlamı `components/education/teachingScopeContext.ts`. Y3b: program görevlisinin sınıfları (`my_schedule_scope`) ve program formunun öğretmen listesi (`schedule_teacher_options`)
│   └── useMyTeachingScope.ts # Y2: kapsamı yalnız tüm sınıflar görevli öğretmende okur; diğerlerinde `null` (sınır yok), okunurken boş (düğmeler kapalı). Y3b: `useMyScheduleScope` aynı kalıpla
├── platform/               # Platform operatörü paneli — dershane ağacından ayrı
│   ├── PlatformShell.tsx   # Kabuk, sekmeler, boş durum
│   ├── tabs.ts             # Sekme tanımları
│   ├── platformService.ts  # Panelin veri katmanı; service_role KULLANMAZ
│   ├── platformQueries.ts  # React Query; platform kapsamı `{ scope: "platform" }`
│   ├── organizationSlug.ts # Kurum adından slug (Türkçe harf çevirisi)
│   ├── PlatformOrganizations.tsx / OrganizationCreateDialog.tsx
│   ├── OrganizationProfileDialog.tsx # Kurum profili ve şifre sıfırlama
│   ├── SetupAccessSection.tsx / setupAccessService.ts # Kurulum erişimi (K2b): başlat (sözleşme bilgisi), kuruma geç, 7 gün uzat, teslim et
│   ├── OrganizationFeaturesSection.tsx / organizationFeaturesService.ts # Kurum profilinde "Özellikler": katalogdaki özelliği bu kurumda aç/kapa, denetim kaydına (C6b, 2026-12-12)
│   ├── OrganizationClosureSection.tsx # Kurumu kapatma, yeniden açma, 30 gün sonra boşaltma (ana plan 2.5, 2026-10-25)
│   ├── organizationContent.ts # İçerik tablolarının Türkçe adları; sayaç, boşaltma onayı ve denetim kaydı ayrıntısı
│   ├── PlatformOperators.tsx / PlatformAuditLog.tsx
│   ├── platformAuditLabels.ts # Platform denetim kodlarının Türkçe karşılığı; yazılan her kod için zorunlu (`platformAuditLabels.test.ts`, 2026-10-23)
│   ├── PlatformErrorReports.tsx # "Hata Kayıtları" sekmesi (#443); 2026-12-05'ten beri gruplu, süre ve seviye süzgeçli, kendi sorgusunu yönetir (A3c-2)
│   ├── PlatformErrorGroupCard.tsx / PlatformErrorGroupRecords.tsx # Bir hata grubu; açılınca grubun tek tek kayıtları (A3c-2)
│   ├── errorGroupView.ts   # Süre seçenekleri (varsayılan 7 gün), seviye etiketleri ve süzgeçleri (A3c-2)
│   ├── PlatformRequestLatency.tsx # "Hız" sekmesi: işlem başına çağrı, tipik (p50) ve yavaş uç (p95) bekleme (A3d, 2026-12-05)
│   ├── latencyView.ts      # Hız sekmesinin süreleri, renk eşikleri (1 sn / 3 sn) ve işlem türü etiketleri (A3d)
│   └── PlatformSupport.tsx / secondFactorSupportService.ts # "Destek" sekmesi: giriş numarasıyla iki adımlı girişi sıfırlama, not zorunlu, denetim kaydına (C2b, 2026-12-12)
├── errorReporting/         # Ekran hataları kendi veritabanımıza (v1.5-06, #443)
│   ├── scrubErrorText.ts   # Kişisel veri ayıklama — sunucudaki `internal_scrub_error_text` ile aynı kurallar
│   ├── errorReporter.ts    # Aynı mesaj 10 dk'da bir, açılış başına 20 kayıt
│   ├── errorReportService.ts # `report_client_error` / `list_client_error_reports`
│   ├── installErrorReporting.ts # `error` + `unhandledrejection` dinleyicileri ve sunucu gözcüsünün dinleyicisi; demo modunda kapalı
│   └── serverFailure.ts    # Başarısız sunucu yanıtı → "Sunucu · işlem · HTTP · kod (anlamı)"; beklenen kullanıcı hataları ayıklanır (A3c-3)
├── performance/            # Yanıt süresi ölçümü, saatlik sayım çizelgesi (A3d, 2026-12-05)
│   ├── latencyCollector.ts # Süreleri altı aralıkta sayar, en çok 4–5 dk'da bir tek paket; kişi ve kurum yok
│   ├── latencyService.ts   # `report_request_latency` / `list_request_latency`
│   └── installLatencyMeasurement.ts # Gözcünün süre dinleyicisi + sayfa açılışı (Largest Contentful Paint); demo modunda kapalı
├── contexts/ThemeContext.tsx # ThemeProvider — uygulanan temayı yalnız okur
├── theme/orbitTheme.ts     # Tema tercihi (açık/koyu/sistem, `localStorage`), `useApplyOrbitTheme` — 2026-10-16
├── koyu-tema.css           # Koyu palet: `html.dark` altında Tailwind renk değişkenleri
├── yumusak-palet.css       # Açık tema: yedi renkli ailenin canlılığı kısılmış değerleri (slate dokunulmaz) — 2026-10-17
├── hooks/                  # useComposition (IME yazımı), usePersistFn — ikisi de `components/ui/` için
├── lib/                    # supabaseClient, utils, demoStorage (+ test), useDebouncedValue
│   ├── supabaseClient.ts   # Oturum + veri + Edge Function istemcisi, alt paketlerden kurulur (ana plan 4.4)
│   ├── realtimeClient.ts   # Canlı kanal istemcisi; yalnız kanal kancaları içe aktarır, panelin parçasına düşer (ana plan 4.4)
│   ├── fileStorage.ts      # Dosya deposunun küçük HTTP istemcisi (yükle, sil, süreli bağlantı); storage-js yok (ana plan 4.19)
│   ├── clockSkewRetryFetch.ts # Girişte "JWT issued at future" (401 PGRST303) alan isteği 1 sn sonra yeniden gönderir (2026-10-16)
│   ├── requestTimeout.ts   # İstek süre sınırı: veri 15 sn, oturum 20, fonksiyon 60, dosya 120; `RequestTimeoutError` (R1, 2026-12-04)
│   ├── observedFetch.ts    # Sunucu kapısındaki gözcü: başarısız yanıtı hata kaydına bildirir, sonucu değiştirmez (A3c-3, 2026-12-05); her isteğin süresini de ölçer (A3d)
│   ├── sessionPresence.ts  # Açık oturum var mı: ölçüm paketi ve hata kaydı oturumsuzken gönderilmez (sunucu 401 dönerdi; 2026-12-23)
│   ├── queryRetry.ts       # Sorgu tekrarının tek kuralı: ağ/5xx 2 kez, zaman aşımı 1, yetki/süre sınırı hiç, bilinmeyen 1 (R1)
│   ├── jitter.ts           # Rastgele aralıklar: tekrar 1–2/3–6 sn, kesinti sonrası tazeleme 0–10 sn (R1)
│   ├── serviceHealth.ts    # "Sistem yanıt vermiyor" durumu: geçici hatada açılır, ilk başarıda kalkar; arada hatalı ekranları dener (R1)
│   ├── staleFallback.ts    # Kesintide son veri: sunucuya ulaşılamazsa eldeki veri hata yerine döner, bant saatini yazar (R1b-1, 2026-12-13)
│   ├── submissionKey.ts    # Çift kayıt engeli: yeni kaydın kimliği istemcide, aynı içerik aynı kimlik; kendi birincil anahtarına çarpma başarı (R1b-2, 2026-12-13)
│   ├── offlineCopy/        # Tarayıcı kopyası: izin listesi + 12 saat (`policy.ts`), IndexedDB (`store.ts`), aç/kapat/sil (`offlineCopy.ts`) (R1b-1)
│   ├── postgrestLimits.ts  # POSTGREST_MAX_ROWS — platform geneli tavan, tek kaynak (v1.5-09)
│   ├── cspConnectSrc.ts    # CSP connect-src ↔ VITE_SUPABASE_URL denetleyicisi; `vite.config.ts` çağırır (v1.5-09)
│   ├── hostingConfig.ts    # barındırma ayarının tek kaynağı: güvenlik başlıkları, CSP, bilinen yollar; derleme Cloudflare `_headers`/`_redirects` üretir (C1b)
│   ├── pagedRead.ts        # Sayfa sayfa okuma: READ_PAGE_SIZE 500, `*_TOTAL_CAP` tavanları (#435)
│   ├── turkishCsv.ts       # Türkçe Excel'de açılan CSV: `;`, BOM, ondalık virgül, formül enjeksiyonu koruması (2026-10-24)
│   ├── xlsxWriter.ts       # Bağımlılıksız .xlsx yazıcı (sıkıştırmasız zip + satır içi metin); `read-excel-file` ile geri okunarak sınanır (2026-10-24)
│   ├── pdfText.ts          # PDF'ten düz metin, tarayıcıda (PR D, 2026-12-24): pdf.js yalnız çağrılınca yüklenir; dosya hiçbir yere gitmez, yöneticinin seçtiği sayfaların metni kullanılır
│   ├── tabSessionKey.ts    # Sekmeye özgü oturum anahtarı — bir sekmedeki giriş öbürünü düşürmez (#451)
│   └── userFacingError.ts  # Kullanıcıya gösterilecek hata metni: ağ → Türkçe, veritabanı uyarısı aynen (#453)
└── pages/
    ├── Home.tsx            # Giriş yönlendirici; önce kilit, sonra operatör → /platform
    ├── Platform.tsx        # Platform paneli rotası
    ├── ForgotPassword.tsx  # /sifre-sifirla
    ├── SetPassword.tsx     # /sifre-belirle — Supabase kurtarma bağlantısının hedefi
    └── NotFound.tsx        # 404 sayfası
```

> **Sonradan düzeltme (2026-10-21) — dördüncü kez ve son kez elle:** ağaçta 14 dosya eksikti (dokuzu `education/`, ikisi `organization/`, `passwordChange`, `ThemeContext`, `usePersistFn`). Artık bir test yakalıyor: `supabase/tests/deployment/projectStateTree.test.ts`, veri katmanı klasörlerindeki her dosyanın adının bu belgede geçmesini ister (`pnpm test`, dolayısıyla `quality-gate`). Yeni bir servis dosyası eklenince bu ağaca satır eklenmezse kapı kırmızı olur.

**Kod izi çözücü (2026-12-05, A3c-3):** `scripts/hata-coz.mjs` (`pnpm hata:coz <sürüm>`) ve `scripts/hata-coz/kaynakHaritasi.mjs`. Bir sürümü canlıyla aynı ayarlarla Linux kapsayıcısında yeniden derleyip kod izini asıl dosya ve satıra çevirir; hiçbir şey saklamaz. Neyin nerede olduğu: `ALTYAPI.md` §5.2.

**Yayın notu (2026-12-12, C6a):** `scripts/yayin-notu.mjs` — `canli`'ya henüz geçmemiş işleri (PR'lar, göçler, fonksiyonlar) "Yayın" PR'ının açıklaması olarak yazar; yalnız okur. Tarif `ops/yayin.md`.

**Repo kökünde, istemci dışında (2026-12-07, GH7):** `scripts/tanitim-ekranlari.mjs` — tanıtım sayfasının gerçek uygulama ekranlarını yerel örnek veriyle başsız Chrome'da çeker (`tanitim/ekranlar/`); yeni bağımlılık yok, yerel olmayan adreste durur; sınama `supabase/tests/deployment/tanitim.test.ts`. **Repo kökünde, istemci dışında (2026-12-05, A2 dolu demo):** `scripts/yerel/tohum-ozellikler.mjs` — çok kurumlu tohumun son adımı: görevler, takvim, ders programı şablonu, vekil, optik şablon, takip eşikleri, ödev eki (PDF), mesaj ve yanlış defteri örnekleri; `scripts/yerel/ornek-pdf.mjs` — ödev eki için küçük geçerli PDF. Tohum artık hafta sonu da ders kurar ve yaklaşan işleri (deneme, yazılı, ödev, duyuru) içinde bulunulan haftaya sabitler, haftalık plan her gün dolu görünsün diye; sınama `supabase/tests/deployment/demoSampleData.test.ts`. **Repo kökünde, istemci dışında (2026-12-04, A2):** `scripts/demo/kilitler.sql` — tohumdan sonra demo veritabanına kilit kurar: örnek kayıt silinmez, örnek hesap değişmez (2026-12-05); `scripts/demo/dosyalari-sil.mjs` — demo veritabanına yüklenen dosyaları siler; `scripts/demo/sifirla.sql` — demo veritabanını boşaltır (yalnız `orbit_demo_isareti` rolü olan veritabanında); `scripts/demo/kartlari-dogrula.mjs` — demo sitesinin dört kart hesabıyla girişi sınar; `scripts/yerel/hedef.mjs` — tohumun yazabileceği veritabanları (yerel; `ORBIT_DEMO_TOHUM=1` ile demo; canlı asla); görev `.github/workflows/demo-sifirla.yml` (her gece 03.30). İstemcide `client/src/auth/demoSiteAccounts.ts` — kart hesapları ve açık demo şifresi. **Repo kökünde, istemci dışında (2026-11-30, ana plan 5.6):** `scripts/yerel-tohum-coklu.mjs` (`pnpm yerel:tohum:coklu`) — 4 kurumlu örnek veri, sabit tohumlu; `scripts/yerel-dogrula.mjs` (`pnpm yerel:dogrula`) — dört rolle 92 kontrol; ortak parçalar `scripts/yerel/ortak.mjs` (anahtar okuma, yerel adres kapısı, giriş sınırında bekleme). **Repo kökünde, istemci dışında (2026-10-21):** `scripts/yerel-tohum.mjs` (`pnpm yerel:tohum`) — boş yerel veritabanına örnek kurumu arayüzün yolundan (Edge Function, RPC, RLS) kurar; yerel olmayan adreste durur. `supabase/functions/.env.example` — Edge Function'ların yerel ayarı (e-posta yerel Mailpit'e). Tarif: `README.md` — Yerel Kurulum. **Repo kökünde, istemci dışında (2026-10-17):** `scripts/check-demo-leak.mjs` — üretim paketinde demo verisi arayan CI kapısı (derlemeden sonra). **Repo kökünde, istemci dışında (2026-10-07):** `ops/yedek/` — gece yedeğinin anahtar üretme ve geri yükleme betikleri ile tarifi (`README.md`); görev `.github/workflows/gece-yedegi.yml`. Gizli anahtar repoda **değil** (`AGENTS.md` kısıt 4). **2026-10-12:** `.github/workflows/saglik-kontrolu.yml` — yarım saatte bir site, Supabase API, veritabanı boyutu ve hata kaydı sayısı (`v1.5-06`); aynı sırla salt okunur.

**Ölçüm betikleri (2026-12-13, D1):** `scripts/olcum/bir-yil-buyume.sql` — yerel veritabanında tipik bir dershanenin bir yılını yazar, tablo tablo boyutu ölçer ve geri alır (veri kalmaz); canlıda çalıştırılmaz.

**Bağlayıcı kural — taşınabilirlik:** `components/` ve `pages/` altındaki dosyalar Supabase istemcisini **doğrudan import edemez**; veri erişimi yukarıdaki servis modüllerinden geçer. Kural ESLint ile zorlanır (`eslint.config.js`). Gerekçe: `DECISION_LOG.md` — "Taşınabilirlik sınırı".

**Edge Function'ların ortak katmanı:** `supabase/functions/_shared/` — `http.ts` (origin listesi, CORS, JSON yanıtı), `temporaryPassword.ts` (ömür sabiti ve üretici), `syntheticEmail.ts` (giriş adresi alan adı), `apiKeys.ts` (C2c, 2026-12-12: yeni tip `SUPABASE_SECRET_KEYS`/`SUPABASE_PUBLISHABLE_KEYS` varsa o, yoksa eski anahtar), `assurance.ts` (C2a: jetondaki `aal`), `memberAccount.ts` (numara tahsisi → auth kullanıcısı → üyelik; `create-member` ve `create-members-bulk` ortak, 2026-10-23). `mailer.ts` + `mailMessage.ts` (2026-10-13): paketsiz SMTP istemcisi ve ileti biçimi; ayarları `SMTP_*` gizli değerlerinden okur, Edge'den yalnız 465 açık. `aiProvider.ts` + `aiModel.ts` (2026-12-24): yapay zekâ sağlayıcı katmanı — `AI_PROVIDER` ile Claude ya da Gemini (Gemini düz `fetch`, yalnız `ORBIT_ORTAM` yerel/demo/prova iken; canlı kilidi); üç `ai-*` fonksiyonu modeli yalnız buradan çağırır. `aiSafety.ts` (2026-12-24): veri etiketi (`<veri>`), üç talimatın ortak güvenlik kuralları ve çıktı denetimi (telefon, e-posta, bağlantı, TC, kod, talimat sızıntısı). Alt çizgiyle başladığı için ayrı bir fonksiyon olarak deploy edilmez. `syntheticEmail.ts`'in istemci tarafında derleyicinin göremediği bir ikizi var: `client/src/auth/loginIdentifier.ts` giriş numarasını bu adresten çözer, dolayısıyla ikisi birlikte değişir.

**Ölçüm tohumu — `supabase/perf/seed_olcum.sql` (eklendi 2026-09-17):** bir dershane-yılı sentetik veri (20 kurum, ~520 bin satır, 205 MB) üreten tek dosya. Kimlikleri `md5(anahtar)::uuid` ile ürettiği için **tekrarlanabilir**: iki koşu aynı kimlikleri verir ve iki `EXPLAIN ANALYZE` çıktısı karşılaştırılabilir kalır. Ölçümleri `ROADMAP` §4.17'de.

🔴 **Bu dosya `config.toml`'daki `[db.seed].sql_paths`'e EKLENMEMELİDİR.** Orada yalnız `./seed.sql` yazıyor ve tohum o globa bilinçli olarak girmiyor: `supabase start` / `db reset` onu yüklerse **CI'daki pgTAP testleri boş veritabanı sayımlarına dayandığı için kırılır**. Tohum elle çalıştırılır (`docker exec -i … psql < …`). 🔴 **Ve `supabase/tests/` altında duramaz:** o klasör pg_prove'un glob'udur, altındaki **her `.sql` dosyası pgTAP testi olarak koşulur** (`.sh` ve `.ts` kardeşleri toplanmadığı için bu görünmüyor). Tohum ilk turda oraya konmuş, `supabase test db` onu test sanıp `No plan found in TAP output` ile düşmüş, ve pg_prove tohumu gerçekten koşturduğu için ardından gelen bütün pgTAP dosyaları kirli veritabanına bakıp kırılmıştı — yani zorunlu kontrol `Tenant RLS` kırmızıya dönerdi. Ölçüm dosyaları bu yüzden `supabase/perf/` altında.

Aynı sebeple dosya `analyze;` ile bitiyor — o satır atlanırsa planlayıcı boş tablo varsayımıyla çalışır ve ölçüm yanlış plan ölçer.

**Eşzamanlılık takımı — `supabase/perf/k6/` (eklendi 2026-09-19):** tohumun ürettiği **veri**nin üzerine bir dershane-saati **yük** bindiren k6 senaryosu ve hesap fabrikası. Tohum giriş yapabilen hesap üretmediği (şifre alanı geçerli bir hash değil) ve 683 jetonu şifreyle almak GoTrue'nun 30/5 dk/IP sınırına takıldığı için jetonlar **testin dışında**, yerel `JWT_SECRET` ile basılıyor. 🔴 **Yalnız yerel; üretime yük basılmaz** ve üretimde bu yol zaten yoktur (`JWT_SECRET` bilinmez). Basılan `jetonlar.json` git'e girmez. Ölçümleri ve yorumlanabilirlik sınırı: klasörün kendi `README.md`'si ve `ROADMAP` §4.23.

**Sonradan düzeltme (2026-10-12): dosya ve tablo kaldırıldı (#148, göç `20261028000000`); `deadServiceExports.test.ts`'in muafiyet listesi artık boş.** Eski kayıt: **`lib/documents.ts` ölü koddur** — hiçbir yerden çağrılmıyor ve dayandığı `workspace_documents` tablosunda hiç policy yok. "Belgeler" özelliği v1.6'da yeniden ele alınana kadar bu şekilde kalır; bkz. `PLATFORM_SETTINGS.md` kabul edilmiş açıklar. **Bu satır artık bir kapının dayanağı (2026-09-13):** `client/src/lib/deadServiceExports.test.ts` "çağıranı olmayan servis kalamaz" kuralını zorluyor ve `lib/documents.ts` oradaki **tek muafiyet**, gerekçesi olarak buraya işaret ediyor. Muafiyetin kendisi de sınanıyor — dosya kullanılmaya başlandığı gün test kırmızıya döner ve satırın silinmesini ister.

---

## 6. Sıradaki Uygulama Adımları

> **Sonradan düzeltme (2026-08-24):** Bu bölüm v1.0 döneminden kalmıştı ve mock veriye bağlı arayüz işlerini sıralıyordu; o işlerin bir kısmı artık v1.4'e, bir kısmı Faz E5'e ait. Tek doğruluk kaynağı `ROADMAP.md` bölüm 0 (durum tablosu) ve bölüm 4.5 (Faz E) hâline gelmiştir. Aşağıdaki liste oraya işaret eder, kendi sırasını tutmaz.

Güncel sıra **`ROADMAP.md` bölüm 4.5 — Faz E**'dedir:

1. **E0** — Supabase e-posta değişimi spike'ı (kod değil, bulgu teslim edilir).
2. **E1** — Kurum kurma makinesi: `person_code`, `admin.createUser` + geçici şifre, operatörün panele düşmesi.
3. **E2** — Test kurumunun kaldırılması.
4. **E3** — İlk giriş kilidi ve numarayla giriş.
5. **E4** — İletişim bilgisi, e-posta doğrulama ve kurtarma zinciri.
6. **E5** — Mock verinin kaldırılması (eski v1.3'ün tamamı).
7. **E6** — Kurum yöneticisinin kullanıcı ekleme ekranı.
8. **E7** — Uçtan uca doğrulama.

Eski listedeki "sınıf/öğrenci CRUD" ve "yoklama güncellemeleri" maddeleri v1.4'te, `isMock` temizliği E5'te ele alınır.

**Güncelleme (2026-08-29):** Faz E'nin sekiz adımının sekizi de kapandı. Güncel sıra artık `ROADMAP.md` **bölüm 4.6 — Dilimler ve dayandıkları varsayımlar**'dadır. Sıradaki iş **v1.2-01**'dir.

> **Sonradan düzeltme (2026-12-04):** bu bölüm 2026-08-29'da kaldı; v1.2 – v1.4 kapandı, §4.6 arşive taşındı. Sıradaki iş her zaman `ROADMAP.md` **§0** ve **§4.27**'dedir (bugün pilot planı). Bu bölüm bir daha sıra tutmaz.

---

## 6.1 Sistem denetimi — 2026-08-29

> Faz E kapanışında, kayıt ile gerçeğin karşılaştırıldığı beş aşamalı bir denetim yapıldı: 82 PR ve 60 issue okundu, canlı şema ve Edge Function'lar envanterlendi, bağlantı matrisi çıkarıldı, güvenlik canlı istekle sınandı, dört rolle production turu koşuldu.
>
> Bu bölüm **o denetimin cevabıdır**: ne inşa edildi, ne eksik, nereden devam edilecek.

### Ne inşa edildi

**Kimlik zinciri uçtan uca çalışıyor.** Platform operatörü kurum açar → varsayılan şube oluşur → kurum yöneticisi giriş numarası ve geçici şifreyle açılır → girer, şifresini değiştirir → kendi öğretmen/öğrenci/velisini açar → hepsi kendi numarasıyla girer → şifre satırdan sıfırlanabilir → her adım denetim kaydı yazar. **Zincirin hiçbir halkasında elle veritabanı müdahalesi gerekmiyor** ve bu production'da doğrulandı (kurum 1003).

**Güvenlik mimarisi sağlam ve tutarlı.** Canlı sisteme istek atılarak ölçüldü:

| Kontrol                    | Sonuç                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| `anon` → 8 tablonun tamamı | `401 / 42501` — yetki düzeyinde red, RLS'e sıra gelmiyor                                      |
| `anon` → RPC               | `current_user_*` 401 · `internal_*` **404, keşfedilemiyor**                                   |
| Kayıt olma (signup)        | `422 signup_disabled`                                                                         |
| Edge Function ×5           | Kimliksiz çağrıda 401                                                                         |
| Güvenlik başlıkları        | Altısı da yerinde (CSP, HSTS 2 yıl + preload, `X-Frame-Options: DENY`, …)                     |
| Sütun yetkileri            | `recovery_email`, `must_change_password`, `password_expires_at` → kullanıcı **okur, yazamaz** |
| Sır taraması               | Depo, git geçmişi ve **canlı paket** temiz                                                    |
| pgTAP                      | 13 dosya, **135 iddia**, beşi kurumlar arası negatif test                                     |
| Depo ↔ production          | 18/18 migration, 5/5 fonksiyon — **sıfır ayrışma**                                            |

**Sızma, ihlal veya yetki yükseltme yolu bulunmadı.** v1.1.1 denetiminde tespit edilen yükseltme yolu iki bacağından da ölü.

**Yazma mimarisi bilinçli ve tek biçimli:** 11 RLS politikasının 10'u SELECT; tek yazma politikası `profiles_update_self`. Diğer bütün yazmalar `service_role` üzerinden Edge Function ve `internal_*` RPC'lerle geçiyor, yetki kararları SQL'de yaşıyor ve pgTAP ile sabitleniyor.

### Ne eksik

**Eğitim alanı bir kabuk.** Ölçüm net:

```
40 eğitim bileşeni      →  3'ü veritabanına ulaşıyor
educationData.ts        →  Supabase import sayısı: 0
İş tabloları            →  students, classes, attendance, exams, payments,
                           student_guardians, homework, schedule → HİÇBİRİ YOK
```

Üretimde eğitim paneli veritabanına **boş dönmüyor — hiç sormuyor.** Her ihraç `isDemoMode ? demo… : boş` kalıbında sabitlenmiş.

**Sonradan düzeltme (2026-09-04):** Yukarıdaki "İş tabloları → HİÇBİRİ YOK" satırı ve aşağıdaki bağlantı matrisinin son satırı, denetim gününün doğru fotoğrafıdır ama **artık güncel değildir.** v1.2-01 `students` ve `guardians` tablolarını ekledi: Öğrenci satırının "Tablo" sütunu ✅, "Yazma" sütunu ✅ oldu; Servis ve Ekran ❌ olarak duruyor — dilimin sınırı bilinçli olarak tablo + RLS + test'ti. Diğer varlıklar (Sınıf, Program, Yoklama, Sınav, Ödev, Ödeme, Mesaj, Gün planı, Otomasyon) satırı olduğu gibi geçerli.

**İkinci düzeltme (2026-09-04, v1.2-02):** `classes`, `class_enrollments`, `subjects` ve `class_teachers` de eklendi. Bağlantı matrisinde **Sınıf** satırının "Tablo" ve "Yazma" sütunları da ✅ oldu; Servis ve Ekran ❌ olarak duruyor. Öğretmen ilk kez gerçek bir kapsam kazandı — ama yalnızca veritabanında: ekranlar hâlâ `scopeFilters.ts`'ten besleniyor ve üretimde boş küme dönüyor. Ekranların bu tablolara bağlanması **v1.2-10**'dur.

Aynı düzeltme "**Yazma mimarisi bilinçli ve tek biçimli**" paragrafını da kapsıyor: `authenticated` rolü artık **on dokuz** tabloya yazabiliyor (biri eskiden beri `profiles`) ve toplam RLS politika sayısı 11'den **97**'ye çıktı — 2026-09-05'te v1.2-09 sonrası yerel veritabanından sayıldı. Dört rolün dördünün de kapsamı veritabanında kurulu: yönetici **kurumdan**, öğretmen **atamadan**, öğrenci **kendi kaydından**, veli **bağdan**.

**Üçüncü düzeltme (2026-09-04, v1.2-04):** `attendance_sessions` ve `attendance_records` eklendi; matriste **Yoklama** satırının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilimle birlikte **öğretmen ilk kez yazabiliyor** — ve yetkisi rolünden değil sınıf atamasından geliyor. Denetim kaydının veri tarafındaki ilk parçası da burada: `recorded_by_membership_id` trigger ile çağıranın kimliğinden doldurulur, istemci yazamaz. Yetki kararı hâlâ SQL'de yaşıyor — değişen, isteğin oraya hangi yoldan gittiği. Gerekçe: `DECISION_LOG.md` — "İş verisi RLS ile yazılır, kimlik işlemleri Edge Function'da kalır".

**Dördüncü düzeltme (2026-09-04, v1.2-05):** `exams` ve `exam_results` eklendi; matriste **Sınav** satırının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilim ayrıca sistemdeki **ilk sütun maskeleme** mekanizmasını getirdi: `exam_ranking()` yetkiyi satır bazında çözüp isim ve kimliği maskeliyor. RLS'in yapamadığı bir işi yaptığı için tablo politikalarının yerine geçmiyor, yanında duruyor — tabloyu doğrudan okuyan hâlâ yalnızca görme yetkisi olan satırları alır.

**Beşinci düzeltme (2026-09-04, v1.2-06):** `payment_plans` ve `installments` eklendi; matriste **Ödeme** satırının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilim kapsamın **daraldığı** ilk yer: öğretmen ve öğrenci ödeme verisine hiç erişemiyor. Ölçülebilir hâli — ödeme tablolarının politikalarında `teaches` geçen **sıfır** ifade var. Ayrıca şemada kart/IBAN/jeton kalıbına uyan sıfır sütun var ve bu dilim de eklemedi.

**Altıncı düzeltme (2026-09-05, v1.2-07):** `schedule_entries` eklendi; matriste **Program** satırının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilim ayrıca istemciyi veritabanının gerisinde bıraktı: veritabanı haftanın yedi gününü kabul ediyor, istemcideki `WeekDay` tipi beş gün taşıyor. Kayıt `ROADMAP.md` §4.6'da.

**Yedinci düzeltme (2026-09-05, v1.2-08):** `homework_assignments` eklendi; matriste **Ödev** satırının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilimin açılışında `HomeworkCreateDialog`'un üretimde **gerçekleşmemiş bir kaydı başarılı gösterdiği** bulundu ve aynı PR'da düzeltildi; kalıp **K-14** olarak kurallara eklendi.

**Sekizinci düzeltme (2026-09-05, v1.2-09):** `daily_feed_posts`, `tasks` ve `calendar_events` eklendi; matriste **Mesaj** ve **Gün planı** satırlarının "Tablo" ve "Yazma" sütunları ✅ oldu. Bu dilim, **kurum yöneticisinin göremediği ilk tabloları** getirdi: kişisel çalışma alanı kurumun değil kişinindir. Ölçülebilir hâli — `tasks` ve `calendar_events` politikalarında `admin` geçen sıfır ifade var. Böylece **v1.2'nin tablo işi bitti**; kalan üç dilim (10, 11, 12) tablo değil bağlantı, tarama ve ekran işidir.

**Dokuzuncu düzeltme (2026-09-05, v1.2-10):** Kapsam istemciden veritabanına taşındı. `scopeFilters.ts` artık bir **güvenlik sınırı değil** — sınır RLS; oradaki filtreler yalnızca demo modunda çalışıyor. "Üretimde boş küme" ifadesi bu belgede ve `scopeFilters.ts` başlığında geçtiği her yerde geçersizdir. Bağlantı matrisi değişmedi: **Servis** ve **Ekran** sütunları hâlâ ❌ ve bunlar v1.3-01'in işi.

**Onuncu düzeltme (2026-09-05, v1.2-11):** Zorunlu şifre değişimi kilidi artık **yalnızca istemcide değil**. 98 RLS politikasının **92'si** koşulu taşıyor; muaf kalan altısı kimlik okumasıdır ve muafiyet kümesi pgTAP ile sabitlenmiştir. `PLATFORM_SETTINGS.md` §5'teki "kilit yalnızca istemcide" değerlendirmesi bu tarihten itibaren geçersizdir.

**On birinci düzeltme (2026-09-05, v1.2-12) — ve v1.2'nin kapanışı:** Kurum denetim kaydı ekranı eklendi (#149). Bu, eğitim panelindeki **ilk gerçek sorgu ekranı**: diğer sayfalar hâlâ `educationData.ts`'ten besleniyor ve üretimde boş, bu sayfa doğrudan veritabanını okuyor. Dolayısıyla "Ne eksik" bölümündeki "40 eğitim bileşeni → 3'ü veritabanına ulaşıyor" ölçümü de artık dörttür. Yükleniyor/hata/boş durumları burada gerçek — v1.2'nin "Loading ve error durumları" maddesinin ilk somut karşılığı.

🔴 **On ikinci düzeltme (2026-09-05, bütünlük denetimi) — sistemin durumu hakkında en önemli tek cümle:** **Kimlik zinciri ile akademik kayıt zinciri birbirine bağlı değil.** `internal_create_membership` tam olarak üç tabloya yazıyor — `profiles`, `organization_memberships`, `audit_events` — ve başka hiçbirine. Yani rolü `student` veya `parent` olan bir üyelik açıldığında ortada bir `students` veya `guardians` satırı **yok**, dolayısıyla o tabloların `auth_user_id` sütunları **hiç dolmuyor**.

Bu, aşağıdaki bağlantı matrisinin okunuşunu değiştirir: **tablo, RLS ve servis sütunları dolu olsa bile öğrenci ve veli için sonuç boş ekrandır.** Kapsam sorgularının tamamı (`current_user_guards_student`, öğrencinin kendi kaydı, yoklama görünürlüğü) tek bir koşula bakıyor — `auth_user_id = (select auth.uid())` — ve o koşul bugün hiçbir satırda sağlanamaz.

Ölçüm yöntemi kayda değer: eksiklik testlerde görünmedi, çünkü **dokuz pgTAP dosyası `auth_user_id`'yi fixture'da kendisi dolduruyor.** Testler doğru soruyu soruyor ("bağlı veli çocuğunu görebilir mi?") ama üretimde o bağı **kimsenin kurmadığını** soramaz — bir birim testinin değil, bir zincir denetiminin işi.

**Canlı ölçüm (2026-09-05):** `organization_memberships`'te rolü `student` veya `parent` olan **2 üyelik** var; `students` **0** satır, `guardians` **0** satır, `student_guardians` **0** satır. Yani üretimde giriş hesabı olan iki kişinin akademik karşılığı bugün **yok**. Boşluk gelecekte açılacak değil, **açılmış** durumda. Sahibi **v1.4-00**; ayrıntı `ROADMAP.md` **§4.7**.

**Bağlantı matrisi** — hangi varlığın hangi katmanı var:

| Varlık                                                          | Tablo  |  Servis  | Ekran |    Yazma     |
| --------------------------------------------------------------- | :----: | :------: | :---: | :----------: |
| Kurum · Şube · Üyelik · Profil · Operatör · Platform denetimi   |   ✅   |    ✅    |  ✅   |  ✅ / kısmi  |
| Kurum denetim kaydı                                             |   ✅   |    ❌    |  ❌   | ✅ yazılıyor |
| Öğrenci · Sınıf · Yoklama · Sınav · Ödev · Ödeme                |   ✅   |    ✅    |  ✅   |      ✅      |
| Program                                                         |   ✅   | ✅ okuma |  ✅   |      ❌      |
| Mesaj · Gün planı                                               |   ✅   |    ❌    |  ✅   |      ❌      |
| Otomasyon                                                       |   ❌   |    ❌    |  ✅   |      ❌      |
| Veli · Veli–öğrenci bağı                                        |   ✅   |    ✅    |  ✅   |      ✅      |
| Öğretmen–sınıf ataması                                          |   ✅   |    ❌    |  ❌   |      ❌      |
| Belge (`workspace_documents`) — **kaldırıldı 2026-10-12, #148** | ☠️ ölü |  ☠️ ölü  |  ❌   |      ❌      |

**On üçüncü düzeltme (2026-09-11, v1.4-01 … v1.4-04):** Yukarıdaki matris **v1.4 boyunca dört kez eskidi ve bu turda toplu olarak düzeltildi.** Eskiden tek bir satır on varlığı birden "❌ ❌ ✅ ❌" diye anlatıyordu; bugün o on varlık **dört farklı durumda** ve tek satırda tutmak K-06'nın tam olarak uyardığı şeydi.

Ölçülerek yazıldı, iddiaya bakılmadı: `public` şemasında 27 tablo var (canlı sorgu, 2026-09-11) ve `client/src/education/` altındaki altı servisin hangisinin yazdığı `.insert(` / `.update(` / `.rpc(` sayımıyla ayrıldı. `scheduleService` ve `paymentService` **yalnız okuyor** — içlerindeki tek tük `.rpc(` çağrıları `class_staff_names`, `payment_plan_summaries`, `student_payment_summaries` ve `payment_overview_counts`, hepsi okuma.

Dört varlık v1.4'te uçtan uca bağlandı — **Öğrenci** (v1.4-01), **Sınıf** (v1.4-02), **Yoklama** (v1.4-03) ve **Sınav** (v1.4-04). Bunların ekranı artık `educationData.ts`'ten değil veritabanından besleniyor ve **yazma da gerçek**: yoklama ve sınav sonucu birer RPC ile (`record_attendance`, `record_exam_results`), öğrenci ve sınıf doğrudan tablo yazımıyla.

⚠️ **"Ekran ✅" hâlâ ekranın doğru şeyi gösterdiği anlamına gelmiyor** — yalnız bir ekranın var olduğunu söylüyor. **Otomasyon** satırının tablosu yok ve ekranı duruyor; bu bir eksiklik değil, kapsam kararıdır (`ROADMAP.md` §5 — otomasyon ayrı bir roadmap kararına bağlı).

**On dördüncü düzeltme (2026-09-11, v1.4-05):** **Ödev** satırı ayrıldı; "Servis" ve "Yazma" sütunları ✅ oldu. `homeworkService` geldi ve ekran `educationData.ts` yerine gerçek sorgudan besleniyor.

Bu dilimin kaydı, eklediğinden çok **kaldırdığı** için düşülüyor: `HomeworkStatus`'tan `"Tamamlandı"`, `Student` tipinden `homework` (`"7/9"` teslim oranı) ve rapor ekranından "Ödev tamamlama" kartı silindi. Sebep matrisin kendisinde görünüyor — ödev teslimi için **tablo yok**, dolayısıyla o üç öğe bir veriyi değil bir **beklentiyi** gösteriyordu. Teslim takibi **v1.4-15**'te açılacak (`DECISION_LOG`); o gün bu satırın hiçbir sütunu değişmeyecek ama **yeni bir satır** eklenecek.

⚠️ Böylece v1.4'ün CRUD dilimleri bitti: matriste "Servis ✅ + Yazma ✅" taşıyan beş varlık var (Öğrenci, Sınıf, Yoklama, Sınav, Ödev). **Program ve Ödeme hâlâ yalnız okuma** — ödeme kurallarının kaynağı yok (#239) ve o karar verilmeden yazma açılamaz.

**v1.4-11 düzeltmesi (2026-09-13):** **Program** satırı da yazma grubuna geçti (#287) ve matrise **Ders (`subjects`)** ile **Öğretmen ataması (`class_teachers`)** girdi. Üçünün de yazma yüzeyi (politika + **sütun yetkileri**) şemada zaten hazırdı; eksik olan ekrandı ve `subjects`'in denetim izi.

⚠️ Dersin üretimde **0 satırı** vardı ve onu yaratan hiçbir yol yoktu; `class_teachers.subject_id` NOT NULL olduğu için öğretmen ataması da imkânsızdı. Bu yüzden ders CRUD ayrı bir dilim değil, bu dilimin parçası oldu (`DECISION_LOG`).

**v1.4 ara denetimi düzeltmesi (2026-09-13):** Yukarıdaki _"**Sınav** (v1.4-04) uçtan uca bağlandı"_ cümlesi **eksikti**. Sınav **sonucu** girişi gerçekten bağlıydı; sınavın kendisini **düzenlemek ve arşivlemek** bağlı değildi — `updateExam` ve `archiveExam` yazılmış, sınanmış ve hiçbir yerden çağrılmamıştı. Üstelik ekran yeni sınav oluşturulduğunda kullanıcının az önce yazdığı adı, tarihi ve tam puanı değil `"Yeni Sınav"`, bugünün tarihi ve boş puan gösteriyordu (**K-03**). İkisi de denetimde kapandı. **"Ekran ✅" satırının yukarıdaki uyarısının somut örneği budur.**

**On altıncı düzeltme (2026-09-12, v1.4-06):** **Ödeme** satırı yazma grubuna geçti; "Servis" ve "Yazma" sütunları ✅ oldu. Yazma yüzeyi v1.2-06'dan beri açıktı, eksik olan ekrandı.

Bu dilim bir eksiği de kapattı: `installments`'ta `archived_at` yoktu, yani **yanlış girilmiş bir taksiti kaldırmanın hiçbir yolu yoktu** ve planın toplamı kalıcı olarak yanlış kalıyordu (`DECISION_LOG`).

⚠️ **Geriye tek bir okuma-satırı kaldı: Program.** `schedule_entries` tablosu ve RLS'i v1.2-07'den beri duruyor, `scheduleService` okuyor, yazan ekran yok — karşılığı **v1.4-11** (ders programı ve derslik). Yani v1.4'ün CRUD işinde yazma açılmayan tek varlık program.

**On beşinci düzeltme (2026-09-12, v1.4-10):** **Veli** ve **veli–öğrenci bağı** ayrı bir satır oldu ve dört sütunu da ✅. Bu, matrisin en uzun süredir dolmayan satırıydı ve `guardians` tablosu v1.2-03'ten beri duruyordu.

Ölçülerek yazıldı: dilim açılırken `guardians` tablosuna yazan **0** veritabanı fonksiyonu, **0** istemci kodu vardı ve üretimde **0** satır. v1.4-00 dört RPC yazmıştı ama ikisi (`link_guardian_account`, `unlink_guardian_account`) hiç çağrılmıyordu — bağlanacak kayıt olmadığı için. Bu dilim o zinciri kapattı.

⚠️ **Aşağıdaki paragrafın "son iki satır" ifadesi bu düzeltmeyle güncellendi.** Kapsamın kaynağı artık yalnız **öğretmen–sınıf ataması** ve **belge** satırlarıdır; veli–öğrenci bağı o gruptan çıktı. `class_teachers` tablosu var ve RLS'i kurulu (v1.2-02) ama onu yazan ekran yok — karşılığı **v1.4-11**.

Kapsam artık yalnız **öğretmen–sınıf ataması** satırından eksik: tablosu var, yazan ekranı yok. E7.2-B2'de yedi filtrenin üretimde boş küme dönmesinin sebebi bu gruptu ve grup bir satıra indi.

### Yapısal borçlar

Denetimin ortaya çıkardığı, tek bir issue'ya sığmayan üç kalıp:

1. **Koşullu kararların sahibi yok.** PR #81 bunu adıyla tarif etmiş ama mekanizma kurulmamıştı; üç canlı örnek bulundu (KVKK/Frankfurt, SMTP terki, dal koruması). → **K-12**
2. **Kararların zemini sessizce kayıyor.** Hesap geçişi kararı `localStorage` dünyasında yazıldı, E7.2-A zemini değiştirdi, karar bunu bilmiyordu. → **K-11**
3. **Dilimler doğrulanmamış varsayımlarla başlıyor.** `create-member` deploy edilmiş sanılarak arayüz yazıldı; kapsam iki dosyada sanılırken yedi çıktı. → **K-10**

Üçü de `AGENT_WORKFLOW.md`'ye birikimli kural olarak yazıldı; `ROADMAP.md` bölüm 4.6 bunları dilim başına varsayım beyanına bağlar.

### Nereden devam edilecek

**Açık issue'lar:** #118 (kurtarma, sağlayıcı bekliyor) · #144–#151 (denetim bulguları).

**Sıra:** #143 (zaman aşımı yenilemeyle aşılıyor) **2026-08-29'da kapandı** — çalışmayan bir koruma, korumasızlıktan kötüdür. Sıradaki kapı **#150**: dolu kurumun silinmesi engellenmeden `ROADMAP.md` 4.6'daki **v1.2-01** açılmaz.

**Pilot öncesi kapatılması zorunlu, koda bağlı olmayan iki kapı:** KVKK/Frankfurt kararı ve e-posta sağlayıcısı. İkisi de **bugün sahipsiz** ve ikisi de "ilk gerçek kurum" şartına bağlı — yani tetiklenmelerine az kaldı.

---

## 7. v1.1 Auth ve Tenant Temeli (Issue #8)

**Durum: tamamlandı (2026-08-25).** PR #9 merge edildi; migration ve `bootstrap-organization` Edge Function production Supabase'e deploy edildi. İlk tenant Edge Function akışıyla değil, kontrol düzleminden doğrudan RPC ile oluşturulmuştu; onboarding mekanizması uzun süre doğrulanmadan kaldı. Faz E1 mekanizmayı yeniden yazdı ve panel üzerinden kurum kurma production'da çalıştı; E2'de o ilk tenant silindi. Kalan işler v1.1.1, v1.1.2 ve Faz E'ye dağıtıldı (bkz. `ROADMAP.md` §0).

> **Sonradan düzeltme (2026-08-25):** Bu bölüm aynı gün `ROADMAP.md` §0'da v1.1 ✅ yapılırken güncellenmedi ve iki dosya birbiriyle çelişir hâlde kaldı. Codex'in A1 analizinde bulundu (Issue #80, B10). Ders kayda geçti: **durum iki yerde tutuluyorsa biri mutlaka eskir** — bu yüzden tek durum kaynağı `ROADMAP.md` §0'dır ve bu bölüm yalnızca oraya bakar.

> **Sonradan düzeltme (2026-08-24):** Bu paragraf önceden _"kurucu yöneticinin e-posta/şifre girişi çalışmıyor ve UI'da şifre belirleme ekranı yok"_ diyordu. **İkisi de çözüldü:** şifre belirleme/sıfırlama ekranları production'da (`/sifre-sifirla`, `/sifre-belirle`, Issue #25) ve kurucu yönetici kendi şifresiyle giriş yapıyor. Giriş çalışmamasının kök nedeni Auth panelinde e-posta sağlayıcısının kapalı olmasıydı; Issue #29'da bulunup açıldı.
>
> Gate'in o gün kapanmamış olmasının sebebi farklıydı: kurum yöneticisi hesabının **davetle** açılması öngörülüyordu ve `type=invite` istemcide hiç ele alınmıyordu. **Faz E1 bu yolu tamamen kaldırdı ve gate kapandı** — hesaplar artık giriş numarası ve geçici şifreyle açılıyor.

- Kimlik doğrulama production'da Supabase Auth e-posta/şifre oturumuyla çalışır. Rol istemciden alınmaz; aktif `organization_memberships` kaydından çözülür.
- Local geliştirme ve Vercel Preview derlemeleri demo modundadır. Vercel Production derlemesinde rol geçişi gizlenir ve demo şifresi kabul edilmez.
- Tenant çekirdeği `profiles`, `organizations`, `branches`, `organization_memberships` ve `audit_events` tablolarından oluşur.
- Organizasyon yöneticisi org-wide üyelik taşır; aktif ekran bağlamı varsayılan şubeden başlar. Şube sınırlı üyelikler yalnızca kendi şubesini görür.
- İlk kurum, varsayılan şube ve kurum yöneticisi `bootstrap-organization` Edge Function üzerinden hazırlanır. Operatör kontrolü **`platform_operators` tablosuna taşındı** (Issue #37, production'da v17 olarak canlı); `app_metadata.platform_admin` bayrağı artık kullanılmıyor. Aktif bir operatör kaydı bulunduğu için fonksiyon çağrılabilir durumdadır. **Faz E1'de davet yerine `admin.createUser` + geçici şifre kullanacak biçimde değiştirildi**; `inviteUserByEmail` yolu kaldırıldı.
- Tarayıcıya yalnızca anon key verilir. `service_role` yalnızca Supabase Edge Function sunucu ortamında kullanılır.
- RLS istemci yazılarını deny-by-default bırakır; üyeler yalnızca kendi tenant kapsamlarını, adminler ise yetkili audit kapsamını okuyabilir.
- İlk tenant için `orbitdershane` / `orbit123` kararı verildi. İlk denemede `yonetici@orbit.edu.tr` adresi `email_address_invalid` ile reddedildi ve yarım kayıt oluşmadı; ardından kurum kurucu ekip üyesinin hesabıyla kuruldu. Bu kayıt **test verisi** sayılıyordu. **Sonradan düzeltme (2026-08-25):** Faz E2'de silindi; kurum, şubesi, üyeliği ve denetim kayıtları artık yok. Silme sırasında bir tasarım hatası da ortaya çıktı — kurum silmek, o kurumun tek üyesi olan kişinin platform operatörlüğünü de düşürüyordu. Düzeltildi (Issue #63): bir kimlik, başka bir yer onu sahiplenmiyorsa silinir. Bkz. `DECISION_LOG.md`.
- v1.2 iş tabloları ve v1.3 mock temizliği bu dalın bilinçli kapsamı dışındadır.

### Şifre belirleme ve sıfırlama akışı (Issue #25)

- Giriş ekranındaki "Şifremi unuttum" bağlantısı `/sifre-sifirla` adresine gider; oradan Supabase şifre sıfırlama e-postası tetiklenir. Hesabın kayıtlı olup olmadığı sızdırılmaz, her durumda aynı onay mesajı gösterilir.
- E-postadaki bağlantı `/sifre-belirle` adresine döner. Bu değer Supabase Redirect URL listesiyle uyumlu olmalıdır; liste `PLATFORM_SETTINGS.md` bölüm 3.2'de kayıtlıdır.
- **Şifre sıfırlama bağlantısı da geçerli bir Supabase oturumu açar.** Bu nedenle `PASSWORD_RECOVERY` olayı normal girişten ayrıştırılır ve kullanıcı panele alınmaz; aksi halde şifresini hiç belirleyemeden içeri girerdi. Bayrak, şifre belirlenene veya vazgeçilene kadar kalıcıdır.
- Yeni şifre kaydedildikten sonra oturum kapatılır ve kullanıcı yeni şifresiyle giriş yapar. Bu bilinçli bir karardır: akışın amacı şifrenin gerçekten çalıştığını doğrulamaktır.
- Şifre politikası istemcide de doğrulanır (minimum 8 karakter, küçük harf + büyük harf + rakam) ancak kaynak doğruluk sunucudadır. Politika panelden değiştirilirse `client/src/auth/passwordPolicy.ts` ve testleri güncellenmelidir.
- Akış demo modunda (yerel geliştirme ve Vercel Preview) kapalıdır.

---

## 8. Platform Sahipliği ve Production Bağlantıları (Issue #14)

**Durum:** Tamamlandı. Supabase sahiplik transferi ve production bağlantıları doğrulandı; Arda `ORBIT Platform` Owner davetini kabul etti.

- Production Supabase projesi `orbit-dershane`, silinmeden ve proje kimliği değiştirilmeden Hamza'nın sahibi olduğu `ORBIT Platform` organizasyonuna transfer edildi.
- Transfer sonrasında Auth kullanıcısı, profil, kurum, şube, üyelik ve audit kayıt sayıları kaynak envanteriyle eşleşti; `workspace_documents` ve Storage nesne sayıları sıfır kaldı.
- Hamza ve Arda `ORBIT Platform` organizasyonunda Owner'dır.
- `ardabulent/orbit_v3` GitHub production entegrasyonu repo kökü, `main` branch'i ve production migration uygulamasıyla yeniden etkinleştirildi.
- Vercel `orbit-v3` projesi Hamza'nın Owner olduğu `ORBİT` Hobby takımındadır. Production adresi `https://orbit-v3-kappa.vercel.app` ve deployment durumu `Ready` olarak doğrulandı.
- Vercel'deki `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` tüm ortamlarda korunmuştur. Proje kimliği ve API anahtarları transferde değişmediği için uygulama bağlantısı kesilmedi.
- Least-privilege gereği Vercel Marketplace Supabase kurulumu yapılmaması kararlaştırılmıştı. **Bu karar korunmadı:** Vercel `orbit-v3` projesine `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SECRET_KEY`, `POSTGRES_PASSWORD` ve `POSTGRES_URL` türevleri dahil 16 sunucu değişkeni eklendi. Bu değerlerin production istemci bundle'ına sızmadığı doğrulandı (Vite yalnızca `VITE_` önekli değişkenleri istemciye açar) ve hassas olanlar Vercel'de `Sensitive` işaretli olduğu için API üzerinden geri okunamıyor. Kalan risk build ortamıdır; uygulamanın ihtiyaç duymadığı bu değişkenlerin temizliği v1.1.1 kapsamındadır.
- Uygulamanın gerçekten kullandığı değişkenler yalnızca `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY`'dir. `NEXT_PUBLIC_` önekli değişkenler bu Vite projesinde hiçbir kod tarafından okunmaz.

---

## 9. Platform Operatörü Ekseni ve `/platform` Paneli (Issue #16, hedef v1.1.2)

**Durum: tamamlandı.** Veritabanı şeması (Issue #27), Edge Function operatör kontrolü (#37), kimliğin iki eksene ayrılması (#40) ve panelin kendisi — kurum listesi, kurum oluşturma, operatör listesi, denetim kaydı (#41) — hepsi production'da. Ayrıntılı gerekçe için bkz. `DECISION_LOG.md` — "Platform operatörü ayrı bir eksendir".

> **Sonradan düzeltme (2026-08-25):** Bu satır uzun süre _"panel ve Edge Function güncellemesi bekliyor"_ diyordu; ikisi de 2026-08-24'te bitmişti. Codex'in A1 analizinde bulundu (Issue #80, B11).

Sistemde iki bağımsız kimlik ekseni bulunur. Bir kullanıcı ikisinden birine, hiçbirine veya (teoride) her ikisine de ait olabilir:

```
auth.users
  ├─→ organization_memberships   → kurum içi rol (app_role)      → /          dershane paneli
  └─→ platform_operators         → platform ekseni               → /platform  yönetim paneli
```

- **`app_role` enum'u (`admin`, `teacher`, `student`, `parent`) genişletilmez.** Bu roller her zaman bir kuruma bağlıdır; platform operatörü hiçbir kuruma ait değildir.
- Operatör kaydının tek doğruluk kaynağı `platform_operators` tablosudur. `auth.users.app_metadata` üzerinde bayrak tutulmaz. Yetki kontrolü, `current_user_has_membership()` ile aynı desende yazılacak `current_user_is_platform_operator()` security-definer fonksiyonu ile yapılır.
- Panel `client/src/platform/` altında kendi bileşen ağacıyla yaşar. `client/src/components/education/` ağacına dokunulmaz (dosya başına tek sorumluluk kuralı; bkz. `AGENTS.md`).
- Yetkilendirme her zaman sunucudadır. Rota koruması yalnızca kullanıcı deneyimi içindir; her platform işlemi operatör kontrolünü sunucuda yapan bir Edge Function üzerinden yürür.
- **Kapsam kabı ile sınırlıdır:** kurum, şube, kurum yöneticisi hesabı ve operatör listesi yönetilir. Öğrenci, not, yoklama, ödev ve ödeme verisine erişim yoktur — bu, mevcut RLS politikalarının doğal sonucudur ve "platform operatörü her şeyi okur" türünde bir policy eklenmeyecektir.
- Kuruma bağlı olmayan platform işlemleri `platform_audit_events` tablosuna yazılır; `audit_events.organization_id` NOT NULL olduğu için o tablo kullanılamaz.
- Şemadaki roller `owner` ve `operator`, durumlar `active` ve `suspended`'dır. Yalnızca `active` operatörler yetkili sayılır.
- `platform_operators` ve `platform_audit_events` tablolarına **istemciden yazma yolu yoktur**; ekleme ve denetim kaydı üretme yalnızca `service_role` ile çalışan Edge Function üzerinden yapılır. Aksi halde bir operatör kendi yetkisini yükseltebilir veya sahte denetim kaydı üretebilirdi.
- Operatörün kurum içeriğine erişemediği `supabase/tests/database/platform_operators.test.sql` içinde üç ayrı testle doğrulanır. Bu, KVKK gerekçesiyle verilen taahhüdün çalıştırılabilir karşılığıdır ve ileride sessizce gevşetilirse CI'da kırılır.
- İlk operatör hesapları, panel kendi kendini oluşturamayacağı için bir defaya mahsus kontrollü biçimde eklenir. Bu, "kayıtlar elle oluşturulmaz" kuralının tek tanımlı istisnasıdır.

---

## 10. Kurum Kurulum İş Akışı (uçtan uca)

Kararların gerekçeleri için bkz. `DECISION_LOG.md` — "Kimlik ve Giriş Bilgisi Mimarisi".

### Adım adım

> **Sonradan düzeltme (2026-08-24):** Aşağıdaki 1., 2. ve 5. adımlar davet e-postası akışını anlatıyordu. **Davet akışı kaldırılmıştır.** Güncel hâl bu blokta; gerekçe için bkz. `DECISION_LOG.md` — "Hesaplar davet e-postasıyla değil, doğrudan geçici şifreyle açılır".

1. **Platform operatörü kurumu oluşturur.** Panel; kurumu, varsayılan şubeyi, kurum kodunu (1000'den otomatik artan) ve kurum yöneticisi hesabını üretir. **E-posta sorulmaz**; yönetici de herkes gibi giriş numarası ve geçici şifreyle açılır.
2. **Yönetici ilk girişte şifresini değiştirir ve e-postasını doğrular.** Şifre değiştirilmeden hiçbir ekrana gidilemez. E-posta doğrulaması kurum yöneticisi için **zorunludur** — kendi kurumundaki herkesin kurtarma kanalı odur.
3. **Yönetici sınıfları oluşturur.** Öğrenciler sınıfa atanacağı için bu adım öğrenci aktarımından önce gelmek zorundadır.
4. **Yönetici öğretmen ve öğrencileri içe aktarır.** Panelden indirilen şablon doldurulur, yüklenir, önce doğrulama önizlemesi gösterilir, onaydan sonra kayıt yapılır.
5. **Sistem giriş bilgilerini üretir.** Giriş hesabı açılan herkese 8 haneli kişi numarası ve kişiye özel geçici şifre üretilir. E-posta ve telefon toplanır ancak giriş için kullanılmaz; kurtarma içindir ve öğretmen/öğrenci/veli için isteğe bağlıdır.
6. **Yönetici yazdırılabilir listeyi bir kez indirir** ve dağıtır.
7. **Kullanıcılar ilk girişte şifrelerini değiştirir.**

### Bağlayıcı kurallar

- **Platform operatörü, ürün üzerinden kurum içeriğini okuyamaz — ancak kimlik bilgisi üreterek yetki yükseltebilir.**

  > **Sonradan düzeltme (2026-08-24):** Bu madde önceden _"Platform operatörü kurum yöneticisinin şifresini bilmez"_ diyordu ve gerekçesi, yöneticinin şifresini davet bağlantısıyla kendisinin belirlemesiydi. Davet akışı kaldırıldığı için **operatör artık geçici şifreyi görüyor** ve eski ifade doğru değil.
  >
  > Daha önemlisi, eski ifade davet akışıyla bile tam doğru değildi: operatör kurum yöneticisinin şifresini her zaman **sıfırlayabilir** — kurtarma zincirinin son halkası budur ve tasarım gereği vardır. Yani yetki yükseltme imkânı geçici şifreden değil, operatörlüğün kendisinden geliyor.

  Taahhüdün doğru ve savunulabilir hâli:
  - **Ürün üzerinden erişim yoktur.** Operatör; öğrenci, not, yoklama, ödeme verisini hiçbir ekrandan, sorgudan veya API çağrısından okuyamaz. RLS bunu zorlar ve pgTAP ile sınanır (`platform_operator_reads.test.sql`).
  - **Yetki yükseltme mümkündür ve gizlenmez.** Operatör kimlik bilgisi üretebilir veya sıfırlayabilir. Bu, her SaaS sağlayıcısı için geçerlidir; iddia edilmeyecek bir şeyi iddia etmiyoruz.
  - **Her yükseltme denetim kaydı üretir.** Geçici şifre üretimi ve şifre sıfırlama işlemleri `platform_audit_events`'e yazılır; kayıt operatör tarafından silinemez veya değiştirilemez (istemciden yazma yolu yoktur).

    > **"Zorunlu" ne demek — 2026-08-25'te netleştirildi.** Bu madde uzun süre denetim kaydını zorunlu ilan ediyordu, kod ise yazımı en-iyi-çaba yapıyordu; ikisi açıkça çelişiyordu (Issue #80 · B05).
    >
    > Çelişki kod lehine değil, **tanım netleştirilerek** kapatıldı: zorunluluk _"denetim yazılamazsa işlem geri alınır"_ değil, **"denetim yazılamadığı operatörden gizlenemez"** anlamındadır. İşlemi geri almak daha kötü olurdu — oluşmuş bir kurumu "oluşmadı" göstermek, tekrar denendiğinde slug çakışması üretir; değişmiş bir şifreyi "değişmedi" göstermek ise hem eski hem yeni şifreyi kullanılamaz kılar.
    >
    > Karşılığı: Edge Function yanıtları `audit_written` alanını taşır ve panel `false` olduğunda operatöre işlemin ize geçmediğini söyler. Aynı desen kilit bayrağı için `password_lock_set` ile de geçerlidir.

  - **Kurum yöneticisi haberdar edilir.** Kendi hesabında yapılan her kimlik bilgisi işlemi ona bildirilir. Bildirim kanalı, e-postası doğrulandıktan sonra çalışır.

  Bu ayrım KVKK açısından da doğrudur: veri işleyenin teknik erişim imkânını inkâr etmek değil, **denetlenebilir ve hesap verebilir** kılmak beklenir.

- **Geçici şifreler düz metin saklanmaz.** Oluşturma anında bir kez gösterilir. Kaybedilirse yeniden üretilir; bu nedenle hem tek kişi hem sınıf bazında "şifreyi yeniden üret" işlemi bulunmak zorundadır.
- **İçe aktarma yarım kalmamalıdır.** Doğrulama kayıttan önce yapılır, işlem parçalara bölünür ve tekrar çalıştırıldığında aynı kişiyi iki kez oluşturmaz.
- **Şablon biz veririz.** Rastgele Excel dosyalarından sütun eşleştirmeye çalışmak kapsam dışıdır.
- **Fotoğraf/OCR ile veri çıkarma yapılmaz.** Öğrenci listesi görüntüsünü bir OCR servisine göndermek, çocukların kişisel verisini üçüncü tarafa aktarmak anlamına gelir ve ayrı bir veri işleme sözleşmesi gerektirir. El yazısı Türkçe isimlerde doğruluk da düşüktür ve hatalar sessizdir.

### Giriş hesabı kime açılır — kararı kurum verir

Sistemde **kayıtlı olmak** ile **giriş hesabı olmak** iki ayrı şeydir ve karıştırılmamalıdır.

|               | Nedir                                      | Kimde bulunur               |
| ------------- | ------------------------------------------ | --------------------------- |
| Öğrenci kaydı | Ad, sınıf, not, yoklama, ödeme             | Herkeste                    |
| Giriş hesabı  | `auth.users` satırı, giriş numarası, şifre | Yalnızca giriş yapacaklarda |

Dokuz yaşındaki bir öğrenci sisteme kayıtlıdır, öğretmeni not girer, velisi kendi hesabından takip eder; ancak kendi giriş hesabı yoktur. On ikinci sınıftaki bir öğrenci kendi deneme sonuçlarını görmek isteyebilir ve hesabı olur. İkisi de sistemdedir.

Gerekçe KVKK'daki veri minimizasyonu ilkesidir: hiç giriş yapmayacak bir çocuk için kimlik oluşturmak, ihtiyaç duyulmayan kişisel veriyi işlemektir.

**Kararı ORBIT vermez, kurum verir.** İlkokul dershanesiyle YKS kursunun ihtiyacı aynı değildir. Kurum iki yerden seçer:

1. **İçe aktarma şablonunda `Giriş Hesabı` sütunu** — satır bazında evet/hayır
2. **Öğrenci listesinde işlem** — sonradan fikir değişirse tek işlemle hesap üretilir

Bu tercih için veritabanında ayrı bir bayrak **tutulmaz**: `students.auth_user_id` doluysa hesap vardır, boşsa yoktur. Şablondaki sütun saklanan bir alan değil, içe aktarma anına ait bir talimattır. Aynı bilgiyi iki yerde tutmak bu projede tekrar eden hata kalıbıdır.

**O sütunu kim doldurur (v1.4-00, #261).** Hesap açmak ile kaydı hesaba bağlamak **iki ayrı adımdır**: `create-member` hesabı açar, bağlamayı dört RPC yapar — `link_student_account`, `unlink_student_account`, `link_guardian_account`, `unlink_guardian_account`. Sütun `authenticated` için hâlâ salt okunur; yönetici onu doğrudan UPDATE ile yazamaz. Bağlanan üyeliğin aynı kurumda ve doğru rolde olması fonksiyonun içinde sınanır. Gerekçe ve reddedilen alternatifler: `DECISION_LOG` — "Bağlama bir RPC'dir".

### Şema ekleme sırası

| Ne zaman                | Ne                                                                                                                 | Neden                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| **Eklendi (Issue #37)** | `organizations.code` (4 hane, 1000'den artan, benzersiz)                                                           | Panel kurum üretmeye başladığı anda her kurumun kodu olmalı; sonradan geriye dönük atamak gerekirdi |
| v1.2                    | `students`, `guardians`, `student_guardians`, `classes`, `class_enrollments` ve `students.auth_user_id` (nullable) | Panelin bu tablolara ihtiyacı yok; kurum, şube ve yönetici tabloları zaten mevcut                   |
| ~~İçe aktarma (v1.4)~~  | ~~`profiles.login_number`, `profiles.must_change_password`, `profiles.phone`~~                                     | **Geçersiz — aşağıdaki düzeltmeye bakın**                                                           |
| Faz E1                  | `organization_memberships.person_code` + kurum başına benzersizlik                                                 | Panel kurum yöneticisi hesabı üretmeye başladığı anda numaranın ikinci yarısı gerekli               |
| Faz E3                  | `profiles.must_change_password`, `profiles.password_expires_at`                                                    | Geçici şifre üretilen ilk anda kilit de gerekli; ikisi ayrı fazda olamaz                            |
| Faz E4                  | `profiles.phone`, `profiles.pending_email` ve doğrulama alanları                                                   | Kurtarma zinciri burada kuruluyor                                                                   |

> **Sonradan düzeltme (2026-08-24):** Üstteki üstü çizili satır iki bakımdan yanlıştı.
>
> **Yer:** `profiles.login_number` kurum kodunu ikinci kez saklardı — giriş numarası `<kurum:4><kişi:4>` olduğu için kurum kodu hem `organizations.code`'da hem burada dururdu. Bu, projenin yedi kez tökezlediği drift kalıbının aynısıdır. Doğrusu `organization_memberships.person_code`: yalnızca kişi yarısı saklanır, kurum yarısı üyelik üzerinden zaten bellidir.
>
> **Zaman:** v1.4 çok geç. Panel kurum yöneticisi hesabını Faz E1'de üretmeye başlıyor; numara olmadan hesap açılamaz.

Sonradan nullable kolon eklemek ucuz ve kırıcı değildir; bu nedenle şemanın tamamını erkenden kurmak gerekmez. `organizations.code` ve `person_code` istisnadır çünkü veri üretimi onlarla başlar.

### Henüz tasarlanmamış, pilot öncesi gereken adımlar

- ~~Öğrenci veya öğretmenin kurumdan ayrılması (`membership_status = suspended` mevcut, akış yok)~~ ✅ **v1.4-07'de kapandı** (`internal_remove_member` + `remove-member` Edge Function; ayrılan kişinin `students`/`guardians` bağı da koparılıyor). Son yöneticiyi koruyan sayım **v1.4-08**'de eklendi (`ORB06`).
- ~~Kurumun ikinci ve sonraki şubelerinin eklenmesi~~ ✅ **v1.4-09'da kapandı** (#284). RLS yazma politikaları, varsayılan şube tetikleyicisi (BEFORE olmak zorunda çıktı), dolu şube `ORB03` ile arşivlenemiyor; ekranda ekle/düzenle/kapat/yeniden aç ve "varsayılan yap". Üye ve öğrenci formlarında şube seçimi varsayılandan ön-doluyor.

> ⚠️ **Bu iki satır v1.4-07 ve v1.4-09 geldiğinde güncellenmedi; v1.4 ara denetiminde (2026-09-13) yakalandı.** Kayda geçiyor çünkü listenin adı "henüz tasarlanmamış" ve içinde **tasarlanmış, yazılmış, üretime çıkmış** bir madde duruyordu. Bir eksiklik listesi eskidiğinde yanlış olmakla kalmaz, bakan kişiye **yapılmış işi yapılmamış** gösterir (**K-24**).

- KVKK silme hakkı (pilot öncesi güvenlik listesi; bkz. `ROADMAP.md` v1.5)
- Veri işleme sözleşmesi, aydınlatma metni ve açık rıza akışı
