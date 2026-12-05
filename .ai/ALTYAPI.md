# ALTYAPI.md — Sistem hangi parçalardan oluşur, hangisi düşerse ne olur?

> Pilot planı **A1** (2026-12-04). Bu belge tek bir soruya cevap verir: **ORBIT'i ayakta tutan her parça ne, düşerse kullanıcı ne görür, bugün neyle korunuyor, açık nerede?** Kararlar `DECISION_LOG.md`'de, panel ayarları `PLATFORM_SETTINGS.md`'de, sıra `ROADMAP.md` §4.27'de kalır; burada yalnız gönderme yapılır (**K-06**).
>
> Sayılar 2026-12-04'te koddan, GitHub'dan ve canlıdan **salt okunur** ölçüldü. Eskidiğinde üzerine "Sonradan güncelleme" yazılır, silinmez.

---

## 1. Bileşen grafiği

```text
                         ┌──────────────────────── Kullanıcı (tarayıcı / telefon) ────────────────────────┐
                         │  React SPA · oturum jetonu tarayıcıda · yetki kararı VERMEZ (yalnız gösterir)  │
                         └───────┬───────────────────────────────┬──────────────────────────────┬─────────┘
                                 │ sayfa dosyaları (statik)      │ HTTPS: veri, giriş, dosya    │ WSS: canlı bildirim
                                 ▼                               ▼                              ▼
                   ┌──────────────────────┐   ┌───────────────────────── Supabase (tek proje, Frankfurt, ücretsiz plan) ─────────────────────────┐
                   │ Vercel (Hobby)       │   │ GoTrue (Auth) ── giriş, şifre, jeton                                                              │
                   │ statik dosya + CSP   │   │ PostgREST ────── 41 tabloya 168 çağrı yeri, 63 RPC ─┐                                            │
                   │ orbit-v3-kappa       │   │ Storage ──────── 2 gizli depo (ödev eki, defter foto) │                                          │
                   └──────────────────────┘   │ Realtime ─────── 2 kanal: `org:<kurum>`, `user:<kişi>` ├──► Postgres + RLS (yetkinin TAMAMI)   │
                                              │ Edge Functions ─ 11 fonksiyon (kimlik/hesap işleri) ───┘     pg_cron: gece temizliği,           │
                                              │                   └─► SMTP (kişisel Gmail, 465)               pazartesi rapor bildirimi         │
                                              └───────────────────────────────────────────────────────────────────────────────────────────────────┘
                   ┌──────────────────────────── GitHub (gizli depo) ────────────────────────────┐
                   │ Kod + PR · CI (quality-gate, Tenant RLS, yıkıcı göç, CodeQL, sır taraması)   │
                   │ Birleşince göçler canlıya kendiliğinden uygulanır                           │
                   │ Gece Yedeği (pg_dump → şifreli → 90 gün ek) · Sağlık Kontrolü (zamanlanmış)  │
                   └─────────────────────────────────────────────────────────────────────────────┘
                   Kurum sahibinin masaüstü: yedeği açan TEK gizli anahtar (ajanlar dokunmaz)
```

**Arada kendi sunucumuz yok.** Tarayıcı doğrudan Supabase'e konuşur; kimin neyi göreceğine Postgres'teki RLS kuralları karar verir ve pgTAP ile sınanır (116 dosya, 1623 iddia).

---

## 2. Tek hata noktaları

Her satır: parça düşerse kullanıcı ne görür · bugünkü koruma · açık · karşılayan plan maddesi.

