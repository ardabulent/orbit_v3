# T2a — Yük testi takımı: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ortak sunucuda kendi kurulan Supabase'e 700 kişilik en kötü durum yükü basıp boyut turları (S/M/L/İ) koşturabilen, tekrar kurulabilir bir test takımı.

**Architecture:**

- **Sunucu tarafı:** `ops/yuk/` altındaki betikler resmî Supabase Docker Compose'u 127.0.0.1'e kurar, göçleri ve fonksiyonları yükler, çekirdek ve bellek sınırını tura göre ayarlar, ölçüm toplar.
- **Veri:** mevcut örnek veri üreticisine bir `yuk` profili eklenir (1000 öğrenci, ders yılı uzunluğunda geçmiş).
- **Yük:** `supabase/perf/yuk/` altında rol yolculuklarından oluşan k6 senaryoları; istek listesi uygulamanın gerçek açılışından (Playwright ile) çıkarılır.
- **Rapor:** `scripts/yuk/ozet.mjs` k6 özetlerini geçti/kaldı tablosuna çevirir.

**Tech Stack:** Bash, Docker Compose (supabase/docker, sürüm sabit), Postgres `psql`, k6 (tek ikili), Node 20 (tohum, özetleyici), Playwright (istek kataloğu), vitest (saf fonksiyon testleri).

## Global Constraints

- Canlıya ve demoya yük basılmaz. Tohum yalnız 127.0.0.1 hedefine yazar (`scripts/yerel/hedef.mjs` kuralı değişmez).
- Hiçbir kapı dışarı açılmaz: compose kapıları `127.0.0.1:` ile bağlanır.
- Çekirdek ayrımı: test edilen sistem 0–5 (12 GB), k6 6–7 (4 GB). Turlar: S 2/4, M 4/8, L 6/12, İ 3+3 / 6+6.
- Başarı ölçütü (700): okuma p95 < 800 ms, yazma p95 < 1500 ms, giriş p95 < 3 s, hata < %0,5, canlı yayın p95 < 3 s, işlemci < %70.
- Sır ve anahtar commit edilmez. `.env` sunucuda üretilir, `jetonlar` / `hesaplar` dosyaları `.gitignore`'da.
- Kullanıcıya görünen her metin ve yorum Türkçe. Boş `catch {}` yok.
- Her parça tekrar koşulabilir: `kur.sh` iki kez koşunca bozulmaz, `sil.sh` her şeyi kaldırır.

---

## Dosya yapısı

| Dosya                                         | Sorumluluk                                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `ops/yuk/README.md`                           | Tarif: kur → tohumla → tur seç → senaryo koş → topla → sil                                                            |
| `ops/yuk/kur.sh`                              | Supabase compose'u indir (sabit sürüm), `.env` üret, kapıları 127.0.0.1'e bağla, ayağa kaldır, göç ve fonksiyon yükle |
| `ops/yuk/goc-yukle.sh`                        | `supabase/migrations/*.sql` dosyalarını sırayla `psql` ile uygular, `supabase_migrations.schema_migrations`'a yazar   |
| `ops/yuk/tur.sh`                              | `S`/`M`/`L`/`I` → `docker update --cpuset-cpus --memory` + Postgres ayarları + yeniden başlatma                       |
| `ops/yuk/olc.sh`                              | Arka planda 5 sn'de bir `docker stats` + `pg_stat_activity` sayısı → CSV; bitince `pg_stat_statements` ilk 10         |
| `ops/yuk/sil.sh`                              | Compose'u ve hacimlerini kaldırır                                                                                     |
| `ops/yuk/kiyas.sh`                            | Tur başında `sysbench cpu` ve `fio`                                                                                   |
| `scripts/yerel-tohum-coklu.mjs` (değişir)     | `ORBIT_TOHUM_PROFIL=yuk` → beşinci kurum: 40 sınıf × 25 öğrenci, 60 öğretmen, 36 hafta                                |
| `scripts/yerel/yukProfili.mjs`                | Yük profilinin saf plan üreticisi (kurum, sınıf, öğrenci sayıları)                                                    |
| `scripts/yuk/istek-katalogu.mjs`              | Playwright ile yerel uygulamada her rolün panel açılışını kaydeder → `supabase/perf/yuk/katalog.json`                 |
| `supabase/perf/yuk/ortak.js`                  | k6 ortak parçalar: giriş, istek yardımcıları, metrikler, rol seçimi                                                   |
| `supabase/perf/yuk/yolculuklar.js`            | Rol yolculukları (katalogdan)                                                                                         |
| `supabase/perf/yuk/canli.js`                  | Realtime (Phoenix) bağlantısı ve yayın ölçümü                                                                         |
| `supabase/perf/yuk/senaryo.js`                | `SENARYO=merdiven                                                                                                     | giris | sonuc | yazma | canli | foto | kotu` seçici |
| `scripts/yuk/ozet.mjs` + `ozetKurallari.mjs`  | k6 `--summary-export` JSON'ları → geçti/kaldı tablosu (Markdown)                                                      |
| `supabase/tests/deployment/yukTakimi.test.ts` | Saf fonksiyon testleri + güvenlik kuralları (kapılar 127.0.0.1, hedef kuralı)                                         |

