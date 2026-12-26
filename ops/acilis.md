# Açılış tarifi — bir kurumu canlıya almak

ROADMAP C3, 2026-12-13. Kapsam: bugünkü canlı sistem (`app.orbitk12.com`). Kurum
sahibi kararı: ilk müşterinin ayrı kurulumunun tarifi, o kurulum yapılırken kendi
deposunda ayrıca yazılır.

**Neden yazılı:** açılış günü akıldan iş yapılmasın, bir adım atlanmasın. Bir olay
çıkarsa `ops/kurtarma.md`'ye geçilir.

## 1. Açılıştan önce kapanması gerekenler (bir kez)

Bunlar kapanmadan **ilk gerçek kurum** alınmaz. Hepsi insan işidir; ajan yalnız
hatırlatır ve tarif eder.

| #   | İş                                                                                   | Nerede tarif edildi                          | Durum (2026-12-13) |
| --- | ------------------------------------------------------------------------------------ | -------------------------------------------- | ------------------ |
| 1   | Hukuk metinleri hukukçu onayından geçti ve uygulamaya konuldu                        | `ops/hukuk/eksikler.md`                      | ⬜ Taslak hazır    |
| 2   | Yedek gizli anahtarı masaüstünden güvenli yere (iki kopya)                           | `ops/yedek/README.md` "Bilinen sınırlar"     | ⬜                 |
| 3   | Dosya yedeği sırrı `SUPABASE_SECRET_KEY` girildi, ilk koşu "Dosyalar" satırını yazdı | `ops/yedek/README.md` 2b                     | ⬜                 |
| 4   | Yedekten geri dönüş tatbikatı (veri + dosya) yapıldı                                 | `ops/kurtarma.md`, H1 prova sunucusu         | ⬜ H1 bekliyor     |
| 5   | İkinci yetkili ya da kapalı zarfta erişim bilgisi                                    | `ops/kurtarma.md` §4                         | ⬜ Karar bekliyor  |
| 6   | Yapay zekâ kullanılacaksa: anahtar, harcama sınırı, aydınlatma satırı                | Hafıza: YZ insan işleri; `PLATFORM_SETTINGS` | ⬜ Sırası gelince  |
| 7   | Destek adresine (`destek@orbitk12.com`) gelen bir deneme postası okundu              | `PLATFORM_SETTINGS.md` §3.15                 | ✅ 2026-12-11      |
| 8   | UptimeRobot ve Healthchecks alarmlarının e-postası kurum sahibine geliyor            | `PLATFORM_SETTINGS.md` §3.8                  | ✅ 2026-12-05      |

## 2. Kurumla anlaşmadan önce

1. **Sözleşme ve veri işleme sözleşmesi** imzalandı (taslaklar `ops/hukuk/`).
   Kurum veri sorumlusu, ORBIT veri işleyendir.
2. Kurumun bilgisi alındı: kurum adı, şube(ler), yönetici adı ve telefonu, yaklaşık
   öğrenci/öğretmen sayısı. Bu bilgiler **depoya yazılmaz**.
3. Kuruma anlatıldı:
   - Verinin nerede tutulduğu (Supabase, AB) ve hangi yurt dışı hizmetlere ne gittiği
     (aydınlatma metni).
   - Destek kanalı: `destek@orbitk12.com`, ilk yanıt hedefi bir iş günü.
   - Yedek: günde bir; kötü günde en çok bir günlük veri kaybı olabilir.

## 3. Açılış günü

Sırayla. Her adımın yanına saat yazılır.

1. **Kurumu açın:** platform paneli → **Yeni kurum oluştur**. Kurum kodunu not edin.
2. **Özellik anahtarları:** platform paneli → kurum → Özellikler. Pilot kapsamında
   olmayanlar kapalı kalır (`ops/yayin.md` C6b). Yapay zekâ, insan işleri bitene
   kadar kapalı.
3. **Yöneticiyi açın** ve ilk giriş kodunu yöneticiye telefonla verin (e-postayla ya
   da mesajla değil).
4. **Yönetici ilk girişini yapar**, şifresini belirler. İsterse iki adımlı girişi açar
   (`ops/destek/iki-adimli-giris.md`).
5. **Kurulum sihirbazı:** yönetici sihirbazı yürütür (şube, sınıflar, ders programı
   çizelgesi, öğretmenler, öğrenciler). Yardım gerekirse yönetici **ORBIT Kurulum
   erişimini** açar (7 gün, uzatılabilir); siz yalnız o süre içinde ve yöneticinin
   izniyle girersiniz.
