# Müşteri sunucusuna kurulum — sıra

T6, 2026-12-22. Kurum sahibinin sorusu: "Sistemi müşteriye kurarken hangi adımları sırayla izleyelim?"
Bu belge o sıranın kendisidir; sunucu boyutu T6'nın ölçümlerinden gelir (`ops/yuk/sonuc-2026-12-22.md`).

**Kapsam.** Bir kurumun **kendi sunucusuna** (kendi compose dosyamızla, Supabase bulutu olmadan) ORBIT
kurmak. Bugünkü bulut sistemine (`app.orbitk12.com`) yeni kurum açmak başka iştir: `ops/acilis.md`. Bir
müşterinin kurulumu kendi deposunda/dalında ayrıca kayda geçer (C3 kararı, 2026-12-13); bu belge ortak
sırayı ve değişmeyen sayıları taşır.

**Kural:** her adım bir öncekinin doğru çalıştığı **görülmeden** başlamaz (`AGENTS.md` kısıt 5, "kapı
atlanmaz"). İnsan işi olan adımlar ⚑ ile işaretlidir: sır, hesap, ödeme, birleştirme ve müşteriyle
yazışma insanındır; ajan tarif eder ve denetler.

## Değişmeyen sayılar (T6 ölçümü)

| Ne                        | Değer                                                    | Nereden                                                         |
| ------------------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| Sunucu                    | **8 çekirdek / 16 GB**, NVMe disk                        | T3 §16.4, T6 §1: 700 eşzamanlı kişi geçti                       |
| Veritabanı                | 5 çekirdek / 8 GB tavan, `shared_buffers` 2 GB           | `ops/yuk/prova/docker-compose.prova-m3.yml`, `boyut.sh`         |
| PostgREST                 | 2 çekirdek, havuz 40                                     | aynı dosya                                                      |
| Giriş servisi (GoTrue)    | **3 çekirdek** tavan, veritabanı havuzu **30**           | T6 §6, §6a.2 — 1,5 çekirdekte giriş fırtınası düştü             |
| Canlı bildirim (Realtime) | kurum başına bağlantı sınırı **2.000**                   | T6 §9 — 200'de 201. kişi bildirim alamıyordu                    |
| Bilinen sınır             | dakikada ~700–950 giriş rahat, ~1.200'de bir kısmı düşer | T6 §6a.2 — daha fazlası gerekiyorsa giriş servisine 4+ çekirdek |
| Örnek veriyle ilk yükleme | ~40 dk (1.500 öğrencilik test kurumu)                    | `ops/yuk/prova/kur.sh` — müşteriye örnek veri yüklenmez         |

## A. Kurulumdan önce (masa başı)

1. **Boyutu müşterinin gerçeğiyle eşleştir.** Öğrenci sayısı, aynı anda ders sayısı, sabah giriş
   yığılması. 1.500 öğrenciye kadar yukarıdaki tablo; daha büyüğü için önce ölçüm (2.000 eşzamanlı kişi
   doğrudan ölçülmedi, ayrı yük makinesi gerekir — T3 §16.5).
2. **Kurulum dosyasını müşteri sürümüne getir.** Prova dosyası (`docker-compose.prova.yml`) ortak sunucu
   için küçük sınırlarla yazıldı; müşteri sürümü yukarıdaki sayıları kendi içinde taşır (bugün
   `docker-compose.prova-m3.yml` üst dosyası). Sahte posta kutusu (mailpit) çıkar, gerçek SMTP girer.
   Değişiklik PR ile girer ve önce prova ortamında denenir.
3. ⚑ **Sözleşme ve KVKK.** Veri nerede durur, kim erişir, yedek nerede tutulur, silme nasıl yapılır.
   Taslak `ops/hukuk/`; son hâli hukukçudan geçer.
4. ⚑ **Sunucu.** Sağlayıcı ve boyut; hesap ve ödeme kurum sahibinde (ya da müşteride).

## B. Sunucunun kurulması

5. **Sunucuyu sağlamlaştır.** Şifreyle SSH kapalı, yalnız anahtar; otomatik güvenlik güncellemeleri;
   güvenlik duvarı (yalnız 22, 80, 443); saat dilimi `Europe/Istanbul`. Ortak sunucuda yapılanın aynısı
   (`ops/ortak-sunucu-yonergesi.md`).
6. ⚑ **Coolify'ı kur, paneli kilitle.** Panelde iki adımlı giriş, bildirim e-postası.
7. ⚑ **Alan adı ve DNS.** Uygulama ve API için iki ad; Cloudflare vekili **kapalı** (sertifikayı Coolify
   alır; `ops/prova/README.md` "Bilinen sınırlar"). Önünde bir vekil varsa gerçek istemci adresinin
   (X-Forwarded-For) giriş servisine geçtiği sınanır: giriş denemesi sınırı kişi başına işlemeli, bütün
   kurum tek adres gibi görünmemeli.
8. ⚑ **Gizli değerleri üret.** Veritabanı şifresi, imza sırrı ve iki anahtar yalnız o sunucuda üretilir
   (`ops/prova/yerel-ortam.mjs` aynı işi yapar), depoya ve sohbete girmez. SMTP kimliği gerçek posta
   sağlayıcısından.
9. **Sistemi kur.** Coolify'da kaynak, kurulum dosyası, Deploy. Göçler kendiliğinden uygulanır;
   `kurulum` kaydının son satırı `[kurulum] Hazır.` olmalı. **Örnek veri yüklenmez:** müşteri sistemi
   boş başlar (`PROVA_KURTARMA=evet` göçleri uygulayıp veriyi boş bırakır).

## C. Güvenlik ağı (gerçek veri girmeden önce)

10. ⚑ **Gece yedeği.** Şifreli, her gece, **sunucunun dışında** saklanır (`ops/yedek/README.md`). Yedek
    gizli anahtarı insanındır; ajan dokunmaz.
11. **Geri dönüş tatbikatı müşteri sunucusunda.** T4'ün tam felaket senaryosu (A) bir kez de orada
    (`ops/tatbikat/README.md`). Yedeğin alınıyor olması yetmez; geri açıldığı görülmeli.
12. **İzleme ve alarm.** Sağlık ucu, disk doluluğu, hata özeti e-postası. Bir şey düşerse ilk kurum
    sahibi haber almalı, müşteri değil.

## D. Doğrulama

13. **Testlerin hepsi müşteri sunucusunda yeniden koşulur** (karar 2026-12-13). T6'da provada koşulan
    paketin aynısı, bu kez internet üzerinden (gecikme ve şifreli bağlantı da ölçülür):

    | Test                     | Betik                                               | T6 sonucu |
    | ------------------------ | --------------------------------------------------- | --------- |
    | Veritabanı (pgTAP)       | `ops/yuk/prova/pgtap-kos.sh`                        | 188/188   |
    | Uçtan uca (Playwright)   | `ops/yuk/prova/e2e-sifirla.sh` + `e2e-tunel.sh`     | 30/30     |
    | E-posta zinciri          | `ops/yuk/prova/eposta-sina.mjs`                     | 7/7       |
    | Dosya yükleme            | `ops/yuk/prova/dosya-sina.mjs`                      | 10/10     |
    | Güvenlik taraması        | `scripts/yuk/guvenlik/tarama.mjs`                   | 0 bulgu   |
    | Kısa yük (giriş + derse) | `ops/yuk/prova/olcerek-kos.sh` (`giris`, `dersici`) | §6, §6a   |

    Uçtan uca ve e-posta testleri tek kurumlu tohum ister: **gerçek veri girmeden önce** koşulur, sonra
    veritabanı sıfırlanır. Yük testi müşteri sunucusunda yalnız açılıştan önce ve kısa tutulur.

14. **Dört rolle elle tur.** Yönetici, öğretmen, öğrenci, veli; her sekmenin içi açılır, 390/360 px
    telefonda da bakılır.

## E. Müşteriye açılış

15. ⚑ **Kurumu aç, kurulum sihirbazını birlikte geç.** İlk yönetici hesabını müşteri açar; şifresini
    kimse bilmez.
16. **Önce küçük veri.** Bir sınıf aktarılır, günlük işler bir hafta denenir; sonra bütün öğrenciler.
    Yanlış aktarımda Ayarlar → Veri içe aktarma → "Son aktarımı geri al" (7 gün, #742).
17. **Pilot dönemi.** 1–2 ay sık kontrol: her hafta yük, hata ve yedek raporu.

## F. Kalıcı düzen

18. ⚑ **Güncellemeler kademeli.** Yeni sürüm önce demoya, sonra prova ortamına, en son müşteriye.
    Müşteriye geçiş "Yayın" PR'ıyla olur; birleştirme düğmesi insandadır (`ops/yayin.md`).
19. **Bakım takvimi.** Aylık güvenlik güncellemesi, üç ayda bir geri dönüş tatbikatı, yılda bir kapasite
    gözden geçirme (öğrenci sayısı büyüdükçe yukarıdaki tabloya yeniden bakılır).

**En kritik üç adım:** 11 (geri dönüş müşteri sunucusunda denenmeden gerçek veri girmez), 13 (provadaki
yeşil sonuç oraya kendiliğinden taşınmaz) ve 16 (gerçek veriye kademeli geçiş).
