# T2 yük testi: tarif

> **Ne:** ORBIT'in 700 eşzamanlı kişiyi en kötü durumda kaldırıp kaldırmadığını ölçmek. Sonuçtan ilk müşterinin sunucu boyutu ve tek mi iki mi sunucu olacağı çıkarılır. Canlı bildirim kararı da buradan çıkar (`ALTYAPI.md`).
>
> **Nerede:** ortak sunucu (netcup, 8 çekirdek / 16 GB), Supabase'in resmî kendi-kurulum paketiyle. **Yalnız sahte veri.** Canlıya ve demoya yük basılmaz; kurum verisi, yedek ve canlı bağlantısı yoktur. Hiçbir kapı dışarı açılmaz (127.0.0.1).
>
> **Karar:** `DECISION_LOG.md` — "T2: yük testi tek makinede, boyut turlarıyla". Sonuçlar ve öneri T2c raporunda.

## Düzen

```text
        çekirdek 0–5, 12 GB                      çekirdek 6–7, 4 GB
┌────────────────────────────────────┐        ┌──────────────────────┐
│ orbit-yuk.slice (turun sınırı)     │        │ k6 (yük üreteci)     │
│  ├─ orbit-yuk-db.slice   Postgres  │◄──────►│ ya da Playwright     │
│  └─ orbit-yuk-api.slice  API kapısı│ 127.0. │ (istek kaydı)        │
│      giriş, PostgREST, Realtime,   │ 0.1    └──────────────────────┘
│      Storage, fonksiyonlar, mailpit│
└────────────────────────────────────┘
```

Boyut turları Supabase'in **bütün parçalarına birlikte** sınır koyar (systemd slice). "4 GB'lık sunucu" gerçekten toplam 4 GB demektir.

| Tur | Taklit edilen                                    | Sınır                    |
| --- | ------------------------------------------------ | ------------------------ |
| S   | Tek sunucu, küçük                                | 2 çekirdek / 4 GB        |
| M   | Tek sunucu, orta                                 | 4 çekirdek / 8 GB        |
| L   | Tek sunucu, büyük                                | 6 çekirdek / 12 GB       |
| I   | İki sunucu: veritabanı ayrı, öteki parçalar ayrı | 3 + 3 çekirdek, 6 + 6 GB |

## Adımlar (sunucuda, root)

İlk iş: sunucuyu kullanan öteki kişiye testlerin saatini haber ver. Turlar boyunca makine ağır yüklenir.

```bash
# 0. Bir kez: depo ve araçlar
apt install -y sysbench fio
git clone https://github.com/ardabulent/orbit_v3 /opt/orbit-yuk/orbit
cd /opt/orbit-yuk/orbit            # ya da: git checkout <dal>

# 1. Kur: Supabase, gizli değerler (yalnız bu makinede), göçler
bash ops/yuk/kur.sh

# 2. Sahte veri: 4 küçük kurum + 1000 öğrencilik yük kurumu, bir ders yılı
bash ops/yuk/tohumla.sh            # ~15–25 dk

# 3. Uygulamanın gerçek isteklerini kaydet (Playwright kapsayıcısında)
bash ops/yuk/kaydet.sh             # → /opt/orbit-yuk/veri/kayit.json

# 4. Her tur için:
bash ops/yuk/tur.sh S /opt/orbit-yuk/sonuclar/S
bash ops/yuk/kiyas.sh /opt/orbit-yuk/sonuclar/S
for s in merdiven giris sonuc yazma canli foto kotu; do
  bash ops/yuk/kos.sh S "$s"
done

# 5. Özet (rapor için)
node scripts/yuk/ozet.mjs /opt/orbit-yuk/sonuclar > /opt/orbit-yuk/ozet.md

# 6. Bitince kaldır (ya da H1 provası için bırak)
bash ops/yuk/sil.sh
```

Senaryolar arasında veri temizlenmez. Yazma senaryoları her koşuda biraz satır ekler (yoklama, teslim, duyuru). Bu, gerçek kullanımın da yaptığı şeydir. Turlar arasında temiz başlangıç istenirse `sil.sh` → `kur.sh` → `tohumla.sh` → `kaydet.sh`.