| #   | Parça                                         | Düşerse                                                                              | Bugünkü koruma                                                                          | Açık                                                                                                                                                                                                                                                                                           | Plan             |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | **Supabase projesi** (tek bölge, ücretsiz)    | Giriş yok, veri yok: uygulama açılır ama her ekran hata verir                        | Supabase'in kendi işletimi; gece yedeği                                                 | Sayfa veritabanından bağımsız açılmıyor; son veri tarayıcıda tutulmuyor; kesinti mesajı yok. Noktasal geri dönüş (PITR) yok — en kötü kayıp **bir günlük veri**                                                                                                                                | R1, R1b, C4      |
| 2   | **Postgres bağlantı/sorgu kapasitesi**        | Yavaşlama, zaman aşımı                                                               | `definer` + `visible` CTE kalıbı (ölçülmüş), indeksler                                  | Ağır sayılar her açılışta yeniden hesaplanıyor; sorgu süre sınırı yok; 300–500 kişide ölçülmedi                                                                                                                                                                                                | R1, R1b, T2      |
| 3   | **Realtime** (ücretsiz plan 200 bağlantı)     | Bildirim ve canlı güncelleme gelmez; veri yine okunur                                | Yok                                                                                     | Sınır dolunca uygulama periyodik kontrole düşmüyor. 300–500 eş zamanlı kullanıcıda **ilk darboğaz bu** (pilot planı kararı)                                                                                                                                                                    | R1, T2           |
| 4   | **Storage** (ödev eki, defter fotoğrafı)      | Dosya açılmaz/yüklenmez; kayıt durur                                                 | Önce kayıt sonra dosya sırası; sahipsiz dosya sayımı                                    | 🔴 **Dosyalar yedeklenmiyor** (aşağıda §4-c)                                                                                                                                                                                                                                                   | T4 (yeni alt iş) |
| 5   | **Edge Functions → SMTP (kişisel Gmail)**     | Şifre sıfırlama/kurtarma e-postası gitmez; giriş çalışır                             | Gönderim hatası fonksiyon kaydına yazılıyor                                             | Kişisel hesap: günlük gönderim sınırı, hesap kilitlenirse tüm e-posta durur, uygulama şifresi bir kişide                                                                                                                                                                                       | C1               |
| 6   | **Vercel** (Hobby)                            | Sayfa açılmaz                                                                        | Statik dosya + Vercel CDN; düşme olasılığı en düşük parça                               | 🔴 **Hobby planı ticari kullanım için değil** (aşağıda §4-a). Supabase adresi CSP'de sabit (`vercel.json`) — taşınırken elle değişir                                                                                                                                                           | C1/C4 ile karar  |
| 7   | **GitHub Actions** (CI, yedek, izleme)        | PR birleştirilemez (zorunlu kapılar), yedek ve izleme durur — kullanıcı hemen görmez | —                                                                                       | 🔴 Zamanlanmış işler güvenilmez ve dakika kotası riski (aşağıda §4-b)                                                                                                                                                                                                                          | A3               |
| 8   | **İzleme** (Sağlık Kontrolü)                  | Kesinti fark edilmez                                                                 | GitHub'da zamanlanmış iş; kırmızı koşu bildirimi                                        | 🔴 "Yarım saatte bir" değil **günde 2–4 kez** koşuyor; 2–4 Aralık arasında **sessizce kırmızıydı** (#549 düzeltir). Dışarıdan bakan bir bekçi yok. **Sonradan düzeltme (2026-12-05, A3a):** dışarıdan bekçi UptimeRobot (5 dk; site, demo, `saglik` sağlık adresi); GitHub işi günde bire indi | A3               |
| 9   | **Gece Yedeği**                               | Yedek alınmaz                                                                        | Şifreli `pg_dump`, 90 gün; boş yedek kırmızıya döner; geri yükleme provası (2026-10-07) | 00:17'de koşması gerekirken 01:05 – 21:34 arasında koşuyor, 3 Aralık'ta **hiç koşmamış**. Dosyalar dışarıda. Prova iki aydır tekrarlanmadı. **Sonradan düzeltme (2026-12-05, A3b):** koşu sonunda Healthchecks.io'ya sinyal; 36 saat sinyal gelmezse kurum sahibine e-posta                    | A3, T4           |
| 10  | **Yedek anahtarı** (kurum sahibinin masaüstü) | Anahtar kaybolursa **bütün yedekler açılamaz**                                       | Kurum sahibinin bilinçli MVP kararı (2026-10-07)                                        | Tek kopya; ilk gerçek kurum verisinden önce yeniden değerlendirilmesi kayıtlı                                                                                                                                                                                                                  | C3               |
| 11  | **Hesap sahipliği** (tek kişi)                | Kurum sahibi ulaşılamazsa panel işi, birleştirme, şifre yenileme yapılamaz           | —                                                                                       | Ortak GitHub'da değil (0.2); Supabase/Vercel/Gmail tek kişide                                                                                                                                                                                                                                  | 0.2, C3          |
| 12  | **Alan adı**                                  | `orbit-v3-kappa.vercel.app` — sağlayıcı değişince adres değişir                      | —                                                                                       | Kurumun yazdığı adres sağlayıcıya bağlı; e-posta da alan adı bekliyor                                                                                                                                                                                                                          | C1               |

