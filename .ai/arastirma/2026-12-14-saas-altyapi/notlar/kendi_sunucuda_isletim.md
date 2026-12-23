# Kendi sunucusunda üretim SaaS işletimi (VPS/adanmış sunucu: Hetzner, netcup, OVH)

> Kapsam: 1–2 kişilik ekip, tek sunucuda kendi kurduğu Supabase (Postgres, PostgREST, GoTrue, Realtime) + Deno API katmanı, ~700 eşzamanlı kullanıcı, ileride 2–3 sunucu.
> Araştırma tarihi: 2026-12-15. Kaynakların çoğu blog/satıcı içeriğidir; birincil (resmî belge) olanlar ayrıca belirtildi. Hetzner fiyatları 15 Haziran 2026'da kökten değişti; eski fiyat tablolarına güvenilmemeli.

## 1. Dağıtım seçenekleri (Compose, Kamal, Coolify/Dokku/CapRover, Nomad, k3s/K8s), kesintisiz dağıtım ve göçler

### Takeaway

Tek sunucu–birkaç sunucu ölçeğinde küçük ekiplerin fiilen kullandığı şey düz Docker Compose, Kamal veya Coolify/Dokploy türü bir PaaS'tır; Kubernetes bu ölçek için genelde "fazla" sayılıyor (ama bu görüşün kaynaklarının çoğu satıcı). Kesintisiz dağıtımın özü araçtan bağımsızdır: sağlık kontrolünden geçmeden trafiği yeni konteynere çevirmemek ve göçleri geriye uyumlu (expand/contract) yazmak.

### Cited Findings

