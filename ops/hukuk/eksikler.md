# Hukuk metinleri — eksik listesi ve hukukçuya gidecek paket

ROADMAP C3, 2026-12-13. Kurum sahibi kararı: ajan eksik listesini ve taslakları
hazırlar, **onayı hukukçu verir**. Bu klasördeki hiçbir metin hukukçu onayından
geçmeden uygulamaya, sözleşmeye ya da tanıtım sitesine konmaz.

> ⚠️ **Bu bir hukuki görüş değildir.** Aşağıdaki mevzuat atıfları ajanın bilgisinden
> yazıldı ve hukukçu tarafından doğrulanmalıdır. Özellikle tarih, süre ve eşikler
> (yurt dışı aktarım bildirimi, ihlal bildirimi, VERBİS) değişmiş olabilir.

Kurum ve müşteri adları bu klasöre yazılmaz (depo herkese açık).

## 1. Roller

| Kim                                             | KVKK'daki yeri        | Not                                                                                 |
| ----------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------- |
| **Kurum** (dershane, etüt merkezi)              | Veri sorumlusu        | Öğrenci, veli ve personelinin verisini kendi işi için işler                         |
| **ORBIT** (kurum sahibi; şirket henüz yok)      | Veri işleyen          | Kurum adına barındırır ve işler. Şirket kurulana kadar sözleşme tarafı kimdir: §4-1 |
| **ORBIT**, kendi tanıtım sitesi ve iletişimi    | Veri sorumlusu        | Demo isteyenlerin ve destek e-postası yazanların verisi                             |
| Supabase, Cloudflare, Resend, Anthropic, GitHub | Alt veri işleyen (§2) | Hepsi yurt dışında                                                                  |

## 2. Veri nereye gidiyor (bugünkü canlı sistem)

| Hizmet                                           | Ne için                                           | Hangi veri                                                                                                          | Nerede                   |
| ------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Supabase                                         | Veritabanı, giriş, dosyalar, sunucu fonksiyonları | **Bütün uygulama verisi**: kimlik, iletişim, not, yoklama, ödeme tutarı, mesaj, dosya, fotoğraf                     | AB (Frankfurt, AWS)      |
| Cloudflare Workers                               | Uygulama sayfalarını sunmak                       | IP adresi, tarayıcı bilgisi (sayfa isteği)                                                                          | Küresel ağ; şirket ABD   |
| Cloudflare Turnstile                             | Robot doğrulaması (şifremi unuttum, formlar)      | IP adresi, tarayıcı bilgisi                                                                                         | Şirket ABD               |
| Cloudflare Email Routing                         | `destek@orbitk12.com` yönlendirmesi               | Destek e-postasının tamamı                                                                                          | Şirket ABD → Gmail       |
| Resend                                           | Kurtarma kodu, şifre sıfırlama e-postası          | E-posta adresi, e-posta içeriği                                                                                     | AB (İrlanda); şirket ABD |
| Anthropic (Claude)                               | Yapay zekâ analizi ve benzer soru (6.6)           | Adsız akademik özet; ad, numara, telefon gitmez. **Soru fotoğrafı yalnız kullanıcı onaylarsa**                      | ABD                      |
| GitHub                                           | Gece yedeği (şifreli, 90 gün)                     | Bütün veri, **şifreli**; açan anahtar yalnız kurum sahibinde                                                        | ABD                      |
| UptimeRobot, Healthchecks.io                     | Erişilebilirlik ve yedek alarmı                   | Kişisel veri yok                                                                                                    | —                        |
| YouTube (gömülü video), Drive, Zoom, Meet, Teams | Öğretmenin yapıştırdığı bağlantılar               | ORBIT veri göndermez; kullanıcı bağlantıyı açınca o hizmete kendi IP'si gider. Video `youtube-nocookie` ile gömülür | —                        |

**Tarayıcıda saklanan:** oturum bilgisi ve birkaç ekran tercihi (yerel depolama).
Reklam, analitik ya da izleme çerezi yok. Demo sitesinin kapısı imzalı bir çerez
kullanır (yalnız demo).