> **Sonradan düzeltme (2026-12-04, R1):** 2. satırdaki _"sorgu süre sınırı yok"_ yanlıştı. Supabase rolleri zaten sınırlı kuruyor (anon 3 sn, authenticated 8 sn; canlıda salt okunur sorguyla ölçüldü), yalnız bu hiçbir göçte ve belgede yazılı değildi: düz Postgres'e geçişte kaybolurdu. `20261210000000_queries_have_an_explicit_time_limit.sql` aynı değerleri göçe yazdı, `statement_timeout.test.sql` korur. İstemci tarafında süre sınırı gerçekten yoktu; #554 ekledi (veri 15 sn).

---

## 3. API katmanı kararı — yeniden ölçüldü, değişmedi

**Karar:** araya ayrı bir API sunucusu konmaz (DECISION_LOG — "Pilot planı …", 2026-12-03). A1'in işi bu kararı ölçümle sınamaktı:

| Yüzey                     | Bugün (2026-12-04)                   | 2026-09-10 |
| ------------------------- | ------------------------------------ | ---------- |
| Tablo sorgusu (PostgREST) | **168 çağrı yeri, 41 tablo**         | 46 çağrı   |
| RPC (SQL fonksiyonu)      | **63 farklı fonksiyon**, 64 çağrı    | 9          |
| Edge Function             | **11** fonksiyon, 11 çağrı yeri      | 5          |
| Realtime                  | **2** kanal                          | 1          |
| Auth                      | ~26 çağrı / 7 metot                  | 16 / 7     |
| `definer` fonksiyon       | 164 (`authenticated` çağırabilen 83) | 38         |

**Neden hâlâ doğru:**

- **Güvenlik sınırı tek yerde.** Yetki RLS'te ve 1623 iddiayla sınanıyor. Araya bir API konsa ya yetkiyi ikinci kez yazar (iki kural birbirinden kayar) ya da `service_role` ile RLS'i atlar (sınır API koduna taşınır ve pgTAP onu görmez).
- **Pilotun ihtiyacı API değil, dayanıklılık.** §2'deki açıkların hiçbiri "araya sunucu olmamasından" doğmuyor; hepsi önbellek, özet tablo, yedek ve izleme işi (R1/R1b/A3/T4).
- **Büyüme ağır işi zaten sunucuya itiyor:** 9 → 63 RPC. Çok adımlı ya da sır gerektiren işler Edge Function'da (Zoom yönlendirmesi U1, formlar U5, QR yoklama U8 da öyle olacak).

**Yeniden açılma şartları** (biri gerçekleşirse karar tekrar konuşulur): (1) kendi sunucuya taşınma (6.5); (2) tarayıcıdan doğrudan Postgres'e gidemeyen bir istemci (ör. üçüncü taraf entegrasyon, mobil uygulama mağazası şartı); (3) RLS ile ifade edilemeyen ve `definer` ile de güvenle yazılamayan bir yetki kuralı.

---

## 4. Ölçümde çıkan ve karar bekleyen üç konu

**a) Vercel Hobby planı ticari kullanım için değildir.** Vercel'in kullanım koşulları Hobby planını kişisel, ticari olmayan projelerle sınırlıyor. Ücret alınan ilk kurumla birlikte ORBIT ticari kullanım olur. İki yol:

