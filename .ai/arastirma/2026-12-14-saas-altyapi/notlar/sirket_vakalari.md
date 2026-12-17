# Şirket vakaları: gerçek şirketler altyapılarını nasıl kurdu ve büyüttü (1–2 kişilik ekip için dersler)

Bağlam: ORBIT, tek bir kendi sunucusunda Postgres + PostgREST + RLS + Deno API katmanı; hedef ~700 eşzamanlı kullanıcı, çok kiracılı (kurum = kiracı). Araştırma tarihi: 2026-12-15. Her bulgunun yanında kaynağın tarihi yazılıdır.

## 1. GitLab: kullanıcı sayısına göre yayımlanmış referans mimariler (en doğrudan ilgili vaka)

### Takeaway

GitLab, 1.000 kullanıcıya (20 RPS) kadar her şeyi (uygulama, Postgres, Redis, arka plan işleri) **tek bir 8 vCPU / 16 GB sunucuda** çalıştırmayı resmî olarak öneriyor; 2.000 kullanıcıya kadar "tek başına (standalone) + yedek" yaklaşımı, yüksek erişilebilirlik (HA) ancak 3.000+ kullanıcıda öneriliyor. Ölçüt kullanıcı değil, **tepe RPS**: 1.000 kullanıcı başına 20 API RPS.

### Cited Findings