---

### Task 1: Yük profili (veri)

**Files:** Create `scripts/yerel/yukProfili.mjs`; Modify `scripts/yerel-tohum-coklu.mjs` (KURUMLAR, HAFTA, sınıf profilleri); Test `supabase/tests/deployment/yukTakimi.test.ts`

**Interfaces:** Produces `yukKurumu(): Kurum` (KURUMLAR öğesiyle aynı biçim, `ogrenciSinifBasina: 25`), `haftaSayisi(profil: string): number` (yuk → 36, aksi 8), `profilSec(env): "normal" | "yuk"`.

- [ ] Test yaz: `yukKurumu()` 40 sınıf, toplam 1000 öğrenci, 60 öğretmen döndürür; `haftaSayisi("yuk") === 36`; `profilSec({})==="normal"`.
- [ ] Testi koş, düştüğünü gör (`npx vitest run supabase/tests/deployment/yukTakimi.test.ts`).
- [ ] `yukProfili.mjs`'yi yaz. Ders listesi YKS dersleri × 6 = 60 öğretmen; sınıflar `Y-01 … Y-40`.
- [ ] `yerel-tohum-coklu.mjs`: profil `yuk` ise KURUMLAR'a `yukKurumu()` eklenir, HAFTA = 36. Sınıf başı öğrenci sayısı kurumdan okunur (varsayılan 10). Normal profil davranışı değişmez: demo sıfırlama aynı veriyi üretmeli.
- [ ] Testleri koş, geçtiğini gör. Yerel yığında `ORBIT_TOHUM_PROFIL=yuk` ile bir kez koş, süreyi ve satır sayılarını not et.
- [ ] Commit.

### Task 2: Sunucu kurulumu

**Files:** Create `ops/yuk/kur.sh`, `ops/yuk/goc-yukle.sh`, `ops/yuk/sil.sh`, `ops/yuk/kiyas.sh`

- [ ] `kur.sh`: `git clone --depth 1 --branch <sabit sürüm> https://github.com/supabase/supabase` → yalnız `docker/` klasörü `~/orbit-yuk/` altına.
  - `.env`'i `openssl rand` ile üretir: `POSTGRES_PASSWORD`, `JWT_SECRET`; `ANON_KEY` ve `SERVICE_ROLE_KEY` bu sırla `node` ile imzalanır.
  - Kong ve Postgres kapılarını `127.0.0.1:`'e bağlar, Studio'yu kapatır, `GOTRUE_RATE_LIMIT_*` değerlerini yükseltir.
  - `docker compose up -d`.
