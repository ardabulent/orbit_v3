# TASLAK — Kişisel verilerin işlenmesine ilişkin aydınlatma metni

> **Hukukçu onayından geçmedi. Bu hâliyle kullanılmaz.** Hazırlayan: ajan,
> 2026-12-13 (`ops/hukuk/eksikler.md`). Köşeli parantezler kurum tarafından
> doldurulur. Metin kurum adına yazılır: veri sorumlusu kurumdur, ORBIT veri
> işleyendir. Hukukçunun cevabına bağlı yerler **[SORU §5-n]** ile işaretli.

---

## 1. Veri sorumlusu

[Kurum unvanı], [adres] ("Kurum"). İletişim: [e-posta], [telefon].

Kurum, eğitim hizmetini yürütmek için ORBIT adlı çevrim içi yönetim sistemini
kullanır. ORBIT, Kurum adına ve Kurum'un talimatıyla verileri işleyen hizmet
sağlayıcıdır (veri işleyen).

## 2. Hangi verileri işliyoruz

| Kim için             | Veri                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Öğrenci              | Ad soyad, öğrenci numarası, sınıf ve şube, doğum tarihi [varsa], yoklama, ödev, sınav ve deneme sonuçları, yanlış defteri kayıtları ve fotoğrafları, öğretmen notları, ders programı |
| Veli                 | Ad soyad, telefon, e-posta, öğrenciyle bağı, ödeme planı ve ödeme kayıtları                                                                                                          |
| Öğretmen ve personel | Ad soyad, telefon, e-posta, branş, ders programı ve uygunluk bilgisi, görevlendirme                                                                                                  |
| Herkes               | Hesap ve giriş bilgileri, uygulama içi mesajlar, bildirim tercihleri, sistemin güvenliği için tutulan işlem kayıtları                                                                |

Uygulama sağlık bilgisi ya da başka özel nitelikli veri istemez. Serbest metin
alanlarına (notlar, mesajlar) böyle bilgi yazılmaması rica edilir. **[SORU §5-6]**

## 3. Neden işliyoruz ve hukuki sebebi

| Amaç                                                                  | Hukuki sebep (KVKK md. 5)                           |
| --------------------------------------------------------------------- | --------------------------------------------------- |
| Eğitim hizmetini yürütmek: sınıf, ders programı, yoklama, ödev, sınav | Sözleşmenin kurulması ve ifası                      |
| Veliyi öğrencinin durumu hakkında bilgilendirmek                      | Sözleşmenin ifası; Kurum'un meşru menfaati          |
| Ödeme planı ve hatırlatma                                             | Sözleşmenin ifası                                   |
| Hesap güvenliği, kötüye kullanımın önlenmesi, hata kaydı              | Kurum'un meşru menfaati; veri güvenliği yükümlülüğü |
| Mevzuattan doğan saklama                                              | Kanunlarda açıkça öngörülmesi **[SORU §5-4]**       |
| Yapay zekâ ile gelişim özeti ve benzer soru (Kurum açarsa)            | **[SORU §5-3]** meşru menfaat mi, açık rıza mı      |

## 4. Kimlere aktarıyoruz

Veriler Kurum dışında yalnız ORBIT'e ve ORBIT'in hizmeti sunmak için kullandığı
aşağıdaki sağlayıcılara aktarılır. Bu sağlayıcıların bir kısmı yurt dışındadır.
**[SORU §5-2]** aktarımın dayanağı.

| Sağlayıcı                | Ne için                                     | Yer                      |
| ------------------------ | ------------------------------------------- | ------------------------ |
| Supabase                 | Verilerin saklandığı veritabanı ve dosyalar | Avrupa Birliği (Almanya) |
| Cloudflare               | Uygulamanın sunulması, robot doğrulaması    | ABD merkezli, küresel ağ |
| Resend                   | Şifre sıfırlama ve kurtarma e-postaları     | Avrupa Birliği (İrlanda) |
| GitHub                   | Şifreli gece yedeği                         | ABD                      |
| Anthropic (Kurum açarsa) | Yapay zekâ özellikleri (§5)                 | ABD                      |

Kanunen yetkili kamu kurumlarına, talep hâlinde ve kanunun izin verdiği ölçüde
aktarılabilir.

## 5. Yapay zekâ özellikleri (Kurum açarsa)

Kurum bu özellikleri açarsa:

- **Öğrenci gelişim özeti ve kurum özeti** için yapay zekâ hizmetine (Anthropic,
  ABD) **ad, numara, telefon gibi kimlik bilgisi gönderilmez**; yalnız ders, konu ve
  sonuç sayıları gibi adsız bilgiler gönderilir.
- **Benzer soru üretmek** için dersin adı, konusu, öğrencinin soruya yazdığı not ve
  verdiği cevap gönderilir. **Sorunun fotoğrafı yalnız öğrenci ayrıca onaylarsa**
  gönderilir; öğrenciden fotoğrafta adının, numarasının, okul adının ya da yüzünün
  olmadığını kontrol etmesi istenir.
- Öğrencinin gelişim özetini öğrenci, velisi, öğretmeni ve Kurum yöneticisi görebilir;
  öğretmen ya da yönetici bir özeti gizleyebilir. Kurum özetini yalnız Kurum
  yöneticisi görür; içinde kişi adı yoktur.

## 6. Nasıl topluyoruz

Kurum'un kayıt sırasında aldığı bilgiler, Kurum personelinin uygulamaya girdiği
bilgiler, sizin uygulamaya girdiğiniz bilgiler ve uygulamanın kullanımı sırasında
kendiliğinden oluşan kayıtlar (giriş, işlem kayıtları) yoluyla, elektronik ortamda.

## 7. Ne kadar saklıyoruz

| Veri                                      | Süre            |
| ----------------------------------------- | --------------- |
| Uygulama içi mesajlar                     | 30 gün          |
| Kayıt formu yanıtları                     | 1 yıl           |
| Hata ve güvenlik kayıtları                | 1 ila 30 gün    |
| Yedekler                                  | 90 gün          |
| Eğitim, sınav, yoklama ve ödeme kayıtları | **[SORU §5-4]** |

Kurum'dan ayrılan kişinin kimlik bilgisi silinir; geçmiş kayıtlar adsız kalır.

## 8. Tarayıcıda saklanan bilgiler

Uygulama, oturumunuzu açık tutmak ve ekran tercihlerinizi hatırlamak için
tarayıcınızda zorunlu bilgiler saklar. Reklam, analitik ya da izleme çerezi
kullanılmaz. **[SORU — eksikler §4-8]**

## 9. Haklarınız (KVKK md. 11)

Kişisel verinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi isteme, amacını
ve amaca uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri
bilme, eksik ya da yanlışsa düzeltilmesini, silinmesini ya da yok edilmesini
isteme, bu işlemlerin aktarılan kişilere bildirilmesini isteme, yalnız otomatik
sistemlerle analiz edilmesi sonucu aleyhinize bir sonuç çıkmasına itiraz etme ve
kanuna aykırı işleme yüzünden zarara uğradıysanız zararın giderilmesini isteme
haklarınız vardır.

Başvurularınızı [Kurum e-postası] adresine ya da [adres]'e yazılı olarak
iletebilirsiniz. Kurum en geç 30 gün içinde yanıt verir.

Reşit olmayan öğrenciler adına başvuruyu veli yapar. **[SORU §5-3]**
