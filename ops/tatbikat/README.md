# T4 — kötü gün tatbikatı

`ops/kurtarma.md`'deki tarifin gerçek bir makinede denenmesi. ROADMAP **T4** ve **7.4** bunu
bekliyor. Kararlar (kurum sahibi, 2026-12-21):

- Tatbikat **H1 prova ortamında**, yalnız sahte veriyle (`ops/prova/README.md`).
- **Dört senaryo:** A tam felaket, B tek kurumun silinen verisi, C hatalı Excel aktarımı,
  D kesinti.
- Kullanılan yedek **prova verisinin kendi yedeği**. Gece yedeğiyle aynı komutlarla alınır ve
  depodaki aynı açık anahtarla şifrelenir. Canlının yedeği ortak sunucuya açılmaz.
- Şifreyi açan komutu **kurum sahibi** çalıştırır. Gizli anahtar ajanların değildir
  (`AGENTS.md` kısıt 4). Süre, komut başladığı anda ölçülmeye başlar.
- Ek olarak canlının en son gerçek gece yedeği, kurum sahibinin bilgisayarında yerel boş bir
  veritabanına açılarak sınanır. Bu yedek sunucuya gitmez.

## Araçlar

`ops/tatbikat/prova.sh` şu araçları verir:

- **Tünel:** prova veritabanına SSH tüneli açar. Sunucuda dışarıya kapı açılmaz; veritabanı
  yalnız bu bilgisayarın `127.0.0.1:15432` kapısına gelir.
- **Parmak izi:** her tablo için satır sayısını ve satırların sıralı özetini (md5) çıkarır.
  Dosyalar için adı, boyutu ve türü alınır. Önce ve sonra alınan iki dosya `diff` ile
  karşılaştırılır; fark yoksa veri birebir aynıdır.
- **Yedek:** `.github/workflows/gece-yedegi.yml` ile aynı komutları kullanır (döküm, dosyalar,
  bütünlük listesi, şifreleme). Tek fark kaynağın prova olmasıdır.

```bash
export PROVA_SUNUCU=kullanici@sunucu      # depoya yazılmaz
export PROVA_ENV=/depo/disinda/prova.env  # PROVA_SERVICE_KEY satırı
bash ops/tatbikat/prova.sh tunel-ac
bash ops/tatbikat/prova.sh parmak-izi once.tsv
bash ops/tatbikat/prova.sh yedek ./yedekler
bash ops/tatbikat/prova.sh tunel-kapat
```

**Kurtarma kipi:** Coolify'da `orbit-prova` kaynağına `PROVA_KURTARMA=evet` verilirse kurulum
yalnız göçleri uygular. Sahte veri yüklenmez ve giriş sınanmaz. Böylece veritabanı, gerçek
felakette açılan yeni bir veritabanı gibi boş kalır. Tatbikattan sonra değişken silinir.

## A. Tam felaket: sunucu gitti, yedekten dönülür

1. Parmak izi `A-once.tsv` alınır, ardından yedek alınır.
2. **Felaket:** Coolify'da kaynak durdurulur, dört veri birimi silinir (`db-veri`, `db-ayar`,
   `depo-veri`, `deno-onbellek`). `PROVA_KURTARMA=evet` eklenip yeniden yayınlanır.
3. **Kurtarma** (kurum sahibi), depo kökünde, Git Bash'te çalıştırılır:
   ```bash
   bash ops/tatbikat/prova.sh tunel-ac
   HEDEF_DB_URL="$(bash ops/tatbikat/prova.sh adres)" \
   HEDEF_DEPO_URL=https://prova-api.orbitk12.com \
   HEDEF_DEPO_ANAHTARI="$(grep ^PROVA_SERVICE_KEY= "$PROVA_ENV" | cut -d= -f2-)" \
     bash ops/yedek/geri-yukle.sh <yedek.tar.gz.gpg> <gizli-anahtar.asc>
   ```
4. **Doğrulama:** `A-sonra.tsv` alınır ve `diff` ile karşılaştırılır. Dosyaların içeriği yeniden
   indirilip yedekteki SHA256 değerleriyle karşılaştırılır. Dört rolle giriş denenir.
5. Ölçülen süreler: felaket anından kurtarma komutunun başına kadar, komutun süresi ve toplam
   süre.

## B. Tek kurumun verisi silindi (`kurtarma.md` §3.5)

1. Yedek alınır. Ardından bir kurumdan bir sınıfın öğrencileri ve bağlı kayıtları kalıcı olarak
   silinir.
2. Yedek, kurum sahibinin bilgisayarında **ayrı, boş** bir yerel veritabanına açılır
   (`supabase start`).
3. Kaybolan satırları oradan proveya geri koyan SQL'i ajan hazırlar ve tünelden çalıştırır.
   Dosyalar gerekirse `dosyalar.py yukle` ile geri konur.
4. Doğrulama: o kurumun parmak izi silmeden önceki hâliyle karşılaştırılır.

## C. Hatalı Excel aktarımı

Yönetici, prova sitesinde yüzlerce satırlık yanlış bir dosyayı içe aktarır. Bugünkü yollarla
(arşivleme) geri almanın ne kadar sürdüğü ölçülür. "Son aktarımı geri al" aracı gerekip
gerekmediğine bu ölçüme göre karar verilir (`kurtarma.md` §3.5 "Açık").

## D. Kesinti

Uygulama açıkken veritabanı ve ardından API kapısı birkaç dakikalığına durdurulur. Kullanıcının
ne gördüğü, tarayıcı kopyasının (R1b) ne gösterdiği ve servisler geri geldiğinde uygulamanın
kendiliğinden toparlanıp toparlanmadığı kaydedilir.

## Sonuçlar

Tatbikat bitince buraya ve `ops/kurtarma.md`'deki ilgili senaryonun başına yazılır.