- [ ] `goc-yukle.sh`: göçleri sırayla `psql -v ON_ERROR_STOP=1` ile uygular; uygulananları `supabase_migrations.schema_migrations`'a yazar ve ikinci koşuda atlar.
- [ ] Fonksiyonlar `volumes/functions/` altına kopyalanır. Edge sırları: sahte SMTP (compose'a eklenen `mailpit`, 127.0.0.1), YZ anahtarı boş (yer tutucu).
- [ ] `sil.sh`: `docker compose down -v` + klasörü kaldır.
- [ ] Doğrulama: sunucuda `kur.sh` → `curl 127.0.0.1:8000/auth/v1/health` 200 → `goc-yukle.sh` → göç sayısı depodakine eşit → ikinci `kur.sh` hatasız.
- [ ] Test: `yukTakimi.test.ts` compose yamasında her `ports:` girdisinin `127.0.0.1:` ile başladığını denetler.
- [ ] Commit.

### Task 3: İstek kataloğu (gerçekçilik)

**Files:** Create `scripts/yuk/istek-katalogu.mjs`, `supabase/perf/yuk/katalog.json`

- [ ] Yerel uygulamada (gerçek kip) öğrenci, veli, öğretmen, yönetici hesabıyla giriş yap; her rolde panel + 3 sık sekmeyi aç. `/rest/v1/`, `/functions/v1/` ve `/storage/v1/` isteklerini yöntem, yol ve gövde biçimiyle kaydet. Kimlikler `{ogrenci_id}`, `{kurum_id}` gibi yer tutuculara çevrilir.
- [ ] Katalog commit edilir: kişi verisi içermez, yalnız yol şablonları.
- [ ] Commit.

### Task 4: k6 senaryoları

**Files:** Create `supabase/perf/yuk/ortak.js`, `yolculuklar.js`, `canli.js`, `senaryo.js`; Create `scripts/yuk/hesaplar.mjs` (tohumdan giriş numarası + rol + kimlik listesi → `hesaplar.json`, git dışı)

- [ ] `ortak.js`:
  - `giris(hesap)` gerçek `/auth/v1/token?grant_type=password` çağrısı yapar; jeton VU başına tutulur.
  - `istek(sablon, hesap)` katalog şablonunu doldurur.
  - Metrikler: `okuma_suresi`, `yazma_suresi`, `giris_suresi` (Trend); `hata` (Rate).
- [ ] `canli.js`: `wss://…/realtime/v1/websocket` → Phoenix `phx_join` iki kanal (kurum, kişi) → yayın gelişini ölçer (`yayin_ulasma` Trend).
- [ ] `senaryo.js`:
  - `SENARYO` seçimine göre §4'teki yedi senaryo.
  - Merdiven 100/300/500/700/1000, her basamak 5 dk.
  - Düşünme süresi 2–5 sn; karma %60/30/8/2.
  - Eşikler §6.
- [ ] Yerel duman testi: `VUS=5 DUR=30s` her senaryo hatasız.
- [ ] Commit.

### Task 5: Tur ve ölçüm betikleri

**Files:** Create `ops/yuk/tur.sh`, `ops/yuk/olc.sh`

- [ ] `tur.sh S|M|L|I`:
  - Kapsayıcılara `--cpuset-cpus` ve `--memory` verir (İ'de `db` 0–2, ötekiler 3–5).
  - Postgres ayarları turun belleğine göre: `shared_buffers` = %25, `effective_cache_size` = %60, `max_connections` = 200.
  - Değerleri `tur.json`'a yazar.
- [ ] `olc.sh basla|bitir <klasor>`: arka planda CSV toplar; bitirince `pg_stat_statements` ilk 10'u ve kilit beklemelerini yazar. Senaryo başında `pg_stat_statements_reset()`.
- [ ] Commit.

### Task 6: Özetleyici

**Files:** Create `scripts/yuk/ozetKurallari.mjs`, `scripts/yuk/ozet.mjs`; Test `yukTakimi.test.ts`

**Interfaces:** `degerlendir(k6Ozet, olcum) → { olcut, deger, sinir, gecti }[]`; `tablo(turlar) → string` (Markdown).

- [ ] Test: p95 = 900 ms okuma "kaldı", 700 ms "geçti"; hata %0,4 geçti; işlemci %75 kaldı; eksik metrik "ölçülmedi" yazar ve geçti sayılmaz.
- [ ] Uygula, testleri geçir.
- [ ] Commit.

### Task 7: Belgeler ve PR

- [ ] `ops/yuk/README.md`: tarif (kur, tohum, tur, senaryo, ölçüm, özet, sil), sınırlar (§8), güvenlik notu.
- [ ] `PROJECT_STATE.md` §5'e klasörler; ROADMAP T2 🟡 (T2a takım); `DECISION_LOG.md` "T2 yöntemi: tek makinede çekirdek sınırıyla boyut turları" + indeks.
- [ ] prettier, vitest, tsc, eslint (değişen dosyalar); dal `test/t2a-yuk-takimi`; PR.
