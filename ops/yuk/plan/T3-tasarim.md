# T3 — 700 eşzamanlı kişiyi kaldıran sistem: tasarım

> Onay: kurum sahibi, 2026-12-14 sabah. Donanım bütçesi C ("önce düzelt, ölçüm ne derse onu al"), T3a bölümü "uygun, devam et", T3b–T3d "uygun, belgeyi yaz ve devam et".
> Bu dosya tek seferlik brifingdir (`.ai/tasks/`, git'e girmez). Kalıcı kayıt T3 PR'larında, `DECISION_LOG.md`'de ve `ops/yuk/` belgelerindedir.
>
> **Sonradan düzeltme (2026-12-17):** kurum sahibinin isteğiyle ("bilgi kaybı bizim için büyük sorun") bu çalışma
> notu olduğu gibi repoya alındı (`ops/yuk/plan/T3-tasarim.md`). Gün gün tutulmuş ara durumlar, kararlar ve "kayıp bulgu
> taraması" burada; bazı satırlar sonradan aşıldı. Güncel durum için `ops/yuk/sonuc-2026-12-17.md` §8 ve
> `.ai/ROADMAP.md` §0. Müşteri adı "[ilk müşteri]" ile değiştirildi.
> Girdi: T2 gece raporu `ops/yuk/sonuc-2026-12-14.md` (dal `test/t2a-yuk-takimi`).

## Faz 1 durumu (2026-12-16 gece)

| İş                                | Durum                                                                                                                                                                                                                                                                    | Yer                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| T3b-1 bugünkü dersler tek seferde | göç + pgTAP 6/6, tam takım geçti; sunucu eşdeğerliği 181 hesap / 1.099 karşılaştırma / fark 0                                                                                                                                                                            | dal `perf/t3b-1-bugunku-dersler` (PR ölçümden sonra) |
| T3b-2 deneme görünürlüğü bir kez  | göç + pgTAP 5/5, 5 bozmanın 5'i yakalandı; sunucu eşdeğerliği 181 / fark 0                                                                                                                                                                                               | dal `perf/t3b-2-deneme-gorunurlugu`                  |
| U8 gece yarısı                    | sebep bulundu (fikstür 23:59:59 + e2e tohumu günü geçiyor)                                                                                                                                                                                                               | PR #712                                              |
| U4                                | kapandı → T3b-2 (deneme başına `current_user_sees_exam`)                                                                                                                                                                                                                 |                                                      |
| U1 bekleme anatomisi              | örnekleyici yazıldı (pg_stat_activity + PostgREST `[::1]:3001/metrics`)                                                                                                                                                                                                  | test dalı `ops/yuk/bekleme-ornekle.sh`               |
| U5 `today_lessons` %80 hata       | bu gece admin 5/7 önce/sonra; hata kodu dağılımı sabah                                                                                                                                                                                                                   |                                                      |
| Giriş paketi                      | öğrenci 30, veli 34 istek. Tekrarlar: bildirim ×3 (liste 30 + okunmamış 100 + HEAD sayı), profil ×2, velide `class_enrollments` ×2, `student_payment_summaries` ×2, `students` ×2 (liste 500 + branch_id). Ön yüz işi; hangisi süre yiyor bu gecenin ölçümüyle seçilecek |                                                      |

Test kurulumu tabanı: T3a-1..6 **kalıcı** uygulandı (main ile aynı; `/opt/orbit-yuk/taban.txt`).
Gece 1 kuyruğu `/opt/orbit-yuk/sira5.sh` (00:45 başladı): T3b-1 önce/sonra → T3b-2 önce/sonra → ikisi birlikte merdiven ×2 (havuz 40) + havuz 80, bekleme örneklemeli → derse 700 → sekme2 taraması.
Gece 1b `/opt/orbit-yuk/sira6.sh` (sira5 bitince kendiliğinden): T3b aday taban kalıcı → fırtınalar 700 (giriş, sonuç, yazma; bekleme örneklemeli) → arıza 150 kişide → sil/kur → **1500 öğrenci** (`ORBIT_YUK_OLCEK=buyuk`) tohum + kaydet → merdiven + sonuç fırtınası. Test dalına main birleştirildi (göçler 20270210'a kadar).
Gece 1c (test 4, bilgisayardan): `scratchpad/k6-pc/gece-pc.sh` sira6 bitince; k6 Docker'da (16 çekirdek/8 GB), tek SSH tüneli 18000. Kalibrasyon 25–300 (b-merdiven ile kıyas) → L 300→2000 → sonuç fırtınası 2000 → I (DB 3/6 + öteki 3/6) 25–300 ve 300→2000. Zincir 3 kişilik denemeyle doğrulandı (171 istek, 1 hata, sunucu meşgulken).
Kalan ek testler: 5 (3–4 saat soak), U2 (4 çekirdek/12 GB), 8 (son test: her düğme).

## Kararlar ve ek test planı (2026-12-16 sabah, kurum sahibi)

- **Hedef büyüdü:** ilk müşteri sonrası ~1.500 öğrencili kurum olasılığı. En kötü an hedefi **~2.000 eşzamanlı**
  (öğrencilerin hepsi + velilerin bir kısmı). Her kurum kendi sunucusunda.
- **Topoloji testi:** tek sunucu vs veritabanı ayrı — **aynı sunucuda taklit** (cpuset + bellek ayrımı +
  kapsayıcılar arası `tc netem` gecikmesi). Sonuçlar "yaklaşık" diye işaretlenir; gerçek iki makine
  ölçümü sunucu kararından önce gerekirse yeniden konuşulur.
- **İlk müşterinin donanımı:** henüz yok; testlerin sonunda kişi sayısına göre donanım + maliyet önerisi.
- **Yük aracı kurum sahibinin bilgisayarında (2026-12-16 onay):** k6 Docker'da, sunucuya **SSH tüneliyle**
  (port açılmaz, sunucu ayarı değişmez). Faydası: sunucunun 2 çekirdeği ölçülene kalır, istekler gerçek
  internetten gelir (TR → DE, gerçek kullanıcı gibi). Gerekirse k6 `execution segment` ile yük sunucu +
  bilgisayar arasında bölünür. Riskler (ölçülecek, gizlenmeyecek): tek SSH bağlantısı darboğaz olabilir
  (gerekirse birden çok tünel), ev internetinin yükleme hızı, bilgisayar gece uyursa koşu yarım kalır
  (uyku ayarı kurum sahibinde). Veritabanı/API bilgisayara taşınmaz: ev ağı 30–50 ms ekler, yanıltıcı.
- **#707–#711 birleşti (2026-12-16).** #706 (saklama testi) açık.

### Açıklanamayanlar (U) → ölçüm

U1 havuz büyüyünce bekleme düşüyor (tahmin: kuyrukta önde tıkanma) → PostgREST havuz ölçüleri +
`pg_stat_activity` bekleme örneklemesi, havuz 40/80 yan yana · U2 M↔L 3 kat → 4 çekirdek/12 GB turu ·
U3 oynaklık (488↔727 ms; k6 aynı makinede) → belirleyici koşular 2 kez, k6 işlemcisi kaydı · U4
öğretmen panelinde `exam_averages` 6,7 sn → plan + çağrı sayısı · U5 `today_lessons` %80 hata →
hata kodu dökümü · U6 16 KB başlık · U7 kendi GoTrue'da şifreli giriş sınırı · U8 gece yarısı kırılan
yoklama testleri (QR pgTAP 4. adım, e2e öğretmen 7; yeniden koşunca geçti) → saat 23:59'a sabitlenip
ürünün gün sınırı davranışı denenecek.

### Ek testler (her biri bir karara)

1 bekleme anatomisi (merdivene eklenir) · 2 tekrar koşu · 3 1.500 öğrenci + ~1.300 veli + ~90
öğretmen, bir yıllık veri tohumu · 4 topoloji (taklit) + k6'nın 2.000 kişiyi kaldırması (gövde atma /
iki süreç) · 5 3–4 saat dayanıklılık · 6 sabah yoklama + deneme sonucu fırtınası · 7 yük altında arıza
ve toparlanma · 8 **son test:** düğme envanteri → her rol/sekme/düğme otomatik tarayıcıyla, arkada
gerçekçi yük, telefon boyutu.
Sıra: Gece 1 = Faz 1 düzeltmeleri + 1 + 2 + U4/U5/U8 · Gece 2 = 3 + U2 · sonra 4 → 5–7 · en son 8.

## Bulgu kapatma yol haritası (2026-12-15 akşam, bütün ölçümler bittikten sonra)

> Dayanak: `sonuclar/sira4.log`, `L/ek-ozet.txt`, `L/sekme1-ozet.md`, `ops/yuk/sonuc-2026-12-15.md`.
> Kalabalık öğrenci + velide (%90 kullanıcı); sıra ona göre. Her faz bir öncekinin ölçümüyle kapanır.

### Bulgu → nerede kapanır

| #   | Bulgu (ölçüm)                                                                                           | Kapanış                                                                | Faz |
| --- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --- |
| B1  | Ödev sayıları, öğretmen adları, çevrim içi dersler pahalı (L 200 kişi ekran 6,8 → 4,3 sn)               | T3a-2/3/4 PR'ları                                                      | 0   |
| B2  | `exam_averages` her açılışta bütün sonuçları tarar                                                      | T3a-5 PR'ı                                                             | 0   |
| B3  | Yanıt süresi paketi kilitleniyor (paket p95 18,4 sn → 118 ms)                                           | T3a-6 PR'ı                                                             | 0   |
| B4  | Giriş sınırı tek IP'de (700 tek ağ → %90 ret)                                                           | ✅ #705 birleşti; panel #704                                           | —   |
| B5  | `retention_rules` testi boş tabloda kırılıyor                                                           | küçük test PR'ı                                                        | 0   |
| B6  | Öğrenci/veli paneli 50 kişide 9,2–9,5 sn; 28–32 istek; en pahalısı `student_lessons_today` (~1,1 sn)    | `student_lessons_today` yeniden yazımı + giriş paketini küçültme (P2b) | 1   |
| B7  | Yönetici Sınıflar/Yoklama: `today_lessons` 7 sn, %80 hata; öğretmen `my_lessons_today` 1,8 sn           | `today_lessons`, `my_lessons_today`                                    | 1   |
| B8  | Öğretmen paneli: `exam_averages` hâlâ 6,7 sn (T3a-5 açıkken)                                            | Önce neden: çağrı sayısı mı, `current_user_sees_exam` mi               | 1   |
| B9  | Haftalık Rapor 24–27 sn: `student_payment_summaries` 6 sn, `student_latest_exam_scores` 5 sn            | iki fonksiyon                                                          | 2   |
| B10 | Yönetici paneli 24 sn: `admin_overview_counts` 5 sn; öğretmen Raporlar `report_class_comparison` 1,4 sn | iki fonksiyon                                                          | 2   |
| B11 | `student_topic_success` (365 ms ortalama, merdivende 3.)                                                | B kalıbı                                                               | 2   |
| B12 | Satır başı yetki kalıbı taşıyan ~46 fonksiyon taranmadı                                                 | tarama + toplu PR'lar                                                  | 2   |
| B13 | k6 uygulamanın önbelleğini taklit etmiyor; küçük tekrarlar (17 istek)                                   | P2a, P2c                                                               | 1   |
| B14 | Havuz büyüyünce neden iyileşiyor bilinmiyor; bağlantı bütçesi yok                                       | bekleme olayı örneklemesi → P4 havuz                                   | 3   |
| B15 | 700 kişi k6 belleğine sığmıyor; koşular tek seferlik (±%30 titreşim; aynı "önce" 488 ↔ 727 ms)          | k6 ikiye bölme, kararı belirleyen koşular 2 kez                        | 3   |
| B16 | Ağ gecikmesi yok; 16 KB'ı aşan cevap başlığı; NOTIFY etkisi; M↔L 3 kat farkı                            | netem, başlık kaynağı, NOTIFY yan yana, 4 çekirdek turu                | 3   |
| B17 | Sabah yoklama fırtınası, deneme sonucu açıklanması ölçülmedi                                            | yeni senaryolar                                                        | 3   |
| B18 | "Derse katıl" 700'de 10 sn: ayrı sorun değil, sistem boğuluyor                                          | Faz 1–3 sonrası yeniden ölçüm                                          | 4   |
| B19 | Kendi sunucuda gerçek IP (`X-Forwarded-For`) ve GoTrue'da şifreli girişin hangi sınıra takıldığı        | kurulum tarifi (Kol 3)                                                 | 5   |
| B20 | Yedek/WAL, dış izleme, port/UFW, kap sınırları, yeniden kurulabilirlik                                  | Kol 3                                                                  | 5   |

### Fazlar

- **Faz 0 — ölçülmüş düzeltmeleri teslim (hemen):** T3a-2, T3a-3, T3a-4, T3a-5, T3a-6 PR'ları ölçümleriyle; `retention_rules` test PR'ı; sonuç belgesine bugünkü ölçümler.
- **Faz 1 — kalabalığın ekranı:** B6, B7, B8, B13. Kabul: öğrenci/veli paneli 50 kişide ekran p95 < 2 sn, sekme taraması yeniden.
- **Faz 2 — yönetici/öğretmen ağırları ve tarama:** B9–B12. Kabul: hiçbir sekme 50 kişide > 3 sn değil.
- **Faz 3 — ölçüm takımı ve havuz:** B14–B17 (Kol 2 + P4).
- **Faz 4 — K1 kapısı:** tam merdiven L ve M, iki koşu; 700 hedefine ulaşıyor mu, katman (P5) gerekiyor mu. B18 burada kapanır.
- **Faz 5 — işletim (gerçek kurum verisinden önce):** B19, B20 (Kol 3) → T3d-2 son kapı.

## Güncel plan (2026-12-15, gece deneylerinden sonra — ONAY BEKLİYOR)

> **Durum (2026-12-15 akşam).** P1 onaylandı, dört dal hazır, PR'lar ölçüm bitince açılacak:
> `perf/t3a-2-odev-sayilari` (20270206), `perf/t3a-3-ogretmen-adlari` (20270207),
> `perf/t3a-4-cevrim-ici-dersler` (20270208, öğretmensiz satırda NULL bayrak düzeltildi). P3'ün ilk
> parçası öne alındı: `perf/t3a-5-deneme-ortalamalari` (20270209, `exam_averages` tetikleyiciyle
> tutulan toplamlardan). Yeni: `perf/t3a-6-olcum-yazimi` (20270210, yanıt süresi paketinde
> kilitlenme; DECISION_LOG A3d düzeltmesi aynı dalda).
>
> **Testte olmayan gerçek davranışlar** (`ops/yuk/sonuc-2026-12-15.md` akşam düzeltmesi): yanıt
> süresi paketi; paylaşılan IP'de giriş sınırı (canlı panel: giriş 30 / 5 dk / IP, yenileme 150);
> toplu jeton yenileme. Üç ek senaryo (`derse`, `ortakip`, `yenileme`) sunucu sırasında.
>
> **Sunucu sırası** (`/opt/orbit-yuk/sira4.sh`, günlük `sonuclar/sira4.log`): T3a-2 → T3a-2+3+4 →
> T3a-5 (eşdeğerlik 181 hesap + giriş paneli önce/sonra + tam merdiven) → ek senaryolar
> (`sonuclar/L/ek-ozet.txt`) → sekme taraması (bütün düzeltmeler açık) → yığın kapanır.
>
> **Karar verildi (2026-12-15 akşam): giriş sınırı 300 / 5 dk / IP.** PR #705 (yerel ayar + PLATFORM_SETTINGS), panel insan işi #704. Kendi sunucuda: vekil gerçek IP'yi `X-Forwarded-For` ile geçirir; GoTrue'da şifreli girişin hangi sınıra (`RATE_LIMIT_TOKEN_REFRESH` mı) takıldığı kurulumda doğrulanacak (testte 700 tek IP → ~69 kabul). Eski not: giriş sınırı ne olacak? Canlıda panel ayarı
> (insan işi) ve kendi sunucumuzda GoTrue ayarı; seçenekler: sınırı yükseltmek (kaba deneme
> koruması zayıflar; yanlış girişte 0,8 sn bekleme ve Turnstile var mı kontrol edilecek), kurum
> ağını tanımak, ya da girişleri istemcide yaymak. Karar verilince `insan-isi` issue açılır.
>
> **Ayrıca:** `retention_rules.test.sql` 4. adım `faq_questions` boşken kırılıyor (testin kendi
> satırını koyması gerekir; küçük ayrı PR).

> Dayanak: `ops/yuk/sonuc-2026-12-15.md` (dal `test/t3-deney`) ve araştırma raporu
> `.ai/tasks/arastirma/reports/Profesyonel SaaS altyapı kurulumları.md`. T3a-1 (#703) ve T2a (#702)
> birleşti.
>
> **Sonradan düzeltme (2026-12-15):** aşağıdaki "Neden API katmanı değil" bölümü I turuna dayanıyordu.
> Gece ölçümü katmanın **tek başına** kazandırmadığını doğruladı (d2 ≈ B), ama ön yüz düzeltmesinin
> üstüne konunca 6 çekirdekte 200 → 300 kişi kazandırdı (d1 → C). Karar ertelendi: K1 kapısında
> ölçüme göre verilecek.

Dört kol. Kol 1 sıralı; Kol 2 ve 3 ona paralel yürür; Kol 4 en son.

### Kol 1 — Ürün verimliliği (PR'lar, sırayla)

| Adım   | İş                                                                                                                                                                                                                                                                                                                                                                                                                                     | Kanıt                                                                                                 | Kabul                                                                                                                             |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **P1** | B'yi göçe çevir. PR başına bir fonksiyon: (a) `current_user_teaching_class_ids` + `homework_completion_counts`, (b) `class_staff_names`, (c) `online_lessons`                                                                                                                                                                                                                                                                          | B: L'de 200 kişide ekran p95 5,4 → 1,9 sn; 2 × 181 hesapta fark 0                                     | pgTAP eşdeğerlik (eski gövde test içinde referans, T3a-1 kalıbı) + güvenlik taraması + `once-sonra.sh` merdiveni PR açıklamasında |
| **P2** | ~~Ön yüzde tekrar istekleri kes~~ **Sonradan düzeltme (2026-12-15):** envanter (`.ai/tasks/T3c-0-ekran-listesi.md`) gösterdi ki uygulama zaten 60 sn önbellek tutuyor; d1'in "istemci" ayarı bugünkü uygulamanın taklidi. Yeni P2: (a) k6 varsayılanı uygulamanın önbelleğini taklit eder (sorgu başına staleTime, yayın sonrası yeniden çekme); (b) giriş paketini küçült (öğrenci 29, veli 33 istek); (c) küçük tekrarlar (17 istek) | Kurum sahibinin en kötü senaryosu: herkes aynı anda girer, "Derse katıl", Ödevler; ya da sınav sonucu | Yeni tabanla A/B ölçümü; giriş fırtınası ve iki yeni senaryo ölçütleri geçer                                                      |
| **P3** | Kalan pahalı fonksiyonlar, ölçülen maliyete göre: `exam_averages` (özet tablo), `student_lessons_today`, `student_overview_counts`, `student_topic_success`, `today_lessons`; ardından satır başı yetki kalıbı taşıyan ~46 fonksiyonun taraması                                                                                                                                                                                        | T2 pahalı sorgu listesi, B'nin kalıbı                                                                 | P1 ile aynı üç kapı                                                                                                               |
| **P4** | PostgREST havuzu 40 → 60–80. Önce bağlantı bütçesi (max_connections 200: PostgREST + auth + realtime + storage + supavisor) ve bekleme olayı ölçümü (Kol 2)                                                                                                                                                                                                                                                                            | d5b/d6b: 300 kişide 4,8 / 1,0 / 0,46 sn                                                               | Toplam bağlantı < %80 sınır; iki koşuda aynı yön                                                                                  |

**K1 kapısı (P1–P4 sonrası):** tam merdiven L ve M, **katmansız**, ikişer koşu.

- L'de 300+ geçer ve büyüme eğrisi 8 çekirdekte 700'e ulaşıyorsa → katman yok, T3c-2 yalnız gereken ekranlara.
- Ulaşmıyorsa → **P5:** en çok açılan üç ekranda "ekran başına tek RPC" ile "katman" yan yana. Katman
  seçilirse önce açıkları kapanır (yük altında yetki sorusunun zaman aşımı, yalnız okunan kayıtların
  tazelenmesi, NOTIFY yalnız az yazılan tablolarda), sonra ayrı tasarımla canlıya hazırlanır.

### Kol 2 — Ölçüm takımı (test dalı, paralel)

1. **700'ü ölçebilmek:** k6 iki sürece bölünür ya da gövdeler tutulmaz (T3d-1).
2. **Tekrar:** kararı belirleyen koşular (C, d1, d6b) ikişer kez.
3. **Bekleme olayları:** merdiven sırasında `pg_stat_activity.wait_event` örneklemesi (havuz neden büyüdükçe iyileşiyor?).
4. **Çekirdek mi bellek mi:** 4 çekirdek / 12 GB turu (M ile L arasındaki 3 kat).
5. **NOTIFY etkisi:** tetikleyicili/tetikleyicisiz yazma p95 yan yana.
6. **Fırtına senaryoları:** sabah yoklama saati (40 öğretmen yazar, 700 ekran açık, yayın yeniden çektirir), deneme sonucu açıklanması, giriş fırtınası yeniden.
7. **Gerçekçilik:** `tc netem` ile +30 ms ağ gecikmesi; 16 KB'ı aşan cevap başlığının kaynağı.

### Kol 3 — İşletim (kendi sunucu, gerçek kurum verisinden önce)

Araştırmanın "asıl eksik" dediği yer. Ortak sunucuda yalnız ölçüm/rapor; ayar ilk müşteri sunucusunda (M3).

1. Sürekli WAL arşivi (pgBackRest ya da WAL-G) ile belirli bir ana dönüş; depo **başka sağlayıcıda**; süresi ölçülen geri yükleme tatbikatı.
2. Sunucu dışında izleme + bağımsız dış erişilebilirlik denetimi; sunucuda yalnız toplayıcılar.
3. Docker/UFW: iç portlar `127.0.0.1`'e, `DOCKER-USER` kuralı (IPv6 dahil), dışarıdan port taraması.
4. Kap başına bellek/işlemci tavanı; Studio kapalı; Supavisor gerekmiyorsa kapalı (bellek ölçülür).
5. Kurulum tarifi: dosya sınırı, realtime kullanıcı sınırı, `jit=off`, `random_page_cost=1.1`, havuz (P4).
6. Kurulumun betikle ikinci bir sağlayıcıda yeniden kurulabildiğinin yılda bir denenmesi.
   Panel, hesap ve sır gerektirenler `insan-isi` issue'su olur.

### Kol 4 — Son kapı (değişmedi: T3d-2)

2/4/6/8 çekirdek büyüme eğrisi, `ops/yuk/boyut-hesabi.md`, 700 kişi bütün senaryolarda. Geçtiği en
küçük donanım ilk müşterinin sunucu önerisi. **Sunucu satın alma kararı K1'den sonra**; bugünkü
tahmin 8 çekirdek adanmış + 16 GB'ın dar, 32 GB'ın rahat olduğu yönünde.

## Amaç

1. **700 eşzamanlı kişi**, T2'nin bütün senaryolarında aşağıdaki ölçütleri geçer.
2. Bunu sağlayan **en küçük donanım** ilk müşterinin sunucu önerisi olur.
3. Büyüme yöntemi öğrenilir: "çekirdek başına kaç eşzamanlı kişi" katsayısı ve veritabanı/API oranı belgelenir. Daha büyük bir müşteri geldiğinde boyut bu tablodan hesaplanır.

## Başarı ölçütleri (T2 ile aynı, 700 eşzamanlı kişide)

| Ölçüt                    | Eşik                         |
| ------------------------ | ---------------------------- |
| Okuma isteği p95         | < 800 ms                     |
| Yazma isteği p95         | < 1,5 s                      |
| Hata oranı               | < %0,5                       |
| Giriş fırtınası          | 700 giriş 60 s'de, p95 < 3 s |
| Canlı bildirim gecikmesi | p95 < 3 s                    |

## Neden API katmanı değil

I turunda (veritabanı 3 çekirdek + API 3 çekirdek) işlemcinin **%85'ini veritabanı** kullandı; PostgREST 0,19 çekirdekte kaldı. Araya bir katman eklemek yükü veritabanından almaz, yalnız bir sıçrama ekler. Darboğaz sorgu verimliliği ve sayfa başına istek sayısıdır. Önbellek/özet tablolar bu tasarımın içindedir (T3a yedek yolu, T3c).

## Kapsam dışı

- Canlıya ve demoya yük basılmaz. Ölçümler ortak sunucudaki test kurulumunda (`/opt/orbit-yuk`) yapılır; kurum verisi yoktur.
- Okuma kopyası (read replica), bağlantı havuzu değişimi, ayrı önbellek sunucusu (Redis): ölçüm gerekli gösterirse ayrı karar olarak açılır, şimdi yapılmaz.
- Yeni özellik yok. Davranış değişmez; değişen yalnız hız ve istek sayısıdır (T3b'deki tek bildirim istisnası aşağıda yazılı).

## Parçalar ve sıra

| Parça | Ne                                     | Sıra                            |
| ----- | -------------------------------------- | ------------------------------- |
| T3a   | Sorgu verimliliği (yetki + pahalı RPC) | İlk                             |
| T3b   | Büyük kurumda kırılan işlevler         | T3a'ya paralel (dosyalar ayrı)  |
| T3d-1 | Ölçüm eklemeleri (fırtına senaryosu)   | T3a/T3b'den sonra, T3c'den önce |
| T3c   | İstek sayısını azaltma                 | T3d-1'den sonra                 |
| T3d-2 | Büyüme eğrisi ve son kapı              | En son                          |

Her PR tek konu taşır. Ajan PR açar, birleştirmez.

---

## T3a — Sorgu verimliliği

**Sorun:** RLS politikalarının çağırdığı `current_user_visible_class_ids()` her sınıf için ayrı ayrı `current_user_teaches_class`, `current_user_attends_class`, `current_user_guards_class` çağırıyor; velilik dalı her kayıt için `current_user_guards_student` çağırıyor. Sorgu başına ~1000 alt çağrı, ~50 ms, 6583 tampon. Küme hâlinde (set-based) yeniden yazım (`ops/yuk/gece/deney-gorulen-siniflar.sql`) 61–80 hesapta eşdeğer çıktı ve kapasiteyi ~2 katına çıkardı (L: 200 kişide p95 8,5 s → 1,5 s).

**Yöntem:** fonksiyon fonksiyon düzeltme, **PR başına bir fonksiyon**. Sıra ölçülen maliyete göre:

1. **T3a-1** `current_user_visible_class_ids` — hazır deney göçe dönüşür.
2. **T3a-2** `homework_completion_counts` (549 ms)
3. **T3a-3** `online_lessons` (495 ms)
4. **T3a-4** `class_staff_names` (104 ms × 10 bin çağrı)
5. **T3a-5** `exam_averages` (çağrı başına ~150 bin satır toplar; boş sistemde 1,3 s)
6. **T3a-6** `student_lessons_today`, `student_overview_counts`

Her PR'dan sonra merdiven yeniden koşulur; sıradaki pahalı sorgu değişirse liste ölçüme göre yeniden sıralanır.

**Her PR'ın üç kapısı:**

1. **Eşdeğerlik testi (CI):** eski fonksiyon göçte `zz_eski_<ad>` olarak değil, **test içinde referans** olarak tutulur (test kurar, karşılaştırır, siler). Örnek verinin bütün hesapları için yeni ve eski çıktı birebir aynı olmalı. Tek fark PR'ı durdurur.
2. **Mevcut güvenlik testleri:** pgTAP takımı ve güvenlik taraması (`scripts/yuk/guvenlik/tarama.mjs`) geçer.
3. **Önce/sonra ölçümü:** sunucudaki test kurulumunda aynı merdiven (`ORBIT_YUK_AD` ile adlandırılmış), sonuç PR açıklamasına yazılır.

**Yedek yol:** fonksiyon düzeltmeleri hedefi tutturamazsa önceden hesaplanmış erişim tablosu (kullanıcı → görebildiği sınıflar, tetikleyiciyle güncel tutulan) ayrı bir karar olarak açılır. Şimdi yapılmaz.

**Güvenlik notu:** yetki fonksiyonu değiştiği için hata yönü önemlidir: yeni fonksiyon **daha az** gösterirse kullanıcı veri göremez (görünür hata), **daha çok** gösterirse sızıntı olur (görünmez hata). Eşdeğerlik testi iki yönü de denetler; ayrıca kiracılar arası denemeler (güvenlik taraması) her PR'da koşar.

---

## T3b — Büyük kurumda kırılan işlevler

Her biri ayrı PR, hata düzeltmesi sınıfında.

### T3b-1 Uzun adres (39 KB URL)

`.in()` ile binlerce kimliği adrese yazan yerler büyük kurumda kırılıyor. Bilinen yerler:

- `client/src/organization/memberService.ts:171-190` (profiller, şubeler, öğrenci ve veli kimlikleri)
- `client/src/education/paymentService.ts:680`
- `client/src/audit/auditService.ts:380`
- `client/src/platform/platformService.ts:299`
- `client/src/education/mistakeNotebookService.ts:339-348`

Çözüm sırası:

1. **Tercih:** tek sunucu isteği (birleştirme RPC'si ya da PostgREST gömülü seçim), kimlik listesi adrese hiç girmez.
2. Olmuyorsa ortak bir yardımcıyla 150'lik parçalar.

**Koruma:** depo genelinde tarayan bir test, servis katmanında parçalama yardımcısından geçmeyen yeni bir `.in(` kullanımını yakalar (izinli liste dosyada tutulur). Kabul: 1000 üyeli kurumda üye ekranı ve ödeme ekranı açılır.

### T3b-2 Excel içe aktarma

`import_students` 1000 velili kurumda 8 s zaman aşımına düşüyor. Sebepler: veli eşleştirmesindeki `phone_key` araması dizinsiz; kilit denetimi satır başına. Çözüm: `phone_key` dizini, kilit denetiminin içe aktarma başına bir kez yapılması. **Kabul:** 500 satır, 1000 velili kurumda < 3 s; mevcut içe aktarma testleri geçer.

### T3b-3 Deneme sonucu yazımı

`record_exam_section_results` ve `record_exam_answer_sheets` büyük yazımda zaman aşımına düşüyor; bildirim ve toplam net hesabı tetikleyicileri bölüm satırı başına çalışıyor. Çözüm: tetikleyiciler **yazım başına bir kez** (statement-level, geçiş tablosuyla). **Kabul:** 1000 öğrencilik deneme < 3 s.

**Bilinen davranış değişikliği (onaylı):** öğrenci bir deneme için dört ayrı bildirim yerine **tek bildirim** alır.

### T3b-4 Küçük bulgular (tek PR)

- `schedule_template_slots.organization_id` için dizin.
- `answer_question` ve `save_schedule_template` bulunamayan kayıtta 500 (P0002) yerine anlamlı hata döner.
- `create-members-bulk` öğrenci/öğretmene 200 + "not_found" yerine 403 döner.

---

## T3c — İstek sayısını azaltma

### T3c-1 Yayın fırtınası (önce ölç, sonra düzelt)

**Sorun:** kurum kanalına giden her "değişiklik" yayını, bağlı her istemcide ilgili ve açık sorguları geçersiz kılıp yeniden çektiriyor (`client/src/realtime/useOrganizationChannel.ts`, 300 ms biriktirme; eşleme `client/src/realtime/realtimeMapping.ts`). Yoklama saatinde 40 öğretmen kayıt yazarken açık ekranı olan herkes yeniden çeker. Gece testi bunu ölçmedi; gerçek yük ölçülenden fazla olabilir.

**Önce ölçüm (T3d-1).** Sonra düzeltme:

1. **Kapsam daraltma:** sınıfa bağlı değişiklik yalnız o sınıfı görenlerin kanalına gider, bütün kuruma değil. Kanal yetkisi mevcut görünürlük fonksiyonuyla denetlenir (fail-closed).
2. **Dağıtma:** istemci yeniden çekmeyi 0–3 s arası rastgele geciktirir; 700 kişi aynı anda çekmez.
3. Yalnız ekranda **etkin** sorgular yeniden çekilir (devre dışı olanlar yalnız bayat işaretlenir; TanStack `refetchType: "active"`).

**Kabul:** fırtına senaryosunda ek istek sayısı en az yarıya iner; canlı bildirim gecikmesi p95 < 3 s kalır.

### T3c-2 Ekran başına toplu istek

En çok açılan ekranlar (öğrenci ana sayfası, veli ana sayfası, öğretmenin günü) bugün 10–25 istekle açılıyor (`supabase/perf/yuk/katalog.json`). Hedef: 1–3 istek, her ekran için tek toplu RPC. Toplu RPC aynı yetki fonksiyonlarını kullanır; yeni yetki mantığı yazılmaz. Her ekran ayrı PR.

### T3c-3 Önbellek süreleri

Genel `staleTime` 60 s (`client/src/main.tsx:52`). Nadiren değişen veriler (sınıf listesi, ders programı, şubeler, branşlar) için süre uzatılır; değişince yayın zaten tazeler. Sık değişen veriler (yoklama, mesaj, bildirim) olduğu gibi kalır.

---

## T3d — Kalıcı ölçüm düzeni ve büyüme eğrisi

### T3d-0 Koruma testleri (CI, her PR)

- Yetki fonksiyonlarının eşdeğerlik testleri (T3a ile birlikte gelir).
- Büyük örnek kurumda kritik sorguların süre ve alt çağrı sınırı (eşikler T3a sonrasında ölçülen değerin 2 katı; titreşimden kaçınmak için süre değil öncelikle tampon/çağrı sayısı).
- Sınırsız `.in()` yasağı (T3b-1 ile birlikte gelir).

### T3d-1 Yük takımına eklemeler

- k6 kullanıcıları canlı yayın gelince uygulamanın yaptığı gibi yeniden çeker (eşleme `realtimeMapping.ts`'den üretilir, elle kopyalanmaz).
- **"Sabah yoklama saati"** senaryosu: 40 öğretmen yoklama yazar, 700 ekran açık ve kanala bağlı.
- k6 bellek sınırı (700 kişide 5 GB'ı aştı) için yük üreteci iki sürece bölünür ya da istek gövdeleri tutulmaz; M turunda 700 kişinin ölçülebilmesi şart.

### T3d-2 Büyüme eğrisi ve son kapı

- T3a–T3c bitince tam takım 2, 4, 6 ve 8 çekirdekte (ve iki sunuculu J düzeninde) koşulur.
- Çıktı: "çekirdek başına eşzamanlı kişi" katsayısı, veritabanı/API çekirdek oranı, bellek ihtiyacı. Belge: `ops/yuk/boyut-hesabi.md`.
- **Son kapı:** 700 kişi bütün senaryolarda ölçütleri geçene kadar T3 kapanmaz. Geçtiği en küçük donanım ilk müşterinin sunucu önerisidir.

---

## Altı boyut

- **Teknik/veri modeli:** şema değişikliği yalnız dizin ve tetikleyici düzeyinde; tablo yapısı değişmez.
- **Maliyet:** sıfır ek hizmet. Donanım kararı ölçümden sonra (bütçe C).
- **Hata ve geri dönüş:** her göç tek fonksiyonu değiştirir, geri alınması önceki tanımı yeniden kurmaktır. Eşdeğerlik testi geçmeyen göç birleşmez.
- **KVKK/gizlilik:** ölçüm verisi sahtedir; yetki değişiklikleri sızıntı yönünde ayrıca denetlenir (T3a güvenlik notu).
- **Pik yük:** tasarımın konusu; fırtına senaryosu ilk kez ölçülür.
- **Güvenlik:** kanal daraltma (T3c-1) fail-closed; toplu RPC'ler mevcut yetki fonksiyonlarını kullanır.

## Belgeler (iş sonunda, toplu)

- `DECISION_LOG.md`: "T3: önce sorgu, sonra donanım" kararı ve API katmanı gerekçesi.
- `ROADMAP.md`: T2 ✅ (T2a PR'ı birleşince), T3 satırı.
- `ops/yuk/boyut-hesabi.md` (T3d-2).
- `ALTYAPI.md`: canlı bildirim darboğazı sorusunun cevabı (T2: 700 kişide sorun değil, sınır 200'den yükseltilmeli; kendi kurulumda `max_concurrent_users` ayarı).

## Açık konular (kullanıcıya sorulacak, iş başlamadan değil)

- T2a PR'ının açılması (dal `test/t2a-yuk-takimi` hazır).
- Test Supabase kurulumunun ortak sunucuda kalması (~3 GB RAM). Tasarım ölçüm için kalmasını varsayar.

### 2026-12-16 gündüz — büyük veri (B kısmı) kurulumunda çıkanlar

- Sıra 6 B kısmı 05:10'da durdu; sıra 7 olarak dört kez yeniden kuruldu. Sebepler ve düzeltmeler (test/t3-deney):
  1. Tohum `create-member` sınırına (yönetici başına saatte 60) takıldı → `edge()` 429'da dakikada bir, en çok 70 dk yeniden dener (d29d652).
  2. Kurulum, depolama servisi `storage.buckets`'ı kurmadan göçlere başladı (yarış) → `kur.sh` şemayı bekler (ba36c26).
  3. Bir saatlik beklemede yönetici oturumu (JWT 1 sa) düştü, 403 → sıra 7 tohum boyunca `JWT_EXPIRY=21600`, sonra 3600.
  4. Öğrenci listesi tek GET, PostgREST max-rows 1000 → 500 öğrencinin kimliği boş, toplu hesap 400 → sayfalı okuma (46403af).
  5. **U9 (ürün bulgusu, önemli):** büyük kurumda (3.091 üyelik) yeni sınıf sınavı eklemek ~10 sn → 8 sn sınırında 500. Sebep `internal_notify_new_exam`: her üyelik için `internal_membership_class_ids` / `internal_family_class_ids` çağrısı (satır başına yetki — B kalıbı). 1.000 öğrencide sınırın hemen altındaydı. Aynı kalıp: `internal_notify_feed_post`, `internal_can_message`, `list_message_contacts`, `internal_can_edit_class_resources`. Tohum boyunca `statement_timeout` geçici 60 sn (sonra 8 sn). Düzeltme: T3b-3 (küme hâlinde alıcı hesabı + eşdeğerlik testi).
- Kurulum notu (ürün): bu sınırlarla tek yönetici saatte 60 öğretmen, ~1.000 öğrenci hesabı (onar, saatte 100 çağrı) açabiliyor; 1.500 öğrencili kurumun ilk kurulumu bir saati aşar ve oturum yenilemesi gerekir.
- Ön yüzde 1.000 satırı aşan liste okumaları taranacak (öğrenci/veli listesi büyük kurumda sessizce kesilebilir).
- `gece-pc.sh` bekleyicisi `pgrep -f` ile kendi komut satırını buluyordu (sonsuz bekleme) → `[b]ash` kalıbı.

### 2026-12-16 akşam — U9 düzeltmesi hazır (T3b-3)

- Dal `perf/t3b-3-bildirim-alicilari` (d338fb3), göç 20270213000000, test `notification_recipients_equivalence.test.sql` plan(6).
- Yeni sınav + duyuru bildirimi alıcıyı sınıftan bir kez toplar (`internal_class_audience`); alıcı hesabı ayrı fonksiyonlar (`internal_new_exam_recipients`, `internal_feed_post_recipients`).
- Büyük veride (3.091 aktif üye, geri alınan işlemde, tohum koşarken): 6 hedef yeni 116 ms / eski 70,9 sn (~12 sn/hedef). Eşitlik: 6/6 sınav hedefi, 5/5 duyuru hedefi fark 0, 6.392 alıcı.
- Mutasyon: 8 mutanttan 7 yakalandı; m8 (öğretmen kanal kontrolü) eşdeğer — aile yolu yalnız öğrenci/veli rolü döndürür.
- İlgili 29 mevcut pgTAP dosyası yerelde yeşil; dağıtım testleri 363/363.
- Dokunulmayanlar: `internal_can_message` (soru formu, öğretmen başına), `internal_can_edit_class_resources` (tek kişi) — ucuz; `list_message_contacts` kapalı.
- PR sırası: 20270211 → 20270212 → 20270213 (göç sırası monoton olmalı).
- **Dikkat (kirlenme):** U9 ölçümü sunucuda ~17:36–17:40 koştu; sıra 7'nin b-merdiven ölçümü 17:34:48'de başlamıştı. Merdivenin ilk basamağı (25 kişi, 4 dk) bir çekirdeği dolduran bu sorguyla çakıştı → o basamağın sonucu güvenilmez sayılır; 50 ve üstü temiz.

### 2026-12-16 akşam — sıra 7 sonuçları ve test 4 aksaması

- **Sıra 7 b-merdiven (büyük veri: 1.620 öğrenci, 3.091 üye, 994 MB, T3b-1/2 uygulanmış) vs t3b-merdiven-2 (1.000 öğrencili veri):**
  | Kişi                                                                                                                                                           | büyük okuma p95 / ekran p95 / hata | normal okuma p95 / ekran p95 / hata |
  | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------- |
  | 25                                                                                                                                                             | 67 / 93 ms / %0 (kirli basamak)    | 58 / 81 / %0                        |
  | 50                                                                                                                                                             | 70 / 98 / %0                       | 60 / 81 / %0                        |
  | 100                                                                                                                                                            | 184 / 263 / %0,26                  | 176 / 256 / %0,07                   |
  | 200                                                                                                                                                            | 2.038 / 3.374 / %0,39              | 1.563 / 2.470 / %0,30               |
  | 300                                                                                                                                                            | 6.636 / 10.007 / %1,43             | 5.173 / 7.828 / %0,56               |
  | Dirsek ikisinde de aynı (100 geçer, 200 kalır); büyük veri doygunlukta ~%30 daha yavaş, hata 300'de 2,5 kat. Darboğaz veri büyüklüğü değil işlemci (ort. %90). |
- En pahalı sorgu toplamda `student_topic_success` (4.205 çağrı × 371 ms yük altında). Boşta: öğrenci 30 ms, öğretmen 26–49 ms, yönetici 11 ms, RLS'siz 2,5 ms → maliyetin ~%90'ı RLS (invoker fonksiyon). Tohumda konu haritası YOK (0) → gerçek kullanımda daha ağır. T3b-4 adayı (B kalıbı / definer + tek görünürlük kontrolü) — güvenlik hassas, ayrı tasarım.
- **b-sonuc (700, sunucudan):** k6 sunucuda 5,2 GB'a şişip OOM ile öldü (çıkış 137). Ürün değil araç sorunu; 700/2000 bilgisayardan (test 4) ölçülecek.
- **Test 4 aksaması:** `pc-kos.sh` ilk SSH adımında 18:09–20:24 takıldı — `olc.sh basla` arka plana döngü bırakıyor, çıktısı yönlenmediği için SSH oturumu kapanmadı. Sunucu 2 saat boşa kayıt tuttu, yük basılmadı. Düzeltme: çıktı dosyaya + `timeout 120`. 20:24'te yeniden başladı, k6 bilgisayarda koşuyor. Eski kopyadan kalan bir gece-pc süreci (PID 32328) de bulundu ve durduruldu.

### 2026-12-16 akşam — U10: büyük kurumda listeler 1.000 satırda kesiliyor / bozuluyor (ön yüz)

Sunucudaki büyük kurumda (yönetici gözüyle) ölçülen satır sayıları, PostgREST tavanı 1.000:

- **Kesin bozuk (kodda sayfalama yok):**
  - Üyeler sayfası `loadOrganizationMembers` (`memberService.ts:133`): 3.091 üyelik → 1.000'de kesilir. Ayrıca `profiles.in("id", userIds)` ~3.000 kimlikle ~110 KB adres üretir → başlık sınırı (U6) → büyük ihtimalle sayfa tamamen hata verir.
  - Sınav sonucu girişi `examService.ts:775` `exam_results` sınav başına 1.381 → 1.000. Eksik sonuçlar boş görünür (üzerine yazma riski incelenecek).
  - `examNetService.ts:266` `exam_section_results` sınav başına 5.524 → 1.000.
  - `answerSheetService.ts:80` `exam_answer_sheets` sınav başına 5.460 → 1.000.
  - RPC'ler: `organization_account_overview` 1.590, `member_email_status` 3.091, `tracking_student_metrics` 1.500, `student_payment_summaries` / `student_attendance_counts` / `student_latest_exam_scores` / `student_homework_ratios` 1.500 (tek çağrıda bütün öğrenci kimlikleri).
- Sorunsuz: öğrenci, veli, ödev, ödeme planı, program listeleri (`readAllPages`); taksitler plan başına; yoklama oturum başına 25; `report_attention_students` 760 (yine de tavana yakın).
- Düzeltme planı (F1): tablolar `readAllPages` + tekil sıra; kimlik dizili RPC'ler 500'lük parçalarla; kurum çapı RPC'ler `.range()` + tekil `order`; `.in()` uzun listeleri parçalı. Her biri için birim testi (R2-B kalıbı, `postgrestLimits`).
- **F1 PR #713** (dal `fix/f1-buyuk-kurum-listeleri`, 42b6689): yukarıdaki listelerin hepsi sayfalı/parçalı. Takip ekranı doğru ama ~5,7 sn (fonksiyon sayfa başına baştan çalışıyor) → **F1b**: sunucuda sayfalama. Ön yüz 1.762 test yeşil.
- Düzeltme (aynı gün): "kimlik dizili RPC'ler ekranda en fazla 100 öğrenciyle çağrılır" yorumu (homeworkService) ESKİ — öğrenci listesi 5.000'e kadar okuyup bütün kimlikleri tek çağrıda veriyordu; doğrulandı.

### 2026-12-16 gece — test 4 (bilgisayardan yük) geçersiz: SSH tüneli darboğaz

- pc-kalibrasyon (20:33–20:53, 25→300): hata %5. Hatalar 100 kişide başlıyor (dk'da ~170–370), 200–300'de dk'da ~1.100. Türü: %96 `EOF`, kalanı `dial` hatası; ssh istemcisi 25.049 kez "channel open failed: connect failed". Aynı basamaklar sunucudan basılınca (b-merdiven) hata 100'de %0,26, 300'de %1,43 → hatalar ürünün değil yolun.
- pc-2000 (300→2000): 19.412 Post + 846 Get hatası, k6 21:08'de kapandı (çıkış 137, bilgisayarda bellek). Özet çıkmadı.
- 21:15'te test 4 durduruldu (pc-sonuc-2000 ve I turu koşmadı); sunucu ölçüm süreçleri temizlendi, yığın durduruldu.
- Sebep (kesinleşmedi): binlerce bağlantı tek SSH bağlantısının içinden kanal olarak geçiyor + Docker Desktop'ın host.docker.internal vekili. İkisi de yüksek eşzamanlılıkta gerçek kullanıcı yolunu temsil etmiyor.
- Envoy günlüğünde ayrıca üyeler sayfasının çok uzun `in.(...)` adresleri görüldü — U10'u (PR #713) doğruluyor.
- Seçenekler (karar kullanıcıda): (a) k6'yı sunucuda hafifletip koşmak (yanıt gövdesi atılır, CSV yerine özet; işlemciyi paylaşır, bunu ölçüp düşeriz), (b) aynı veri merkezinde saatlik kiralık ikinci küçük sunucu (yük üreticisi; ücret + hesap insan işi), (c) bilgisayardan doğrudan bağlantı için güvenlik duvarında yalnız bu IP'ye geçici kapı (kural: dışa açık port açılmaz → onay gerekir).
- **Karar (kullanıcı, 2026-12-16 21:1x):** "Sunucuda hafif k6". k6 sunucuda ayrı çekirdeklerde (6,7; ORBIT L 0–5), `systemTags` url/name'siz, sekme isteklerinde `responseType: "none"` (2c21569), bellek sınırı 9 GB (aead150; 2.000 VU hazırlığı ~4,8 GB — koşan kapsayıcı `docker update` ile 9 GB'a çekildi, sunucudaki kos.sh kopyası elle aynı değere getirildi: sonraki `git merge` öncesi `git checkout -- ops/yuk/kos.sh`).
- **Sıra 8** (`/opt/orbit-yuk/sira8.sh`, kayıt `sonuclar/sira8.log`, 21:15 başladı): T3b-3 uygulandı; L: c-2000 merdiven 300→2000, c-sonuc-700, c-sonuc-2000; I: c-2000; sonda tur L + yığın durur, `SIRA8-BITTI`. k6'nın işlemci doygunluğu `kapsayici.csv`'den kontrol edilecek (2 çekirdek; doyarsa sonuç üretici sınırlı sayılır).
- **Sıra 8 ara sonuçlar (21:50):**
  - c-2000 merdiven (L, büyük veri, sunucudan): k6 9 GB'ta da OOM (21:36, 1.000 basamağında; ~9 MB/VU — kaynağı bulunmadı). Ham CSV'den basamaklar: 300 → okuma p95 7.253 ms, ekran 10.228, hata %1,79 (b-merdiven 300 ile tutarlı); 500 → 11.481 / 14.661 / %9,29; 1.000 (kısmi) → 13.233 / 19.048 / %16,31. Basamak hesabı: `/opt/orbit-yuk/basamak.py <csv.gz> <kişiler> <sn>`.
  - **c-sonuc-700 (sınav sonucu anı, büyük veri):** okuma p95 15,9 sn, hata %36,8, giriş p95 2,5 sn; DB işlemci ort. **%44** (doymuş değil). Hataların neredeyse tamamı **504 = PGRST003 "Timed out acquiring connection from connection pool"** (3.742/10.5k). Normal veride f-sonuc: p95 21,4 sn, hata %34,3 — aynı tablo. → Patlama anında darboğaz işlemci değil **PostgREST havuzu (40) + bağlantıyı uzun tutan sorgular**: `student_topic_success` ort. 573 ms (391 çağrı), `tracking_student_metrics` ort. 1,7 sn (102 çağrı). Adaylar: havuz/sıra ayarı (PGRST_DB_POOL, acquisition timeout), T3b-4 (konu başarısı), takip için F1b, ön yüzde giriş paketinin tekrarlarını azaltmak (P2).
  - **Sonradan düzeltme (2026-12-16 22:05):** yukarıdaki iki çıkarım yanlış. (1) "Darboğaz işlemci değil" — `kapsayici.csv` zaman serisi: patlama boyunca (~85 sn) `supabase-db` %400–600 (L turu 6 çekirdek = %600 tavan), yani **işlemci doymuş**; %44 boş geçen bekleme dakikalarını da kapsayan ortalama. PGRST003 (havuz sırası >10 sn) belirtidir: işlemci doyunca sorgular uzar, bağlantılar uzun tutulur. → Havuzu büyütmek çare değil (doymuş işlemciye daha çok iş sokar); çare istek başına işlemciyi azaltmak. (2) Havuz 30 (`ORBIT_YUK_REST_HAVUZ`), 40 değil. (3) 1,7 sn / 102 çağrı `report_attendance_weeks`'tir, takip değil.
  - **c-sonuc-700 süre payı (toplam 1.223 sn, ilk 10):** `student_topic_success` %18 (391 × 573 ms) · `report_attendance_weeks` %14 (102 × 1.712) · `attendance_records` okuması %13 (408 × 389) · `report_class_comparison` %10 (56 × 2.084) · `report_attention_students` %9 (31 × 3.590) · `student_progress_facts` %8 (381 × 259) · `report_homework_weeks` %8 (100 × 959) · `student_latest_exam_scores` %7 (19 × 4.433) · `homework_assignments` okuması %7 · `class_staff_names` %6. Doymuş işlemcide ölçüldü — her birinin boştaki maliyeti `scratchpad/profil.sql` ile sıra 8'den sonra ölçülecek (T3b-5 seçimi).
  - **T3b-4 hazır** (dal `perf/t3b-4-konu-basarisi`, c468164, göç 20270214000000): `student_topic_success` security definer, kurallar bir kez. Eşdeğerlik 4/4 (10 kullanıcı × 3 öğrenci aynı JSON), eski testler 8/8 + 5/5, mutasyon 6/8 (kalan ikisi eşdeğer: FK ders/bölümü aynı kuruma bağlar; birlikte kaldırılınca yakalanır), dağıtım vitest 363/363. Sunucuda önce/sonra ölçüm sıra 8'den sonra (tohumda dağılım 0 → ölçüm işleminde geçici dağılım kurulur).

### 2026-12-16 gece — kayıp bulgu taraması (kurum sahibinin isteği)

Oturum kaydı (14–16 Aralık) ve bu dosya baştan tarandı. Yeni bulunan / izi kaybolmuş kalemler:

**Bu taramada bulunup kapatılanlar**

- **Haftalık Rapor taksitleri (U10 kaçağı):** F1'de "plan başına, sorun değil" diye atlanmıştı; yanlış. `loadInstallmentsForPlans` 1.500 planı tek adrese yazıyordu (58.758 karakter, envoy günlüğü) ve ~9.000 taksit 1.000'de kesiliyordu → haftalık ödeme özeti sessizce eksik. PR #713'e eklendi (41a13d4): 150'lik parça + sayfalı okuma; gerileme testi eski kodda düşer; 224 dosya / 2.132 test.
- **T3b-5 `student_latest_exam_scores`:** boşta profil: öğretmen 5,9 sn (1.620 kimlik), yönetici 225 ms. Dal `perf/t3b-5-son-puanlar` (1d053fe, göç 20270215): eşdeğerlik 5/5, mutasyon 8/8, `report_aggregate_scope` 13 sayımı 11→10 gerekçeli. Sunucu ölçümü sürüyor.

**Boşta profil (sıcak önbellek, büyük kurum; `sonuclar/profil-2.txt`)**

- Konu başarısı (T3b-4): öğretmen 143 → 21 ms, öğrenci 62–78 → 5,6 ms, sonuç aynı (`t`). Yönetici 15 → 31 ms (yeni gövde yönetici dalında bütün kümeleri hesaplıyor; küçük, not).
- Yönetici: `report_attention_students` 961 ms, `tracking_student_metrics` 957 ms (F1b adayı), `report_attendance_weeks` 175–211 ms (soğuk önbellekte 1,9 sn), `report_class_comparison` 131 ms.
- Öğretmen: `report_class_comparison` 226 ms, `report_attention_students` 270 ms; süzgeçsiz `attendance_records` okuması 1,85 sn (hiçbir ekran süzgeçsiz okumuyor — katalogda yalnız öğrenci/veli `student_id=eq` ile, 12 ms).
- Yardımcı başına ölçüm başarısız: STABLE çağrı satıra bağlanmasına rağmen tek kez hesaplandı (0 ms). Gerekirse `EXPLAIN ANALYZE` InitPlan süreleriyle yapılacak.
- **Ders:** soğuk önbellek (yığın yeni başlamış) süreleri 2–10 kat şişiriyor; profil her zaman iki kez koşulur, ikincisi esas alınır.

**Raporlanmamış ölçümler (sunucuda duruyor, özetlenecek)**

- `L/f-giris`, `L/f-yazma` (700 kişilik giriş ve yazma fırtınaları, 16 Aralık 04:30–05:04) — hiç özetlenmedi.
- `L/ariza-merdiven` (test 7, 150 kişi): olay kaydı: rest 13 sn, realtime 8 sn, auth 7 sn, db 33 sn'de döndü; satır sayıları önce=sonra; amcheck bütün dizinler `t`. Kullanıcının gördüğü hata oranı (k6) özetlenecek.
- Sıra 8 I turu (`I/c-2000`, "veritabanı ayrı" taklidi) — özetlenecek, L ile karşılaştırılacak.

**Hâlâ açık (izi vardı ama ilerlemedi)**

- Özgün T3b planı (bu dosyanın "T3b — Büyük kurumda kırılan işlevler" bölümü; adlar sonradan başka işlere verildi, karışmasın):
  - Excel içe aktarma (`import_students`, 1.000 velide 8 sn; `phone_key` dizini + kilit denetimi bir kez) — yapılmadı, büyük veride yeniden ölçülmedi.
  - Deneme sonucu yazımı (`record_exam_section_results`/`record_exam_answer_sheets` tetikleyicileri satır başına) — yapılmadı. U9 (T3b-3) bildirim kısmını kapattı; toplam net tetikleyicisi ayrı.
  - Küçük bulgular: `schedule_template_slots.organization_id` dizini; `answer_question`/`save_schedule_template` P0002 → anlamlı hata; `create-members-bulk` 403 — yapılmadı.
- Sınav sonucu girişinde eksik sonucun kaydedince üzerine yazılması riski: F1 okumayı tamamladı (1.381 satır sayfalı); kaydetme yolu ayrıca doğrulanmadı.
- Kurulum notu: 1.500 öğrencili kurumun ilk kurulumu hesap açma sınırları yüzünden >1 saat (öğretmen saatte 60). Ürün kararı bekliyor (kurulumda geçici sınır / toplu öğretmen içe aktarma).
- U2 (4 çekirdek / 12 GB turu), U6 (16 KB başlık), U7 (kendi GoTrue şifreli giriş sınırı) — ölçülmedi.
- Testler: 5 (3–4 saat dayanıklılık), sabah yoklama fırtınası + yayın fırtınası (T3c-1/T3d-1: canlı yayın sonrası yeniden çekme ölçülmüyor), 8 (son test: her düğme, telefon boyutu).
- Koruma testleri (T3d-0): kritik sorgularda alt çağrı/tampon sınırı; sınırsız `.in()` yasağı (F1'de elle tarandı, kalıcı test yok).
- Güvenlik taraması (`scripts/yuk/guvenlik/tarama.mjs`) T3a/T3b yetki değişikliklerinden sonra yeniden koşulmadı.
- İşletim eksikleri (araştırma, 15 Aralık): WAL arşivi + başka sağlayıcıda kopya + süreli geri yükleme tatbikatı, dışarıdan izleme, güvenlik duvarı, kapsayıcı başına sınır, sunucuyu betikle sıfırdan kurma — `ROADMAP`/`ALTYAPI`'ya işlenmedi.
- k6 bellek: ~9 MB/sanal kullanıcı, sebep bulunmadı → 2.000 kişi hâlâ ölçülemiyor (iki süreç/segment ya da sunucu dışı yük makinesi).
- P2: (a) k6'nın uygulama önbelleğini taklidi, (b) öğrenci 29 / veli 33 istekli giriş paketi, (c) küçük tekrarlar; T3c-2 ekran başına toplu istek; T3c-3 önbellek süreleri.
- F1b: takip ve dikkat listesi (~1 sn yönetici) sunucuda sayfalama / tek çağrı.
- Ara katman (API) kararı: K1 kapısına bırakıldı; T3 bitince ölçümle verilecek.
- **Belgeler:** `ROADMAP.md` T3 satırı hâlâ "⬜ Optimizasyon taraması" ve §0 13 Aralık tarihli; T3 durumu, kararlar (hedef ~1.500/2.000, her kurum kendi sunucusu, "sunucuda hafif k6") ve sonuçlar `ROADMAP`/`DECISION_LOG`'a işlenmedi. Test dalında son sonuç belgesi `ops/yuk/sonuc-2026-12-15.md`; 16 Aralık sonuçları yalnız bu git dışı dosyada. → Belge PR'ı gerekli ("repoya düzenli not" isteği karşılanmıyor).
- İlk müşteri donanım önerisi (`ops/yuk/boyut-hesabi.md`) — T3 sonunda.

### 2026-12-16 gece — kurum sahibi kararı

- **Öğretmen toplu hesap açma sıraya eklendi** (kurulum günü sorunu, seçenek 3). `create-members-bulk` gibi: ad almaz, var olan öğretmen kaydına/üyeliğine hesap açar; çağrı başına en çok 10, sınır çağrı başına. Gerekirse ileride süreli kurulum izni (seçenek 2). Sıra: T3b PR'ları → belge PR'ı → raporlanmamış ölçümler → güvenlik taraması → Excel içe aktarma + deneme sonucu yazımı → **öğretmen toplu hesap** → kalan testler → son test.
- T3b-5 sunucu ölçümü (56 hesap, 1.500 kimlik, büyük veri): fark 0; öğretmen 5.833 → 225 ms, öğrenci 6.426 → 163 ms, veli 6.300 → 165 ms, yönetici 245 → 244 ms.
- T3b-1/2 sekme önce/sonra (50 kişi, L): yönetici Sınıflar 8.503 → 78 ms, Yoklama 8.649 → 73 ms (hata %88 → %7; kalan %7'nin tamamı `/auth/v1/token` 429 = test hesaplarının tekrar girişi, U7), öğretmen Yoklama 5.254 → 118 ms, öğrenci paneli 3.482 → 2.765, veli 3.927 → 3.485; T3b-2 öğretmen paneli 10.026 → 4.152 ms (hata %8,1 → %0,2).

## 2026-12-16 gece — T3b-6 ve T3b-7

- **T3b-6 (#720):** report_exam_averages öğretmen/öğrenci/veli 6,9–7,2 sn → **32–36 ms**; yönetici aynı. Eşdeğerlik 5/5, mutasyon 7/9 (m6+m8 birbirini örtüyor, ikisi birlikte düşürülünce yakalanıyor).
- **T3b-7 (#721):** import_students 500 satır / 1.500 veli: ön izleme 31 sn → 0,5 sn, kayıt 62 sn → 1,1 sn. Üç kök neden: satır başı veli taraması (753.740 phone_key), satır başı sınıf taraması, satır başı dört yazma ifadesi. Eşdeğerlik 5/5, mutasyon 9/9.
  - guardians.id authenticated'a yazılamaz → yeni veliler telefon anahtarıyla eşleniyor, eksikse dur.
  - Yan bulgu: "birden çok sınıf" hatası tekil dizin yüzünden oluşamaz.
- Sunucu: T3b-6/T3b-7 göçleri sunucuya kalıcı uygulanmadı (ölçümler geri alınan işlemde). Yığın açık.
- Sırada: deneme sonucu kaydetme (record_exam_section_results / answer_sheets, tek bildirim) → küçük bulgular → öğretmen toplu hesap.
- **T3b-8 (#722):** record_exam_section_results 1.000x4: 10,4–11,4 sn → 2,4–2,8 sn; satır tetikleyicileri (net, bildirim) ifade başına. Optik kâğıt 0,75 sn, dokunulmadı. Eşdeğerlik 6/6, mutasyon 8/10 (2 gözlemlenemez).

## 2026-12-17

- **T3b-9 (#723):** P0002 → PostgREST özel hatası (kod aynı, HTTP 404/409); sunucuda HTTP ile doğrulandı (answer_question, save_schedule_template 404). 3 dizin. create-members-bulk yetkisize 403. pgTAP 182/182.
- **Öğretmen toplu hesap** (kurum sahibi: bekleyen kayıt; açılmamışlar ekranda kalır, kendiliğinden temizlik yok):
  - #724 veritabanı: pending_teachers, stage_teacher_import, internal_create_membership_for_pending_teacher, kapı 100/saat. pgTAP 15/15. CI'da service_role'ün tabloya izni yok (yerelde var) — test buna dayanmayacak şekilde düzeltildi.
  - #725 işlev + ekran: create-teachers-bulk, PendingTeachersPanel, zincir testi. Yerel 390/360 kontrolü yapıldı (Playwright; Chrome eklentisi bu hesapta bağlı değildi). Ad sıralaması düzeltildi.
- Sırada: kalan testler (giriş paketi P2b/P2c, sabah yoklama fırtınası, dayanıklılık, F1b, k6 bellek, güvenlik taramasının yeniden koşulması) → tam merdiven → donanım önerisi → son test.
