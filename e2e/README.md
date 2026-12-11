# Uçtan uca testler (Playwright)

T1, 2026-12-11 (kurum sahibi onayı). Gerçek bir tarayıcıda dört rolün kritik
işlerini baştan sona oynatır: biri yazar, öteki görür. Her PR'da
`Uçtan Uca Testler` iş akışıyla koşar (`.github/workflows/e2e.yml`).

## Nasıl çalışır

1. Boş bir **yerel** Supabase açılır ve örnek dershane tohumlanır
   (`scripts/yerel-tohum.mjs`: Örnek Dershane, 2 şube, 8 öğrenci, 5 hesap).
2. Uygulama gerçek kipte bu yerel veritabanına bağlanır (port 5173).
3. `oturumlar.setup.ts` her rolle bir kez giriş ekranından girer ve oturumu
   saklar; senaryolar bu oturumla başlar.
4. Senaryolar sırayla, tek işçiyle koşar (aynı veriyi paylaşırlar).

**Canlıya dokunulmaz.** Adres yerel değilse testler başlamaz (`ortam.ts`);
tarayıcıdan yerel olmayan her istek engellenir ve testi düşürür.

## Nöbetçi (`nobetci.ts`)

Her testin arkasında kendiliğinden çalışır. Senaryo başarılı bitse bile şu
anormalliklerden biri görülürse test kırmızı yanar:

- yerel olmayan istek (engellenir),
- tarayıcı konsoluna düşen hata,
- yakalanmamış hata (sayfanın beyaza dönmesi),
- sunucunun 400 ve üzeri cevabı,
- 10 saniyede kaybolmayan yükleme iskeleti,
- yatay taşma.

Bilerek hata üreten senaryo, beklenen cevabı `nobetci.izinVer(/desen/)` ile
açıkça bildirir. Yerel ağ geçidinin geçici 502'si (Kong'un kapanmış bir
bağlantıyı yeniden kullanması) testi düşürmez, rapora **uyarı** olarak yazılır.

## Senaryolar

| No    | Dosya                     | Akış                                                                                                |
| ----- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| 1–2   | `giris.e2e.ts`            | Giriş, yanlış şifre, çıkış                                                                          |
| 3–6   | `yonetici.e2e.ts`         | Öğrenci ekleme · duyuru → öğrenci · taksit → veli · program → öğretmen                              |
| 7–9   | `ogretmen.e2e.ts`         | Yoklama → öğrenci · ödev → öğrenci · sınav puanı → öğrenci                                          |
| 10–13 | `ogrenci-veli.e2e.ts`     | Yanlış defteri · haftalık rapor · veli çocuk geçişi · veli ödeme planı                              |
| 14    | `guvenlik.e2e.ts`         | Öğrenci ve veli yönetici bölümlerine menüden, sekme belleğinden ve doğrudan veritabanından erişemez |
| 15    | `iki-adim.e2e.ts`         | İki adımlı giriş: aç, girişte kod, kodsuz oturum veritabanı ve sunucu fonksiyonunda kilitli, kapat  |
| 16    | `destek.e2e.ts`           | Destek sıfırlaması: öğrenci açar, operatör notsuz sıfırlayamaz, notla sıfırlar, kişi kodsuz girer   |
| 17    | `fonksiyon-kapisi.e2e.ts` | Oturumlu 12 sunucu fonksiyonu jetonsuz isteğe 401, sahte jetona 403 verir (`verify_jwt` kapalı)     |

## Yerelde koşmak

```bash
supabase start                       # yerel yığın ayakta değilse
supabase db reset && pnpm yerel:tohum
pnpm exec playwright install chromium   # ilk seferde bir kez
pnpm e2e
```

- Her **tam** koşudan önce veritabanını sıfırlayıp tohumlayın: bazı
  senaryolar veri yazar (ör. taksit ödendi). CI her koşuda temiz başlar.
- Supabase CLI başka bir yoldaysa `SUPABASE_CLI` ile verin (tohumla aynı).
- 5173 portunda açık bir geliştirme sunucusu varsa kapatın; testler onu
  bilerek yeniden kullanmaz (o sunucu `.env` üzerinden canlıya bağlı olabilir).
- Kırmızıda ekran görüntüsü ve adım kaydı `test-results/` altındadır:
  `pnpm exec playwright show-trace test-results/<test>/trace.zip`.

## Yeni senaryo eklerken

- `import { test, expect } from "./nobetci";` — nöbetçi böyle devreye girer.
- Rolle açmak için `paneliAc(page, "yonetici")`; ikinci rol için
  `rolSayfasi(browser, nobetci, "ogrenci")` (nöbetçi onu da izler).
- Elemanı ekrandaki metinle bulun (rol, etiket, düğme adı); sınıf adı ya da
  CSS seçicisi kullanmayın. Masaüstü tablosu ile telefon listesi aynı metni
  taşıyorsa `.filter({ visible: true })`.
- Yazdığınız kaydın adına `ek()` ekleyin; aynı veritabanında tekrar koşulabilsin.
- Bir ekranı değiştiren PR, kırdığı senaryoyu aynı PR'da günceller.
