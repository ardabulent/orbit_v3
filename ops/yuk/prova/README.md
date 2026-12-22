# T6: prova kurulum dosyasında yük testi — tarif

> **Ne:** T3'ün yük ölçümleri resmî Supabase kurulum paketiyle yapıldı (`ops/yuk/`). Müşteri
> sunucusuna kurulacak olan ise bizim kurulum dosyamızdır (`docker-compose.prova.yml`, H1):
> kendi API kapısı, bağlantı havuzu yok, kendi kurulum adımı, kendi sınırları. Bu tarif aynı
> T3 senaryolarını o dosyanın üstünde koşar ve iki soruyu cevaplar:
>
> 1. **Dosya bugünkü sınırlarıyla ne kaldırır?** (P turu: veritabanı 2 çekirdek / 2 GB)
> 2. **Müşteri sunucusu boyutunda 700 kişiyi kaldırır mı?** (M turu, T3 ile karşılaştırılır)
>
> **Nerede:** ortak sunucu, Coolify'daki prova kaynağından **bağımsız** ayrı bir proje
> (`orbit-prova-yuk`), kendi birimleri ve kendi gizli değerleriyle. **Yalnız sahte veri.**
> Hiçbir kapı dışarı açılmaz (API 127.0.0.1:18100). Karar: kurum sahibi, 2026-12-21
> ("tam paket, 700'e kadar; ağır yük gece").

## Adımlar (sunucuda, root)

İlk iş: sunucuyu kullanan öteki kişiye saatleri haber ver.

```bash
git clone --branch <dal> https://github.com/ardabulent/orbit_v3 /opt/orbit-yuk-prova/orbit
cd /opt/orbit-yuk-prova/orbit

bash ops/yuk/prova/kur.sh                 # derle, başlat, göçler + yük profili örnek veri (~25 dk)
ORBIT_YUK_KOK=/opt/orbit-yuk-prova bash ops/yuk/kaydet.sh   # uygulamanın istek kaydı
bash ops/yuk/prova/gece.sh 00:00          # sırayı kuyruğa yaz, 00:00'da başlar (~4 saat)
```

Sabah: `/opt/orbit-yuk-prova/ozet.md`, ham sonuçlar `/opt/orbit-yuk-prova/sonuclar/{P,M}/`.
Çalıştırıcı günlüğü `/opt/orbit-yuk-prova/kuyruk/calistirici.log`. Durdurmak için
`touch /opt/orbit-yuk-prova/kuyruk/DUR` (sıradaki iş başlamaz; koşan iş biter).

Tek senaryo elle: `bash ops/yuk/prova/olcerek-kos.sh M giris giris KISI=700`. Birleşik senaryolar
(2026-12-22): `dersici` (700 kişi derse katılır, öğretmen yoklama, QR, ders sırasında fotoğraf) ve
`karma` (giriş, gezinti, derse katılma, sonuç, yoklama, fotoğraf, duyuru aynı anda), `supabase/perf/yuk/senaryo.js`.

İşlev testleri (yük verisi gider, tek kurumlu tohum gelir): `bash ops/yuk/prova/e2e-sifirla.sh`, sonra
`pgtap-kos.sh`, `node eposta-sina.mjs`, `node dosya-sina.mjs` (sunucuda, `source ortam.sh` ile) ve
bilgisayarda `ORBIT_YUK_SUNUCU=root@<adres> bash ops/yuk/prova/e2e-tunel.sh . e2e.log`.
Kaldırmak: `source ops/yuk/prova/ortak.sh && dc down -v` (birimler dahil).

## Betikler

| Betik                          | Ne yapar                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `ortak.sh`                     | Ortak tanımlar: `dc` (kurulum dosyası + ekler), `psql_admin`, `api_bekle`                       |
| `kur.sh`                       | Gizli değerleri üretir (`yerel-ortam.mjs`), `ortam.sh`'ı yazar, derler, bekler, `hesaplar.json` |
| `boyut.sh <prova\|m3> <tur>`   | Boyutu ayarlar (ek dosya + Postgres ayarları), yığını 6 çekirdek / 12 GB'a sığdırır, `tur.json` |
| `olcerek-kos.sh`               | Bir senaryoyu T3 son testindeki gibi koşar (gerçekçi kip, örnekleyiciler, isteğe bağlı sonda)   |
| `gece.sh [saat]`               | Gece sırasını kuyruğa yazar, çalıştırıcıyı başlatır                                             |
| `docker-compose.prova-yuk.yml` | Ek: kapı 127.0.0.1:18100, ölçüm grupları, yük profili, giriş sınırı başlığı, web yok            |
| `docker-compose.prova-m3.yml`  | Ek: müşteri sunucusu sınırları (veritabanı 5 çekirdek / 8 GB, PostgREST havuzu 40 …)            |
| `pgtap-kos.sh`                 | Veritabanı testlerinin hepsini test kopyasında koşar, `sonuclar/islev/pgtap/ozet.txt`           |
| `e2e-sifirla.sh`               | Test kopyasını boşaltır, yalnız göçlerle kurar, tek kurumlu tohumu yükler (uçtan uca için)      |
| `e2e-tunel.sh`                 | Bilgisayardan SSH tüneliyle uçtan uca testleri koşar (`ORBIT_YUK_SUNUCU=root@<adres>`)          |
| `eposta-sina.mjs`              | E-posta zinciri: kurtarma kodu, onay, şifre sıfırlama, olmayan hesapta aynı yanıt (mailpit)     |
| `dosya-sina.mjs`               | Dosya yükleme: öğretmen yükler, öğrenci indirir (bayt bayt), veli göremez, sınırlar             |

Ölçüm betikleri T3'ünkülerdir (`ops/yuk/kos.sh`, `olc.sh`, örnekleyiciler); kapsayıcı adlarını
`ortam.sh`'taki `ORBIT_YUK_DB`, `ORBIT_YUK_REST`, `ORBIT_YUK_KAPSAYICI_DESEN`'den okurlar.

## T3'ten farklar (sonuçları okurken)

- **Bağlantı havuzu (Supavisor) yok.** PostgREST, giriş ve depo veritabanına doğrudan bağlanır.
- **Giriş sınırı başlığı yalnız testte.** `GOTRUE_RATE_LIMIT_HEADER: X-Yuk-Istemci` 700 sanal
  kişinin tek makineden gelmesini telafi eder (T2 ile aynı). Gerçek kurulumda açılmaz: istemci
  başlığı kendisi yazabilir. Gerçek kurulumda giriş sınırının kişi başına mı, bütün kurum için
  mi işlediği ayrıca bakılacak soru (rapora yazılır).
- **Canlı bildirim sınırı kurulumda.** Realtime kiracısını 200 eşzamanlı bağlantıyla kurar;
  `kurulum.sh` (2b) artık 2000'e çıkarır. T2/T3'te bunu `tur.sh` elle yapıyordu; prova
  dosyasında yoktu, yani müşteri sunucusunda 201. kişi canlı bildirim alamazdı.
- **Kötü gün senaryosu yok:** T3'te yük aracı bu makinede ~1.660 sanal kişide belleği doldurdu.
- **Vekil ve TLS yok:** k6 API kapısına doğrudan gider (Coolify'ın vekili ve sertifika ölçülmez).

## Bilinen sınırlar

T3'ünkilerle aynı (`ops/yuk/README.md` → "Bilinen sınırlar"): ağ gecikmesi yok, disk
paylaşımlı, kullanıcı davranışı tahmin, zamanlanmış işler çalışır durumda (prova dosyası
`pg_cron`'u kapatmaz; gece temizliği ölçüme denk gelirse sonuçta görülür).
