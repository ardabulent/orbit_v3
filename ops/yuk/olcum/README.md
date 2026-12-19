# Ölçüm betikleri (T2–T3, sunucudan alındı)

> Bu dosyalar test sunucusunda `/opt/orbit-yuk/` altında elle yazılıp koşuldu; 2026-12-17'de olduğu gibi
> repoya alındı (bilgi kaybı riski). **Yalnız test kurulumunda** koşar: `KOK=/opt/orbit-yuk`, veritabanı
> kapsayıcısı `supabase-db`, kurum verisi yok. Sırlar `ortam.sh`'tadır ve repoya alınmadı. Betiklerin
> bazıları o günün durumuna bağlıdır (dal adı, elle uygulanan göç kopyaları); yeniden koşmadan önce oku.
> Kalıcı, test edilen araçlar bir üst klasörde (`../kos.sh`, `../tur.sh`, …).

## Gece sıraları (`siraN.sh`)

Her biri bir önceki bitince elle ya da kendiliğinden başlatılan bir iş listesi. Çıktı
`/opt/orbit-yuk/sonuclar/siraN.log`, ham sonuçlar `sonuclar/{L,I}/<ad>/`.

| Dosya                   | Tarih                    | Ne                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sira2.sh` – `sira4.sh` | 2026-12-15               | T3a-2…5 önce/sonra merdivenleri, ek senaryolar (derse katıl, ortak takip, yenileme), sekme taraması                                                                                                                                                                   |
| `sira5.sh`              | 2026-12-16 gece 1        | Faz 1 düzeltmeleri + bekleme anatomisi                                                                                                                                                                                                                                |
| `sira6.sh`              | 2026-12-16 gece 1b       | Bugünkü veri + büyük veri; tohum fonksiyon sınırına takıldı (429)                                                                                                                                                                                                     |
| `sira7.sh`              | 2026-12-16 gündüz        | Büyük veri yeniden (tohum bekleyip deniyor); merdiven + sınav sonucu fırtınası                                                                                                                                                                                        |
| `sira8.sh`              | 2026-12-16 gece          | Yük sunucudan (test 4'ün yerine): L ve I merdiveni 300→2.000, sonuç fırtınası 700/2.000                                                                                                                                                                               |
| `sira9.sh`              | 2026-12-17 gece          | Bütün düzeltmelerle: güvenlik taraması, L merdiven + 4 fırtına, I merdiven, 3 saat dayanıklılık                                                                                                                                                                       |
| `sira10.sh`             | 2026-12-17 gece          | Sıra 9'dan sonra: Edge Function kopyasını depodan tazeler, güvenlik taramasını yeniden koşar (guvenlik-4)                                                                                                                                                             |
| `sira11.sh`             | 2026-12-17 sabah         | Sıra 9'un geçersiz canlı senaryosunu düzeltilmiş realtime sınırıyla yeniden koşar (g-canli2)                                                                                                                                                                          |
| `sira12.sh`             | 2026-12-17 gündüz        | Sorgu turu 1: merdiven önce, yetki yardımcıları plpgsql, merdiven sonra + güvenlik taraması; geri koyar (`../deney/sorgu1/`)                                                                                                                                          |
| `sira13.sh`             | 2026-12-17 öğleden sonra | Sorgu turu 2: merdiven önce, göç 20270223000000, merdiven sonra + güvenlik taraması; geri koyar ve özetle doğrular (`../deney/sorgu2/`)                                                                                                                               |
| `sira14.sh`             | 2026-12-17 akşam         | Sorgu turu 3: tur, göç 20270223000000 (önce = #730 kurulu), merdiven önce, göç 20270224000000, merdiven sonra + güvenlik taraması; beş tanımı ve taksit kuralını geri koyar, özetle doğrular (`../deney/sorgu3/`)                                                     |
| `sira15.sh`             | 2026-12-18               | Sorgu turu 4: tur, sorgu 2+3 göçleri (önce), merdiven önce, göç 20270225000000 tek işlemde (süresi yazılır), merdiven sonra, sayaç = kayıtlardan sayılan doğrulaması + güvenlik taraması; sayacı kaldırır, üç tanımı geri koyar, özetle doğrular (`../deney/sorgu4/`) |
| `sira16.sh`             | 2026-12-18               | Yeni taban: tur, depodaki eksik göçler defterine yazılarak (`goc-yukle.sh`), sayaç doğrulaması, merdiven 100/300/500/700 yeniden alınmış kayıtla, sayaç doğrulaması yeniden                                                                                           |
| `sira17.sh`             | 2026-12-18               | Sorgu turu 5 (ön yüz değişikliği): tur, kayıt yeni ön yüzle yeniden alınır (`kaydet.sh`), aynı merdiven                                                                                                                                                               |
| `sira18.sh`             | 2026-12-19               | Sorgu turu 6: tur, merdiven önce, göç 20270226000000 (`goc-yukle.sh`, defterine yazılarak), merdiven sonra                                                                                                                                                            |
| `sira19.sh`             | 2026-12-19               | PostgREST çalışma zamanı deneyi: aynı turda dört ayar (taban, `-A64m`, `-A64m -qg0 -qn4`, taban), merdiven 500/700. Tasarım kusurlu (doğrudan 500 = giriş fırtınası, sıra etkisi); okunacak sinyal sorgu ortalamaları (§15)                                           |
| `sira20.sh`             | 2026-12-19               | Kapasite merdiveni 100–1.000: gerçekçi kip (`ISTEMCI_ONBELLEK=1`) ve kötümser kip, aralarında tur yeniden kurulur; yanında çekirdek örneklemesi (`cekirdek-ornekle.sh`)                                                                                               |
| `sira21.sh`             | 2026-12-19               | T3 son testi: güvenlik taraması; giriş, sonuç, yazma, canlı, fotoğraf, derse katılma, jeton yenileme fırtınaları (700); kötü gün 15 dk; dayanıklılık 700 kişi 60 dk; hepsi gerçekçi kipte                                                                             |
| `sira22.sh`             | 2026-12-19               | Giriş fırtınası (700 ve 350) yük aracından bağımsız giriş sondasıyla (`giris-sondasi.sh`): sira21'de k6'nın çekirdekleri %100'dü                                                                                                                                      |
| `sira23.sh`             | 2026-12-19               | Kötü gün senaryosunun kötümser kipte yeniden koşusu (sira21'de k6 9 GB sınırında öldü). Sonuç: bu da öldü, senaryo tek makinede ölçülemez                                                                                                                             |
| `sekme-sira.sh`         | 2026-12-15/16            | Sekme sekme ölçüm (5 ve 50 kişi)                                                                                                                                                                                                                                      |
| `GECE-PLAN.md`          | 2026-12-14               | T2 gece kuyruğunun planı ve numara aralıkları                                                                                                                                                                                                                         |
| `taban.txt`             | süregelen                | Sunucu veritabanına kalıcı uygulanan değişikliklerin günlüğü                                                                                                                                                                                                          |

## Tek fonksiyon ölçümleri (geri alınan işlemde)

| Dosya                                                    | PR   | Ne ölçer                                                                  |
| -------------------------------------------------------- | ---- | ------------------------------------------------------------------------- |
| `t3b5-olcum.sql`                                         | #718 | Son deneme puanları, eski/yeni gövde, hesap başına süre ve fark           |
| `t3b6-olcum.sql`                                         | #720 | Deneme gelişimi raporu, 46 hesap × 2 çağrı                                |
| `ice-aktar-olcum.sql`                                    | #721 | Excel öğrenci aktarma, 500 satır: kuru deneme + kayıt                     |
| `ice-aktar-dizin.sql`, `ice-parca.sql`, `ice-profil.sql` | #721 | Aynı ölçümün dizin denemesi, parça parça süreler ve fonksiyon sayaçları   |
| `sonuc-olcum.sql`                                        | #722 | 1.000 öğrenci × 4 ders deneme sonucu kaydı + fonksiyon sayaçları          |
| `sinav-ac.sql`, `sinav-ac2.sql`                          | #722 | Kurum geneli sınav açmanın parçaları (soğuk önbellek ayrımı)              |
| `t8-*.sql`                                               | #722 | Sınav tetikleyicilerinin ve fonksiyonlarının canlı tanımlarını okuma      |
| `profil.sql`                                             | T3b  | Boşta profil: büyük kurumda dört rolün pahalı çağrıları                   |
| `tarama2.sql`                                            | T3b  | Dört rolle boşta tarama                                                   |
| `http404.sh`                                             | #723 | "Bulunamadı" yanıtının gerçek HTTP durumu ve gövdesi (yönetici hesabıyla) |

Yöntem ve dersler: `../TECRUBELER.md`. Sonuçlar: `../sonuc-*.md`.