- **Vercel Pro** (kişi başı aylık ücret; bugünkü kurulum aynen kalır).
- **Ücretsiz ve ticari kullanıma açık bir statik barındırma** (ör. Cloudflare Pages). Uygulama statik bir paket olduğu için taşınması küçük iş: derleme komutu aynı; `vercel.json`'daki güvenlik başlıkları (CSP) yeni sağlayıcının biçimine çevrilir; önizleme ortamı ve alan adı yeniden bağlanır.

**Karar (kurum sahibi, 2026-12-04): Cloudflare Pages'e geçilir.** Zamanı C1 (alan adı) ile birlikte ve **ücret alınan ilk kurumdan önce**; iş ROADMAP **C1b**. Geçişte yapılacaklar:

1. Cloudflare Pages projesi depoya bağlanır (kurum sahibi; hesap açma insan işi). Derleme komutu ve çıktı klasörü bugünküyle aynı.
2. `vercel.json`'daki güvenlik başlıkları (CSP, `frame-ancestors`, HSTS vb.) ve SPA yönlendirmesi Cloudflare'in `_headers` / `_redirects` dosyalarına çevrilir; `vite.config.ts`'deki CSP–Supabase adresi denetimi yeni dosyaya bakacak şekilde güncellenir.
3. Ortam değişkenleri (`VITE_*`) Cloudflare paneline girilir; önizleme dağıtımları PR'lara bağlanır.
4. Alan adı Cloudflare'e yönlendirilir; Supabase Auth'taki site ve yönlendirme adresleri yeni adrese çevrilir (`PLATFORM_SETTINGS.md`).
5. Sağlık kontrolündeki `SITE_URL` ve belgelerdeki `orbit-v3-kappa.vercel.app` adresleri güncellenir; bir süre iki adres yan yana çalışır, sonra Vercel projesi kapatılır.

**b) GitHub Actions: zamanlanmış işler güvenilmez, gizli depoda dakika kotası var.**

