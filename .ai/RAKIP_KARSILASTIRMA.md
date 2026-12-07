# RAKIP_KARSILASTIRMA.md — K12Net'in modülleri ve ORBIT

> **Kaynak:** K12Net'in tanıtım e-postasındaki "Ürün Özellikleri" listesi (44 madde), kurum sahibinin paylaştığı ekran görüntüleri, 2026-09-25. Liste yalnız modül adlarını veriyor; K12Net'te o modülün ne kadar derin olduğu bilinmiyor. Karşılaştırma ORBIT'in **2026-12-06** durumuna göredir (`main`, #603 sonrası).
>
> **Bu belge bir yol haritası değildir.** "Yok" yazan her madde yapılacak demek değil; ORBIT bir dershane yönetim sistemi, K12Net bir okul (K-12) sistemi. Sıra ve kapsam yalnız `ROADMAP.md` §4.27'dedir. Durum değiştikçe bu tablo da aynı PR'da güncellenir.

**İşaretler:** ✅ var · 🟡 kısmen ya da başka bir yolla var · 📋 planda (ROADMAP satırı) · ❌ yok

## 1. Karşılaştırma

| #   | K12Net modülü                    | ORBIT                                                                                                                                  | Durum |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 1   | Ajanda                           | Gün Planı: takvim, ay görünümü, görev panosu, sınav ve ders günleri                                                                    | ✅    |
| 2   | Anket                            | Formlar (U5): memnuniyet anketi şablonu, 1–5 puan soruları, anket özeti (ortalama ve dağılım), Excel'e aktarma                         | ✅    |
| 3   | Başarılarım                      | Rozet ya da başarı vitrini yok; öğrencinin net eğilimi ve haftalık raporu var                                                          | 🟡    |
| 4   | Bilgi Belge Takip                | Öğrenci belgesi (kimlik, sağlık raporu vb.) yüklenip izlenmiyor                                                                        | ❌    |
| 5   | Bursluluk Sınav Organizasyonu    | Bursluluk başvuru formu (U5): girişsiz başvuru, başvuru kodu, durum sorgulama, öğrenciye çevirme; sınav salonu ve sonuç ilanı yok      | 🟡    |
| 6   | Cep Telefonu ile Optik Okuma     | Optik okuyucunun `.dat` dosyası okunuyor (şablon, A/B kitapçık, cevap anahtarı); telefon kamerasıyla okuma yok                         | 🟡    |
| 7   | Davranış                         | Öğretmenin öğrenci hakkında gözlem notu (Takip) var; davranış puanı ya da kural ihlali kaydı yok                                       | 🟡    |
| 8   | Ders Dağıtım Programı            | Ders programı oluşturucu (U3): üç senaryo, öğretmen uygunluğu, uygula ve geri al                                                       | ✅    |
| 9   | Döküman Yönetimi                 | Kaynaklar (U4): sınıfa YouTube ve Google Drive/Dokümanlar bağlantısı (kilitli, yalnız sınıf) ve PDF/belge yükleme; ödev ekleri         | ✅    |
| 10  | Etüt Yönetimi                    | Yok. Etüt dersi ders programına elle girilebilir; öğrenci etüt talebi ve öğretmen etüt saati yok                                       | ❌    |
| 11  | Finans Analiz                    | Yıllık tahsilat toplamları, plan bazında ödenen/kalan; gelir-gider analizi yok                                                         | 🟡    |
| 12  | Gradebook Not Defteri            | Yazılı notları, deneme netleri, okul quizi; dönem notu ya da ağırlıklı ortalama hesabı yok                                             | 🟡    |
| 13  | Görev                            | Kişisel görev panosu var; yöneticinin personele görev ataması yok                                                                      | 🟡    |
| 14  | Günlük ve Ders Devamsızlığı      | Ders ders yoklama, QR yoklama (U8), devamsızlık raporu ve dikkat listesi                                                               | ✅    |
| 15  | İletişim                         | Duyurular (hedef kitle, tür), soru formu (U6: kuruma/öğretmene, günde 5), uygulama içi bildirim. Birebir mesajlaşma bilinçli kapatıldı | ✅    |
| 16  | Kantin                           | Yok                                                                                                                                    | ❌    |
| 17  | Kayıt Yönetimi                   | Öğrenci ve veli kaydı, Excel/CSV içe aktarma, sınıfa kayıt, arşiv                                                                      | ✅    |
| 18  | Kulüpler                         | Yok                                                                                                                                    | ❌    |
| 19  | Kütüphane                        | Yok                                                                                                                                    | ❌    |
| 20  | LGS ve Üniversite Tercih Sistemi | Hedef net var; tercih listesi ve puan simülasyonu yok                                                                                  | ❌    |
| 21  | Mezun Takip                      | Arşivlenen öğrenci geri alınabilir; mezun sonucu (yerleştiği okul) tutulmuyor                                                          | ❌    |
| 22  | Mağaza                           | Yok                                                                                                                                    | ❌    |
| 23  | Nöbet Takip                      | Yok                                                                                                                                    | ❌    |
| 24  | Online Sınavlar                  | Yok (sınav sonucu girilir; sınav sistemde çözülmez)                                                                                    | ❌    |
| 25  | Ödev Takip                       | Ödev, teslim, notlandırma, dosya eki, raporlarda ödev oranı                                                                            | ✅    |
| 26  | Ölçme Değerlendirme              | Deneme (ders ders net), optik, sınıf karşılaştırma, net kartı, eğilim, CSV dışa aktarma                                                | ✅    |
| 27  | Ön Muhasebe                      | Yalnız öğrenci tahsilatı (taksit planı); gider, fatura, kasa yok                                                                       | ❌    |
| 28  | Ön Kayıt                         | Ön kayıt formu (U5): girişsiz başvuru, KVKK onayı, durum sorgulama, tek tıkla öğrenci kaydına çevirme                                  | ✅    |
| 29  | Öğrenci Servisleri               | Yok                                                                                                                                    | ❌    |
| 30  | Öğrenci-Veli Portalı             | Öğrenci ve veli rolleri: program, sınavlar, ödevler, yanlış defteri, ödemeler, haftalık rapor; veli çocuk seçici                       | ✅    |
| 31  | Öğretmen Portalı                 | Öğretmen rolü: sınıfları, yoklama, sınav, ödev, takip, uygunluk, çevrim içi ders odası, branşları                                      | ✅    |
| 32  | ParamPOS Entegrasyon             | Çevrim içi ödeme yok; ödeme kurumda alınır, sisteme işlenir                                                                            | ❌    |
| 33  | Personel Devamsızlığı            | Yok (öğretmen uygunluğu ve vekil ataması var, devamsızlık kaydı yok)                                                                   | ❌    |
| 34  | Rehberlik                        | Rehber öğretmen, Takip sekmesi (dikkat listesi, hedef net, gözlem notları), haftalık rapor; görüşme kaydı ve rehberlik planı yok       | 🟡    |
| 35  | Sağlık / Taramalar               | Yok                                                                                                                                    | ❌    |
| 36  | Sınav Oturum Yönetimi            | Sınav takvimi ve kime açık olduğu (sınıf, şube, kurum); salon, oturma planı ve gözetmen yok                                            | 🟡    |
| 37  | Soru Editörü                     | Yok                                                                                                                                    | ❌    |
| 38  | Stok Takip                       | Yok                                                                                                                                    | ❌    |
| 39  | Online Alışveriş                 | Yok                                                                                                                                    | ❌    |
| 40  | Öğretmen-Veli Randevu            | Yok (veli öğretmene soru gönderebilir)                                                                                                 | ❌    |
| 41  | Öğretmen Portalında Soru Editörü | Yok                                                                                                                                    | ❌    |
| 42  | Öğretmen Portalında Konular      | Yanlış defterinde konu adı var; müfredat konu listesi ve konu bazlı başarı yok                                                         | 🟡    |
| 43  | Yemekhane                        | Yok                                                                                                                                    | ❌    |
| 44  | Ziyaretçi                        | Yok                                                                                                                                    | ❌    |