6. **Excel'den öğrenci ve öğretmen:** `Ayarlar → Veri İçe Aktarma` (öğrenci) ve `Öğretmenler → Ekle ve içe aktar` (öğretmen; 2026-12-26'dan beri). Önce 3–5
   satırlık bir deneme dosyası, sonra tamamı. Aktarımdan sonra sayıyı Excel'deki
   satır sayısıyla karşılaştırın. Toplu geri alma yok (`ops/kurtarma.md` §3.5).
7. **Dört rolle deneme:** yönetici, bir öğretmen, bir öğrenci, bir veli girer.
   Her biri kendi ana ekranını, bir öğretmen bir yoklamayı, bir veli çocuğunun
   bilgisini görür. Bir veli başka bir çocuğun bilgisini **görmemeli**.
8. **Telefonda deneme:** en az bir öğretmen ve bir veli telefonundan girer.
9. **Kuruma "açıldı" metni** (§5).

## 4. İlk hafta — her gün, 10 dakika

| Bakılan                                        | Nerede                                                              | Ne aranır                                               |
| ---------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| Saatlik hata özeti e-postaları                 | Gelen kutusu                                                        | Bu kurumdan gelen yeni ve tekrarlayan hata              |
| Hata kayıtları                                 | Platform paneli → Hata kayıtları (kurum süzgeci)                    | Aynı hatayı birden çok kişinin alması                   |
| Dün gece yedek alındı mı                       | Healthchecks; GitHub Actions → Gece Yedeği                          | Yeşil koşu, "Dosyalar" satırı                           |
| Yavaşlayanlar                                  | Saatlik özetin "Yavaşlayanlar" bölümü                               | p95 > 3 sn olan işlem                                   |
| Veritabanı ve depo boyutu                      | Sağlık Kontrolü koşusu (günde bir)                                  | Ücretsiz plan sınırına yaklaşma (veritabanı 500 MB)     |
| Destek postaları                               | `destek@orbitk12.com` yönlendirmesi                                 | Yanıtsız kalan                                          |
| Yoklama, ödev, sınav gerçekten kullanılıyor mu | Kurumun ekranları (Kurulum erişimi açıksa) ya da yöneticiye telefon | Hiç kullanılmayan özellik: eğitim eksikliği mi, hata mı |

Hafta sonunda yöneticiyle 15 dakikalık bir görüşme: ne çalıştı, ne zorladı. Notlar
GitHub'da bir issue olarak tutulur; kişi adı yazılmaz.

## 5. Hazır metinler

Köşeli parantezler doldurulur. Ton: kısa, ne olduğunu ve ne yapacaklarını söyleyen.

**Açıldı**

> Merhaba, [kurum adı] için ORBIT hesabınız açıldı. Giriş adresi:
> app.orbitk12.com. Yönetici ilk giriş kodunuzu telefonla ilettik. Sorun olursa
> destek@orbitk12.com adresine yazabilirsiniz; en geç bir iş günü içinde dönüyoruz.

**Kesinti (başladı)**

> ORBIT'e şu an erişilemiyor. Sorunun farkındayız ve üzerinde çalışıyoruz. Verileriniz
> güvende. Bir sonraki bilgilendirme [saat]'te.

**Kesinti (sağlayıcı kaynaklı)**

> ORBIT'in kullandığı altyapı sağlayıcısında bir kesinti var. Sağlayıcı sorunu
> gideriyor; bizim tarafımızda yapılacak bir iş yok. Verileriniz güvende. Düzeldiğinde
> haber vereceğiz.

**Kesinti (bitti)**

> ORBIT yeniden çalışıyor. Kesinti [başlangıç]–[bitiş] arasında sürdü. [Veri kaybı
> olmadı. / Şu saatler arasında girilen [ne] yeniden girilmeli.] Sebebini ve bir daha
> olmaması için yaptığımızı [gün] içinde ayrıca yazacağız.

**Planlı bakım**

> [Tarih] günü [saat]–[saat] arasında ORBIT'e bakım yapılacak; bu sürede giriş
> yapılamayabilir. Bakım saatini derslerin olmadığı bir zamana koyduk.

**Veri ihlali (kurum yöneticisine, telefonla da aranarak)**

> [Tarih, saat]'te ORBIT'te [ne oldu: kısa ve somut] tespit ettik. Etkilenen olabilecek
> veri: [veri türleri]. Etkilenen olabilecek kişi sayısı: [sayı]. Yaptığımız:
> [kapatma adımı]. Veri sorumlusu olarak kurumunuzun KVKK kapsamında Kişisel Verileri
> Koruma Kurulu'na bildirim yükümlülüğü olabilir; bildirim için gereken bilgileri
> [saat] içinde yazılı olarak ileteceğiz. Bu metin hukukçu onayından geçecek
> (`ops/hukuk/eksikler.md`).
