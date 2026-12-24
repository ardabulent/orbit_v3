# H1 — prova ortamı

ORBIT'in tamamı, ortak sunucuda (netcup, Coolify), **sahte veriyle**: veritabanı, giriş, API, canlı
yayın, dosya deposu, Edge fonksiyonları ve uygulama. Supabase bulutu ve canlı site bu ortamın
parçası değil.

- Uygulama: `https://prova.orbitk12.com`
- API: `https://prova-api.orbitk12.com`
- Kurulum dosyası: depo kökünde `docker-compose.prova.yml`; parçaların imaj dosyaları bu klasörde.
- Karar: `ROADMAP.md` H1, `ALTYAPI.md` §5.1, `DECISION_LOG.md` — "H1 prova ortamı kendi kurulum
  dosyamızla" (2026-12-21).

## Ne işe yarar

1. **T4 tatbikatı:** yedekten geri dönüş gerçek bir makinede (ayrı PR).
2. **Karşılaştırma:** Supabase bulutu ile kendi sunucunun aynı ölçümlerle kıyası.
3. **Taşınma provası:** 6.5 ve ilk müşterinin kendi sunucusu (M3) aynı dosyayla kurulacak.

## Neler kurulur

| Parça       | Ne yapar                                                                     |
| ----------- | ---------------------------------------------------------------------------- |
| `db`        | Postgres (Supabase imajı); veri `db-veri` biriminde                          |
| `kapi`      | API ağ geçidi (Envoy); `prova-api` alan adı buna bağlanır, iç kapı 8000      |
| `auth`      | Giriş (GoTrue); ayarlar canlıyla aynı: kendiliğinden kayıt yok, şifre kuralı |
| `rest`      | PostgREST                                                                    |
| `realtime`  | Canlı yayın                                                                  |
| `storage`   | Dosya deposu (diskte, `depo-veri` biriminde)                                 |
| `functions` | ORBIT'in Edge fonksiyonları (imajın içinde, canlıyla aynı kod)               |
| `mailpit`   | Sahte posta kutusu: e-postalar dışarı çıkmaz                                 |
| `kurulum`   | Göçler + boşsa sahte örnek veri + giriş sınaması; sonra boşta bekler         |
| `web`       | Uygulama (Caddy, sıkıştırmalı); `prova` alan adı buna bağlanır, iç kapı 80   |

Kurulmayanlar: yönetim ekranı (Studio), günlük toplayıcı, bağlantı havuzu (Supavisor), görsel
dönüştürücü. Yapay zekâ anahtarı boş; Turnstile Cloudflare'in her zaman geçen deneme anahtarıyla.

**Gizli değerler:** depoda yok. `SERVICE_PASSWORD_*` adlı şifreleri Coolify ilk yayında kendisi
üretir ve kaynağın **Environment Variables** sayfasında saklar. Sahte hesapların ortak şifresi
`SERVICE_PASSWORD_TOHUM`'dadır.