- Sağlık Kontrolü `7,37 * * * *` (günde 48) yazılı ama son iki haftada günde **2–4** koştu; Gece Yedeği 00:17 yerine saatlerce geç, 3 Aralık'ta hiç koşmadı. GitHub zamanlanmış işleri yoğunlukta erteler ya da atlar; bu kendi belgesinde yazılıdır.
- Depo 2026-12-02'de gizliye alındı; gizli depoda Actions dakikası kotadan düşer. Hesap **GitHub Pro** (eğitim indirimiyle ücretsiz): ayda **3.000 dakika** dahil. Fatura panelinden (kurum sahibiyle birlikte, 2026-12-04): Aralık'ın ilk dört gününde **755 dakika**, faturalanan $0. Depo gizlendikten sonraki hız günde ~200 dakika → ay sonunda **~6.000 dakika**, kotanın yaklaşık iki katı. Bütçe tanımlı değil (panel: "bütçe yoksa kullanım sınırsız"); kota aşılınca ya dakika başı ücret ($0,006 → aşım ~$18–20/ay) ya da kayıtlı ödeme yoksa işler durur: **zorunlu kapılar koşmaz → PR birleştirilemez, gece yedeği durur.**
- Dakikanın **yarısı CodeQL'e** gidiyor (2–4 Aralık: CodeQL 234, CI 124, Supabase testleri 95, yedek 4 dakika). Gizli depoda CodeQL sonuç da yüklemiyor (`PLATFORM_SETTINGS.md` §3.6) — her PR'da koşması en pahalı ve en az getirili iş. Öneri: CodeQL'i haftalık zamanlanmış + elle tetiklenir yapmak, zorunlu kontrollerden çıkarmak (panel ayarı, insan işi); bu tek başına aylık kullanımı kotanın altına indirir.
- **CodeQL düzeltildi (#551):** birleştirme sonrası ikinci tarama ve belge PR'ları kalktı, pazartesi haftalık tam tarama eklendi. Bu, CodeQL payını kabaca yarıya indirir; toplam günde ~200 dakikadan ~150'ye. Bugünkü geliştirme hızında Aralık yine ~4.500 dakikaya gider ve kota ayın üçüncü haftasında dolar. Kota dolunca ne olacağını ödeme yöntemi belirler: kayıtlı kart varsa dakika başı ücret, yoksa gizli depodaki işler ay başına kadar durur (uygulamanın kendisi etkilenmez). Bu yüzden bütçe kurulur.
- **Bütçe kurulamaz, gerek de yok (2026-12-04, panelden):** hesapta **kayıtlı ödeme yöntemi yok**; GitHub bütçe oluşturmak için önce kart istiyor. Sonucu: Actions'tan **ücret çıkamaz**; ücretsiz kota (3.000 dk) dolarsa gizli depodaki işler **ay başına kadar durur** — zorunlu kapılar koşmaz (PR birleştirilemez), gece yedeği ve sağlık kontrolü durur; canlı uygulama etkilenmez. Kotanın %75/%90/%100'ünde "Included usage alerts" e-postası gelir; **Kurum sahibi kararı (2026-12-04):** şimdilik kart ve bütçe eklenmez; kota darlaşırsa depo yeniden herkese açılır — henüz pazarda değiliz ve herkese açık depoda Actions dakikası sınırsızdır. Açmadan önce: (1) depo gizliyken (2026-12-02'den sonra) eklenen commit'lerde sır/kişi verisi taraması, (2) gizli anahtar taraması ve CodeQL yüklemesi yeniden açılır (`PLATFORM_SETTINGS.md` §3.6), (3) gece yedeği eki zaten şifreli olduğu için değişiklik gerekmez.
- Sonuç: izleme GitHub'ın zamanlayıcısına emanet edilemez → A3'te dışarıdan bakan ücretsiz bir bekçi (dakikalık); yedek de zamanında koşacak bir yere ya da en azından "dün yedek alınmadı" alarmına bağlanmalı.

**c) Dosyalar yedeklenmiyor.** Gece yedeği yalnız `auth` ve `public` şemalarını alıyor; görev dosyası ve `ops/yedek/README.md` _"storage kullanılmaya başlanırsa güncellenmeli"_ diyordu ve 4.19 (ödev eki, 2026-12-02) ile 4.21 (defter fotoğrafı, 2026-12-03) bunu yapmadı (**K-11**: zemini değiştiren iş, kaydını da yapar). Bugün iki depo da boş (0 MB) — yani kayıp yok, açık gerçek veri gelmeden kapanmalı. T4'ün (kötü gün tatbikatları) içine alt iş olarak eklenir: dosyaları da kapsayan yedek + bir geri yükleme provası.

---

## 5. Taşınabilirlik — bugünkü durum

Kural: sağlayıcı bir tercihtir, bağımlılık değil (`AGENTS.md` kısıt 6). Kendi sunucuya (Hetzner) taşınma günü her parçanın karşılığı:

| Parça          | Sağlayıcıya bağ                                                | Taşınırken                                                                                   |
| -------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Postgres + RLS | Düz Postgres; `auth.uid()` jetondan okunur                     | Supabase açık kaynak yığını Docker'da (CI'da her PR'da zaten böyle koşuyor)                  |
| Auth (GoTrue)  | Supabase'in açık kaynak bileşeni                               | Aynı yığınla gelir; kullanıcılar `auth` şemasıyla birlikte taşınır (gece yedeği bunu alıyor) |
| Storage        | İstemci standart HTTP uç noktası kullanıyor (`fileStorage.ts`) | S3 uyumlu her depo; **dosyaların kendisi yedekte yok** (§4-c)                                |
| Realtime       | 2 kanal                                                        | Aynı yığınla gelir ya da kendi WebSocket'imiz                                                |
| Edge Functions | Deno, `Deno.serve`                                             | Herhangi bir Deno/Node sunucusu                                                              |
| pg_cron        | Standart Postgres eklentisi                                    | Aynen                                                                                        |
| Statik arayüz  | Vercel; CSP başlıkları `vercel.json`'da, Supabase adresi sabit | Her statik barındırma; başlıklar ve adres elle taşınır                                       |
| E-posta        | SMTP (standart)                                                | Ayar değişikliği                                                                             |

Taşınabilirliği bozan yeni bir bağ yok. Tek pürüz: Supabase adresinin CSP'de sabit yazılı olması (`vite.config.ts` derlemede uyuşmazlığı yakalıyor).

### 5.1 Hetzner + Coolify: şimdi prova, sonra ölçülü karar (2026-12-04)

Kurum sahibi Hetzner'e Coolify ile şimdiden geçmeyi sordu. Karar: **canlı Supabase Cloud'da kalır; Hetzner'de canlı verisiz bir prova ortamı kurulur** (ROADMAP **H1**).

- **Şimdi geçmemenin sebebi.** Bu ölçekte maliyet aynı: sunucu + yedek deposu ≈ 20–30 €/ay, Supabase Pro ≈ 25 $/ay. Hetzner 2026'da fiyatlarını iki kez artırdı; rakam karar anında panelden okunur. Supabase'in görünmeden yaptığı işler bize geçer:
  - noktasal yedek (wal-g/pgBackRest) ve dosya yedeği,
  - sürüm güncellemesi (Coolify şablonu üst sürümün gerisinde kalabiliyor; güncellemede Realtime'ın koptuğu bildirilmiş),
  - Edge fonksiyonlarının elle dağıtımı,
  - göçlerin kendi CI adımıyla uygulanması,
  - tek sunucunun gece düşmesi.

  §2'deki 1. tek hata noktası büyür. Pilot sekiz hafta uzakta; 2–3 haftalık bir geçiş riski ilk kurumun önüne taşır.

- **Prova ne kazandırır?** T4'ün yedekten geri dönüşü gerçek bir makinede yapılır. T2'nin 500/1000 bağlantı ölçümü iki ortamda karşılaştırılır. 6.5'in kırılacaklar listesi denenerek doğrulanır.
- **Geçiş şartları prova sonunda rakamla yazılır.** Örnek biçim: Supabase aylık faturası X'i geçerse, kurum sayısı N'yi geçerse ya da Pro'nun bağlantı sınırı ek ücretle bile yetmezse.
- **Arayüz Cloudflare'de kalır** (C1b). Sunucu düşse de sayfa açılır.

### 5.2 İzleme ve hata kaydı: neyin nerede tutulduğu (A3, 2026-12-05)

Kurum sahibi istedi (2026-12-05): sistem bir gün başka bir yere taşınırsa izleme ve hata kaydı eksiksiz götürülebilsin. Her parçanın **yeri**, **ne tuttuğu**, **kimin kurduğu** ve **taşınırken ne yapılacağı** aşağıda. Panel ayarlarının adım adım hâli `PLATFORM_SETTINGS.md` §3.8'de, kararlar `DECISION_LOG.md`'de ("A3 izleme", "A3c hata özeti", "A3c-3 hatanın sebebi").

**Akış özeti:** kullanıcının tarayıcısında hata → `report_client_error` → `client_error_reports` tablosu (30 gün) → saatte bir `orbit-hata-ozeti` → `hata-ozeti` fonksiyonu → kurum sahibine e-posta. Aynı tablo platform panelinde gruplu okunur. Kod izi gerekirse `pnpm hata:coz` ile yerelde çözülür. Yanıt süreleri ayrı bir yoldan gelir: tarayıcı 5 dakikada bir sayım paketi → `report_request_latency` → `request_latency_hourly` (30 gün) → panelde "Hız" ve aynı saatlik e-postada "Yavaşlayanlar".

| Parça                          | Nerede                                                                                                                   | Ne tutar / ne yapar                                                                                                                                                     | Kim kurar                                   | Taşınırken                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tarayıcı hata yakalayıcı       | `client/src/errorReporting/` (`installErrorReporting.ts`, `errorReporter.ts`, `scrubErrorText.ts`)                       | Çökme, yakalanmamış hata; kişisel veri ayıklanır; aynı mesaj 10 dk'da bir, açılış başına en çok 20; kod izi ilk 10 satır / 1500 karakter                                | Kod                                         | Değişmez                                                                                                                                                                                                                       |
| Sunucu kapısındaki gözcü       | `client/src/lib/observedFetch.ts` (`supabaseClient.ts` içinde bağlı); sebep metni `errorReporting/serverFailure.ts`      | Başarısız yanıtı "Sunucu · işlem · HTTP · kod (anlamı)" satırına çevirir; kullanıcı hataları (yanlış şifre, 23505, P0001), iptal ve çevrimdışılık yazılmaz              | Kod                                         | İşlem adı adresin yolundan çıkar (`/rest/v1/`, `/functions/v1/`, `/storage/v1/`, `/auth/v1/`). API yolları değişirse yalnız `operationOf` güncellenir                                                                          |
| Hata tablosu                   | Postgres `public.client_error_reports`                                                                                   | Tür (`error`, `unhandledrejection`, `render`, `server`), mesaj, kısa kod izi, sayfa yolu, sürüm, tarayıcı, kurum. Kişi kimliği yalnız sayım için tutulur, ekrana çıkmaz | Göç                                         | Düz Postgres, gece yedeğiyle birlikte gelir. 30 günlük temizlik `orbit-saklama-temizligi` işinde ve yazma anında                                                                                                               |
| Gruplama ve seviye             | Postgres fonksiyonları `internal_error_fingerprint`, `internal_error_severity`, `list_client_error_groups`               | Parmak izi, kritik/orta/düşük kuralı; e-posta ve panel aynı fonksiyonu kullanır                                                                                         | Göç                                         | Aynen                                                                                                                                                                                                                          |
| Son özet saati                 | `public.error_digest_state` (tek satır)                                                                                  | Saatlik özetin kaldığı yer                                                                                                                                              | Göç                                         | Taşınmasa da olur: yoksa son bir saatle başlar                                                                                                                                                                                 |
| Saatlik zamanlayıcı            | `pg_cron` işi `orbit-hata-ozeti` → `internal_trigger_error_digest()`                                                     | Yeni hata varsa `pg_net` ile fonksiyonu çağırır                                                                                                                         | Göç                                         | `pg_cron` ve `pg_net` düz Postgres eklentileri; yeni sunucuda yüklü olmalı                                                                                                                                                     |
| Çağrı adresi ve parolası       | Supabase Vault: `hata_ozeti_adresi`, `hata_ozeti_parolasi`                                                               | Fonksiyonun adresi ve ortak parola                                                                                                                                      | **Kurum sahibi** (SQL Editor)               | Vault yoksa aynı iki değer kısıtlı bir tabloya taşınır; yalnız `internal_trigger_error_digest` okur. Adres, yeni sunucudaki fonksiyonun adresine çevrilir                                                                      |
| E-posta gönderen fonksiyon     | Edge Function `hata-ozeti`; e-posta metni `_shared/errorDigestMail.ts`                                                   | Özeti alır, e-postayı gönderir, saati ilerletir                                                                                                                         | Kod; sırları **kurum sahibi** girer         | Herhangi bir Deno sunucusu. Sırlar: `HATA_OZETI_PAROLASI`, `HATA_OZETI_ALICI`, `SMTP_*`                                                                                                                                        |
| Platform paneli                | `client/src/platform/PlatformErrorReports.tsx` ve kardeşleri                                                             | Gruplu liste, süzgeçler, tek tek kayıtlar                                                                                                                               | Kod                                         | Değişmez                                                                                                                                                                                                                       |
| Kod izi çözücü                 | `scripts/hata-coz.mjs` (`pnpm hata:coz <sürüm>`)                                                                         | O sürümü Linux kapsayıcısında canlıyla aynı ayarlarla yeniden derler, çözüm anahtarını o an üretir. **Hiçbir yerde saklanmaz**, depolama maliyeti yok                   | Kod; çalıştırmak için Docker ve git gerekir | Site adresi değişirse `ORBIT_SITE=…`, derleme ortamının Node sürümü değişirse `ORBIT_NODE_IMAGE=…` verilir. Birebir derleme 2026-12-05'te `node:22` ile doğrulandı. Betik `git archive` kullandığı için satır sonları LF kalır |
| Dışarıdan bekçi                | UptimeRobot (hesap: kurum sahibi)                                                                                        | Site, demo ve `saglik` adresine 5 dakikada bir bakar                                                                                                                    | **Kurum sahibi**                            | Yalnız adresler yeniden girilir. `saglik` herhangi bir Deno sunucusunda çalışır                                                                                                                                                |
| Yedek alarmı                   | Healthchecks.io (hesap: kurum sahibi), GitHub sırrı `HEALTHCHECKS_YEDEK_URL`                                             | Gece yedeği bitince sinyal gönderir; 36 saat sinyal gelmezse e-posta                                                                                                    | **Kurum sahibi**                            | Yedek başka yerde alınırsa aynı adrese `curl` yeter. Healthchecks açık kaynak, kendimiz de kurabiliriz                                                                                                                         |
| Sınır ölçümü                   | GitHub Actions `saglik-kontrolu.yml` (günde bir)                                                                         | Veritabanı ve depo boyutu, sahipsiz dosya                                                                                                                               | Kod                                         | Herhangi bir zamanlayıcı; gereken tek şey `psql` erişimi                                                                                                                                                                       |
| Yanıt süresi ölçümü (tarayıcı) | `client/src/performance/` (`installLatencyMeasurement.ts`, `latencyCollector.ts`); süreyi `lib/observedFetch.ts` ölçer   | Her sunucu isteğinin ve sayfa açılışının süresini altı aralıkta (<0,2 · <0,5 · <1 · <3 · <8 · 8+ sn) sayar; en çok 4–5 dakikada bir tek paket. Kişi, kurum, adres yok   | Kod                                         | Değişmez. Sayfa açılışı tarayıcının standart ölçümü (Largest Contentful Paint)                                                                                                                                                 |
| Yanıt süresi çizelgesi         | Postgres `public.request_latency_hourly` (saat + işlem başına tek satır), sıklık sınırı `public.request_latency_senders` | Altı aralığın sayısı; 30 gün. Saat başına en çok 200 işlem adı. Sıklık tablosu yalnız kişinin son gönderim saatini tutar, bir günde silinir                             | Göç                                         | Düz Postgres. Yedekte gelir ama taşınmasa da olur: yalnız istatistik. Fonksiyonlar `report_request_latency`, `list_request_latency`, `internal_slow_operations`                                                                |
| Yavaşlayan uyarısı             | Saatlik özetin içinde (`internal_error_digest_pending` → `slow`; `internal_trigger_error_digest`)                        | Tamamlanmış saatlerde 20+ çağrı ve p95 > 3 sn olan işlemler e-postanın "Yavaşlayanlar" bölümüne girer                                                                   | Göç                                         | Hata özetiyle aynı yol; ek zamanlayıcı ya da sır yok                                                                                                                                                                           |

**Taşıma sırasında unutulmaması gereken üç şey:**

1. Vault'taki iki değer yeni ortamda yeniden girilir. Girilmezse iş her saat `ayarsiz` döner ve hiçbir şey göndermez (güvenli taraf).
2. UptimeRobot ve Healthchecks.io'daki adresler yeni adreslere çevrilir. Çevrilmezse eski adres düşer ve sahte alarm gelir.
3. `pnpm hata:coz` için canlıyla birebir derleme şartı yeni derleme ortamında bir kez doğrulanır. Betik bir sürümü derler ve dosya adlarının canlıdakiyle aynı olup olmadığına bakar; aynı değilse çözmez ve bunu söyler.

---

## 6. Plana etkisi

- **R1 (dayanıklılık tasarımı)** §2'nin 1–3. satırlarını tasarlar; sırası değişmez.
- **A3 (izleme)** önem kazandı: GitHub zamanlayıcısının yerine dışarıdan bakan bekçi; "dün yedek yok" alarmı.
- **T4 (kötü gün)** alt iş aldı: dosyaları da kapsayan yedek ve geri yükleme provası.
- **Cloudflare Pages'e geçiş** kararlaştırıldı (§4-a) → ROADMAP **C1b**, C1 ile birlikte.
- **Hetzner + Coolify prova ortamı** → ROADMAP **H1** (§5.1).
- **R1** canlı bağlantı tutumunu da kapsar: işlemsiz sekmede hat kapanır, sekmeler tek hattı paylaşır, yedek yol periyodik kontrol.