## Senaryolar

`supabase/perf/yuk/senaryo.js`; seçim `SENARYO` ile, ek ayar `kos.sh`'a `AD=değer` olarak verilir.

| Senaryo  | Ne yapar                                                                                          | Ölçtüğü                                  |
| -------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| merdiven | 100 → 300 → 500 → 700 → 1000 kişi, basamak 5 dk. Panel + sekme gezintisi, öğretmenler arada yazar | Dirsek: kaçıncı kişide yavaşlıyor        |
| giris    | 700 kişi 60 sn içinde gerçek şifreyle girer, paneli açar                                          | Giriş servisi, şifre doğrulama işlemcisi |
| sonuc    | 700 kişi aynı 30 sn içinde sınav/rapor sekmelerini açar                                           | Yetki hesaplı ağır okuma                 |
| yazma    | 60 öğretmen yoklama + teslim, 200 öğrenci QR okutur, 5 dk                                         | Kilit, yazma gecikmesi                   |
| canli    | 700 kişi canlı kanallarda (kişi başı 2 kanal), 3 toplu duyuru                                     | Realtime bağlantı sınırı, ulaşma süresi  |
| foto     | 70 öğrenci 1 dk içinde yanlış defterine ~300 KB fotoğraf yükler                                   | Dosya deposu, disk                       |
| kotu     | 700 kişi gezinir + yazma + 700 canlı bağlantı; 5. dakikada gece yedeği (`pg_dump`)                | Üst üste binme                           |

**Gerçekçilik:** gezinti tahmin değildir. `kaydet.sh`, uygulamayı her rolle açıp kenar çubuğundaki her sekmeyi gezer ve attığı istekleri kaydeder. k6 bu kaydı her sanal kullanıcının kendi kimlikleriyle, tarayıcı gibi paralel tekrarlar. Kaydın kimliksiz hâli depoda durur: `supabase/perf/yuk/katalog.json` (hangi sekme neye mal oluyor). Rol karması %60 öğrenci, %30 veli, %8 öğretmen, %2 yönetici. Düşünme süresi 2–5 sn, gerçeğin yarısı; yük bilerek ağırdır.