**Özet:** 44 modülün 9'u ✅, 9'u 🟡, 4'ü 📋, 22'si ❌.

> **Sonradan düzeltme (2026-12-07):** U4 (#617, #618) ve U5 (#619, #620) bitti ama bu tablo o PR'larda güncellenmedi. Anket, Döküman Yönetimi ve Ön Kayıt ✅, Bursluluk 🟡 oldu: **44 modülün 12'si ✅, 10'u 🟡, 0'ı 📋, 22'si ❌.**

## 2. ORBIT'te olup K12Net listesinde geçmeyenler

- Yanlış soru defteri (öğrenci, veli ve öğretmen görür; fotoğraf)
- Haftalık gelişim raporu ve dikkat listesi (eşikli)
- QR yoklama (10 saniyede değişen imzalı kod)
- Çevrim içi ders: Zoom, Meet ve Teams; sunucu denetimli "Derse katıl", öğretmen odası
- Vekil öğretmen ataması
- Maskot: role göre SSS ve günde 5 soruluk soru formu
- Ödeme hatırlatması (veliye 3 gün önce, vade günü, gecikme)
- Hesaplar arası geçiş (aynı kişinin öğretmen ve veli hesabı)
- Kurum denetim kaydı, kurum kapatma ve 30 günlük KVKK boşaltma akışı

## 3. Dershane için öne çıkan boşluklar (değerlendirme, karar değil)

Dershane işleyişinde sık geçen ve bugün yok olanlar: **etüt yönetimi** (10), **öğretmen-veli randevu** (40), **personel devamsızlığı** (33), **ön kayıt / bursluluk** (28, 5 — U5'te planlı), **görevlendirme** (13; 2026-12-06'da istenen yetkilendirmeyle bağlantılı), **konu bazlı başarı** (42). Okul işleri (kantin, yemekhane, servis, kulüp, kütüphane, sağlık, stok, mağaza) dershane kapsamının dışında görünüyor; bir kurum isterse ayrıca değerlendirilir.
