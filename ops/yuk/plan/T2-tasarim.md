# T2 — 700 kişilik en kötü durum yük testi: tasarım

> Onay: kurum sahibi, 2026-12-13 gece ("B ile devam edelim … sunucumuz boş istediğimiz kadar yorabiliriz", tasarıma "uygun").
> Bu dosya tek seferlik brifingdir (`.ai/tasks/`, git'e girmez). Kalıcı kayıt T2a/T2c PR'larında ve `DECISION_LOG.md`'dedir.

## Amaç

1. Sistemin **700 eşzamanlı kişiyi** en kötü durumda kaldırıp kaldırmadığını ölçmek.
2. Sonuçtan ilk müşterinin (M3) kendi sunucusunun **boyutunu** ve **tek mi iki mi sunucu** olacağını çıkarmak.
3. ALTYAPI'daki açık soruyu kapatmak: 300–500 kişide ilk darboğaz canlı bildirim bağlantısı mı?

## Kapsam dışı

- Canlıya ve demoya yük basılmaz. Kural, ayrıca paylaşımlı bulut makinesi M3'ü temsil etmez.
- Yapay zekâ fonksiyonları (`ai-*`): dışarıdaki ücretli servise gider. Taklit edilir, ölçülmez.
- E-posta gönderimi: sahte posta kutusuna düşer.
- Sitenin statik dosyaları önbellekten/CDN'den sunulur; yük testine girmez.

## 1. Düzen (yol B: her şey ortak sunucuda)

- **Makine:** netcup ortak sunucusu, 8 çekirdek / 16 GB. Kurum sahibi onayı: sunucu boş, istenildiği kadar yüklenebilir. İkinci kullanıcıya önceden haber verilir.
- **Çekirdek ayrımı** (`cpuset`):
  - Çekirdek 0–5 ve 12 GB **test edilen sistem** içindir.
  - Çekirdek 6–7 ve 4 GB **yük üreteci (k6)** içindir.
  - Turlarda test edilen sistemin sınırı ayrıca daraltılır (§2).
- **Supabase:** resmî kendi-kurulum paketi (`supabase/docker` Docker Compose). Aynı paket M3'te de kullanılacağı için kurulum H1 provasının ilk yarısı sayılır.
  - Parçalar: Postgres, GoTrue (giriş), PostgREST (API), Realtime, Storage, Edge Runtime (sunucu fonksiyonları), Kong (kapı).
  - Studio (yönetim paneli) testte kapalıdır.
- **Göçler ve fonksiyonlar:** depodaki göçlerin tamamı ve sunucu fonksiyonları kurulur. `pg_cron` ve `pg_net` açıktır, `pg_stat_statements` yüklüdür.
- **Ağ:** hiçbir kapı dışarı açılmaz; k6 sistemle sunucunun içinden konuşur. Veri tamamen sahtedir.
- **Kurulum tekrarlanabilir:** tek betik kurar, tek betik siler. "Sunucu değişikliğinden sonra yeniden test" kararı gereği.

## 2. Turlar

| Tur | Taklit edilen                                                | Sınır                    |
| --- | ------------------------------------------------------------ | ------------------------ |
| S   | Tek sunucu, küçük paket                                      | 2 çekirdek / 4 GB        |
| M   | Tek sunucu, orta paket                                       | 4 çekirdek / 8 GB        |
| L   | Tek sunucu, büyük paket                                      | 6 çekirdek / 12 GB       |
| İ   | İki sunucu: Postgres ayrı kümede, öteki parçalar ayrı kümede | 3 + 3 çekirdek, 6 + 6 GB |

- Sınır `docker update --cpuset-cpus/--memory` ile konur. Bellek bütün kapsayıcılara pay edilir; Postgres'in `shared_buffers` ve `max_connections` ayarı her turun belleğine göre yazılır, değerler raporda geçer.
- Her turun başında `sysbench cpu` (tek ve çok çekirdek) ve basit bir disk ölçümü (`fio`) alınır. Sonuç böylece sağlayıcıdan bağımsız bir işlemci gücüne çevrilir.

## 3. Veri

- **Ana kurum:** 1000 öğrenci, ~1500 veli, 60 öğretmen, 3 yönetici, 40 sınıf.
- **Bir yıllık geçmiş:** yoklama, ödev ve teslimler, 30 deneme sınavı (bölüm ve konu sonuçlarıyla), duyurular, bildirimler, ödeme planları, yanlış soru kayıtları.
- **Kurum ayrımı:** yanına 3 küçük kurum (her biri ~100 öğrenci) konur. RLS gerçekten ayırmak zorunda kalır.
- **Tohum:** mevcut `supabase/perf/seed_olcum.sql` çatısı kullanılır, ölçek değişkene bağlanır. Kimlikler belirlenimci kalır (tekrarlanabilirlik).
- **Giriş yapılabilir hesaplar:** her hesap GoTrue'da gerçek şifreyle oluşturulur. Giriş fırtınası gerçek şifre doğrulaması ölçer; sahte jeton yalnız ısınma dışı okuma senaryolarında, istenirse.
- **Giriş sınırları:** test kurulumunda giriş hız sınırı yükseltilir, raporda yazılır.
- **Dosyalar:** üç kovaya (`class-files`, `homework-files`, `mistake-photos`) örnek dosya. Fotoğraflar ~300 KB, uygulamanın sıkıştırdığı boyut.

## 4. Senaryolar

**Rol karması:** %60 öğrenci, %30 veli, %8 öğretmen, %2 yönetici.

**Düşünme süresi:** gerçek kullanımın yarısı, yani 2–5 saniye. Yük bilerek ağırdır.

| #   | Senaryo             | İçerik                                                                                                                                                              | Ölçtüğü                                                   |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1   | **Merdiven**        | 100 → 300 → 500 → 700 → 1000 kişi, basamak başına 5 dk. Karma: panel açılışı, ödev listesi, net kartı, bildirim zili, duyuru okuma, öğretmen yoklama ve ödev girişi | Dirsek: kaçıncı kişide yavaşlıyor, kaçıncıda hata veriyor |
| 2   | **Giriş fırtınası** | 700 kişi 60 saniyede gerçek şifreyle giriş + ilk panel yüklemesi                                                                                                    | GoTrue ve şifre doğrulama işlemcisi                       |
| 3   | **Sonuç fırtınası** | 700 kişi 30 saniye içinde net kartı, sınav sonucu ve gelişim raporunu açar                                                                                          | Yetki hesaplı ağır okuma (eylülde en pahalı sorgu sınıfı) |
| 4   | **Yazma yoğunluğu** | 60 öğretmen aynı anda yoklama + 200 öğrenci QR okutur + ödev teslimi                                                                                                | Kilit ve çakışma, yazma gecikmesi                         |
| 5   | **Canlı bildirim**  | 700 kişi × 2 kanal (kurum + kişi) açık + 3 toplu duyuru yayını                                                                                                      | Realtime bağlantı sınırı, yayının ulaşma süresi           |
| 6   | **Fotoğraf**        | 700 kişinin %10'u 1 dk içinde fotoğraf yükler                                                                                                                       | Storage, disk                                             |
| 7   | **Kötü an**         | 1 (700'de) + 4 + 5 sürerken `pg_dump` yedeği başlar                                                                                                                 | Üst üste binme                                            |

## 5. Ölçümler

- **k6:** işlem başına ortanca, p95, p99 ve hata oranı; ayrıca canlı yayının ulaşma süresi.
- **Sunucu:** kapsayıcı başına işlemci ve bellek (`docker stats`, 5 saniyede bir dosyaya), disk G/Ç, yük ortalaması. Sentinel grafikleri ek kanıttır.
- **Postgres:** bağlantı sayısı, kilit beklemeleri, en pahalı 10 sorgu (`pg_stat_statements`, her senaryodan önce sıfırlanır), önbellek isabet oranı.
- Ham sonuçlar sunucuda bir klasöre yazılır. Rapora yalnız özet ve tablolar girer.

## 6. Başarı ölçütü (700 kişide)

| Ölçüt                           | Sınır       |
| ------------------------------- | ----------- |
| Okuma p95                       | < 800 ms    |
| Yazma p95                       | < 1500 ms   |
| Giriş fırtınası p95             | < 3 s       |
| Hata oranı                      | < %0,5      |
| Canlı yayının ulaşma süresi p95 | < 3 s       |
| Test edilen sistemin işlemcisi  | < %70 (pay) |

Bir tur ölçütlerden birini tutturamazsa "kaldı" yazılır ve ilk bozulan parça not edilir.

## 7. Çıktı

- **Rapor** (T2c PR'ında, `ops/olcum/` altında):
  - Tur × senaryo geçti/kaldı tablosu, dirsek grafiği (sayılarla), ilk bozulan parça.
  - **İlk müşteri için önerilen sunucu:** çekirdek, bellek, disk; tek mi iki mi; işlemci gücü sağlayıcıdan bağımsız yazılır.
  - Canlı bildirim kararı.
  - Yavaş sorgu listesi (T3'e girdi).
- **Kayıtlar:** `DECISION_LOG.md`'ye karar, ROADMAP'te T2 durumu, `ALTYAPI.md` tek hata noktaları tablosunun güncellenmesi.

## 8. Bilinen sınırlar (raporda açıkça)

- **Ağ gecikmesi yok.** Süreler iyimser çıkar; yorumda Türkiye içi ~20–40 ms gidiş-dönüş eklenir.
- **Tur İ'de iki parça arasında gerçek ağ yok.** Bu da iyimser.
- **Disk paylaşımlı**, işlemci netcup'a özgü. `sysbench` ve `fio` ile normalleştirilir.
- **Gerçek kullanıcı davranışı tahmindir.** Karma ve düşünme süresi bilerek ağır seçildi.

## 9. İş bölümü

| Parça       | İçerik                                                                                                | Nasıl teslim edilir             |
| ----------- | ----------------------------------------------------------------------------------------------------- | ------------------------------- |
| T2a — takım | Kurulum/silme betikleri, ölçekli tohum ve hesap üretici, k6 senaryoları (1–7), ölçüm toplayıcı, tarif | PR                              |
| T2b — koşum | Sunucuda dört tur × yedi senaryo                                                                      | Sunucuda; ham sonuçlar sunucuda |
| T2c — rapor | Sonuçlar, öneri, belge güncellemeleri                                                                 | PR                              |

**Temizlik:** test Supabase'i bitince kaldırılır. Kurum sahibi isterse H1 için bırakılır.