Birbirine bağlı üçlüyü Coolify **üretmez** (yalnız kendi hazır Supabase şablonunda üretir; depodan
gelen compose dosyasında boş bırakır, 2026-12-21'de ilk yayında görüldü): `PROVA_JWT_SECRET`
(imza sırrı), `PROVA_ANON_KEY` ve `PROVA_SERVICE_KEY` (bu sırla imzalı iki anahtar). Üçü birlikte
üretilir ve Coolify'a elle girilir:

```bash
node ops/prova/yerel-ortam.mjs /depo/disinda/prova.env   # yalnız PROVA_* satırları Coolify'a
```

Eksik kalırsa web derlemesi K-04 kilidinde durur ("VITE_SUPABASE_ANON_KEY tanımlı olmalı").

**Örnek veri:** demo sitesindeki dört kurumlu sahte veri (`scripts/yerel-tohum-coklu.mjs`).
Kart hesapları `client/src/auth/demoSiteAccounts.ts`'teki numaralar (yönetici 10001000 vb.).

## Kurulum (bir kez)

1. **Cloudflare → orbitk12.com → DNS:** `prova` ve `prova-api` için sunucunun adresine A kaydı,
   **vekil kapalı (DNS only)**. Sertifikayı Coolify alır; vekil açık olursa sertifika alınamaz.
2. **Coolify → Projects → ORBIT → + Add Resource → Public Repository:**
   `https://github.com/ardabulent/orbit_v3`, dal `main`, derleme türü **Docker Compose**,
   kurulum dosyası `/docker-compose.prova.yml`.
3. **Domains:** `kapi` → `https://prova-api.orbitk12.com:8000`, `web` →
   `https://prova.orbitk12.com:80`. Öteki parçalar boş kalır.
4. **Deploy.** İlk yayın imajları derler (~10–15 dk), sonra `kurulum` göçleri uygular ve örnek
   veriyi yükler (~5 dk). `kurulum` kaydında son satır `[kurulum] Hazır.` olmalı.

## Kullanım

- **Açmak / kapatmak:** Coolify'da kaynak → **Start** / **Stop**. Ortam gerektiğinde açılır
  (karar 2026-12-21); kapalıyken işlemci ve bellek tutmaz, veri birimlerde kalır.
- **Güncellemek:** kaynak → **Redeploy** (`main`'in son hâli; yeni göçler kendiliğinden uygulanır).
- **Sıfırlamak:** kaynağı durdur, birimleri sil (Storages), yeniden yayınla: boş veritabanına
  örnek veri yeniden yüklenir.
- **Kurtarma kipi (T4, 2026-12-21):** ortam değişkeni `PROVA_KURTARMA=evet` ise kurulum yalnız
  göçleri uygular; veritabanı boş kalır ve veri yedekten gelir (`ops/tatbikat/README.md`). İşi
  bitince değişken silinir.
- **Yapay zekâ (2026-12-24):** varsayılan kapalı (anahtar yok → kuralla yazılmış yer tutucu).
  Ücretsiz Gemini ile denemek için Coolify'da `PROVA_AI_PROVIDER=gemini` ve `PROVA_GEMINI_API_KEY`
  girilir (isteğe bağlı `PROVA_GEMINI_MODEL`); fonksiyon kabı `ORBIT_ORTAM=prova` taşıdığı için
  Gemini kilidi burada açıktır. Ücretsiz katmana gönderilen veriyi Google okuyabilir: provaya
  yalnız sahte veri yüklenir. Anahtarı kurum sahibi girer; deneme bitince silinir.

## Yayından sonra kontrol

```bash
curl -s https://prova-api.orbitk12.com/auth/v1/health -H "apikey: <PROVA_ANON_KEY>"
curl -sI https://prova.orbitk12.com/ | grep -i -E "content-security|content-encoding"
```

Sonra tarayıcıda dört kart hesabıyla giriş, her rolde sekmelerin içi, 390/360 px telefon görünümü.

## Yerelde deneme (Docker Desktop)

```bash
node ops/prova/yerel-ortam.mjs ../prova.env      # gizli değerler, depo dışına
printf 'PROVA_API_URL=http://localhost:18100\nPROVA_SITE_URL=http://localhost:18101\n' >> ../prova.env
docker compose -p orbit-prova-yerel -f docker-compose.prova.yml -f <yerel-kapilar.yml> \
  --env-file ../prova.env up -d --build
```

`<yerel-kapilar.yml>` yalnız denemede `kapi`'yi `127.0.0.1:18100`'e, `web`'i `127.0.0.1:18101`'e
açar (depoya girmez; `provaOrtami.test.ts` asıl dosyada kapı açılmasına izin vermez). Uygulama
paketi yerelde de prova adresine bakar (güvenlik başlığı kapısı); tarayıcıyla tam deneme gerçek
yayında yapılır.

## Bilinen sınırlar

- **İlk kurulumda görülenler (2026-12-21):** Coolify alan adı eklenince kendiliğinden bir `www.`
  adresi de ekler; DNS kaydı olmadığı için sertifika alamaz, silinir (silerken "DNS kaydını da sil"
  kutusu kapalı). Alan adı penceresi 8000/80 kapısını "tanınmayan kapı" diye uyarır; "Use This Port
  Anyway" doğrudur. DNS kaydı eklenmeden önce adres sorgulandıysa bilgisayar ya da modem "yok"
  cevabını bir süre (en fazla ~30 dk) önbellekte tutar; `curl --doh-url https://1.1.1.1/dns-query`
  ile beklemeden sınanır. Depolama servisinin sağlık denetimi `127.0.0.1` ile yazılır: `localhost`
  IPv6'ya çözülür, servis yalnız IPv4 dinler.

- Sunucuda yedek alınmaz (ortak sunucu kuralı 6); içinde yalnız sahte veri vardır.
- İmza sırrı ve iki anahtar elle girilir (yukarıda); sağlık kontrolü üçünün uyumunu sınar.
- Zamanlanmış işler kurulur ama dışarı istek atmaz (hata özeti, yavaş sorgu bildirimi adres ve
  parola sırrı olmadan "ayarsız" döner).
