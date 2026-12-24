# ORBIT'in otomatik sistemi: talimat ve açıklama

> **Bu belgenin tek sorusu:** _Ne kendiliğinden olur, nerede koşar, bir e-posta ya da kırmızı işaret gelirse ne yapılır, insanın yapması gereken ne kalır?_
>
> Kurum sahibi ve ajanlar için yazıldı (2026-12-13, M1'in sonu). Ayrıntı her satırda adı geçen belgededir; burası haritadır.
> Parçalar düşerse ne olur sorusu `.ai/ALTYAPI.md`'de, panel ayarlarının kendisi `.ai/PLATFORM_SETTINGS.md`'de.

**Bakım kuralı:** yeni bir zamanlanmış iş (GitHub iş tanımı ya da `pg_cron` işi) eklenen PR bu belgedeki §3 tablosunu da günceller. `opsBelgesi.test.ts` her iş tanımı dosyasının burada adıyla geçmesini zorlar.

---

## 1. Büyük resim

Sistemi bir okul binası gibi düşün:

- **GitHub** binanın arşivi ve nöbet defteri. Kod, iş tanımları ve yapılacaklar listesi (issue) burada durur.
- **Çalıştırıcılar** işi yapan görevliler. Testleri koşar, demoyu sıfırlar.
  - **Bugün (2026-12-13 akşamından beri) bütün işleri GitHub'ın görevlileri yapar.** Depo herkese açık olduğu için ücretsiz ve sınırsızdır; her iş ayrı makinede koşar.
  - Ortak sunucudaki (netcup) kendi üç görevlimiz beklemede. Kurulumları duruyor, dönüş tarifi `ops/runner.md` başında.
- **Supabase** binanın kasası. Veritabanı, giriş ve sunucu fonksiyonları buradadır. İki ayrı kasa vardır: **canlı** (kurumlar) ve **demo** (gösterim).
- **Cloudflare** binanın kapısı. Siteyi kullanıcıya ulaştırır: `app.orbitk12.com`, `demo.orbitk12.com`, `orbitk12.com`.
- **Bekçiler** dışarıdan bakar:
  - UptimeRobot,
  - Healthchecks.io,
  - GitHub'daki zamanlanmış kontroller.
- **Senin bilgisayarın** yedeklerin ikinci evidir. Gece yedekleri her gün buraya iner.

```
 Ajan / sen ──PR──▶ GitHub ──kontroller──▶ çalıştırıcılar (ortak sunucu; gerekirse GitHub)
                      │
          sen birleştirirsin
                      │
        main ─────────┼──────────▶ demo kasası + demo sitesi       (kendiliğinden)
                      │
        Yayın PR'ı ───┴─▶ canli ─▶ canlı kasa + app.orbitk12.com   (yalnız sen birleştirince)

 Gece: canlı kasa ──yedek──▶ GitHub (3 gün) ──▶ senin bilgisayarın (90 gün)
```

---

## 2. Bir değişikliğin yolculuğu

1. **Ajan** dal açar, kodu yazar, yerelde test eder ve PR açar. Birleştirmez (`AGENTS.md`, kısıt 2).
2. **Kontroller** PR'da kendiliğinden koşar.
   - Dördü zorunludur: `quality-gate`, `Yıkıcı Migration Kontrolü`, `Tenant RLS`, `Uçtan uca testler`.
   - Biri kırmızıysa GitHub birleştirmeye izin vermez.
3. **Sen** PR'ı okur ve birleştirirsin. Bu, demoyu değiştirir:
   - göçler demo kasasına uygulanır,
   - demo sitesi yeniden kurulur.
4. **Yayın:** canlıya çıkmak için ajan `main → canli` yönünde bir "Yayın" PR'ı açar, sen birleştirirsin.
   - Göçler canlıya bu anda uygulanır.
   - Tarif ve geri alma: `ops/yayin.md`.
   - Karne, 7 günden uzun bekleyen yayını pazartesi hatırlatır.

> Canlıyı değiştiren tek düğme Yayın PR'ındaki birleştirme düğmesidir, ve o düğme sendedir.

---

## 3. Ne zaman ne koşar (Türkiye saatiyle)

### Her değişiklikte

| İş                                          | Nerede koşar     | Ne yapar                                                                                                                            |
| ------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml` (CI Pipeline, `quality-gate`)      | GitHub makinesi¹ | Biçim, tür denetimi, birim testleri, derleme                                                                                        |
| `supabase-ci.yml` (Supabase Database Tests) | GitHub makinesi¹ | Göçleri boş bir veritabanına kurar, veritabanı testlerini (RLS, yetki) koşar; yıkıcı göç kontrolü                                   |
| `e2e.yml` (Uçtan Uca Testler)               | GitHub makinesi¹ | Gerçek tarayıcıyla giriş ve ana akışlar                                                                                             |
| `codeql.yml` (CodeQL)                       | GitHub makinesi¹ | Kod güvenliği taraması (sonuç yüklemesiz, `PLATFORM_SETTINGS.md` §3.6); pazartesi 08:23'te bir de zamanlı koşar                     |
| `yayin-denetimi.yml` (Yayın Denetimi)       | GitHub makinesi¹ | `main` ya da `canli`'ya her gönderimden sonra Cloudflare'in yeni sürümü gerçekten yayınladığını ölçer; 20 dakikada çıkmazsa kırmızı |

¹ Kendi çalıştırıcılar beklemedeyken (`ORBIT_CALISTIRICI=github`). Değişken silinirse `orbit-genel` / `orbit-supabase` çalıştırıcılarına döner.

### Zamanlanmış işler

| Ne zaman (TR)                | İş                                                | Nerede                                              | Ne yapar                                                                                    | Sorun olursa nasıl duyarsın                |
| ---------------------------- | ------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Her 5 dakika                 | UptimeRobot                                       | Dışarıda                                            | Site, demo ve `saglik` adresine bakar                                                       | UptimeRobot e-postası                      |
| Her saatin 17'si             | `orbit-kurulum-erisimi-suresi`                    | Canlı veritabanı (`pg_cron`)                        | Süresi dolan ORBIT kurulum erişimlerini kapatır                                             | Hata özeti e-postası                       |
| Her saatin 23'ü              | `orbit-hata-ozeti`                                | Canlı veritabanı (`pg_cron`)                        | Kullanıcılarda yeni hata ya da yavaşlama varsa özet e-postası gönderir                      | O e-postanın kendisi                       |
| 3 saatte bir                 | `runner-nobeti.yml` (Çalıştırıcı nöbeti)          | GitHub makinesi; **şu an atlanır**¹                 | Kendi çalıştırıcıyı 30 dakikadan uzun bekleyen iş var mı                                    | GitHub "iş düştü" e-postası                |
| 03:00                        | `orbit-saklama-temizligi`                         | Canlı veritabanı (`pg_cron`)                        | Saklama süresi dolan kayıtları siler (Ayarlar → Veri ve Saklama)                            | Hata özeti e-postası                       |
| 03:17                        | `gece-yedegi.yml` (Gece Yedeği)                   | GitHub makinesi                                     | Canlı veritabanını şifreli yedekler, GitHub'a koyar (bilgisayara inince en çok 3 gün kalır) | Healthchecks e-postası (36 saat sessizlik) |
| 03:30                        | `demo-sifirla.yml` (Demo sıfırlama)               | GitHub makinesi¹                                    | Demo kasasını örnek veriye döndürür                                                         | GitHub "iş düştü" e-postası                |
| 06:07                        | `saglik-kontrolu.yml` (Sağlık Kontrolü)           | GitHub makinesi                                     | Site, sürüm, Supabase, veritabanı boyutu, yedeğin bilgisayara inişi, HTTPS sertifikaları    | GitHub "iş düştü" e-postası                |
| 09:00                        | `orbit-odeme-hatirlatmasi`                        | Canlı veritabanı (`pg_cron`)                        | Velilere ödeme hatırlatması (3 gün önce, vade günü, gecikme)                                | Hata özeti e-postası                       |
| 10:00 ve bilgisayar açılınca | Görev Zamanlayıcı: "ORBIT yedek indirme"          | **Senin bilgisayarın**                              | Yeni yedekleri `Belgeler\ORBIT-yedek`'e indirir, 3 günden eskiyi GitHub'dan siler           | Sağlık kontrolü (5 gün inmezse)            |
| Pazartesi 06:00              | `orbit-haftalik-rapor-bildirimi`                  | Canlı veritabanı (`pg_cron`)                        | Kurum üyelerine "Haftalık raporunuz hazır" bildirimi                                        | Hata özeti e-postası                       |
| Pazartesi 08:30              | `veritabani-denetimi.yml` (Veritabanı denetimi)   | GitHub makinesi                                     | Canlıda salt okunur güvenlik kuralları ve göç sapması                                       | GitHub "iş düştü" e-postası                |
| Pazartesi 09:00              | `runner-raporu.yml` (Çalıştırıcı karnesi)         | Sunucu ölçümü + GitHub makinesi; **şu an atlanır**¹ | Haftalık karne: çalıştırıcılar, sunucu, yayın farkı, bekleyen insan işleri                  | `runner-raporu` issue'su (her hafta)       |
| Pazartesi 09:07              | `orbit-haftalik-sorgu`                            | Canlı veritabanı (`pg_cron`)                        | En çok süre harcayan 10 sorgunun e-postası                                                  | O e-postanın kendisi                       |
| Ayın 1'i 09:00               | `orbit-saklama-uyarisi`                           | Canlı veritabanı (`pg_cron`)                        | Süresi yaklaşan kayıtlar için kurum yöneticisine uyarı                                      | Hata özeti e-postası                       |
| 1 Temmuz 09:00               | `mufredat-hatirlatma.yml` (Müfredat hatırlatması) | GitHub makinesi                                     | Yılda bir "Müfredat güncellemesi <yıl>" issue'su açar; o yılınki varsa açmaz                | GitHub "iş düştü" e-postası                |
| Pazar 04:00                  | `orbit-bakim.timer`                               | Ortak sunucu                                        | Docker ve çalıştırıcı artıklarını temizler                                                  | Karnedeki disk satırı                      |
| Her gün                      | `unattended-upgrades`, Coolify kendini güncelleme | Ortak sunucu                                        | Güvenlik güncellemeleri. Yeniden başlatma kendiliğinden **yapılmaz**                        | Karne: "yeniden başlatma bekliyor"         |

`pg_cron` işlerinin ayrıntısı `PLATFORM_SETTINGS.md` §3.4'te, izleme parçaları `ALTYAPI.md` §5.2'dedir.

---

## 4. Bir e-posta ya da issue geldiyse

| Gelen                                        | Ne demek                                              | Ne yapılır                                                                                                                                                    |
| -------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pazartesi `runner-raporu` issue'su**       | Haftalık karne                                        | 5 dakikada oku. "✅ temiz" ise kapat. ⚠️ satırı varsa ajana "karnedeki uyarılara bak" de; her satır ne yapılacağını kendisi yazar (`ops/runner.md`)           |
| **Temmuz: "Müfredat güncellemesi" issue'su** | Yeni öğretim yılı yaklaşıyor                          | MEB programı ve ÖSYM kılavuzu çıktıysa ajana "müfredat güncellemesine başla" de; çıkmadıysa issue açık kalsın. Tarif: `ops/mufredat-guncelleme.md`            |
| **GitHub: "Sağlık Kontrolü" düştü**          | Site, Supabase, sertifika ya da yedek indirmede sorun | İşe tıkla, kırmızı adımın adını oku. Yedek adımıysa bilgisayarın birkaç gündür kapalıdır ya da görev bozulmuştur (`ops/yedek/README.md`). Gerisini ajana ilet |
| **GitHub: "Veritabanı denetimi" düştü**      | Canlıda güvenlik kuralı ihlali ya da göç sapması      | Ciddi. Ajana ilet. İş özetinde hangi tablo/fonksiyon olduğu yazar. Göç sapmasında `ops/yayin.md`                                                              |
| **GitHub: "Çalıştırıcı nöbeti" düştü**       | Kendi çalıştırıcılarımız işleri almıyor               | `ops/runner.md` — "Sunucu cevap vermiyorsa". Acil çıkış: §6                                                                                                   |
| **GitHub: "Demo sıfırlama" düştü**           | Demo sitesi dünkü hâlinde kaldı                       | Acil değil. Ajana ilet; gösterim yakınsa işi elle yeniden başlat (Actions → Run workflow)                                                                     |
| **Healthchecks: yedek gelmedi**              | 36 saattir başarılı gece yedeği yok                   | Ciddi. Actions → Gece Yedeği'nde son koşuya bak, ajana ilet. Elle yeniden başlatılabilir                                                                      |
| **UptimeRobot: site kapalı**                 | Site ya da `saglik` adresi cevap vermiyor             | Önce kendin aç. Açılmıyorsa Cloudflare/Supabase durum sayfaları; son yayından sonra başladıysa `ops/yayin.md` — "Geri alma"                                   |
| **Hata özeti e-postası**                     | Kullanıcılarda yeni hata ya da yavaşlama              | "Kritik" varsa ajana ilet. Platform panelinde gruplu görünür (`ALTYAPI.md` §5.2)                                                                              |
| **Haftalık sorgu e-postası**                 | En yavaş 10 sorgu                                     | Bilgi. Aynı sorgu haftalarca başta kalıyorsa ajana göster                                                                                                     |
| **`insan-isi` issue'su**                     | Senin yapman gereken bir iş (panel, sır, hesap)       | Yap, sonra issue'yu kapat. 14 günden uzun açık kalan karnede hatırlatılır                                                                                     |
| **Dependabot PR'ı**                          | Bir bağımlılığın yeni sürümü                          | Kontroller yeşilse ajanla birlikte gözden geçir; kendi başına birleştirme                                                                                     |

> **Kural:** GitHub'dan gelen "iş düştü" e-postası tek seferlikse (bir sonraki koşu yeşil) genelde ağ ya da GitHub kaynaklıdır. İki koşu üst üste kırmızıysa gerçek sorundur.

---

## 5. Senin işlerin

Ajan bunları yapamaz; `AGENTS.md` kısıt 2 ve 4.

**Her gün:** hiçbir şey. Bilgisayarının arada açılması yeter; yedekler açıldığında iner.

**Ajanla çalışırken:**

- PR'ları oku ve birleştir.
- Canlıya çıkmak istediğinde Yayın PR'ını birleştir.

**Her pazartesi (5 dk):**

- Karne issue'sunu oku.
- Açık `insan-isi` issue'larına bak: `gh issue list --label insan-isi` ya da GitHub → Issues → etiket.

**Ara sıra:**

- Panel ayarları (Supabase, Cloudflare, GitHub, Coolify) ve sır girişi. Her biri bir `insan-isi` issue'sudur.
- Yedekten geri yükleme ve tatbikat (`ops/kurtarma.md`). Yedek gizli anahtarı yalnız sende durur; ajan bu dosyaya dokunmaz.
- Sunucuyu yeniden başlatmak: karne "yeniden başlatma bekliyor" derse (`ops/runner.md` — "Yeniden başlatma").

---

## 6. Acil durum düğmeleri

| Durum                                                                   | Düğme                                                                                                                                                                        | Belge                           |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| (Kendi çalıştırıcılara dönüldüyse) ortak sunucu düştü, testler koşmuyor | GitHub → Settings → Secrets and variables → Actions → **Variables** → `ORBIT_CALISTIRICI` = `github`. Bütün işler GitHub'ın makinelerine döner. Sunucu dönünce değişkeni sil | `ops/runner.md`                 |
| Canlıya çıkan sürüm ekranı bozdu                                        | Cloudflare → `orbit-v3` → Deployments → bir önceki sürüm → **Rollback**. Veritabanına dokunmaz                                                                               | `ops/yayin.md` — Geri alma      |
| Canlıya çıkan göç sorun çıkardı                                         | Göç kendiliğinden geri dönmez. Göçün başındaki `-- GERİ ALMA:` bölümü yeni bir düzeltme göçüyle uygulanır                                                                    | `ops/yayin.md` — Geri alma      |
| Veri kayboldu ya da bozuldu                                             | Yedekten geri yükleme (insan işi)                                                                                                                                            | `ops/kurtarma.md`               |
| Bir anahtar sızdı                                                       | Anahtarı yenile, eskisini iptal et                                                                                                                                           | `ops/anahtar-yenileme.md`       |
| Ortak sunucuya ikinci kullanıcının işi taştı                            | Coolify'da onun projesini durdur; kurallar                                                                                                                                   | `ops/ortak-sunucu-yonergesi.md` |

---

## 7. Sırlar nerede

Burada yalnız **adlar** yazar, değerler asla.

| Yer                                  | Ne var                                                                                                                        | Kim değiştirir |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------- |
| GitHub → Actions secrets             | `SUPABASE_DB_URL`, `SUPABASE_SECRET_KEY`, `DEMO_SUPABASE_DB_URL`, `DEMO_SUPABASE_SECRET_KEY`, `HEALTHCHECKS_YEDEK_URL`        | Sen            |
| GitHub → Actions variables           | `ORBIT_CALISTIRICI` — bugün `github` (kendi çalıştırıcılar beklemede); kendi çalıştırıcılardayken yalnız acil durumda, §6     | Sen            |
| Supabase → Edge Functions → Secrets  | E-posta (`SMTP_*`), hata özeti vb.; yapay zekâ anahtarı #691 ile girilecek (`PLATFORM_SETTINGS.md`)                           | Sen            |
| Supabase Vault                       | Hata özetinin adresi ve parolası (`ALTYAPI.md` §5.2)                                                                          | Sen            |
| Proje klasöründe `gizli/` (git dışı) | Sunucu ve e-posta şifre dosyaları. Ajan bu klasörü okumaz                                                                     | Sen            |
| Yedek gizli anahtarı                 | Gece yedeklerini açan tek anahtar. Hiçbir ajan okumaz, kopyalamaz, taşımaz (`AGENTS.md` kısıt 4; yeri: `ops/yedek/README.md`) | Yalnız sen     |
| Bilgisayarında `~/.ssh/orbit_vps`    | Ortak sunucuya giriş anahtarı                                                                                                 | Sen            |

---

## 8. Belgeler haritası

| Soru                                               | Belge                           |
| -------------------------------------------------- | ------------------------------- |
| Canlıya nasıl çıkılır, nasıl geri alınır?          | `ops/yayin.md`                  |
| Çalıştırıcılar, karne, nöbet, sunucu bakımı        | `ops/runner.md`                 |
| Gece yedeği, bilgisayara indirme, bilinen sınırlar | `ops/yedek/README.md`           |
| Yedekten geri yükleme, felaket tarifi              | `ops/kurtarma.md`               |
| Anahtar yenileme                                   | `ops/anahtar-yenileme.md`       |
| Yeni bir kurumu açmak                              | `ops/acilis.md`                 |
| Müşterinin kendi sunucusuna kurulum sırası         | `ops/musteri-kurulum.md`        |
| Ortak sunucunun ikinci kullanıcısı için kurallar   | `ops/ortak-sunucu-yonergesi.md` |
| Yük testi (T2): kurulum, senaryolar, ölçüt         | `ops/yuk/README.md`             |
| Hangi parça düşerse ne olur?                       | `.ai/ALTYAPI.md`                |
| Panelde ne ayarlı?                                 | `.ai/PLATFORM_SETTINGS.md`      |
| Neden böyle karar verildi?                         | `.ai/DECISION_LOG.md`           |