**Ölçülmeyenler:** yapay zekâ çağrıları (dış servis), e-posta (mailpit'e düşer), statik site (önbellekten sunulur).

## Başarı ölçütü (700 kişide)

| Ölçüt                  | Sınır     |
| ---------------------- | --------- |
| Okuma p95              | < 800 ms  |
| Yazma p95              | < 1500 ms |
| Giriş p95 (fırtına)    | < 3 s     |
| Hata oranı             | < %0,5    |
| Canlı yayın ulaşma p95 | < 3 s     |
| İşlemci (turun payı)   | < %70     |

Kurallar `scripts/yuk/ozetKurallari.mjs`'de; testleri `supabase/tests/deployment/yukTakimi.test.ts`.

## Sonuçlar, dersler, betikler (repoda)

| Belge                 | Ne                                                                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sonuc-2026-12-14.md` | T2: ilk gece testi, boyut turları, bulgular                                                                                                                                  |
| `sonuc-2026-12-15.md` | T3 deneyleri: yetki kalıbı, katman, gece denemeleri, araştırma özeti                                                                                                         |
| `sonuc-2026-12-16.md` | 13 düzeltme, büyük kurum, 2.000 kişi denemesi, fırtınalar                                                                                                                    |
| `sonuc-2026-12-17.md` | Büyük kurumda kırılan işlevler (#720–#723), öğretmen toplu hesap (#724–#725), güvenlik taramaları, 17 Aralık gecesi tam ölçüm (merdiven L/I, 4 fırtına, 3 saat dayanıklılık) |
| `sonuc-2026-12-22.md` | T6: kendi compose dosyamızla kurulan test kopyasında yük ve güvenlik (P/M/M3A), giriş servisi 3 çekirdek, canlı bildirim sınırı                                              |
| `TECRUBELER.md`       | Yöntem, ürün dersleri, test ortamı ve araç tuzakları (her ders tarihli)                                                                                                      |
| `olcum/`              | Sunucuda koşulan gece sıraları ve tek fonksiyon ölçüm betikleri (dizini `olcum/README.md`)                                                                                   |
| `plan/`               | T2–T3 tasarım ve plan notları (dizini `plan/README.md`)                                                                                                                      |

Yeni bir sonuç belgesi bu tabloya eklenir; `docsRecordKeeping.test.ts` eksik satırı yakalar
(`AGENTS.md` — "Kayıt disiplini").

## Ne nereye yazılır

```text
/opt/orbit-yuk/
  supabase/.env         gizli değerler (chmod 600; depoya girmez)
  ortam.sh              betiklerin okuduğu adres ve anahtarlar (chmod 600)
  veri/hesaplar.json    yük kurumunun hesapları ve kimlikleri (şifresiz)
  veri/kayit.json       uygulamanın kaydedilen istekleri
  sonuclar/<tur>/       tur.json (sınırlar, Postgres ayarları), kiyas.json
  sonuclar/<tur>/<senaryo>/
      k6-ozet.json, k6.csv.gz, k6.log
      gruplar.csv       işlemci payı ve bellek, 5 sn'de bir
      kapsayici.csv     kapsayıcı başına
      postgres.csv      bağlantı, etkin sorgu, kilit bekleyen
      pahali-sorgular.csv, onbellek-isabet.txt, sunucu-ozet.json
```

## Bilinen sınırlar (rapora açıkça yazılır)

- **Ağ gecikmesi yok.** Yük üreteci ve sistem aynı makinede; süreler iyimser çıkar. Yorumda Türkiye içi ~20–40 ms gidiş-dönüş eklenir.
- **İki sunucu turunda (I) parçalar arasında gerçek ağ yok.** Bu da iyimser.
- **Disk paylaşımlı, işlemci netcup'a özgü.** `kiyas.sh` (sysbench, fio) başka sağlayıcıya çevirmeye yarar.
- **Kullanıcı davranışı tahmindir.** Karma ve düşünme süresi bilerek ağır seçildi.
- **Zamanlanmış işler kapalı.** `kur.sh` `pg_cron` işlerini durdurur (gece temizliği, haftalık rapor ölçümü bozmasın). "kotu" senaryosu yedeği kendisi başlatır.
- **Kayıt kurulumun kendisinde alınır.** Kimlikler o veritabanına özgüdür; `sil.sh` sonrası yeniden kurulursa `kaydet.sh` de yeniden koşulur.

## Önce/sonra ölçümü (T3a)

Bir yetki fonksiyonunun yeni tanımını test kurulumunda dener:
`bash ops/yuk/once-sonra.sh <tur> '<fonksiyon()>' <yeni.sql> <ad> [kos.sh argümanları]`.
Önce bugünkü tanımla merdiven koşar. Sonra yeni tanımı uygular, `hesaplar.json`'daki
**bütün** hesaplarda eski ve yeni sonucu karşılaştırır (tek fark işi durdurur) ve
merdiveni yeniden koşar. Çıkışta eski tanımı geri koyar. Depodaki ürün kodu değişmez.

## Kapasite ölçümü: iki kip ve çekirdek örneklemesi (2026-12-19)

- **Gerçekçi kip** `ISTEMCI_ONBELLEK=1`: aynı okuma 60 sn içinde tekrar gitmez. Bu, uygulamanın
  kendi önbelleğinin (`client/src/main.tsx`, `staleTime: 60_000`) taklididir. **Kötümser kip**
  (varsayılan): her sekme açılışı soğuk. Önce/sonra karşılaştırmaları kötümser kipte yapıldı;
  kapasite ve donanım hesabı ikisiyle birlikte verilir (`sonuc-2026-12-17.md` §16).
- **Doluluk `/proc/stat`'tan okunur:** `bash ops/yuk/cekirdek-ornekle.sh <çıktı.csv>` çekirdek
  başına birikimli tikleri 5 sn'de bir yazar. Kapsayıcı başına ölçüm işletim sisteminin ağ işini ve
  `docker-proxy`'yi saymaz (`TECRUBELER.md` §1.11).
- Karşılaştırma merdiveni alttan başlar; aynı turda art arda koşu kayar, kipler arasında tur yeniden
  kurulur (`TECRUBELER.md` §1.12).