- Referans mimari tablosu (kullanıcı → API RPS / Web RPS / Git pull / Git push): 1.000 → 20/2/2/1; 2.000 → 40/4/4/1; 3.000 → 60/6/6/1; 5.000 → 100/10/10/2; 10.000 → 200/20/20/4; 25.000 → 500/50/50/10; 50.000 → 1000/100/100/20 — [GitLab Reference Architectures](https://docs.gitlab.com/administration/reference_architectures/) (güncel doküman, sayfa tarihi görünmüyor; erişim 2026-12-15)
- Test hedefleri 1.000 kullanıcı başına: API 20 RPS, Web 2 RPS, Git pull 2 RPS, Git push 0,4 RPS — [GitLab Reference Architectures](https://docs.gitlab.com/administration/reference_architectures/)
- "2.000 veya daha az kullanıcıya hizmet veren ortamlar için genellikle tek başına (standalone) yaklaşım önerilir"; "3.000 veya daha fazla kullanıcı için genellikle HA stratejisi öneriyoruz." 3.000 altındaki müşteriler için çoğu zaman **yedekleme stratejisi yeterli**; HA daha erken gerekirse 3K mimarisinin küçültülmüşü kullanılır — [GitLab Reference Architectures](https://docs.gitlab.com/administration/reference_architectures/)
- "Emin değilsen büyük başla, izle, sonra küçült." Ölçeklendirme izlemeye dayanır; bileşenler tek tek büyütülür, bağımlı bileşenlerin doygunluğu önce kontrol edilir; gerçek RPS'in Prometheus / yük dengeleyici istatistikleriyle ölçülmesi önerilir. "Ne kadar performanslı veya dayanıklı olmasını istersen, o kadar karmaşık olur." — [GitLab Reference Architectures](https://docs.gitlab.com/administration/reference_architectures/)
- **1k / 20 RPS tek sunucu donanımı:** "8 vCPU, 16 GB memory"; örnekler GCP `n1-standard-8`, AWS `c5.2xlarge`, Azure `F8s v2` (ARM dahil eşdeğerler desteklenir). Tek sunucuda GitLab Rails, Gitaly, PostgreSQL, Redis ve Sidekiq birlikte, yerel diskte çalışır. HA: "Hayır" (HA için değiştirilmiş 3K mimarisi). Kubernetes (Cloud Native Hybrid): "Hayır"; en küçük Kubernetes seçeneği 2k/40 RPS — [GitLab 1k users](https://docs.gitlab.com/administration/reference_architectures/1k_users/)
- Özellikler "kullanım ve depo boyutunun yüksek yüzdelik dilimlerine" göredir; daha küçük ortamlarda düşürülebilir ama genel gereksinimlerin altına inilmez — [GitLab 1k users](https://docs.gitlab.com/administration/reference_architectures/1k_users/)
- Cloud Native (Kubernetes) boyları RPS'e göre: Small ≤100, Medium ≤200, Large ≤500, XL ≤1000 RPS; Kubernetes'li hibrit yalnız Kubernetes deneyimi olan ekiplere önerilir — [GitLab Reference Architectures](https://docs.gitlab.com/administration/reference_architectures/)

### Inferences

- GitLab, ORBIT'ten çok daha ağır bir Rails monolitidir (git işlemleri, CI, büyük depolar). Buna rağmen 1.000 kullanıcı için 8 vCPU/16 GB tek makine öneriyor. ORBIT'in ~700 eşzamanlı kullanıcısı için tek sunucu mimari olarak "normal bölge"dedir; asıl soru eşzamanlı kullanıcı değil tepe RPS'tir (GitLab'ın oranı ~20 RPS/1.000 kullanıcı; ancak "kullanıcı" GitLab'da toplam kullanıcı, eşzamanlı değil — ORBIT'in 700 _eşzamanlı_ kullanıcısı muhtemelen daha yüksek RPS üretir; kendi yük testleriyle ölçülmeli).
- "3.000 altına HA yerine yedek" ilkesi, tek kişilik ekip için yüksek erişilebilirlik kümesi yerine **iyi test edilmiş yedek + geri yükleme tatbikatı**nın makul olduğunu destekler.

### Gaps

- Sayfada son güncelleme tarihi görünmüyordu. 2k ve 3k mimarilerinin düğüm-düğüm donanım tablosu bu turda çekilmedi (2k = ayrı Postgres/Redis/Gitaly düğümleri, 3k = HA kümesi bilgisi yalnız ana sayfadan).

## 2. 37signals (Basecamp / HEY): buluttan çıkış, kendi donanımı, Kamal, ONCE

### Takeaway

37signals yıllık bulut faturasını ~3,2 M $'dan ~1,3 M $'a indirdi, ~700 bin $'lık Dell donanımını bir yılda geri kazandı ve bunu **operasyon ekibini büyütmeden** yaptı; araçları (Kamal, ONCE) "PaaS'e gerek yok, tek sunucuya da 50 sunucuya da aynı yolla dağıt" fikrine dayanıyor.

### Cited Findings

- Bulut harcaması 3,2 M $/yıl → 2024'te 1,3 M $/yıl (yaklaşık 2 M $/yıl tasarruf); kalan 1,3 M $'ın tamamı AWS S3. 5 yıllık tasarruf öngörüsü 7 M $'dan "on milyon doların çok üzerine" çıktı. Dell donanımı ~700.000 $, 2023 içinde geri kazanıldı. Ekip "hâlâ aynı"; ekibi büyütmeyi gerektiren ek iş yükü olmadı. Yeni donanım mevcut rack ve güç sınırlarına sığdı. HEY dahil yedi uygulama 2023 yazında AWS'ten çıktı — [DHH, 2024-10-17](https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd)
- S3 çıkışı: ~10 PB veri; 18 PB Pure Storage (iki veri merkezi), maliyeti ~1 yıllık S3 faturası; ek ~4 M $/5 yıl tasarruf beklentisi; S3 sözleşmesi 2025 yazında bitiyor — [DHH, 2024-10-17](https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd); 2025 Mayıs'ta 1,5 M $'lık Pure Storage alımı ve AWS hesabını silme planı — [The Register, 2025-05-09](https://www.theregister.com/2025/05/09/37signals_cloud_repatriation_storage_savings)
- Nisan 2023: çıkışın büyük kısmını yirmi Dell R7625 sunucu taşıyacak; toplam 4.000 vCPU, 7.680 GB RAM, 384 TB NVMe, iki veri merkezi — [DHH: hardware has arrived](https://world.hey.com/dhh/the-hardware-we-need-for-our-cloud-exit-has-arrived-99d66966) ve [The Big Cloud Exit FAQ](https://world.hey.com/dhh/the-big-cloud-exit-faq-20274010) (arama özeti üzerinden; sayfalar doğrudan açılmadı)
- Veri merkezi düzeni (2023-08-10): Deft işletiyor, Ashburn VA ve Chicago IL; her sitede dört adet 48U kabin, kabin başına 20–25 sunucu, "her sitede yaklaşık 90 sunucu", hepsi Dell; site başına 40 kW. Yeni R7625'ler bu eski filonun üstüne eklendi (Basecamp, HEY ve "birçok miras uygulama") — [37signals datacenter overview](https://dev.37signals.com/37signals-datacenter-overview/)
- Kamal 2: "50 sunucuya dağıtmaktan tek sunucuya 5 uygulama dağıtmaya kadar her ölçekte" kullanımı kolaylaştırıldı; DHH'nin yazısının başlığı "Kamal 2: Thou need not PaaS" (2024-10) — [dev.37signals.com/kamal-2](https://dev.37signals.com/kamal-2/), [DHH](https://world.hey.com/dhh/kamal-2-thou-need-not-paas-c9e8bd53) (arama özeti)
- ONCE: Docker + Kamal Proxy üzerine kurulu; Campfire, Writebook, Fizzy veya özel konteynerleri **tek makinede** tek komutla çalıştırır — [ONCE app server](https://dev.37signals.com/once-app-server/) (ikincil özet üzerinden); Campfire ve Writebook'un binlerce kurulumu üretimde SQLite ile çalışıyor (ikincil kaynak, Rails yazısından aktarma) — [tmpdir forum: Rails 8.0 No PaaS Required](https://community.tmpdir.org/t/rails-8-0-no-paas-required/1422)

### Inferences

- 37signals'ın dersi "ölçek büyüdükçe kendi donanımı ucuzlar" değil, daha çok "sade dağıtım aracı + az parça = küçük ekip çok sunucu yönetebilir". ORBIT'in tek sunucu + konteyner dağıtımı (Coolify) bu çizgiyle uyumludur.
- ONCE, "tek müşteri = tek küçük sunucu" modelinin ticari bir ürün olarak işlediğini gösteriyor; bu, ileride bir kurumu ayrı kopyada çalıştırma (ör. ilk müşteri benzeri anlaşmalar) için emsal olabilir.

### Gaps

- Basecamp/HEY'in veritabanı düzeni (MySQL sürümü, replika sayısı, önbellek) birincil kaynaktan doğrulanamadı. 20 R7625 ile site başına ~90 sunucu arasındaki fark: 20'si yeni alım, 90'ı toplam filo gibi görünüyor ama bu açıkça yazılı değil. ONCE'ın SQLite seçiminin birincil kaynağı açılmadı.

## 3. Stack Overflow: az sunucuyla dev trafik

### Takeaway

2016'da günde ~209 M HTTP isteği ve ~66 M sayfa yüklemesi 9 birincil web sunucusu ve 4 SQL Server ile karşılanıyordu; sır, güçlü dikey donanım + iki katmanlı önbellek (sunucu içi bellek → Redis) + "performans bir özelliktir" kültürü.

### Cited Findings (hepsi [Nick Craver, 2016-02-17](https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/); günlük istatistikler 2016-02-09)

- Günlük: 209.420.973 HTTP isteği, 66.294.789 sayfa yüklemesi, 504.816.843 SQL sorgusu, 5.831.683.114 Redis isabeti, 17.158.874 Elasticsearch araması.
- Ortalama soru sayfası 22,71 ms (49 M render); ana sayfa 11,80 ms.
- 11 IIS web sunucusu (9 birincil, 2 dev/meta); yazar, sitelerin **tek bir web sunucusunda** çalışabileceğini ama önermediğini söylüyor.
- 4 SQL Server, iki AlwaysOn kümesi: Küme 1 (Dell R720xd) 384 GB RAM, 4 TB PCIe SSD, 2×12 çekirdek; Küme 2 (R730xd) 768 GB RAM, 6 TB PCIe SSD, 2×8 çekirdek. Replikalar asenkron.
- Redis: 2 sunucu (ana/yedek), 256 GB RAM (~90 GB kullanımda), her örnek %2 CPU'nun altında.
- 4 HAProxy yük dengeleyici (64 GB+ RAM, TLS oturum önbelleği); 3 Elasticsearch; 3 Tag Engine.
- Önbellek: L1 = her web sunucusunun bellek içi HTTP önbelleği; L2 = Redis; ikisinde de yoksa kaynaktan okunup ikisine yazılır; Redis pub/sub diğer sunuculardaki L1'i temizler.
- Kasıtlı fazla kapasite (rolling build, pay, yedeklilik); her şey yedekli (2×10 Gbps, çift güç). ORM yerine Dapper; arama SQL full-text yerine Elasticsearch; anlık güncelleme için polling yerine websocket.

### Inferences

- Stack Overflow'un dersi ORBIT için: veritabanını büyük ve hızlı tut, sıcak okumaları uygulama içi bellekte + paylaşımlı önbellekte tut, sorguları sade tut. ORBIT'in API katmanında önbellek/paketleme denemeleri (T3) bu desenin küçük ölçekli hâli.
- Ölçek farkı: ORBIT'in tepe yükü Stack Overflow'un günlük yükünün çok küçük bir kesridir; tek sunucu yeterlilik açısından şüpheli değil, asıl risk tek hata noktasıdır.

### Gaps

- 2016 sonrası (ör. Stack Overflow'un sonraki yıllarda buluta taşınması) bu turda doğrulanmadı; eski veri olduğu not edilmeli.

## 4. Figma ve Notion: Postgres'i ne zaman ve neden böldüler

### Takeaway

İkisi de yıllarca **tek bir Postgres** ile büyüdü; bölmeye (sharding) ancak tek makinenin fiziksel sınırına (en büyük RDS örneği, VACUUM tıkanması, TXID taşma korkusu) gelince geçtiler. Notion "daha erken bölmeliydik" derken, aynı yazıda erken bölmenin ürün tasarımını kısıtladığı uyarısını da yapıyor.

### Cited Findings

- **Figma:** 2020'de AWS'in en büyük fiziksel örneğinde tek Postgres; 2022 sonuna kadar önbellek + okuma replikaları + bir düzine dikey bölünmüş veritabanı; 2022 sonu yatay bölmeye başlangıç; Eylül 2023 ilk yatay bölünmüş tablo; veritabanı yığını 2020'den beri ~100× büyüdü; bazı tablolar birkaç TB ve milyarlarca satır; ilk tabloyu bölmek ~9 ay sürdü — [Figma, 2024-03-14](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/)
- Figma'nın yapmadıkları: CockroachDB, TiDB, Spanner, Vitess değerlendirildi ama reddedildi (göç riski ve RDS Postgres uzmanlığını kaybetme); NoSQL ilişkisel modeli taşıyamazdı; çapraz-shard atomik işlem desteklenmedi; geri alınamaz göç yapılmadı. PgBouncer önüne Go ile yazılmış DBProxy (sorgu ayrıştırma, yönlendirme, yük atma) eklendi. Dikey bölme "pist kazandırdı" — [Figma, 2024-03-14](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/)
- **Notion:** tek Postgres monolit "beş yıl ve dört büyüklük mertebesi büyüme" boyunca hizmet etti; 2021'de 5 dakikalık bakım penceresiyle bölündü. Sebepler: VACUUM sürekli tıkanıyordu, TXID wraparound korkusu, gece CPU sıçramaları, katalog göçlerinin riskli hâle gelmesi. 480 mantıksal shard (Postgres şeması) / 32 fiziksel veritabanı (her birinde 15); bölme anahtarı **workspace ID** (kiracı). Dersler: daha erken böl (sıkışınca seçenekler azaldı), sıfır kesinti hedefle, birleşik birincil anahtar kullan; dipnot: erken bölme ürün tasarımını kısıtlayabilir — [Notion, 2021-10-06](https://www.notion.com/blog/sharding-postgres-at-notion)

### Inferences

- ORBIT zaten kiracı anahtarlı (kurum id) bir veri modeline sahip; Notion'un "workspace ID ile böl" yolu ORBIT için ileride doğal bir yol olur, ama şimdi gerek yok. Şimdi yapılacak ucuz hazırlık: her kiracı tablosunda kurum kimliğinin bulunması ve çapraz-kiracı sorguların az olması (Notion'un pişman olduğu "partition key'i her yerde taşıma" sorununu önler).
- İzlenmesi gereken erken uyarılar Notion'un listesidir: VACUUM gecikmesi, TXID yaşı, CPU sıçramaları, göçlerin kilit süresi.

### Gaps

- Notion'un monolit dönemindeki makine boyutu yazıda yok.

## 5. Instagram (erken dönem), Discord (erken dönem), Shopify (pod'lar), Linear

### Takeaway

Instagram ve Discord ilk yıllarını bilinçli olarak en basit kurulumla (Django+Postgres; tek MongoDB replika seti) geçirdi; Shopify kiracı izolasyonunu "pod" (bağımsız veri deposu seti) ile, ancak tek veritabanı sunucusu yetmeyince (2015) kurdu.

### Cited Findings

- **Instagram:** Django + PostgreSQL, AWS üzerinde; Postgres–Django bağlantıları PgBouncer ile havuzlandı; Redis fotoğraf-kullanıcı eşlemesi; CloudFront. Bir yıldan biraz fazlada 14 M+ kullanıcı; ekip 2–3 mühendis (Krieger konuşmasında 2 backend mühendisi). Shard ID'leri 64 bit: 41 bit zaman, 13 bit mantıksal shard, 10 bit sıra — [Mike Krieger, Airbnb tech talk (PDF)](https://files.cnblogs.com/bitwolaiye/Mike-Krieger-Instagram-at-the-Airbnb-tech-talk-on-Scaling-Instagram.pdf); [Instagram Engineering: What Powers Instagram](https://instagram-engineering.com/what-powers-instagram-hundreds-of-instances-dozens-of-technologies-adf2e22da2ad) (sayfa bu turda açılamadı, arama özeti); [High Scalability](https://highscalability.com/instagram-architecture-14-million-users-terabytes-of-photos/). Kaynaklar ekip sayısında (2, 2,5, 3) farklılaşıyor.
- **Discord:** İlk sürüm 2015 başında iki aydan kısa sürede yazıldı; her şey **bilinçli olarak tek bir MongoDB replika setinde**; MongoDB sharding'i karmaşık bulunduğu için kullanılmadı. Sorun rastgele disk aramalarıydı; Cassandra'ya geçişte bölme anahtarı channel_id, ~10 günlük mesaj <100 MB kova; 2017'de 12 düğümlü Cassandra — [Discord: How Discord Stores Billions of Messages (2017)](https://discord.com/blog/how-discord-stores-billions-of-messages) (arama özeti). Kasım 2015'te ~100 M mesajda RAM'in veri+indeksi taşıyamaması yalnız ikincil kaynakta (ByteByteGo). Daha sonra 177 Cassandra düğümü ve ScyllaDB'ye geçiş — [Discord: trillions (2023)](https://discord.com/blog/how-discord-stores-trillions-of-messages)
- **Shopify:** 2015'te daha büyük bir veritabanı sunucusu almak artık mümkün değildi, sharding yapıldı; ama tek shard düşünce tüm-shard işlemleri durduğu için 2016'da **pod** mimarisi: her pod bir grup mağaza + tamamen izole veri depoları; uygulama sunucuları, iş işçileri, yük dengeleyiciler paylaşımlı ama her istek tek pod'a gider; pod'lar arası iletişim yok; "Sorting Hat" yük dengeleyicide isteği pod'a eşler; Pod Mover bir pod'u ~1 dakikada yedek veri merkezine taşır — [Shopify Engineering, 2018-03-02](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale). Pod içinde kendi MySQL/Redis/Memcached; "100+ pod" sayısı tarihsiz ikincil kaynaktan — [Educative özeti](https://www.educative.io/newsletter/system-design/inside-shopifys-multi-tenant-platform-during-bfcm)
- **Linear:** Tuomas Artman'ın "Scaling the Linear Sync Engine" konuşması (2023-06-29) — [Linear](https://linear.app/now/scaling-the-linear-sync-engine) (sayfa içerik vermiyor). Delta sync okuma yolu sonradan yeniden yazıldı: eski yol ikinci bir Postgres tablosu kullanıyordu ve sonra erişim kontrolünde reddedilecek büyük JSON yüklerini okuyordu; yeni tasarımda Postgres publication'dan turbopuffer'a akış, son kısım Postgres'te; gecikme medyan ~1 s — [Linear: rebuilding delta sync read path](https://linear.app/blog/rebuilding-delta-sync-read-path) (arama özeti). Ana veritabanı Cloud SQL for PostgreSQL, onlarca TB — [Google Cloud blog](https://cloud.google.com/blog/products/databases/product-workflow-tool-linear-uses-google-cloud-databases) (arama özeti)

### Inferences

- Shopify'ın pod fikri ORBIT için ölçek değil **hata izolasyonu** dersi: bir kurumun ağır işi (ör. toplu içe aktarma) diğer kurumları yavaşlatmamalı. Tek sunucuda bunun ucuz karşılığı: kiracı başına istek/iş sınırları, ağır işleri arka plan kuyruğuna almak. Gerçek pod (ayrı veritabanı) çok sonraki bir adım.
- Linear'ın "erişim kontrolünden önce büyük yükü okuma" sorunu, ORBIT'in RLS + PostgREST yapısında da geçerli bir uyarı: yetki filtresi sorgunun içinde, okumadan önce uygulanmalı (T3 deneyi B'deki "istek başına bir kez yetkilendirme" ile aynı aile).

### Gaps

- Instagram Engineering yazısı bağlantı hatası nedeniyle doğrudan okunamadı (sunucu sayısı/örnek tipleri doğrulanmadı). Linear konuşmasının içeriği (istemci tarafı IndexedDB, bootstrap, ekip büyüklüğü) birincil kaynaktan doğrulanamadı.

## 6. Eğitim SaaS'ları (Canvas, Moodle, Google Classroom): tepe desenleri

### Takeaway

Eğitimde yük, "aynı anda başlayan" olaylarla gelir (sınav başlangıcı, ders başı, dönem başı); Moodle'ın resmî belgesi en kötü senaryoyu "büyük bir sınıfın aynı anda süreli sınava başlaması" olarak tanımlıyor ve eşzamanlı kullanıcı sayısının genellikle büyük ölçüde abartıldığını söylüyor.

### Cited Findings

- Moodle Performance FAQ: eşzamanlılık oturum açmış kullanıcıyla değil, etkin web sunucusu süreçleri ve veritabanı bağlantılarıyla tanımlanmalı; en kötü durumda GB bellek başına 10–20 eşzamanlı kullanıcı; adaylar gereken eşzamanlılığı "çok fazla abartma" eğiliminde; en kötü senaryo büyük bir sınıfın aynı anda süreli sınava başlaması — [Moodle Performance FAQ](https://docs.moodle.org/en/Performance_FAQ) (güncel doküman; arama özeti)
- Topluluk: SCORM/quiz ağırlıklı kullanımda Redis + OPcache ile GB başına ~10–15 eşzamanlı kullanıcı; doğrulanmamış bir Moodle 4.5 testinde ~2.000 sanal kullanıcıda yük sıçraması — [Moodle forum](https://moodle.org/mod/forum/discuss.php?d=473651) (anekdot)
- Instructure (Canvas): AWS Graviton'a geçiş ve EC2 Auto Scaling; C7g kümelerinde yanıt süresi 1,5 s → 500 ms; COVID-19 geçişindeki trafik sıçraması — [AWS Instructure case study](https://www.aws.amazon.com/solutions/case-studies/instructure-case-study) (arama özeti). Canvas mimari belgeleri öngörülü ölçekleme (müşterinin tepe anını kullanım verisinden tahmin) ve kendi "HotTub" otomatik ölçekleme mekanizmasını anlatıyor, istek sayısı vermiyor — [Canvas Architecture 2022 (PDF)](https://www.instructure.com/sites/default/files/file/2022-03/Canvas%20Architecture%20%282022%29.pdf)
- Canvas'ın tek bölgeye bağımlılığı: AWS kesintisinde Canvas saatlerce erişilemedi — [Fox LA](https://www.foxla.com/news/canvas-website-down-students-after-aws-outage); [Instructure: Our Response to Tuesday's AWS Outage](https://instructure.com/resources/blog/our-response-tuesdays-aws-outage)

### Inferences

- ORBIT için tasarım hedefi "700 eşzamanlı kullanıcı" yerine "ders başında / deneme sınavı sonucu açıklandığında / yoklama anında X saniyede Y istek" olarak ifade edilmeli; yük testleri ani patlama (burst) senaryosunu içermeli.
- Canvas gibi tam otomatik ölçeklenen bir sistem bile altyapı sağlayıcısı düşünce düşüyor; tek sunuculu ORBIT için bu, HA'dan önce kurtarma süresinin (yedekten dönüş) ölçülmesi gerektiğini destekliyor.

### Gaps

- Canvas veya Google Classroom için dönem başı / sınav haftası istek sayısı veren birincil kaynak bulunamadı. Google Classroom altyapısı hakkında kamuya açık mühendislik bilgisi bulunamadı. Moodle FAQ sayfası doğrudan açılmadı, arama özetinden aktarıldı.

## 7. Ortak dersler (1–2 kişilik ekip, tek sunucu, ~700 eşzamanlı kullanıcı)

### Takeaway

İncelenen her vaka tek veritabanı ve tek/az sunucuyla, beklenenden çok daha uzun süre büyüdü; bölme, pod, Kubernetes gibi karmaşıklık yalnızca ölçülmüş fiziksel bir sınıra gelinince eklendi. Küçük ekip için kritik olan kapasite değil; ölçüm, yedek/kurtarma ve hata izolasyonu.

### Cited Findings

- 1.000 kullanıcıya kadar tek 8 vCPU/16 GB sunucu, 3.000 altına HA yerine yedek — [GitLab](https://docs.gitlab.com/administration/reference_architectures/)
- Notion 5 yıl, Figma ~2020'ye kadar tek Postgres — [Notion](https://www.notion.com/blog/sharding-postgres-at-notion), [Figma](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/)
- Discord bilinçli olarak tek replika seti; MongoDB sharding'inden kaçındı — [Discord](https://discord.com/blog/how-discord-stores-billions-of-messages)
- Stack Overflow: tek web sunucusu teknik olarak yeterli, ama yedeklilik için 9 — [Nick Craver](https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/)
- 37signals: ekip büyütmeden kendi donanımına geçiş — [DHH](https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-10-million-over-five-years-c7d9b5bd)
- Figma: veritabanı değiştirmek yerine bildiği Postgres'te kaldı — [Figma](https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/)

### Inferences

- ORBIT'in mevcut yolu (tek sunucu Postgres + PostgREST + RLS, önünde ince API/önbellek katmanı) bu vakaların erken dönem kurulumlarıyla aynı şekle sahip. Sıradaki doğru yatırımlar: (1) tepe RPS'i ve burst'ü ölçmek, (2) PgBouncer/bağlantı havuzu (Instagram, Figma), (3) iki katmanlı önbellek (Stack Overflow), (4) VACUUM/TXID/CPU izleme (Notion'un erken uyarıları), (5) test edilmiş yedekten dönüş (GitLab'ın <3k kuralı), (6) kurum kimliğinin her tabloda kalması (ileride Notion/Shopify tarzı bölme seçeneğini açık tutar).
- Bu vakaların hiçbiri ORBIT'in ölçeğinde Kubernetes, çoklu bölge veya NewSQL kullanmayı desteklemiyor.

### Gaps

- Vakaların hiçbiri PostgREST + RLS yığınına özgü kapasite verisi vermiyor; bu, ORBIT'in kendi yük testlerinden gelmeli.