- Kamal'ın temel çekiciliği: sunucuda uygulama ve küçük bir ters vekil (kamal-proxy) dışında hiçbir şey koşmaz; karşılaştırma tablosunda karmaşıklık "düşük", Kubernetes "çok yüksek" — [DEV: Self-hosted deployment tools compared](https://dev.to/ameistad/self-hosted-deployment-tools-compared-coolify-dokploy-kamal-dokku-and-haloy-2npd); [Coolify karşılaştırma sayfası](https://coolify.io/compare/coolify-vs-dokploy-vs-caprover-vs-dokku-vs-kamal)
- Coolify en yaygın seçenek (50.000+ GitHub yıldızı); kendi karşılaştırmasına göre ~2 GB RAM ister, Swarm desteği kullanımdan kaldırıldı, roller yalnız takım düzeyinde — [Coolify compare](https://coolify.io/compare/coolify-vs-dokploy-vs-caprover-vs-dokku-vs-kamal) (satıcı kaynağı)
- Kamal'ı düz VM'lerde bir monolit veya birkaç servis için yeterli, kendi yönetilen Kubernetes'i ~10 mühendis ölçeğinde bile çoğunlukla fazla bulan görüş — [Qovery](https://www.qovery.com/blog/kubernetes-alternatives-small-team-no-cluster-management) (satıcı; kendi ürününü öne çıkarıyor)
- Kubernetes veritabanı vb. servisleri kendiliğinden getirmez; bunları yine kendiniz işletirsiniz — [itechguides: Coolify vs Kubernetes](https://www.itechguides.com/coolify-vs-kubernetes-which-should-you-self-host-on/)
- Gerçek bir Hetzner+Kubernetes SaaS anlatımı (Gimlet.io): 99,5% erişilebilirlik yılda ~1,83 gün kesinti demektir — [HackerNoon](https://hackernoon.com/the-how-and-why-of-building-our-saas-platform-on-hetzner-and-kubernetes)
- Kubernetes'siz örnek: Hetzner bare metal üzerinde Proxmox+ZFS, FastAPI+PostgreSQL, GitHub webhook ile dağıtım — [IndieHackers](https://www.indiehackers.com/post/i-built-a-gdpr-compliant-eu-cloud-hosting-company-on-bare-metal-heres-what-i-learned-ef52666277)
- Kamal 2: kamal-proxy (Go) Traefik'in yerini aldı, bağlantı boşaltmayı (draining) yapar; akış = yeni konteyneri başlat → sağlık kontrolünü (ör. `/up`) geçmesini bekle → trafiği çevir — [kamal-proxy GitHub](https://github.com/basecamp/kamal-proxy); [37signals: Kamal 2](https://dev.37signals.com/kamal-2/); [slicker.me](https://slicker.me/rails/kamal2-thruster-deploys.html)
- `kamal rollback` konteyneri geri çevirir ama göçleri geri almaz → göçler geriye uyumlu olmalı; HN yorumu göçleri dağıtımdan ayırmayı öneriyor — [stanza.dev](https://www.stanza.dev/courses/rails-deployment-devops/kamal-deployment/rails-deployment-zero-downtime-deploys); [HN](https://news.ycombinator.com/item?id=41608350)
- "Kamal sağlıklı dedi, kullanıcılar kapalı dedi" başlıklı vaka: sağlık kontrolü gerçek bağımlılıkları sınamıyorsa yanlış güven verir — [levelup.gitconnected](https://levelup.gitconnected.com/kamal-said-healthy-my-users-said-down-b18a411e4ecc) (üyelik duvarı; yalnız başlık doğrulandı)
- Expand/contract sırası: yeni sütunu nullable/varsayılanlı ekle → partiler hâlinde doldur → okumaları yeni sütuna çevir → eski sütunu sonraki sürümde sil — [Encore: zero-downtime deployment](https://encore.dev/articles/zero-downtime-deployment)
- Kendi platformunu işletmek "platform ekibi olmak" demektir (EC2'den Hetzner'e taşınan ekibin notu) — [DEV/pickuma](https://dev.to/pickuma/hetzner-cloud-review-why-developers-are-leaving-aws-for-european-bare-metal-50gg)

### Inferences

- Kendi kurulan Supabase zaten çok konteynerli bir Docker Compose yığını olarak gelir; bunu Kamal/K8s'e çevirmek kazançtan çok iş getirir. Makul yol: Supabase yığını Compose'da (sürüm sabitlenmiş imaj etiketleriyle), uygulama/Deno katmanı ya Compose + sağlık kontrollü sıralı yeniden başlatma ya da Kamal/Coolify ile. Kullanıcının mevcut sunucusunda Coolify zaten kurulu (proje belleği), bu da uygulama katmanı için doğal aday.
- 2–3 sunucuya geçişte Kubernetes yerine "rol başına sunucu" (DB sunucusu + uygulama sunucusu + yedek/replika) en az iş getiren ölçekleme biçimi gibi görünüyor; Kamal çok sunuculu rolleri doğrudan destekler.
- Göçler için kural: her göç bir önceki uygulama sürümüyle de çalışmalı; geri alma = uygulamayı geri almak, şemayı değil.

### Gaps

- Kamal/Coolify'dan "pişman olup ayrılan" ekiplere dair birinci elden, güvenilir anlatı bulunamadı; sonuçlar çoğunlukla satıcı karşılaştırmaları.
- Nomad için 2023–2026 küçük ekip deneyimi aranmadı/bulunamadı.
- Kamal 2'nin `deploy_timeout` varsayılanı (30 sn iddiası) resmî belgede doğrulanamadı.

## 2. Postgres işletimi: ayar, havuzlama, izleme, yedek/PITR, tatbikat, RPO/RTO, HA

### Takeaway

Bilinen başlangıç kuralları: shared_buffers ≈ RAM'in %25'i (20–40% aralığı), effective_cache_size ≈ RAM'in %50–75'i, work_mem küçük tutulur (bağlantı × sorgu başına birden fazla kez harcanır), NVMe'de random_page_cost ≈ 1.1; bağlantılar havuzlayıcı arkasında az sayıda tutulur. Yedekte profesyonel standart WAL arşivli araç (pgBackRest/WAL-G/Barman) + uzak (S3) depo + düzenli geri yükleme tatbikatıdır; Patroni ancak manuel 5–30 dk'lık devralma kabul edilemezse değer.

### Cited Findings

**Ayar (tuning)**

- shared_buffers için RAM'in %20–40'ı, work_mem için %1–5'i; "her sorgu work_mem'i birden fazla kez isteyebilir" uyarısı — [Uptrace](https://bun.uptrace.dev/postgres/performance-tuning.html)
- shared_buffers için toplam belleğin %25–40'ı — [EDB](https://enterprisedb.com/postgres-tutorials/comprehensive-guide-how-tune-database-parameters-and-configuration-postgresql)
- effective_cache_size = shared_buffers + işletim sistemi sayfa önbelleğinin tahmini (planlayıcı ipucu, bellek ayırmaz) — [PostgreSQL wiki: Tuning Your PostgreSQL Server](https://wiki.postgresql.org/wiki/Tuning_Your_PostgreSQL_Server)
- Cybertec pgconfigurator: random_page_cost varsayılanı 4.0 dönen disk varsayar; NVMe için 1.1, SSD için 1.5 önerir; jit'i "büyük analitik sorgular için" diye tanımlar (OLTP için açık bir değer önermiyor) — [Cybertec pgconfigurator v2 docs](https://v2.pgconfigurator.cybertec-postgresql.com/docs/tuning); [parametreler](https://pgconfigurator.cybertec-postgresql.com/docs/parameters) (sayfa doğrudan okunamadı, 403; arama özetinden)
- PostGIS atölyesi: SSD için random_page_cost 1.0 — [PostGIS workshop](https://postgis.net/workshops/postgis-intro/tuning.html)
- Somut OOM örneği: 16 GB RAM, 4 GB shared_buffers, work_mem=200MB ve max_connections=700 → işletim sisteminden "out of memory" ihtimali yüksek — [Redgate Simple Talk](https://www.red-gate.com/simple-talk/databases/postgresql/when-parameter-tuning-is-not-the-answer/)

**Havuzlama (Supabase kendi kurulumu)**

- Kendi kurulan Supabase'te Supavisor varsayılan olarak açık; isteğe bağlı PgBouncer geçersiz kılması aynı 6543 portunda transaction modunda çalışır ve aynı değişkenleri kullanır — [Supabase: Self-hosting / Accessing Postgres](https://supabase.com/docs/guides/self-hosting/accessing-postgres) (birincil)
- `POOLER_DEFAULT_POOL_SIZE` (varsayılan 20) havuz başına Postgres bağlantısı; `max_connections` eksi diğer servislere ayrılanların altında tutulmalı; `POOLER_DB_POOL_SIZE` (varsayılan 5) iç meta havuzu — [aynı kaynak](https://supabase.com/docs/guides/self-hosting/accessing-postgres)
- Transaction modunda hazırlanmış ifadeler (prepared statements), SET, LISTEN/NOTIFY, advisory lock gibi oturum düzeyi özellikler desteklenmez → bunlar için session modu — [Supavisor FAQ](https://supabase.com/docs/guides/troubleshooting/supavisor-faq-YyP5tI); [Pooling and limits](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)
- PostgREST kendi iç havuzunu kullanır (havuzlayıcıdan geçmez); Supabase, REST istemcisi kullanılırken bağlantıların ~%40'ının uygulamaya bırakılmasını öneriyor — [Supavisor FAQ](https://supabase.com/docs/guides/troubleshooting/supavisor-faq-YyP5tI); [SQLAlchemy with Supabase](https://supabase.com/docs/guides/troubleshooting/using-sqlalchemy-with-supabase-FUqebT)

**İzleme**

- pg_stat_statements `shared_preload_libraries` ile yüklenir (yeniden başlatma gerekir); önerilen: `pg_stat_statements.max = 10000`, `track = 'all'`, büyük sürümlerden sonra sıfırlama — [DEV: slow query log](https://dev.to/philip_mcclarence_2ef9475/postgresql-slow-query-log-finding-fixing-your-slowest-queries-2n4d)
- pganalyze başlangıç ayarı: `log_min_duration_statement = 1000`, `log_lock_waits = on`; üretimde `log_statement = all` önerilmez; 250–1000 ms aralığı da öneriliyor — [pganalyze: Tuning log config](https://pganalyze.com/docs/log-insights/setup/tuning-log-config-settings)
- log_lock_waits yalnız `deadlock_timeout`'tan (varsayılan 1 sn) uzun beklemeleri yazar — [pganalyze](https://pganalyze.com/docs/log-insights/setup/tuning-log-config-settings)
- auto_explain varsayılan olarak hiçbir şey yazmaz; en az `auto_explain.log_min_duration` ayarlanmalı; pganalyze 1000 ms + JSON biçimi öneriyor; `log_analyze = on` gerçek süreleri ölçer ama ek yük getirir — [PostgreSQL docs: auto_explain](https://www.postgresql.org/docs/17/auto-explain.html); [pganalyze auto_explain](https://pganalyze.com/docs/explain/setup/heroku/03_review_settings)

**Yedek, PITR, tatbikat**

- pgBackRest S3 deposu örneği: `repo1-type=s3`, bucket/endpoint/anahtar, `compress-type=zst`, `compress-level=6` — [DEV: pgBackRest S3 backups](https://dev.to/vmihailenco/pgbackrest-postgresql-s3-backups-1273)
- zst desteği pgBackRest v2.27'den beri; `repo1-retention-full=2` ise en eski yedeğin silinmesi için 3 tam yedek gerekir; `archive-async=y` WAL'i yerelde kuyruklayıp ayrı süreçte gönderir — [pgBackRest configuration](https://pgbackrest.org/configuration.html)
- Önce RPO ve RTO seçilir; ikisi bağımsızdır (replikasyon RTO'yu, hızlı geri yükleme RPO'yu düşürmez). PITR tipik: RPO dakikalar, RTO saatler; örnek hedef 15 dk veri kaybı / 60 dk'da hizmete dönüş — [tessl: Postgres disaster recovery](https://tessl.io/registry/alonso-skills/postgres/files/references/90-disaster-recovery.md); [DEV/beefedai](https://dev.to/beefedai/backup-and-disaster-recovery-strategies-for-postgresql-ee2)
- Tatbikat sıklığı: en az üç ayda bir; atılabilir bir makineye geri yükle, sunucuyu başlat, veriyi doğrula, geçen süreyi RTO ile karşılaştır; son başarılı tatbikat 90 günden eskiyse yedek "bir hipotezdir" — [tessl](https://tessl.io/registry/alonso-skills/postgres/files/references/90-disaster-recovery.md)
- Kestra PITR tatbikat şablonu: geri yükleme RTO'yu aşarsa kontroller geçse bile tatbikat başarısız sayılır; en son ana değil seçilmiş bir hedef zamana geri yüklenir — [Kestra blueprint](https://kestra.io/blueprints/postgres-pitr-restore-drill)
- PITR geri yüklemesi pgBackRest'te hedef zamanla yapılır (`--type=time --target="..."`) — [DEV: PITR with pgBackRest](https://dev.to/philip_mcclarence_2ef9475/postgresql-point-in-time-recovery-with-pgbackrest-1cg6); [pgBackRest command reference](https://pgbackrest.org/command.html)
- ~50 GB altı küçük veritabanlarında günlük pg_dump çoğu zaman yeterli; daha sıkı RPO/RTO için WAL arşivi gerekir — [tessl](https://tessl.io/registry/alonso-skills/postgres/files/references/90-disaster-recovery.md)
- pgBackRest ve Barman karşılaştırması — [Severalnines](https://severalnines.com/blog/automating-backups-and-disaster-recovery-in-postgresql-at-scale-pgbackrest-vs-barman/)

**Yüksek erişilebilirlik**

- "Replika yedek değildir": hem birincili hem replikayı etkileyen hatalar ve insan hatası (yanlışlıkla DROP TABLE) için yedek şart — [Percona HA docs](https://docs.percona.com/postgresql/18/solutions/high-availability.html)
- Katmanlı model: Katman 0 tek düğüm, Katman 1 + site dışı yedek…; "ekibinizin bakamayacağını kurmayın" — [USENIX SREcon26 slaytları](https://www.usenix.org/system/files/sre26amer_slides_shahid.pdf)
- Patroni dağıtık bir yapılandırma deposuna (ör. 3 üyeli etcd) dayanır; getirisi otomatik lider seçimi; onsuz devralma pratik bir ekip ve iyi bir yönergeyle 5–30 dk sürer — [DEV: Patroni failover patterns](https://dev.to/philip_mcclarence_2ef9475/postgresql-high-availability-patroni-replication-and-failover-patterns-4f6k)
- Patroni yeni replikaları pg_basebackup yerine pgBackRest yedeğinden kurabilir — [Patroni deployment patterns, PGConf.EU 2024](https://postgresql.eu/events/pgconfeu2024/sessions/session/5892/slides/544/patroni-deployment-patterns.pdf)

### Inferences

- 16 GB RAM'li bir sunucu için (ör. netcup RS 2000 G12.5, aynı makinede Supabase'in diğer servisleri de koşarken) mantıklı başlangıç: shared_buffers 3–4 GB, effective_cache_size 8–10 GB, work_mem 8–16 MB, maintenance_work_mem 512 MB–1 GB, random_page_cost 1.1, max_connections 100–200 (havuzlayıcı arkasında), jit = off (OLTP; kısa sorgularda derleme maliyeti kazançtan büyük olabilir — bu son nokta kaynakla doğrulanmadı, yaygın uygulama). Kesin değerler pgtune/pgconfigurator ile "aynı sunucuda başka servisler var" payı düşülerek üretilmeli.
- Supabase kendi kurulumunda bağlantı bütçesi üç kalemdir: PostgREST iç havuzu + Supavisor havuzları + GoTrue/Realtime/storage/yönetim; toplam `max_connections`'un altında kalmalı. Proje belleğinde yerelde PostgREST havuzunun 10 olduğu not edilmiş; ~700 kullanıcı için bu ilk darboğaz adayıdır ve yük testiyle ayarlanmalı.
- Küçük ekip için önerilen düzen: pgBackRest (veya WAL-G) ile haftalık tam + günlük artımlı + sürekli WAL arşivi, uzak S3 uyumlu depoya (farklı sağlayıcı/bölge), şifreli; RPO ≈ 1–5 dk (archive_timeout ile), RTO hedefi ≈ 1 saat; aylık/üç aylık otomatik geri yükleme tatbikatı süresi ölçülerek. Tek sunucu döneminde Patroni yerine "sıcak bekleyen akış replikası + elle devralma yönergesi" orta yol; Patroni ancak 3 düğüm (etcd çoğunluğu için) olduğunda anlamlı.

### Gaps

- Cybertec'in doğrudan jit ve shared_buffers önerisi sayfa 403 verdiği için okunamadı; arama özetindeki "2× shared_buffers, 16 GB tavan" ifadesi bağlamdan koparılmış görünüyor (muhtemelen başka bir parametreye ait) ve kullanılmamalı.
- PostgREST'in kendi kurulumdaki havuz değişkeni (`PGRST_DB_POOL`) resmî Supabase self-host belgesinde doğrulanmadı.
- Hetzner Object Storage'ın pgBackRest ile kullanım ayarı/uç noktası bulunamadı.
- WAL-G için ayrıntılı 2024–2026 kaynak aranmadı.

## 3. Gözlemlenebilirlik yığını (Prometheus + Grafana + Loki/Alloy, OpenTelemetry, uptime, uyarı)

### Takeaway

Küçük ekip için asgari yığın: node_exporter + postgres_exporter + cAdvisor → Prometheus (kısa saklama) → Grafana; günlükler için Loki + Grafana Alloy (Promtail'in halefi); dışarıdan bağımsız bir uptime denetleyicisi. En büyük bellek kalemi Prometheus'tur; saklama süresi ve kazıma aralığı ana kaldıraçtır. Birçok kaynak izleme yığınını üretim sunucusunun dışında tutmayı öneriyor (sunucu düşünce izleme de düşmesin diye).

### Cited Findings

- Prometheus saklamasını 15 günden 5 güne indirmek belleği ~%70 düşürdü; 30 sn yerine 60 sn kazıma aralığı baskıyı daha da azalttı — [januschung DevOps Odyssey](https://januschung.github.io/devops-odyssey/oci-k3s-monitoring)
- Alloy tek konteynerde hem metrik hem günlük toplar, ayrı Prometheus Agent ve Promtail'in yerini alır — [DEV/sakonn](https://dev.to/sakonn/part-5-full-observability-for-free-grafana-alloy-prometheus-and-loki-5a2l)
- Örnek kaynak sınırları: Alloy 128Mi istek/512Mi sınır, Grafana 256Mi/1Gi, Loki 512Mi/1Gi — [januschung](https://januschung.github.io/devops-odyssey/oci-k3s-monitoring)
- Tam Grafana/Prometheus yığını ayrı izleme sunucusunda ~400–600 MB; üretim VPS'inde koşturulmaması önerilir — [RamNode guide](https://ramnode.com/guides/series/monitoring/grafana-prometheus)
- Başka bir kaynak Prometheus+Loki+Grafana için 8 GB RAM (Prometheus 3 GB) öneriyor; tahminler iş yüküne göre çok değişiyor — [datazone.de](https://datazone.de/en/aktuelles/grafana-prometheus-loki-stack-self-hosted/)
- Tek VPS rehberi: node_exporter (port 9100), bellek uyarısını MemFree yerine MemAvailable üzerinden yaz — [3h4x: Prometheus Grafana single VPS](https://3h4x.github.io/tech/2022/09/20/prometheus-grafana-single-vps)
- Better Stack olayı, izleme/gözetim trafiğinin sağlayıcının kötüye kullanım algılayıcısını tetikleyebileceğini gösteriyor (bkz. §6) — [Better Stack](https://betterstack.com/blog/hetzner-locks-our-servers/)

### Inferences

- 700 eşzamanlı kullanıcılı tek sunucu için: Prometheus saklama 7–15 gün, kazıma 15–30 sn; Loki saklama 7–14 gün; toplam ~1–2 GB RAM pay ayrılmalı. Daha iyisi: izleme yığınını ucuz ikinci bir küçük VPS'e (veya mevcut ortak/yan sunucuya) koymak; üretim sunucusunda yalnız exporter'lar ve Alloy kalsın.
- Asgari uyarı seti (SRE pratiği, kaynakla doğrulanmadı): sunucu erişilemez (dış uptime), HTTP 5xx oranı, p95 gecikme eşiği, disk doluluğu > %80, MemAvailable < %10, Postgres bağlantı sayısı > %80 max_connections, WAL arşiv hatası / son başarılı yedek > 26 saat, TLS sertifika bitişi < 14 gün.
- OpenTelemetry iz (trace) toplama bu ölçekte isteğe bağlı; Deno uygulamasında OTel → Alloy → Tempo eklenebilir ama ilk aşama için metrik + günlük yeterli.

### Gaps

- node_exporter / postgres_exporter / cAdvisor için ölçülmüş bellek ayak izi bulunamadı.
- Barındırılan uptime hizmetleri (Better Stack, UptimeRobot, Healthchecks.io) karşılaştırması ve OTel'in Deno'da üretim deneyimi araştırılmadı.

## 4. Güvenlik sertleştirme (güvenlik duvarı, SSH, fail2ban, otomatik güncelleme, TLS, sırlar, DDoS, gürültülü komşu)

### Takeaway

Kendi sunucuda en sık ve en pahalı hata Docker'ın yayımlanan portlarının UFW'yi atlamasıdır: iç servisler (Postgres 5432, havuzlayıcı 6543, Studio, Prometheus) yalnız 127.0.0.1'e veya iç Docker ağına bağlanmalı. Temel set: yalnız anahtarla SSH, root girişi kapalı, fail2ban, unattended-upgrades, Cloudflare arkasında köken (origin) yalnız Cloudflare'den gelen bağlantıyı kabul etsin (Authenticated Origin Pulls + IP izin listesi).

### Cited Findings

- Docker'ın yayımlanan port kuralları NAT/FORWARD zincirinden geçer; UFW'nin INPUT kuralları bu trafiği hiç görmez → `ufw deny` yayımlanan portu kapatmaz — [DEV/alanwest](https://dev.to/alanwest/why-docker-bypasses-ufw-and-how-to-actually-lock-it-down-26ep); [Baeldung](https://www.baeldung.com/linux/docker-container-published-port-ignoring-ufw-rules); [docker/for-linux#690](https://www.github.com/docker/for-linux/issues/690)
- Çözümler: port eşlemeyi `127.0.0.1:` önekiyle bağlamak (en basit); ya da Docker'ın operatör kuralları için ayırdığı `DOCKER-USER` zinciri, ör. `iptables -I DOCKER-USER -p tcp --dport 6379 ! -s <IP> -j DROP`; IPv6 için ip6tables'ta da tekrarla; kalıcılık için `/etc/ufw/after.rules`; dışarıdan port taramasıyla doğrula — [DEV/alanwest](https://dev.to/alanwest/why-docker-bypasses-ufw-and-how-to-actually-lock-it-down-26ep); [virtua.cloud: 4 tested solutions](https://www.virtua.cloud/learn/en/tutorials/docker-ufw-firewall-fix-vps)
- ufw-docker aracı `/etc/ufw/after.rules`'ı düzenleyip konteyner başına kural CLI'si sağlar — [chaifeng/ufw-docker](https://hub.docker.com/r/chaifeng/ufw-docker-agent)
- SSH: Ed25519 anahtarları; Ubuntu 26.04 bulut imajlarında parola girişi varsayılan kapalı (kontrol edilmeli); root girişinin reddedildiğini doğrula — [computingforgeeks: Harden Ubuntu 26.04](https://computingforgeeks.com/harden-ubuntu-2604-server/); [DEV/hostnextra](https://dev.to/hostnextra/secure-ssh-on-ubuntu-2604-with-ssh-keys-and-fail2ban-31bm)
- fail2ban: günlükleri izleyip tekrarlı başarısız SSH girişlerini geçici yasaklar; Ubuntu 26.04 depolarında 1.1.0; Debian tabanlılarda SSH jail'i çoğunlukla varsayılan açık — [computingforgeeks](https://computingforgeeks.com/harden-ubuntu-2604-server/); [Tencent techpedia](https://www.tencentcloud.com/techpedia/143996)
- unattended-upgrades 26.04'te varsayılan açık; `/etc/apt/apt.conf.d/20auto-upgrades` kontrol, otomatik yeniden başlatma `50unattended-upgrades`'te, `unattended-upgrade --dry-run --debug` ile sınama — [computingforgeeks](https://computingforgeeks.com/harden-ubuntu-2604-server/)
- Cloudflare Authenticated Origin Pulls: global AOP yalnız isteğin Cloudflare ağından geldiğini garanti eder (herhangi bir Cloudflare müşterisinden de olabilir); bölge düzeyi/hostname başına AOP özel sertifikayla daha sıkı; SSL modu Off/Flexible ise çalışmaz; kökende nginx `ssl_verify_client on`; önce kurulumun çalıştığını doğrula sonra zorunlu kıl; köken IP'sine doğrudan istekle sınayın — [Cloudflare docs: AOP](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/); [explanation](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/explanation/); [Cloudflare blog](https://blog.cloudflare.com/protecting-the-origin-with-tls-authenticated-origin-pulls/)
- Paylaşılan VPS'te Docker güvenliği (konteyner yalıtımı, port bağlama) — [DEV/jonesrussell](https://dev.to/jonesrussell/docker-security-on-a-shared-vps-1caj)

### Inferences

- Supabase kendi kurulumunda dışarıya yalnız 443 (Kong/Caddy/Traefik) ve SSH açık olmalı; Studio/Postgres/havuzlayıcı/Prometheus yalnız WireGuard/Tailscale veya SSH tüneli üzerinden. Hetzner/netcup'ın sağlayıcı düzeyindeki güvenlik duvarı (varsa) ana makine güvenlik duvarından bağımsız ikinci katman olarak kullanılmalı; Docker atlatması orada geçerli değildir (bu çıkarım; sağlayıcı belgesiyle doğrulanmadı).
- TLS: Cloudflare arkasında "Full (strict)" + Cloudflare Origin CA sertifikası veya Caddy/Traefik'in Let's Encrypt'i; Coolify zaten Traefik/Caddy getiriyor.
- Sırlar: .env dosyaları git dışı + `chmod 600`; birden fazla sunucuya geçince SOPS (age anahtarıyla) git'te şifreli sır tutmanın yaygın küçük ekip yolu — bu madde için 2023–2026 kaynak bulunamadı.
- Gürültülü komşu yalıtımı: Compose'da `mem_limit`/`cpus` ile her servise tavan (özellikle Realtime, Deno, izleme); Postgres'e ayrılan belleği diğer konteyner sınırlarının toplamı aşmamalı; paylaşımlı vCPU yerine adanmış çekirdek (netcup RS, Hetzner CCX) "çalınan CPU"yu (steal) ortadan kaldırır.

### Gaps

- SOPS / Docker secrets / Infisical karşılaştırmasına dair güncel kaynak toplanmadı.
- Hetzner/netcup DDoS korumasının sınırları ve Cloudflare önünde L7 hız sınırlama ayarları araştırılmadı.
- Tam `sshd_config` direktif listesi kaynakla doğrulanmadı (yaygın set: `PasswordAuthentication no`, `PermitRootLogin prohibit-password|no`, `KbdInteractiveAuthentication no`, `AllowUsers ...`).

## 5. Yük testi ve kapasite planlama yöntemi

### Takeaway

Profesyonel yöntem: (1) eşzamanlı kullanıcıyı Little yasasıyla istek/saniyeye çevir, (2) k6'da açık model (`ramping-arrival-rate`) ile adım adım artan "kırılma noktası" testi koş, (3) p95/p99 ve hata oranı eşiğinin bozulduğu "dirsek" noktasını bul, (4) zirve yükü o kapasitenin altında bırakacak pay ayır (Google SRE: bir planlı + bir plansız kesintiye rağmen zirveyi taşıyacak N+2). Ölçüm, varsayımın yerine geçer.

### Cited Findings

- Kapalı döngü modeli: istek/sn = kullanıcı / (yanıt süresi + düşünme süresi); örnek: 2.800 kullanıcı, 1 sn yanıt, 3 sn düşünme → 700 istek/sn. Verim önce tepe yapıp sonra düşer; o nokta pratik kapasitedir — [Oracle docs](https://docs.oracle.com/cd/E19636-01/819-2560/abfcj/index.html)
- Little yasası L = λW; hedef için gereken kullanıcı sayısına yanıt süresi artışına karşı ~%20 pay eklenmesi önerisi — [Microsoft Tech Community](https://techcommunity.microsoft.com/blog/testingspotblog/little-law-of-queuing-theory-and-how-it-impacts-load-testers/367620)
- Ters hesap: 500 istek/sn, 200 ms yanıt, 1 sn düşünme → ~600 sanal kullanıcı — [Postman RPS calculator](https://www.postman.com/tools/rps-calculator)
- Little yasası ortalama W kullanır; boyutlandırmada P90/P95/P99'a da bakılmalı; model gecikmenin sabit kaldığını varsayar, gerçek sistemler kuyruklanır — [Workload Modelling tutorial](https://angshumanbasak.github.io/ApacheJMeterTutorials/WorkloadModelling&Little'sLaw.html)
- Kapalı vs açık model ayrımı ve gerçekçi web trafiği üretme — [arXiv 1607.05356](https://arxiv.org/pdf/1607.05356)
- k6 kırılma noktası testi: sistem bozulsa da yük artmaya devam ettiği için `ramping-arrival-rate` önerilir; yükü kademeli artır (ani artış nedenini/zamanını bulmayı zorlaştırır); elastik bulut ortamında test etme ("yalnız faturanızın sınırını bulursunuz") — [Grafana k6 docs: Breakpoint testing](https://grafana.com/docs/k6/latest/testing-guides/test-types/breakpoint-testing/) (birincil)
- Örnek betik: startRate 0, timeUnit 1s, preAllocatedVUs 500, maxVUs 1000, 10 dk'da 200 iter/sn'ye rampa; `http_req_failed: rate<0.20` eşiği `abortOnFail` + `delayAbortEval: 30s`; örnek `p(95)<2000`. Durma anındaki istek hızı = bu betik ve eşiklerle yaklaşık tavan, evrensel maksimum değil — [Grafana Learning Path: build breakpoint script](https://grafana.com/docs/learning-paths/find-k6-limits/build-breakpoint-script/); [run breakpoint test](https://grafana.com/docs/learning-paths/find-k6-limits/run-breakpoint-test/); [Grafana blog](https://grafana.com/blog/2024/01/30/breakpoint-testing/)
- Google SRE: N+2 = zirve trafiği eşzamanlı bir planlı ve bir plansız kesintide de kabul edilebilir deneyimle taşıyacak kadar kaynak; kaynak/kapasite oranını gelenekle değil yük testiyle belirle — [Google SRE book, Appendix B](https://sre.google/sre-book/service-best-practices/) (birincil)
- Örnek N+2: zirve, bir görev güncellemesi + bir makine arızası sırasında da karşılanabilmeli; ayrılan pay test edilmeli, varsayılmamalı — [OneUptime: headroom](https://oneuptime.com/blog/post/2026-09-08-capacity-headroom-growth-maintenance-node-failure/view) (ikincil)

### Inferences

- ~700 eşzamanlı kullanıcı için kaba model: eğitim SaaS'ında düşünme süresi 5–15 sn varsayılırsa (bir ekran → birkaç API çağrısı) 700/(0,2+10) ≈ 70 ekran/sn; ekran başına 3–5 PostgREST/RPC çağrısı → ~200–350 istek/sn tepe. Bu varsayım (düşünme süresi, ekran başına çağrı) gerçek erişim günlüklerinden ölçülmeli.
- Tek sunucuda N+2 uygulanamaz; eşdeğeri "zirvede CPU < %50–60, p95 hedefin altında, kırılma noktası zirvenin ≥ 2 katı" kuralıdır. Kırılma noktası testi sonucu zirve RPS'nin 2 katından düşükse ya optimizasyon ya dikey büyütme yapılmalı.
- Dirsek tespiti pratiği: k6 sonuçlarını Prometheus/Grafana'ya akıt, istek hızı arttıkça p95 ve hata oranını aynı grafikte izle; p95'in taban değerinin ~2 katına çıktığı veya hataların %1'i aştığı hız "dirsek" kabul edilir (bu eşikler kaynakla doğrulanmadı; ekip hedefi olarak seçilmeli). Testler üretim kopyası bir sunucuda, gerçek RLS ve gerçek veri hacmine yakın veriyle, Cloudflare dışından ve ayrı bir yük üretici makineden koşulmalı.
- Proje zaten T2/T3 kapsamında sunucuda k6 kuyruğu koşturuyor (bellek); bu yöntem mevcut işe doğrudan oturuyor.

### Gaps

- "Zirvede CPU %50–60 altı" kuralının birincil/otoriter kaynağı bulunamadı (yaygın uygulama ama alıntılanabilir değil).
- Gatling ile karşılaştırma ve eğitim SaaS'larına özgü düşünme süresi verisi bulunamadı.
- SRE kitabının kapasite bölümünde somut yüzde pay rakamı bulunamadı.

## 6. Hetzner/netcup fiyat ve özellikleri, gerçek kullanıcı deneyimleri

### Takeaway

Hetzner 15 Haziran 2026'da bulut (özellikle CPX/CCX) fiyatlarını yeni siparişlerde %100–175 artırdı ve adanmış sunucuları sabit -1/-2/-3 varyantlarına geçirdi; eski karşılaştırma tablolarının hepsi geçersiz. netcup RS (adanmış çekirdekli KVM) fiyat/performansta öne çıkıyor. Gerçek deneyimlerde ortak tema: fiyat/performans çok iyi; ama tek makinede donanım yedekliliği yok, destek sınırlı ve sağlayıcı hesabı/sunucuyu kilitleyebilir → yedek başka sağlayıcıda, altyapı taşınabilir tutulmalı.

### Cited Findings

**Hetzner (15 Haziran 2026 sonrası, Almanya, aylık, KDV hariç, yeni sipariş)**

- CX23 €3,99 → €5,49; CAX11 €4,49 → €5,99; CPX22 €7,99 → €19,49 (+%143,9); CPX52 €36,49 → €100,49 (+%175,4); CCX13 (adanmış vCPU) €15,99 → €42,99 (+%168,9); CCX63 €374,49 → €853,49 — [WZ-IT](https://wz-it.com/en/blog/hetzner-price-increase-june-2026-cpx-ccx-alternatives/)
- Artış yalnız yeni sipariş ve yeniden boyutlandırmada; mevcut sunucular fiyatını korur; CX/CAX 1 Ekim 2026 itibarıyla "şu an mevcut değil"; Server Auction donanımı muaf — [WZ-IT](https://wz-it.com/en/blog/hetzner-price-increase-june-2026-cpx-ccx-alternatives/)
- CCX53 (32 adanmış vCPU) €249,99 → €533,49; vCPU başına maliyet CCX ~€16,67–21,50, paylaşımlı CPX ~€8,12–11,49 — [Findstack](https://findstack.com/resources/hetzner-price-increase-2026); [Northflank](https://northflank.com/blog/hetzner-cloud-server-price-increases); [Better Stack Hetzner review 2026](https://betterstack.com/community/guides/web-servers/hetzner-cloud-review/)
- Adanmış (bare metal): Hetzner fiyat düzenleme sayfası AX42-1 için €97,30/ay + €49 kurulum (Falkenstein/Helsinki) gösteriyor; aynı sayfanın başka bir anlık görüntüsü €187,30 + €94 diyor — çelişkili, canlı fiyat listesinden doğrulanmalı. 2024 lansmanında AX42 €46/ay idi. AX52 = Ryzen 7 7700 (8 çekirdek), 64 GB DDR5; Ocak 2025'te €64/ay (güncel değil). 15 Haziran 2026'dan beri adanmış sunucular yalnız -1/-2/-3 sabit varyantlarda — [Hetzner price adjustment](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/); [Hetzner AX42 basın](https://www.hetzner.com/press-release/new-ax42); [Hetzner AX52](https://hetzner.com/dedicated-rootserver/ax52); [achromatic.dev](https://achromatic.dev/blog/hetzner-server-comparison)

**netcup**

- RS 2000 G12: 8 adanmış çekirdek (AMD EPYC 9645), 16 GB ECC DDR5, 512 GB NVMe, KVM (bare metal değil ama çekirdekler adanmış) — [netcup root server](https://www.netcup.com/en/server/root-server); [VPSBenchmarks RS 2000 G12](https://www.vpsbenchmarks.com/hosters/netcup/plans/rs-2000-g12)
- G12 serisinin yerini G12.5 aldı; RS 2000 G12.5: 8 çekirdek, 16 GB RAM, 256 GB depolama, €39,33/ay (ikincil listelemeler) — [VPSBenchmarks RS 2000 G12.5](https://www.vpsbenchmarks.com/hosters/netcup/plans/rs-2000-g12-5); RS 4000 G12.5 sayfası: [VPSBenchmarks](https://www.vpsbenchmarks.com/hosters/netcup/plans/rs-4000-g12-5)
- Eski G12 fiyatları (€14,58 Ekim 2025; Kasım 2025 kampanyası RS 2000 G12 Pro €16,76) artık geçerli değil — [mydealz](https://www.mydealz.de/deals/netcup-root-server-mit-double-storage-cpu-upgrade-zb-rs-1000-g12-pro-8gb-ddr5-512gb-nvme-ab-981eur-mtl-2680139)

**Gerçek deneyimler**

- Better Stack (Aralık 2026 yazısı, olay Şubat 2026): Hetzner ağ birimi "netscan" gerekçesiyle sunucularını cuma akşamı kilitledi; saatlerce kapalı kaldı, akşam 7'de telefonla ulaşılamadı; destek "zaten hepsini kilitlemeyerek size iyilik yaptım" dedi; hesap yöneticisi "seçeneklerim sınırlı" dedi. Ayrıca Dell dışı sunucularda yedeksiz güç kaynağı/ağ kartı/disk, planlı bakım notları. Better Stack kendi bulutuna taşındı — [Better Stack: Hetzner locks our servers](https://betterstack.com/blog/hetzner-locks-our-servers/)
- sendrec.eu: tek Hetzner CX33 (Helsinki) üzerinde SaaS; erken aşamada iyi ayarlanmış tek sunucu yeterli, ilk büyüme adımı dikey ölçekleme — [DEV/alexneamtu](https://dev.to/alexneamtu/what-it-actually-costs-to-run-a-saas-on-eu-infrastructure-26km)
- EC2'den Hetzner'e: API ve işçiler adanmış vCPU'da, veritabanı ayrı bare metal'de; üretim için varsayılan adanmış vCPU — [DEV/pickuma](https://dev.to/pickuma/hetzner-cloud-review-why-developers-are-leaving-aws-for-european-bare-metal-50gg)
- Hetzner üzerinde yönetilen Redis/Postgres hizmeti kuran ekip: API hız sınırları, destek yükü, ağ karmaşıklığı ölçek kaygıları — [DEV/muhiak](https://dev.to/muhiak/building-a-managed-database-service-on-eu3-hetzner-servers-the-economics-of-eu-cloud-sovereignty-237g)
- 450 $'lık tek Hetzner kutusuna taşınma: neyin kırıldığı — [DEV/chnby](https://dev.to/chnby/i-moved-everything-to-a-450-hetzner-box-heres-what-broke-and-what-didnt-12dd)
- WZ-IT alternatifler: netcup ve Contabo (fiyat/performans), OVHcloud, Scaleway, IONOS, STACKIT; sabit, RAM ağırlıklı işler için kendi donanımı/adanmış + Proxmox çoğu zaman en ekonomik — [WZ-IT](https://wz-it.com/en/blog/hetzner-price-increase-june-2026-cpx-ccx-alternatives/)

### Inferences

- Kullanıcının hâlihazırda kullandığı netcup RS 2000 G12.5 (8 adanmış çekirdek/16 GB) ~700 eşzamanlı kullanıcı için makul bir başlangıç sınıfıdır, ama 16 GB RAM Supabase'in tüm servisleri + Postgres + izleme için dar; izleme yığınını dışarı almak veya RS 4000 sınıfına (daha çok RAM) çıkmak değerlendirilmeli — kesin karar yük testi sonucuna bağlı.
- Better Stack olayından çıkan profesyonel kural: yedekler ve DNS/CDN başka sağlayıcıda (ör. Cloudflare R2/Backblaze/başka bölge S3) dursun; kurtarma yönergesi "sağlayıcı hesabı tamamen kapandı" senaryosunu da içersin; yük testleri/taramalar sağlayıcının kötüye kullanım algısını tetikleyebileceğinden önceden bildirilsin veya kendi sunucular arasında yapılsın.
- 2–3 sunucu yolu: (a) DB sunucusu + uygulama/API sunucusu ayrımı, özel ağ (netcup vLAN / Hetzner vSwitch–Cloud Network) üzerinden; (b) üçüncü sunucu akış replikası + pgBackRest deposu + izleme; (c) Patroni ancak üç düğüm olduğunda.

### Gaps

- Hetzner'in 15 Haziran 2026 sonrası güncel adanmış (AX/EX -1/-2/-3) fiyatları kesinleştirilemedi (kaynaklar çelişkili).
- netcup RS 4000/8000 G12.5 güncel fiyatları ve netcup destek/SLA deneyimleri doğrulanmadı.
- OVH fiyatları ve OVH üzerinde SaaS deneyimleri araştırılmadı.
- Kendi kurulan Supabase'i ~700 eşzamanlı kullanıcıyla üretimde koşturan ekiplerin yayımlanmış ölçümü bulunamadı.