## 3. Ne kadar saklanıyor (kodda yazılı olanlar)

| Veri                                                                | Süre                                                                         | Nerede yazılı                            |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------- |
| Uygulama içi mesajlar ve mesaj bildirimleri                         | 30 gün                                                                       | `internal_purge_expired_records`         |
| Maskota sorulan sorular, hata kayıtları, e-posta gönderim kayıtları | 30 gün                                                                       | Aynı                                     |
| Sunucu fonksiyonu çağrı kayıtları                                   | 7 gün                                                                        | Aynı                                     |
| Şifre sıfırlama ve ilk giriş denemeleri                             | 1 gün                                                                        | Aynı                                     |
| Kayıt formu yanıtları                                               | 1 yıl                                                                        | Form göçü (20270109000000)               |
| Yanıt süresi sayıları (kişisiz)                                     | 30 gün                                                                       | `request_latency_hourly`                 |
| Gece yedeği                                                         | 90 gün                                                                       | `gece-yedegi.yml`                        |
| Kapatılan kurum                                                     | 30 gün sonra boşaltılabilir, sonra silinir                                   | Kurum kapatma kararı (2026-10-25)        |
| Çıkarılan kişi (7.3 hesap silme)                                    | Kimlik silinir, kayıt adsız kalır                                            | Hesap silme kararı (2026-12-12)          |
| **Öğrenci, not, yoklama, ödeme, sınav kayıtları**                   | **Süre yok** — kurum durdukça                                                | §5-4 hukukçuya soru                      |
| Yoklamanın gün gün ayrıntısı                                        | Geçen eğitim yılınınki 26 hafta sonra aylık sayılara döner (D1b, 2026-12-13) | `retention_rules` · `attendance_details` |
| **Denetim kayıtları** (`audit_events`)                              | **1 yıl** (D1, 2026-12-13; `membership.removed` hariç)                       | §5-5 hukukçuya soru                      |

## 4. Eksik metinler

| #   | Metin                                                              | Bugün                                                                                  | Ne gerekir                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Hizmet sözleşmesi** (kurum ↔ ORBIT)                              | Yok                                                                                    | Taraflar (şirket yokken kim imzalar), hizmet kapsamı, destek ve yanıt süresi, yedek (günde bir, en çok bir günlük kayıp), fesih ve verinin iadesi/silinmesi (kurum kapatma süreci), sorumluluk sınırı |
| 2   | **Veri işleme sözleşmesi** (kurum ↔ ORBIT)                         | Yok                                                                                    | KVKK md. 12 güvenlik yükümlülükleri, yalnız talimatla işleme, alt veri işleyen listesi (§2) ve değişikliğin bildirilmesi, ihlal bildirimi, sözleşme bitince silme                                     |
| 3   | **Aydınlatma metni** — öğrenci, veli, öğretmen için (kurum adına)  | **Yok.** Uygulamada gösterilecek yer de yok                                            | Taslak: `aydinlatma-taslak.md`. Uygulamada giriş ekranında ve Ayarlar'da bağlantı; ilk girişte bir kez gösterim (kod işi, onaydan sonra)                                                              |
| 4   | **Yurt dışı aktarım dayanağı** (KVKK md. 9)                        | Yok. 2026-10-23 kararı veriyi Frankfurt'ta tuttu, aktarım dayanağını hukuka bıraktı    | §2'deki her yurt dışı hizmet için dayanak. 2024 değişikliğinden sonra standart sözleşme + Kurul'a bildirim yolu var gibi görünüyor — **hukukçu**                                                      |
| 5   | **Yapay zekâ satırı** aydınlatma metninde                          | Uygulamada üretim öncesi onay kutusu ve uyarı var (YZ1–YZ3)                            | Taslakta §5 olarak yazıldı                                                                                                                                                                            |
| 6   | **Kayıt formu aydınlatması**                                       | Uygulamada kısa bir metin ve onay kutusu var (`PublicFormScreen.tsx`)                  | Hukukçu kısa metni onaylar ya da uzun metne bağlanmasını ister                                                                                                                                        |
| 7   | **ORBIT'in kendi aydınlatma metni** (tanıtım sitesi, demo, destek) | Yok. Turnstile için "pilot öncesi aydınlatma metnine yazılır" kaydı var (DECISION_LOG) | Kısa metin; tanıtım sitesinin altına bağlantı                                                                                                                                                         |
| 8   | **Çerez / yerel depolama bilgilendirmesi**                         | Yok                                                                                    | Yalnız zorunlu depolama olduğu için onay kutusu gerekmeyebilir; bilgilendirme aydınlatma metninin içinde — **hukukçu**                                                                                |
| 9   | **Saklama ve imha politikası**                                     | Süreler kodda var (§3), belge yok                                                      | §3 tablosundan belge; süresiz kalanlara süre                                                                                                                                                          |
| 10  | **İhlal bildirim metni ve süreci**                                 | Taslak: `ops/acilis.md` §5, `ops/kurtarma.md` §3.8                                     | Hukukçu süreyi ve metni onaylar                                                                                                                                                                       |
| 11  | **Kullanım koşulları** (öğrenci, veli, öğretmenin kabul ettiği)    | Yok                                                                                    | Gerekli mi, yoksa kurumla sözleşme yeterli mi — **hukukçu**                                                                                                                                           |

