# Profesyonel SaaS altyapı kurulumları — katmanlar ve büyüme yolu

Araştırma tarihi: 2026-12-15. Kaynak tarihleri her satırda belirtildi; 2022 öncesi olanlar **[ESKİ]** diye işaretli.

## 1. Standart katmanlar nelerdir ve her biri ne iş yapar?

### Takeaway

Hemen her referans mimari aynı katmanları sayar: DNS ve CDN, yük dengeleyici veya ters vekil, durumsuz uygulama/API sunucuları, önbellek (süreç içi L1 + paylaşılan Redis L2), kuyruk ve işçiler, birincil veritabanı, bağlantı havuzu, okuma kopyaları ve nesne depolama. Fark, bunların kaçının ilk günden kurulduğundadır. Olgun ekipler katmanları tek tek ve ölçüme bakarak ekler.

### Cited Findings

- System Design Primer'ın "AWS'de ölçekleme" çözümü: 0. adım tek kutu (web sunucusu + MySQL tek makinede, DNS, yalnız 80/443 açık). Sonraki katmanlar sırasıyla şunlar: statik içerik için nesne deposu (S3), ayrı/yönetilen DB, yük dengeleyici + birden fazla web sunucusu, web ile uygulama sunucusunun ayrılması, CDN, bellek içi önbellek (oturum + sıcak içerik → web katmanı durumsuz), okuma kopyaları, otomatik ölçekleme, en sonda federasyon/sharding/denormalizasyon, NoSQL ve kuyruk + işçiler (ör. fotoğraf yükleme ile küçük resim üretiminin ayrılması). Tarih belirtilmemiş, yaklaşık 2017–2019 **[ESKİ]** — [system-design-primer scaling_aws](https://raw.githubusercontent.com/donnemartin/system-design-primer/master/solutions/system_design/scaling_aws/README.md)
- Stack Overflow 2016 **[ESKİ]**: 4 HAProxy yük dengeleyici, 11 IIS web sunucusu, 4 SQL Server, 2 Redis, 3 Elasticsearch, 3 Tag Engine. Önbellek iki katmanlı: L1 her web sunucusunun süreç içi HTTP önbelleği, L2 Redis. Kaçırma olursa kaynaktan okunup iki katmana da yazılıyor; diğer sunuculardaki L1'ler Redis pub/sub ile geçersiz kılınıyor — [Nick Craver, 2016](https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/)
- Microsoft (2026-11 güncel): BFF'de kesişen işler (yetki doğrulama, izleme, istek önbelleği, yönlendirme) bir ağ geçidi katmanına alınır. BFF yalnız "belirli bir kullanıcı deneyimine özgü" mantığı taşır. Gatekeeper, Rate Limiting ve Gateway Routing ayrı kalıplar olarak önerilir — [Azure BFF pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends)
- Bağlantı havuzu: PgBouncer transaction pooling'de sunucu bağlantısı yalnız bir transaction süresince istemciye verilir. `max_client_conn` binlerce olabilir, Postgres tarafı küçük tutulur (örnek: max_connections=500, max_client_conn=10000) — [PlanetScale](https://www.planetscale.com/blog/scaling-postgres-connections-with-pgbouncer)
- PostgREST'in kendi havuzu var. Belgeleri harici havuz önermiyor ("çok daha düşük performans" gösteren ölçümlere dayanarak). Transaction pooling'le kullanılacaksa `db-prepared-statements=false` ve `db-channel-enabled=false` gerekir (LISTEN çalışmaz); statement pooling uyumsuz — [PostgREST connection pool docs](https://docs.postgrest.org/en/stable/references/connection_pool.html)
- Kuyruk: Postgres `FOR UPDATE SKIP LOCKED` (9.5'ten beri) küçük ekipler için yaygın varsayılan sayılıyor. En güçlü argüman işlemsellik: veriyle aynı transaction'da kuyruğa eklenen iş, transaction geri alınırsa kaybolur. Olgun kütüphaneler: River, pg-boss — [Encore, 2026-11](https://encore.dev/articles/postgres-job-queue-skip-locked); [Prisma](https://www.prisma.io/blog/you-dont-need-a-job-queue-postgres-already-has-skip-locked.md). Uyarı: yüksek hacimde Postgres tablo kuyruğu zorlanabilir — [Microsoft Tech Community](https://techcommunity.microsoft.com/blog/adforpostgresql/potential-consequences-of-using-postgres-as-a-job-queue/4514332); [DBOS](https://dbos.dev/blog/making-postgres-queues-scale)

### Inferences

- Satıcıdan bağımsız, kendi sunucunda kurulabilir eşlemeler: CDN → Cloudflare veya Bunny (ya da hiç). Ters vekil/LB → Caddy, Nginx, HAProxy, Traefik. Önbellek → süreç içi Map/LRU + Redis/Valkey. Kuyruk → Postgres SKIP LOCKED (pg-boss/River). Havuz → PgBouncer/Supavisor (ya da PostgREST'in kendi havuzu). Nesne deposu → S3 uyumlu (MinIO, Garage). Arama → önce Postgres FTS/pg_trgm, sonra Meilisearch/OpenSearch.
- Mevcut ORBIT kurgusu (Postgres + PostgREST + RLS + önde Deno API) bu katmanlardan "uygulama/API" ve "veritabanı + havuz" kısmını zaten içeriyor. Eksik ya da isteğe bağlı olanlar: paylaşılan önbellek, ayrı kuyruk, okuma kopyası.

### Gaps

- Caddy / Nginx / HAProxy / Traefik için güvenilir, güncel (2022+) karşılaştırmalı ölçüm bulunamadı. Bu ölçekte (yüzlerce rps) seçimin performans açısından fark yaratmadığı yalnız çıkarımdır.
- AWS re:Invent "Scaling up to your first 10 million users" (2019) PDF'i okunamadı (sıkıştırılmış ikili içerik).

## 2. Ekipler katmanları hangi sırayla ekler; hangi sinyaller tetikler?

### Takeaway

Kaynaklarda büyüme sırası aynı: tek sunucu → DB'yi ayırma → LB + birden çok durumsuz uygulama sunucusu → önbellek → okuma kopyaları → kuyruk/asenkron işler → otomatik ölçekleme → sharding/federasyon. Kullanıcı sayısı eşikleri kaynaktan kaynağa değişir ve kaba tahmindir. Asıl tetikleyiciler ölçülen darboğazlardır: tepe saatte CPU ve gecikme, DB CPU/bellek, havuz bekleme süreleri, okuma hacmi, tek yazma birincilinin sınırı.

### Cited Findings

- System Design Primer'da her adımın tetikleyicisi **[ESKİ]**:
  - 1. adım: yük testleri MySQL'in daha fazla CPU/bellek tükettiğini gösteriyor, disk doluyor, dikey büyütme pahalılaşıyor.
  - 2. adım: tek web sunucusu tepe saatte darboğaz oluyor (yavaş yanıt, ara sıra kesinti).
  - 3. adım: okuma ağır yük (100:1, ~40.000 okuma/s) DB'yi zorluyor. Ayrı önbellekten önce DB'nin kendi önbelleği denenir.
  - 4. adım: mesai saatine bağlı trafik dalgalanması → otomatik ölçekleme. Kitabın uyarısı: karmaşıklık ekler ve tepki gecikmelidir.
  - 5. adım: önbellek kaçırmaları kopyaları boğuyor, tek yazma birincili zorlanıyor → sharding, denormalizasyon, arşiv, kuyruk.
  - İlke: "Scaling is an iterative process" — her adımı önceden değil, yük testi ve profilleme yönlendirir.
  - Hedef yük: 10M kullanıcı, ~400 yazma/s, ~40.000 okuma/s.
  - Kaynak: [system-design-primer](https://raw.githubusercontent.com/donnemartin/system-design-primer/master/solutions/system_design/scaling_aws/README.md)
- İkincil özetlerde eşikler: web ve DB'nin ayrılması "binlerce kullanıcı", LB + çoklu web sunucusu "on binlerce", başka bir kaynakta LB 10K–100K kullanıcı. Redis'in DB isabetlerini %70–80 azalttığı iddiası anekdot düzeyinde — [jayeshcp özet](https://jayeshcp.github.io/posts/scale%20from%20zero%20to%20millions/); [pawanyd, 2026-02](https://pawanyd.github.io/blog/2026/02/01/scaling-from-zero-to-millions-users.html); [ByteByteGo](https://bytebytego.com/courses/system-design-interview/scale-from-zero-to-millions-of-users). Bunlar ikincil kaynak/blog; eşikler birbirini tutmuyor.
- Durumsuz web katmanı ön koşuldur: yapışkan oturumlar (sticky sessions) tuzak sayılır, oturum dış depoya alınır — aynı ikincil kaynaklar.
- Supabase (sağlayıcı belgesi, güncel): önce darboğazın donanım mı yazılım mı olduğunu teşhis et; bağlantı ve sorgu iyileştirmesi yetebilir. Staging'de yük testi yap, küçük başla, CPU'yu izle, gerekince büyüt. Tutarlı disk G/Ç için 4XL (16 vCPU) ve üstü öneriliyor — [Supabase compute docs](https://supabase.com/docs/guides/platform/compute-and-disk)
- PostgREST `PGRST003` (havuzdan bağlantı alma zaman aşımı, 504) "bir performans sorununun işareti" olarak tanımlanıyor. Önerilen düzeltme sırası: (1) sorguyu hızlandır (plan, indeks), (2) istek sayısını azalt (toplu insert/upsert, resource embedding, view, RPC), (3) en son `db-pool`'u büyüt — [PostgREST docs](https://docs.postgrest.org/en/stable/references/connection_pool.html)
- Snowflake'in Postgres rehberi: tek düğümden alınabilecek her şey alınmadan dağıtık karmaşıklığa girilmemeli — [Snowflake](https://www.snowflake.com/en/developers/postgres/scaling/)
- Tek sunucunun riski kapasite değil tek hata noktası olmasıdır: bir sunucu düşerse her şey düşer — [VeloDB](https://www.velodb.io/glossary/ways-to-scale-postgresql)

### Inferences

- Kaynaklar bir araya getirildiğinde pratik tetikleyici listesi şöyle (çıkarım):
  - Havuz bekleme / 504 → önce sorgu ve istek sayısı, sonra havuz.
  - DB CPU sürekli yüksek ve okuma ağırlıklı → önbellek, sonra okuma kopyası.
  - Uygulama CPU'su tepe saatte doygun → ikinci uygulama süreci veya sunucusu (LB arkasında).
  - Sunucu kaybı kabul edilemez hâle geldi → yedek/kopya; bu kapasiteden bağımsız bir tetikleyici.
  - Yazma birincili doygun → ancak o zaman sharding.
- 700 eşzamanlı kullanıcı ölçeğinde sıranın ilk adımlarındayız. Kaynakların hiçbiri bu ölçekte okuma kopyası veya sharding önermiyor; asıl iş sorgu, indeks ve istek sayısıdır (çıkarım).

### Gaps

- İstek/s, CPU % gibi sayısal eşikler veren birincil ve güncel (2022+) bir kaynak bulunamadı. Mevcut eşikler kullanıcı sayısı üzerinden ve kaba.

## 3. BFF / ekran toplama / API ağ geçidi: araya uygulama katmanı ne zaman konur?

### Takeaway

BFF, istemciye özgü toplama ve biçimlendirme için konur. Amaç gevezeliği (çok sayıda küçük çağrıyı) tek ekran isteğine indirmek, alt servislere paralel gitmek ve kısmi hatayı zarifçe idare etmektir. Tek arayüzlü ve sunucu tarafında az toplama gerektiren durumda gerekmeyebilir. Bedeli fazladan bir ağ adımı, ek dağıtım ve bakım ile kod tekrarıdır. "Ön yüz doğrudan veri API'sine konuşur" modelinde ölçekteki ana sorun istek sayısı ve satır başına politika maliyetidir. PostgREST'in kendi önerisi de istekleri birleştirmek: embedding, view, RPC.

### Cited Findings

- Sam Newman (2015 **[ESKİ]**, kalıbın kaynağı):
  - Motivasyon: mobil "farklı çağrılar, daha az çağrı" ve daha az veri ister. BFF alt çağrıları birleştirir, bağımsız olanları paralel çalıştırır, kritik olmayan bir servis düşerse zarifçe bozulur (ör. stok bilgisini gizler).
  - Ne zaman gerekmez: yalnız web arayüzü varsa ve sunucu tarafında az toplama gerekiyorsa başka teknikler yetebilir.
  - Tuzaklar: herkese hizmet eden genel bir toplayıcı uç servis "tekrar tekrar şişkin koda yol açtı". Fan-out gecikme ve hata modu ekler. İlke: "one experience, one BFF".
  - Kaynak: [samnewman.io](https://samnewman.io/patterns/architectural/bff/)
- Microsoft Azure Architecture Center (güncelleme 2026-11-21):
  - Uygun olmayabilir: arayüzler aynı/benzer istekleri yapıyorsa veya tek arayüz varsa.
  - Bedeller: fazladan ağ adımı → gecikme; her servisin ayrı yaşam döngüsü, dağıtımı ve güvenlik ihtiyacı; muhtemel kod tekrarı.
  - GraphQL ve ön yüze özgü çözücüler BFF'yi gereksiz kılabilir.
  - Yetki ve izleme gibi kesişen işler BFF'ye değil ağ geçidine konur.
  - Kaynak: [Azure BFF](https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends)
- PostgREST: havuz tükenirse önerilen ilk adımlardan biri "istek sayısını azaltmak" (resource embedding, view, RPC, toplu işlemler). Bu, gevezeliğin bilinen bir darboğaz olduğunu sağlayıcının kendisinin kabul ettiğini gösterir — [PostgREST docs](https://docs.postgrest.org/en/stable/references/connection_pool.html)
- RLS'nin satır başına maliyeti (Supabase belgeleri):
  - `auth.uid()` select içine sarılınca bir test 179 ms → 9 ms; tablolar arası birleştirme yapan yardımcı fonksiyon sarılınca 11.000 ms → 7 ms.
  - Politika kolonlarına indeks konmalı.
  - İstemci sorgusuna da filtre eklenmeli: politikalar örtük WHERE'dir ve filtresiz select kötü performans verir.
  - Kaynak: [Supabase RLS performance](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)

### Inferences

- "Ön yüz → PostgREST" modelinde bir ekran N tablo okuyorsa N istek, N kez JWT/rol kurulumu ve N kez RLS değerlendirmesi demek. Önde bir ekran toplama katmanı (Deno API) bunu 1 isteğe ve istek başına bir yetki kontrolüne indirir. BFF literatürünün "daha az çağrı" gerekçesiyle örtüşür (çıkarım).
- Tek web arayüzü olan küçük bir ekipte Newman/Microsoft'un "gerekmeyebilir" uyarısı geçerli. Ancak bu uyarı gevezelik ve RLS maliyeti ölçülerek doğrulanmalı (çıkarım).
- Microsoft'un önerisi BFF'yi ince tutmak: yetki ve izleme ayrı katmanda. ORBIT'in "yetki SQL'de yaşar" kuralıyla uyumlu — BFF yalnız birleştirir, yetkiyi yeniden tanımlamaz (çıkarım).

### Gaps

- "Ön yüz doğrudan PostgREST/Hasura/Firebase'e konuşur" modelinin ölçekte başarısız olduğuna dair adlı, sayılı bir vaka çalışması bulunamadı. Mevcut kanıt sağlayıcı belgeleri ve genel kalıp literatürü.
- Hasura performans belgeleri okunmadı.

## 4. Pratikte kullanılan önbellek stratejileri

### Takeaway

Küçük ekip için yaygın ve güvenli varsayılan: cache-aside (önce önbelleğe bak, yoksa DB'den oku ve yaz), kısa TTL + jitter, süreç içi istek birleştirme (single-flight) ve stale-while-revalidate. Olay tabanlı geçersiz kılma (pub/sub, LISTEN/NOTIFY, CDC) tutarlılığı artırır ama karmaşıklık ve bilinen tuzaklar getirir. Çok kiracılı sistemde paylaşılan önbelleğin bir kiracının verisini diğerine döndürmemesi temel tasarım sorusudur.

### Cited Findings

- Stack Overflow **[ESKİ, 2016]**: L1 süreç içi + L2 Redis (cache-aside, iki katmana yazma) ve Redis pub/sub ile L1 geçersiz kılma. Günde ~5,8 milyar Redis isabetine karşılık ~505 milyon SQL sorgusu. Redis CPU'su %2'nin altında. Ortalama soru sayfası 22,7 ms — [Nick Craver](https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/)
- Önbellek izdihamına (stampede) karşı dört yöntem:
  1. Kilit: `SET NX PX` ile tek yeniden üretici.
  2. İstek birleştirme: süreç içinde uçuştaki promise haritası veya Go singleflight ile anahtar başına tek yükleme. Kilit sunucu sayısını bire, birleştirme süreç içi isteği bire indirir; ikisi birlikte iyi çalışır.
  3. Olasılıksal erken yenileme (XFetch).
  4. Stale-while-revalidate: yumuşak "taze" süre + uzun sert TTL; süresi geçmiş değer sunulur ve arka planda tek bir yenileme başlar.
  - Tamamlayıcı olarak TTL'ye jitter.
  - Kaynaklar: [Upstash KB](https://upstash.com/kb/thundering-herd-problem-cache-stampede); [Redis (antirez) stampede prevention](https://redis.antirez.com/fundamental/cache-stampede-prevention.html); [Cloudflare "Sometimes I cache"](https://blog.cloudflare.com/sometimes-i-cache/)
- Kilitli bekleyenlerin 25 ms'de bir Redis'i yoklaması istek başına 2,7–3,5 Redis okumasına mal oluyor. Kilit kalıbı kısa izdihamlara karşı korur, sürekli DB bozulmasına karşı korumaz — [Redis antirez notları](https://redis.antirez.com/fundamental/cache-stampede-prevention.html) (arama özetinden; ayrıntı doğrulanmadı)
- Postgres LISTEN/NOTIFY ile geçersiz kılma:
  - NOTIFY çağıran transaction'ın commit'i veritabanı genelinde özel bir kilit alır (bildirim sırasını korumak için). Bu, bildirim gönderen yazarları seri hâle getirir.
  - Recall.ai yoğun eşzamanlı yazmada bu kilit yüzünden yavaşlama raporladı (2025).
  - DBOS bildirimleri toplu göndererek tek sunucuda ~60K yazma/s ölçtü.
  - Bildirimler kalıcı değil: kaçan bildirim için periyodik yeniden eşitleme ve bağlantı kopunca yeniden başlatma gerekir.
  - Kaynaklar: [Recall.ai](https://recall.ai/blog/postgres-listen-notify-does-not-scale); [DBOS](https://dbos.dev/blog/postgres-listen-notify-scalability); [Simon Willison, 2025-07](https://simonwillison.net/2025/Jul/11/postgres-listen-notify/)
- Çok kiracılık:
  - AWS'nin tasarım incelemesi sorusu: "Paylaşılan bir önbellek katmanı Kiracı A'ya ait bir nesneyi Kiracı B'nin kullanıcısına döndürebilir mi?" — [AWS modern SaaS architecture](https://aws.amazon.com/isv/resources/modern-saas-architecture/)
  - SaaS Lens önbelleği gürültülü komşu (noisy neighbor) / katman (tier) aracı olarak anar: yoğun kiracılara önbellek. Etkinlik kiracı bazında izlenmeli — [AWS PERF 1](https://wa.aws.amazon.com/saas.question.PERF_1.en.html); [AWS APN perf efficiency](https://aws.amazon.com/blogs/apn/performance-efficiency-in-aws-multi-tenant-saas-environments)

### Inferences

- Küçük ekip için önerilebilecek sıra (çıkarım):
  1. Süreç içi cache-aside + single-flight + kısa TTL.
  2. Stale-while-revalidate.
  3. Birden fazla süreç olunca Redis/Valkey L2 + pub/sub geçersiz kılma.
  4. Ancak yazma sıklığı düşükse veya bildirimler toplu gönderiliyorsa LISTEN/NOTIFY.
  5. CDC (Debezium) ancak ayrı bir altyapı ekibi varsa.
- Önbellek anahtarı her zaman kiracı (+ RLS sonucu farklıysa kullanıcı/rol) içermeli. RLS'li sistemde aynı sorgu farklı kullanıcıya farklı sonuç döndürdüğünden, rol/kapsamdan bağımsız anahtar veri sızıntısı riski taşır (çıkarım; AWS sorusuyla uyumlu).
- LISTEN/NOTIFY kilidi yazma yoğun tablolarda (yoklama, mesaj) tetikleyiciyle NOTIFY gönderilirse sorun olabilir. Düşük frekanslı yapılandırma tablolarında risk düşük (çıkarım).

### Gaps

- Debezium/CDC'nin küçük ekiplerdeki maliyetine dair güncel birincil kaynak okunmadı.
- Write-through'nun küçük ekiplerde ne sıklıkla tercih edildiğine dair veri bulunamadı.
- AWS SaaS Lens'te önbellek anahtarı tasarımına özgü bir metin bulunamadı.

## 5. Tek bir modern 8–16 çekirdekli Postgres sunucusu ne kadar taşır?

### Takeaway

Tek Postgres sunucusu çoğu ekibin sandığından çok daha fazlasını taşır: binlerce ile yüz binlerce tps arası, yüke ve donanıma göre. API/HTTP katmanında 8 vCPU'da PostgREST yaklaşık 1.700–5.400 req/s ölçülmüş (çok hafif sorgularla). Bağlantı sayısı ve havuz boyutu ham çekirdek sayısından daha belirleyicidir: küçük, doygun bir havuz en iyi sonucu verir.

### Cited Findings

- NpgsqlRest benchmark (2026; yazar ölçülen çerçevelerden birinin üreticisi — çıkar çatışması var; kod açık):
  - Ortam: Hetzner CCX33, 8 ayrılmış vCPU, 32 GB, her şey aynı makinede Docker'da, k6. Fonksiyonlar `generate_series` kullanıyor, tablo G/Ç yok.
  - PostgREST 14.3:

    | Test                          | req/s |
    | ----------------------------- | ----- |
    | Minimal, 100 VU               | 5.410 |
    | Minimal, 500 VU               | 5.324 |
    | Veri tipi, 100 VU / 1 kayıt   | 1.749 |
    | Veri tipi, 100 VU / 100 kayıt | 342   |
    | İç içe JSON, 50 VU            | 1.912 |

  - Karşılaştırma (minimal, 100 VU): Bun 7.803, Fastify 8.899, Go 20.104.
  - Kaynak: [npgsqlrest benchmark 2026](https://npgsqlrest.github.io/blog/postgresql-rest-api-benchmark-2026)
- PostgREST README: Heroku ücretsiz katmanında "2000 req/s'ye kadar saniyenin altında yanıt" (eski, belirsiz iddia) — [PostgREST README](https://raw.githubusercontent.com/PostgREST/postgrest/main/README.md)
- Supabase'in önerilen bağlantı limitleri (sağlayıcı belgesi):

  | Boyut | Donanım         | Doğrudan DB bağlantısı | Havuz istemcisi |
  | ----- | --------------- | ---------------------- | --------------- |
  | XL    | 4 vCPU / 16 GB  | 240                    | 1.000           |
  | 2XL   | 8 vCPU / 32 GB  | 380                    | 1.500           |
  | 4XL   | 16 vCPU / 64 GB | 480                    | 3.000           |

  — [Supabase compute](https://supabase.com/docs/guides/platform/compute-and-disk)

- HikariCP havuz boyutu formülü: bağlantı = (çekirdek × 2) + etkin disk sayısı. Hyperthread sayılmaz; veri tamamen bellekteyse disk sayısı 0. Oracle videosunda bağlantılar 2048'den 96'ya indirilince yanıt süresi ~100 ms'den ~2 ms'ye düştü. "Küçük ve bağlantı bekleyen iş parçacıklarıyla doygun bir havuz" isteyin. SSD için analiz edilmediği belirtiliyor — [HikariCP About Pool Sizing](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing) (tarihsiz, kökeni 2010'lar **[ESKİ]**)
- Percona 2018 **[ESKİ]**, 56 çekirdek, sysbench-tpcc:
  - 56 istemcide PgBouncer, doğrudan bağlantının ~%40'ı kadar tps verdi.
  - 150+ istemcide PgBouncer verimi korudu.
  - 14'lük havuz, 56'lık havuz kadar iyiydi.
  - 600'lük havuz, iş parçacığı sayısı CPU'yu aşınca havuzsuzla aynı.
  - Kaynak: [Percona](https://www.percona.com/blog/scaling-postgresql-with-pgbouncer-you-may-need-a-connection-pooler-sooner-than-you-expect/)
- EDB (2023): en iyi `max_connections` yerinde ölçümle bulunmalı; kendi testlerinde bir sunucu için tatlı nokta 300–400 bağlantı — [EDB](https://enterprisedb.com/index%2ephp/postgres-tutorials/why-you-should-use-connection-pooling-when-setting-maxconnections-postgres)
- Tek sunucu tavanları:
  - DBOS (sağlayıcı, AWS): 144K yazma/s sürekli.
  - CYBERTEC: tek instance "kolayca yüz binlerce tps".
  - Snowflake: modern donanımda iyi ayarlanmış tek instance "binlerce tps".
  - Kaynaklar: [DBOS](https://www.dbos.dev/blog/benchmarking-workflow-execution-scalability-on-postgres); [CYBERTEC](https://www.cybertec-postgresql.com/en/?p=25820); [Snowflake](https://www.snowflake.com/en/developers/postgres/scaling/)
- Gerçek dünya referansı, Stack Overflow 2016 **[ESKİ]**:
  - Günde ~209M HTTP isteği; tepe ~2.600–3.000 req/s (High Scalability; 2015 QCon'da 3.000 req/s ve 8.500 SQL sorgu/s).
  - 2×12 çekirdekli SQL Server (384 GB) ile karşılandı; SQL CPU ~%5–10.
  - Kaynaklar: [Nick Craver](https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/); [High Scalability](https://highscalability.com/stackoverflow-update-560m-pageviews-a-month-25-servers-and-i/)

### Inferences

- 700 eşzamanlı kullanıcı ≠ 700 req/s. Kullanıcı başına her 5–10 saniyede bir ekran isteği varsayılırsa sürekli yük ~70–140 ekran/s olur. Ekran başına N PostgREST çağrısı varsa veri API'sine N katı düşer (çıkarım; düşünme süresi varsayımı kaynaksız).
  - Toplama katmanıyla N=1'e inilirse bu, 8 vCPU'da ölçülen PostgREST tavanının (1.700–5.400 req/s, hafif sorgular) çok altında kalır.
  - Darboğaz büyük olasılıkla HTTP katmanı değil, sorgu başına RLS/plan maliyeti ve havuz boyutudur.
- 8–16 çekirdekte HikariCP formülü ~17–33 aktif DB bağlantısı veriyor. Yüzlerce bağlantı açmak yerine bu civarda bir havuz ve önünde kuyruklayan istemciler, kaynakların ortak önerisi (çıkarım).
- Tek sunucunun asıl sınırı kapasite değil, kullanılabilirlik (tek hata noktası). İkinci sunucuya geçişin ilk gerekçesi genellikle yedeklilik olur (çıkarım).

### Gaps

- Gerçek tablo G/Ç'si ve RLS içeren, 8–16 çekirdekte PostgREST veya Postgres için bağımsız, güncel bir ölçüm bulunamadı. Mevcut benchmark tablo okumuyor.
- Deno (ör. Deno.serve + postgres sürücüsü) için karşılaştırmalı HTTP ölçümü bu kaynaklarda yok.
- "8–16 çekirdekli tek sunucu X eşzamanlı kullanıcı taşır" diyen güvenilir bir kaynak yok. Eşzamanlı kullanıcı → rps dönüşümü iş yüküne bağlı ve kaynaklarda standart bir oran verilmiyor.
