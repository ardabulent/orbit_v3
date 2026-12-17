# Çok kiracılı B2B SaaS: kiracı ayrımı, yetkilendirme modelleri ve API/YZ katmanının yeri

> Araştırma notu, 2026-12-15. Bağlam: ORBIT (dershane SaaS'ı), roller yönetici/öğretmen/öğrenci/veli, yaklaşık 700 eşzamanlı kullanıcı. Bugün bütün yetki Postgres'te (RLS + SECURITY DEFINER fonksiyonları, Supabase), ekran birleştirme, önbellek ve ileride YZ uçları için Deno API katmanı ekleniyor.
> Kaynak kalitesi: AWS, Microsoft, Supabase, AuthZed, Shopify, Google/USENIX ve Cloudflare kaynakları birincil. RLS tuzakları, YZ ağ geçidi karşılaştırmaları ve KVKK özetleri çoğunlukla blog, satıcı ya da hukuk bürosu yazısı; bunlar ayrıca işaretlendi.
> Not: "Çıkarımlar" başlığı altındakiler araştırmacının yorumudur, kaynaklı bulgu değildir.

## 1. Kiracı ayrımı modelleri: havuz (pool), köprü (bridge), silo; kim hangisini kullanıyor, hangi ölçekte

### Özet

Varsayılan ve en ucuz yol havuzdur (ortak tablolar + `tenant_id`). Silo (kiracı başına veritabanı) ve şema başına kiracı, düzenleyici kurallar, kiracıya özel anahtar, yedek veya bölge isteği ya da gürültülü komşu sorunu olduğunda tercih edilir. Büyük oyuncular da havuzu "pod/shard" hücrelerine bölerek ölçekler. İki kişilik bir ekip ve 700 eşzamanlı kullanıcı için tek bir havuz veritabanı açık ara en uygun seçenek.

### Kaynaklı bulgular

- AWS SaaS Lens tanımları: **silo**, kiracıya ayrılmış kaynaklardır (kiracı başına tam yığın ya da ayrı veritabanı); yine de kimlik, kayıt ve işletim ortaktır. **Havuz**, kaynakların paylaşıldığı klasik çok kiracılıktır. **Köprü** karma bir modeldir: sistemin bir kısmı silo, bir kısmı havuzdur. Örneğin düzenleyici profili ya da gürültülü komşu riski olan bir mikroservis siloya, diğerleri havuza gider. — [AWS SaaS Lens: Silo, Pool, and Bridge Models](https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/silo-pool-and-bridge-models.html)
  - Dikkat: güncel AWS SaaS Lens'te "bridge" şema başına kiracı **değil**, karma model demektir. "Bridge = şema başına kiracı" eşleştirmesi daha eski AWS/Postgres anlatımlarından gelir. Rapor yazarı bu farkı belirtmeli.
- Microsoft Azure Architecture Center (2026-11 güncellemesi): ortak çok kiracılı veritabanı "kiracının altyapıya en yoğun yerleştiği" ve genelde en ucuz yaklaşımdır; tek bir veritabanını yönetmek, yedeklemek ve güvenceye almak işletme yükünü azaltır. Dezavantajları ölçek sınırı, gürültülü komşu (çözüm: Throttling/Rate Limiting desenleri), kiracı başına tüketimi ölçmenin zorluğu ve kiracıya özel şemanın zor olmasıdır. — [Azure: Storage and data approaches](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Azure'a göre şu durumlarda kiracıyı ayırmak gerekebilir: kiracının kendi şifreleme anahtarı, kendine özgü yedekleme ya da geri yükleme politikası veya farklı coğrafi konumda saklama istemesi. Rehber ayrıca "mimariyi gereklilikleri karşılayacak kadar basit tutun" ve "büyük ölçek gerekmiyorsa gereksiz karmaşıklık eklemeyin" der. — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Azure'un saydığı karşıt desenler: kiracı başına tablo, tek kiracıya özel sütun, elle şema değişikliği, tek bir şema sürümüne bağımlılık. Paylaşılan veritabanında tek bir kiracıyı geri yüklemek için tüm veritabanını ayrı bir kaynağa geri yükleyip o kiracıyı seçerek çıkarmak gerekebilir. Kiracı başına veritabanında ise dağıtım mutlaka otomatik olmalıdır, "aksi hâlde karmaşıklık ezici olur". — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Azure ayrıca, kullanıcı ve kiracı kimliğini her sorguyla veritabanına taşımak tasarlaması, test etmesi ve bakımı zor olduğu için "birçok çok kiracılı çözümün RLS kullanmadığını" söyler. — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Azure, tek bir çok kiracılı veritabanı kullanılsa bile çözümün "deployment stamp" (yeniden kurulabilir hücre) olarak modellenmesini önerir. Bu, ileride kiracı gruplarını ayrı hücrelere taşımayı kolaylaştırır. — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Citus (Postgres): **satır tabanlı** sharding en donanım-verimli modeldir, kiracılar sıkı paketlenir ve çok sayıda kiracı (100K+ kiracılı B2C) için önerilir. **Şema tabanlı** sharding (Citus 12, 2023) kiracı başına şema kullanır, dağıtım anahtarı gerektirmez, uygulamada yalnız `search_path` ayarı değişir. Bedeli düğüm başına daha az kiracı, çok sayıda tabloyu yönetmek ve performans ek yüküdür. — [Citus 12 blog](https://www.citusdata.com/blog/2023/07/18/citus-12-schema-based-sharding-for-postgres/); [Azure Citus sharding models](https://learn.microsoft.com/en-us/azure/cosmos-db/postgresql/concepts-sharding-models)
- Shopify "pod" mimarisi (2018 yazısı, çalışmaya 2016'da başlanmış): 2015'te daha büyük veritabanı sunucusu satın alınamaz hâle gelince MySQL shard'lara bölündü. Ancak tek bir shard'ın düşmesi bir işlemi tüm platformda kullanılamaz yapıyordu. Pod, kendine ait tamamen yalıtılmış veri depoları (MySQL, Redis, memcached) olan bir mağaza kümesidir. Uygulama sunucuları ve iş işçileri paylaşılır ama her biri aynı anda tek pod'la çalışır. Yük dengeleyicideki "Sorting Hat" isteği doğru pod'a yönlendirir. Kazanımlar: arıza tek pod'da kalır, tek mağaza platformun veritabanı kapasitesini tüketemez, Pod Mover ile felaket kurtarma yapılabilir. — [Shopify Engineering: A Pods Architecture](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale)
- Shopify, mağazaları shard'lar arasında çevrim içi taşımak için kiracıya göre süzülmüş veri kopyalayan Ghostferry aracını açık kaynak yaptı. — [Shopify: shard balancing](https://shopify.engineering/mysql-database-shard-balancing-terabyte-scale)

### Çıkarımlar

- ORBIT'in ölçeğinde (birkaç ile onlarca kurum, yaklaşık 700 eşzamanlı kullanıcı) havuz modeli, sektördeki varsayılan seçimle örtüşüyor. Silo ya da şema başına kiracıya geçmek, iki kişilik ekip için göç, izleme ve yedek işini kurum sayısıyla çarpar. Azure'un "otomasyon yoksa ezici" uyarısı tam olarak bunu anlatıyor.
- Silonun gerçek tetikleyicileri (kiracıya özel anahtar, ayrı bölge, ayrı yedek) bir sözleşmede çıkarsa, Azure'un "çoğu kiracı havuzda, özel ihtiyacı olan ayrı stamp'te" karma önerisi uygulanabilir. Bu, AWS'nin "bridge" tanımıyla da örtüşür.
- Shopify'ın dersi şu: havuzu bırakmak gerekmiyor; havuzu yeniden kurulabilir hücrelere bölebilmek yeterli. Bunun ön koşulu, her tablonun `tenant_id` taşıması ve kurumlar arası işlem olmamasıdır.

### Eksikler

- Güncel AWS Prescriptive Guidance'ın Postgres'e özel RLS ve bölme sayfaları 404 döndü. AWS'nin "şema başına kiracı" konusundaki güncel tavsiyesi doğrudan doğrulanamadı.
- Kaç kiracıdan sonra şema başına kiracının Postgres'te zorlaştığına dair güvenilir bir sayı bulunamadı (katalog şişmesi gibi). Citus yalnızca "daha az kiracı/düğüm" der.

## 2. Yetkilendirme yaklaşımları: veritabanı RLS, uygulama kodu, politika motorları (OPA/Cerbos/Oso), ilişki tabanlı (Zanzibar: OpenFGA/SpiceDB/Permify)

### Özet

RLS, veriye en yakın ve atlanması en zor katmandır. Performansı ise doğru yazılmış politikalara bağlıdır: `(select fn())` ile initPlan, indeks, SECURITY DEFINER ile birleştirme tablosunu atlamak ve dizi/IN biçimi. Yanlış yazılınca 1M satırda dakikalar sürer; doğru yazılınca milisaniyeler. Zanzibar tarzı sistemler devasa ölçek ve derin ilişki grafikleri içindir; küçük ekipler için işletme yükü yüksektir. Önbellek tutarlılığı ("New Enemy Problem") ayrıca yönetilmelidir. ORBIT'in dört rolü ve kurum/sınıf ilişkileri RLS ile karşılanabilecek karmaşıklıkta.

### Kaynaklı bulgular

**RLS performansı (Supabase'in 100K satırlık ölçümleri; birim tabloda yazmıyor, büyük olasılıkla ms):**

- Politikadaki sütuna indeks: 171 → <0,1 ("büyük tablolarda 100 katın üzerinde iyileşme"). — [Supabase RLS performance](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- `auth.uid()` yerine `(select auth.uid())`: Postgres sonucu initPlan olarak bir kez hesaplar, satır başına çağırmaz; 179 → 9. Bu yalnızca sonuç satır verisine bağlı değilse geçerlidir. — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- SECURITY DEFINER fonksiyonunu `select` içine almak: `has_role()` 178.000 → 12; `is_admin()` birleştirme testi 11.000 → 7. — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- Birleştirme tablosu için SECURITY DEFINER ve `team_id = ANY(ARRAY(select user_teams()))`: 173.000 → 16. Satırdan kullanıcıya birleştirme yerine "sabit liste" biçimi: 9.000 → 20. — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- RLS'e ek olarak sorguya açık süzgeç (`.eq('user_id', …)`): 171 → 9. RLS güvenliği sağlar ama performans için süzgecin yerini tutmaz. `TO authenticated` ile anonim kullanıcıyı ucuzca dışlamak: 170 → <0,1. — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- 1M satırda indekssiz ve sarmalanmamış takım politikası 2 dakikadan uzun sürüp zaman aşımına uğradı; indeks ve sarmalanmış fonksiyonla 10 takım için yaklaşık 2 ms. — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)

**RLS tuzakları (blog ve satıcı kaynakları, birbiriyle tutarlı):**

- Bağlantı havuzu: kiracı bağlamı `set_config('app.tenant_id', $1, true)` ya da `SET LOCAL` ile işleme özel olmalıdır. Düz `SET` ya da `set_config(..., false)` PgBouncer işlem kipinde bağlamı sonraki kullanıcıya sızdırır. — [Encore: Postgres RLS multi-tenant](https://encore.dev/articles/postgres-row-level-security-multi-tenant); [dev.to: tenant context per transaction](https://dev.to/m_zinger_2fc60eb3f3897908/why-tenant-context-must-be-scoped-per-transaction-3aop)
- Tablo sahibi RLS'i varsayılan olarak atlar (`FORCE ROW LEVEL SECURITY` gerekir). Uygulama rolüne BYPASSRLS verilmez, uygulama süper kullanıcı ya da sahip olarak bağlanmaz. RLS sütunları değil satırları süzer. Bağlam ayarlanmazsa kapalı kalınmalıdır (fail closed). — [Bytebase: RLS footguns](https://www.bytebase.com/blog/postgres-row-level-security-footguns/); [Encore](https://encore.dev/articles/postgres-row-level-security-multi-tenant)
- Azure: RLS'in karmaşıklığı nedeniyle birçok çözüm onu hiç kullanmaz (bkz. §1). Bu, bütünleşik bir platformda (Supabase gibi) kimliğin veritabanına zaten taşındığı durumda daha az geçerlidir (çıkarım, aşağıda). — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)

**JWT talepleri (claims), bayatlık ve iptal:**

- Supabase erişim belirteçleri "kısa ömürlüdür" ve oturum sürdükçe yeniden verilir. Custom Access Token Hook talep ekleyebilir. Belge, talep değişikliğinin mevcut belirtece ne zaman yansıdığını söylemiyor. Tek tek belirteç iptali anlatılmıyor, yalnız imza anahtarı döndürme var. JWKS Supabase kenarında 10 dakika önbelleklenir; anahtar değişikliğinden sonra en az 20 dakika beklenmesi önerilir. Uygulamanın JWKS'yi gereğinden uzun önbelleklememesi gerekir, çünkü iptali zorlaştırır. HS256 projelerde güncel durumu yansıttığı için `/auth/v1/user` ile doğrulama önerilir (daha yavaştır). Paylaşılan sır (HS256) kullanımı sızıntı riski nedeniyle önerilmez. — [Supabase JWTs](https://supabase.com/docs/guides/auth/jwts)

**Zanzibar ve ReBAC:**

- Google Zanzibar (USENIX ATC 2019): trilyonlarca ACL, saniyede milyonlarca istek; 3 yıl boyunca p95 < 10 ms, erişilebilirlik > %99,999. — [USENIX ATC'19: Zanzibar](https://www.usenix.org/conference/atc19/presentation/pang)
- SpiceDB tutarlılık modeli: varsayılan "minimize latency" önbelleği tercih eder ve tek başına kullanılırsa **New Enemy Problem** (erişimi kaldırılmış birinin bayat önbellek yüzünden hâlâ izin alması) yaşanabilir. Çözüm ZedToken'dır (Zanzibar'daki "Zookie"): yazma işlemi bir belirteç döndürür, uygulama bunu kendi veritabanında saklar ve kontrolde "at least as fresh" ile kullanır. "Fully consistent" önbelleği atlar ve gecikmeyi artırır. Yarışa duyarsız alanlarda belirteç yok sayılıp bayatlık penceresi ayarlanabilir. — [AuthZed: SpiceDB consistency](https://authzed.com/docs/spicedb/concepts/consistency)
- OpenFGA (Apache 2.0, CNCF, Okta/Auth0 bakımında) ve SpiceDB (AuthZed) Zanzibar tarzı ReBAC sunar. OpenFGA ayrı bir sunucu ve arka depo (Postgres/MySQL) gerektirir. Bir ekip değerlendirmesinde SpiceDB'nin işletme karmaşıklığı "yüksek" bulundu ve iki ReBAC sistemi de o ekip için "fazla" (overkill) görüldü. (İkincil karşılaştırma sitesi.) — [startwithidentity: OpenFGA vs AuthZed vs Cerbos](https://startwithidentity.com/compare/openfga-vs-authzed-vs-cerbos/); [Open edX AuthZ comparison](https://openedx.atlassian.net/wiki/spaces/OEPM/pages/5179179033)
- Cerbos, ilişki grafiği saklamayan, durumsuz bir politika-kod (ABAC) motorudur. Kararlar öznitelik ve bağlama bağlıysa uygundur; OpenFGA'nın durumlu grafik işlemlerini taklit etmez (Cerbos'un kendi karşılaştırması). — [Cerbos vs OpenFGA](https://www.cerbos.dev/cerbos-vs-openfga)
- Cerbos'un Supabase alternatifleri yazısı, RLS'in sınırlamasını "yetki RLS içinde elle kalır ve tek veritabanı arka ucuna bağlı kalır" diye anlatır. Bu bir rakip görüşüdür. — [Cerbos blog](https://www.cerbos.dev/blog/supabase-alternative-best-open-source-auth-options)

### Çıkarımlar

- ORBIT'in bugünkü deseni (SECURITY DEFINER yardımcıları, `(select …)` sarmalama, dizi/IN biçimi, indeks) Supabase'in en büyük kazanç sağladığını ölçtüğü tekniklerle örtüşüyor. Performans sorunu varsa önce bu listede eksik kalan politika aranmalı; yeni bir motora geçmek ilk çözüm değil.
- "Yetki SQL'de yaşar" kuralı (AGENTS.md madde 6), taşınabilirlik için en güçlü seçenektir: düz Postgres'te çalışır ve dış servis gerektirmez. OpenFGA ve SpiceDB ise ayrı bir servis, ayrı bir veri deposu ve ilişki eşzamanlama (çift yazma) sorunu getirir. 4 rol ve kurum, sınıf, veli-çocuk ilişkisi için bu bedel büyük olasılıkla karşılanmaz.
- JWT'ye rol ya da kurum koymak hızlıdır ama bayat kalır (iptal ve rol değişikliği bir sonraki yenilemeye kadar yansımaz). Yetki için veritabanında güncel tabloya bakmak (bugünkü SECURITY DEFINER yaklaşımı) bayatlık sorununu ortadan kaldırır; bedeli sorgu başına küçük bir ek maliyettir ve initPlan ile istek başına bir kez ödenir.
- Zanzibar'daki "New Enemy" dersi, API katmanında yetki sonucunu önbelleğe alırken de geçerlidir (bkz. §3).

### Eksikler

- RLS, Cerbos, OpenFGA ve SpiceDB'yi aynı iş yükünde karşılaştıran bağımsız bir benchmark bulunamadı.
- Oso ve Permify için birincil kaynak taranamadı (araç çağrısı sınırı).
- OPA'nın veri süzme (partial evaluation ile SQL'e çevirme) yeteneği bu turda kaynakla doğrulanamadı.

## 3. API/BFF katmanını veritabanı yetkisiyle birleştirmek (derinlemesine savunma) ve yetki kararlarını güvenle önbelleğe almak

### Özet

Sektör uzlaşısı şu: API katmanı kimliği doğrular ve kiracı bağlamını işleme (transaction) özel olarak veritabanına taşır; RLS son güvenlik ağı olarak kalır. Uygulama yine de sorguyu kiracıya göre açıkça süzer. Yetki sonucunu önbelleğe almak bayatlık riski taşır; güvenli olan, kararı istek başına bir kez vermek ve uzun ömürlü önbellekte veri anahtarına kullanıcı ya da yetki kapsamını koymaktır.

### Kaynaklı bulgular

- Uygulama, istek gövdesinden gelen `tenant_id`'ye güvenmemeli; önce kimliği doğrulamalı, sonra kiracıyı işleme enjekte etmeli. RLS bir güvenlik ağıdır ve uygulama katmanı yine kiracıyı açıkça hedefler. Bağlam hiç ayarlanmazsa politika hiçbir şeyi korumaz; bu yüzden kapalı kalınmalıdır. — [Encore](https://encore.dev/articles/postgres-row-level-security-multi-tenant); [Bytebase](https://www.bytebase.com/blog/postgres-row-level-security-footguns/)
- RLS'e ek uygulama süzgeci performansı da iyileştirir (Supabase: 171 → 9). — [Supabase](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- Önbellek ve tutarlılık: SpiceDB'nin çok katmanlı izin önbelleği hızlıdır ama bayat kalabilir. Erişim değiştiğinde ZedToken ile "en az şu kadar taze" okuma istenir; yani karar önbelleği, yetki değişikliğinin sürüm damgasıyla geçersizlenir. — [AuthZed](https://authzed.com/docs/spicedb/concepts/consistency)
- Anahtar ve önbellek iptali: Supabase, JWKS'nin gereğinden uzun önbelleklenmesinin iptali zorlaştırdığını söyler; kenarda 10 dakikalık bir önbellek vardır. — [Supabase JWTs](https://supabase.com/docs/guides/auth/jwts)
- Gürültülü komşu için Throttling ve Rate Limiting desenleri (Azure). — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)

### Çıkarımlar

- ORBIT için önerilen yapı:
  - Deno API, kullanıcının JWT'sini doğrulayıp **aynı kullanıcı kimliğiyle** veritabanına gider; `service_role` ile RLS'i atlamaz.
  - Birleştirilmiş ekran verisi, RLS'li SECURITY DEFINER okuma fonksiyonlarından ya da kullanıcı rolüyle gelir.
  - API'de yetki, istek başına bir kez çözülür ve isteğin ömrüyle sınırlı kalır.
  - API önbelleği paylaşılıyorsa anahtar en az `(kurum, rol, kullanıcı ya da yetki kapsamı, veri sürümü)` içermeli ve TTL kısa olmalı. Rol veya görev değişikliğinde (ör. görevlendirme, vekil öğretmen) önbellek açıkça geçersizlenmeli. Ölçü, ZedToken mantığına benzer bir "yetki sürümü" sayacıdır.
  - Bu, T3 deneyindeki "istek başına bir kez yetkilendirme" yönüyle uyumlu.
- Derinlemesine savunma, iki katmanın bağımsız olmasını gerektirir. API'de bir hata olsa bile RLS'in tek başına sızıntıyı engellemesi, API'nin hizmet anahtarıyla değil kullanıcı belirteciyle bağlanmasına bağlıdır.
- Bağlantı havuzu (Supavisor/PgBouncer işlem kipi) kullanılıyorsa kiracı bağlamı yalnız `set_config(..., true)` ya da `SET LOCAL` ile verilmelidir. PostgREST bunu `request.jwt.claims` için zaten işlem kapsamında yapar; API kendi doğrudan Postgres bağlantısını açarsa aynı disiplin gerekir.

### Eksikler

- Büyük SaaS şirketlerinin (ör. Notion, Linear, GitHub) API katmanı ile veritabanı yetkisini nasıl birleştirdiğine dair birincil mühendislik yazısı bu turda taranamadı.
- Yetki kararı önbelleği için önerilen somut TTL değerleri bulunamadı.

## 4. SaaS ürünlerine YZ/LLM özelliği eklemenin mimarisi (2024–2026)

### Özet

Yerleşik desen, model çağrılarını tek bir ağ geçidi katmanından geçirmektir. Bu katman merkezi günlük, önbellek, hız sınırı, kiracı veya kullanıcı başına dolar bütçesi, PII veya sır engelleme ve yedek model sağlar. OWASP 2025, hassas bilgi ifşasını 2. sıraya, sınırsız tüketimi ("denial of wallet") 10. sıraya koydu. Kiracı başına bütçe, ağ geçidinde değil kendi kimlik doğrulanmış katmanımızda zorlanmalıdır; ağ geçitleri uygulamanın gönderdiği meta veriye körü körüne güvenebilir.

### Kaynaklı bulgular

- Cloudflare AI Gateway harcama sınırları (2026-06-05, açık beta, tüm planlar):
  - Bütçe token cinsinden değil **dolar** cinsindendir ve hız sınırından ayrıdır.
  - Model, sağlayıcı ya da kullanıcı, takım, uygulama gibi özel özniteliklerle kapsamlanır.
  - Pencere sabit ya da kayan olabilir; günlük, haftalık veya aylık seçilebilir. Sınır aşılınca istek engellenir ya da yedek modele yönlendirilir.
  - **Gateway, gelen meta veriye güvenir ve doğrulayamaz.** Kimliğe bağlı kullanıcı bütçeleri kapalı betadadır.
  - Diğer özellikler: merkezi günlük (istek, token, maliyet), yanıt önbelleği, hız sınırı, içerik korkulukları, PII ve sırların modele ulaşmadan engellenmesi.
  - — [Cloudflare blog: AI Gateway spend limits](https://blog.cloudflare.com/ai-gateway-spend-limits/)
- LiteLLM (açık kaynak, kendi sunucunda barındırılabilir proxy) sanal anahtarlar üzerinden anahtar, kullanıcı, takım ve müşteri düzeyinde bütçe ve hız sınırı sunar. Portkey de kiracı başına sanal anahtar ve bütçe sunar. Bu bilgiler satıcı ve ikincil karşılaştırmalardan geliyor; resmî belgelerden doğrulanamadı. — [dev.to: virtual keys per tenant](https://dev.to/marcuswwchen/virtual-keys-per-tenant-ditching-our-custom-llm-billing-layer-2p7b); [Maxim: budget and rate limit architecture](https://getmaxim.ai/articles/budget-and-rate-limit-architecture-for-multi-tenant-llm-platforms/)
- Birden çok kaynakta öneri: dolar bütçeleri ile token veya istek hız sınırları ayrı ayrı ve hiyerarşik uygulanmalı. Tek düz bütçe çok kiracılı ortamda başarısız olur (satıcı görüşü). — [Maxim](https://getmaxim.ai/articles/budget-and-rate-limit-architecture-for-multi-tenant-llm-platforms/); [TrueFoundry: budgets and quotas](https://www.truefoundry.com/blog/ai-gateway-budgets-quotas)
- OWASP Top 10 for LLM Applications 2025:
  - LLM02 Hassas Bilgi İfşası, 2023'teki 6. sıradan 2. sıraya çıktı. Saldırgan olmadan da, sıradan bir kullanıcı başka bir kullanıcının verisini gördüğünde gerçekleşebilir. Önlemler: girdi ve çıktı temizleme, sızıntıyı engelleyen korkuluklar.
  - LLM10 Sınırsız Tüketim, eski DoS maddesinden türedi ve "denial of wallet" maliyet saldırılarını kapsar.
  - (İkincil özetler; resmî OWASP sayfası açılmadı.) — [Infosecurity Magazine](https://www.infosecurity-magazine.com/news/owasp-data-exposure-risk-ai/); [Tenable](https://www.tenable.com/blog/what-you-must-know-about-the-owasp-top-10-for-llm-applications-2025-update); [HackerOne](https://www.hackerone.com/ai/owasp-top-10-llms-2025)

### Çıkarımlar

- ORBIT'in 6.6 kararları sektör desenleriyle uyumlu: tek sağlayıcı, 10 $/ay tavan, adsız veri, günde 5 üretim. Bu kararlar sırasıyla dolar bütçesi, PII temizleme ve kullanıcı başına hız sınırı desenlerine karşılık geliyor.
- Kiracı ve kullanıcı bütçesi Deno API katmanında, doğrulanmış JWT'den türetilen kimlikle ve veritabanındaki sayaçla zorlanmalı. Cloudflare'in "meta veriye güvenir" uyarısı, bütçeyi istemcinin ya da ağ geçidi meta verisinin belirlemesine izin vermemek gerektiğini gösteriyor. Ağ geçidi (Cloudflare AI Gateway ya da kendi sunucumuzda LiteLLM) ikinci bir tavan ve günlük katmanı olarak eklenebilir.
- Taşınabilirlik ilkesi (madde 6) açısından: LiteLLM kendi sunucumuzda (Hetzner veya netcup) barındırılabilir. Cloudflare AI Gateway ise sağlayıcıya özgüdür. İkisi de OpenAI uyumlu ya da standart HTTP arayüzü sunduğu için bağımlılık sığ kalır.
- LLM çağrıları yavaş ve maliyetli olduğundan, kullanıcıyı bekletmemek, yeniden denemek ve sırayla bütçe düşmek için iş kuyruğu kullanılması yaygın bir desendir. Bu turda birincil kaynakla doğrulanmadı.
- Modele gönderilen veri, kullanıcının RLS altında zaten görebildiği verinin altkümesi olmalı. Bunu sağlamanın yolu, istemi hizmet anahtarıyla değil kullanıcı bağlamıyla okunan veriden kurmaktır; aksi hâlde LLM02'deki "kullanıcı başkasının verisini görür" senaryosu doğar.

### Eksikler

- Kong AI Gateway ve Portkey'in resmî belgeleri bu turda okunamadı. LiteLLM belge sayfası boş döndü.
- LLM çağrıları için asenkron kuyruk ve denetim günlüğü desenlerine dair birincil bir mühendislik yazısı (2024–2026) bulunamadı.

## 5. Eğitim sektörüne özgü konular: reşit olmayanların verisi (KVKK/GDPR), veri yerleşimi, denetim günlükleri

### Özet

Türkiye'de yurt dışına veri aktarımı, 2024 KVKK değişikliğiyle GDPR'a benzer üç kademeli bir yapıya geçti: yeterlilik kararı, uygun güvenceler (standart sözleşme vb.) ve arızi istisnalar. Standart sözleşme imzalandıktan sonra 5 iş günü içinde Kurum'a bildirilmelidir. Reşit olmayanların verisi ve eğitim SaaS'ı için denetim günlüğüne özgü birincil kaynak bu turda bulunamadı.

### Kaynaklı bulgular

- 7499 sayılı Kanun KVKK'nın 9. maddesini değiştirdi (Mart 2024). Değişiklik 1 Haziran 2024'te yürürlüğe girdi; açık rızayla aktarım için 1 Eylül 2024'e kadar geçiş süresi tanındı. Yapı üç kademelidir ve GDPR'a yakınlaştırılmıştır. — [CMS: Türkiye's personal data protection overhaul](https://cms.law/en/tur/legal-updates/turkiye-s-personal-data-protection-overhaul-new-era-for-cross-border-transfer-of-personal-data)
- Uygulama yönetmeliği 10 Temmuz 2024'te yayımlandı. Standart sözleşmeler (yönetmeliğin 14. maddesi) Kurul metniyle birebir kullanılır; yalnız seçmeli ya da alternatif maddeler seçilebilir. İmzadan sonra 5 iş günü içinde Kurum'a bildirim yapılır (Standart Sözleşme Bildirim Modülü). — [Mondaq: new regulation on cross border data transfer](https://www.mondaq.com/turkey/data-protection/1493588/new-regulation-on-cross-border-data-transfer-has-been-published); [Mondaq: standard contracts](https://www.mondaq.com/turkey/data-protection/1586136/matters-to-be-considered-in-standard-contracts-to-be-used-in-the-transfer-of-personal-data-abroad)
- Kaynaklar, işleyenden işleyene aktarımın kapsanıp kapsanmadığı gibi ayrıntılarda ayrışıyor; birincil metin (Resmî Gazete, kvkk.gov.tr) kontrol edilmeli. — [Slaughter and May](https://thelens.slaughterandmay.com/post/102jxqd/navigating-turkiyes-updated-international-data-transfer-rules-what-you-need-to)
- Azure: farklı coğrafi konumda saklama gerekliliği kiracıyı ayırma sebeplerinden biridir; paylaşılan veritabanında kiracıya özel bölge sunulamaz. — [Azure](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- Cloudflare AI Gateway, PII'nin modele ulaşmadan engellenmesini sunar. Bu, YZ sağlayıcısına (yurt dışı) aktarılan kişisel veriyi azaltmanın bir yoludur. — [Cloudflare](https://blog.cloudflare.com/ai-gateway-spend-limits/)

### Çıkarımlar

- Supabase Frankfurt (AB) ve Claude API (ABD) kullanımı KVKK'ya göre yurt dışı aktarımdır. Adsızlaştırma, yani modele kişisel veri göndermemek, YZ tarafındaki aktarım yükünü en çok azaltan önlemdir. Veritabanı için standart sözleşme ve 5 iş günlük bildirim, hukukçu kontrolüne konu olmalıdır. Bu, mevcut "hukuk taslak + hukukçu" kararıyla uyumlu.
- Tek havuz veritabanı, bütün kurumların aynı bölgede kalması demektir. Bir kurum Türkiye'de yerleşim şart koşarsa bu, §1'deki "özel stamp" (ayrı hücre) gerekçesine dönüşür.
- Denetim günlüğü için önerilen asgari yapı (çıkarım): kim, hangi kurumda, hangi kayıt ya da öğrenci üzerinde, ne yaptı. Günlükte kişisel veri düz metin olarak tutulmaz (AGENTS.md kuralı). YZ çağrılarında token ve maliyet tutulur, istem içeriği tutulmaz.

### Eksikler

- KVKK'da reşit olmayanların verisi ve veli rızası için özel bir hüküm ya da Kurul kararı birincil kaynakla doğrulanamadı. GDPR Madde 8'in (bilgi toplumu hizmetlerinde çocuğun rızası) Türk hukukundaki karşılığı bu turda bulunamadı.
- Eğitim SaaS'larının denetim günlüğü ve saklama süresi pratiğine dair birincil kaynak bulunamadı.
- Araç çağrısı sınırı nedeniyle MEB veya özel öğretim kurumları mevzuatı taranmadı.