## 5. Hukukçuya sorular

1. **Taraf:** şirket kurulmadan kurumla sözleşmeyi kim, hangi sıfatla imzalar?
   Veri işleyen kim olur?
2. **Yurt dışı aktarım:** Supabase (AB), Cloudflare, Resend, Anthropic, GitHub için
   dayanak ne olmalı? Standart sözleşme gerekiyorsa her biri için kim imzalar, Kurul'a
   bildirim kimin işidir (kurum mu, ORBIT mi)? Şifreli yedeğin GitHub'da durması
   aktarım sayılır mı?
3. **Çocuklar:** öğrencilerin çoğu reşit değil. Aydınlatma veliye mi yapılır, ikisine
   birden mi? Yapay zekâ analizinde ve soru fotoğrafında açık rıza gerekir mi?
4. **Asıl kayıtların süresi:** öğrenci ayrıldıktan ya da kurum hizmeti bitirdikten
   sonra not, yoklama ve ödeme kayıtları ne kadar tutulmalı? (Ödeme kayıtlarında
   vergi mevzuatından gelen bir süre var mı?)
5. **Denetim kayıtları:** kim neyi ne zaman değiştirdi kayıtları bugün süresiz. Süre
   ne olmalı?
   > **Sonradan düzeltme (2026-12-13, D1):** kurum sahibi **1 yıl** seçti; gece
   > temizliği 1 yılı dolanı siler (`membership.removed` hariç: hesap silme onu
   > arar). Hukukçu başka bir süre derse değiştirmek tek satırlık göçtür.
6. **Özel nitelikli veri:** uygulamada sağlık ya da engel alanı yok; ama öğretmen ve
   rehber notları (Takip sekmesi) serbest metindir ve böyle bilgi içerebilir. Ek bir
   önlem ya da uyarı gerekir mi?
7. **VERBİS:** kurumların kayıt yükümlülüğü var mı (eşikler)? ORBIT'in var mı?
8. **İhlal bildirimi:** veri işleyen olarak ORBIT kuruma hangi sürede bildirmeli;
   sözleşmeye ne yazılmalı?
9. **Kullanım koşulları:** son kullanıcının (öğrenci, veli) ayrıca kabul ettiği bir
   metin gerekli mi?

## 6. Hukukçu onayından sonra (kod ve belge işi)

- Aydınlatma metni uygulamaya: giriş ekranında ve Ayarlar'da bağlantı, ilk girişte
  bir kez gösterim. Yeni bir PR; metin depoya **kurum adı olmadan** şablon olarak
  girer, kurum adı ekranda doldurulur.
- Tanıtım sitesine ORBIT aydınlatma metni.
- Saklama süreleri hukukçunun verdiği sürelerle gece temizliğine eklenir.
- `ops/acilis.md` §1 tablosunun 1. satırı ✅ yapılır.
