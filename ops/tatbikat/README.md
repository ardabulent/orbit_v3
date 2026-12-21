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
felakette açılan yeni bir veritabanı gibi boş kalır. Tatbikattan sonra değeri boşaltılır: Coolify,
kurulum dosyasında adı geçen bir değişkenin silinmesine izin vermez; değişkenin ayarındaki
**Use Compose Default** değeri boşa çevirir.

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
3. Kaybolan öğrenciler oradan `ops/tatbikat/ogrenci-geri-getir.sh` ile proveya geri konur. Betik
   öğrenciye bağlı bütün tabloları yabancı anahtarlardan kendisi bulur, önce ön izleme verir,
   `GERI_GETIR=evet` ile tek işlemde yazar ve deneme toplamlarını yeniden hesaplar. Hedefte bu
   öğrencilerden biri zaten varsa hiçbir şey yazmadan durur.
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

## Sonuçlar (2026-12-21)

Dört senaryonun dördü de geçti. Bütün veri sahteydi; gerçek veri yalnız kurum sahibinin
bilgisayarında açıldı (aşağıda "Canlı yedek").

| Senaryo                        | Sonuç                                                                                                                                                                                                                                                                                                                                                                                                                    | Süre                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| **A** tam felaket              | Veritabanı, ayarlar ve dosya deposu silindi; boş sistem kurtarma kipinde kuruldu, yedekten dönüldü. 118 tablonun parmak izi felaket öncesiyle **birebir** (kullanıcı hesapları dahil), 32 dosyanın içeriği SHA256 ile birebir, dört rol (yönetici, öğretmen, öğrenci, veli) girdi                                                                                                                                        | Boş sistem 1 dk 48 sn · geri yükleme komutu 43 sn · felaketten doğrulanmış dönüşe ~4 dk                  |
| **B** bir sınıfın kalıcı kaybı | Pusula LGS 8-B'nin 10 öğrencisi bağlı kayıtlarıyla silindi (~2.100 satır: 1.520 yoklama, 73 sınav sonucu, 318 bölüm sonucu, 95 ödev, 60 taksit…). Yedek yerelde açıldı, `ogrenci-geri-getir.sh` ile geri kondu; uygulama tabloları silmeden önceki hâliyle birebir                                                                                                                                                       | Yedeği açmak 5 sn · ön izleme 30 sn · yazma 31 sn                                                        |
| **C** hatalı Excel             | 300 satırlık başka bir şube listesi Atlas'a aktarıldı (300 öğrenci, 300 veli, 6 sınıf). Ön izleme 0 hata verdi; tek uyarı "6 sınıf açılacak"                                                                                                                                                                                                                                                                             | Aktarım 1 sn · uygulamada geri alma ≈ 600 tek tek arşivleme (toplu arşiv yok) · SQL ile geri alma 1,6 sn |
| **D** kesinti                  | Veritabanı (1 dk) ve API kapısı (51 sn) durduruldu. Sarı şerit "Sistem şu an yanıt vermiyor…" çıktı; ziyaret edilmiş sayfalar tarayıcı kopyasından ve "… itibarıyla" saatiyle gösterildi; ziyaret edilmemiş sayfa hata kartı ve "Tekrar dene" verdi; düzenleme penceresinde şube listesi boş kaldığı için Kaydet kapalıydı (yarım yazma olmadı). Servis dönünce 30 sn içinde kendiliğinden toparlandı, oturum açık kaldı | —                                                                                                        |
| **Canlı yedek**                | Canlının 2026-12-21 05:43 gece yedeği kurum sahibinin bilgisayarında boş yerel veritabanına açıldı: şifre, bütünlük ve tek işlemde yükleme geçti (13 kullanıcı, 2 kurum, 2 öğrenci, 2 veli; depoda dosya yoktu), sonra yerelden silindi                                                                                                                                                                                  | —                                                                                                        |

**Bulgular ve dersler**

1. **B'de deneme toplamları yanlış kaldı.** Tetikleyicisiz yazmadan sonra kurum ortalamaları
   (`exam_score_totals`, `exam_section_net_totals`) yeniden hesaplanmıyordu; parmak izi farkı
   gösterdi. `ogrenci-geri-getir.sh` artık aynı işlemde `internal_exam_totals_rebuild()` çağırır.
2. **Yanlış tek silme veritabanınca engellenir.** Öğrenciye bağlı 18 tablonun 13'ü RESTRICT;
   uygulamada kalıcı silme yok. Gerçekçi kayıp yolu bozan bir göç ya da elle SQL'dir.
3. **C: yanlış dosyayı hiçbir şey durdurmuyor.** Bir aktarımın yazdığı bütün satırlar aynı
   zaman damgasını taşıyor (`created_at`, tek işlem); geri alma bu damgayla şema değişmeden
   yapılabiliyor. "Son aktarımı geri al" aracı kararı kurum sahibinde (`kurtarma.md` §3.5).
4. **Gizli anahtarın yeri hatırlanmadı.** Kurum sahibi anahtarı bulamadı; dosya çalışma
   klasöründeydi (`.gitignore` ile dışlı). İlk gerçek kurumdan önce ikinci bir kopya ve yerinin
   yazılı olması gerekiyor (`ops/yedek/README.md` "Bilinen sınırlar").
5. **Gerçek veriyi açan betik silme adımını her koşulda koşmalı.** Canlı yedek sınamasında
   yardımcı betik, dosya sayımı hata verince "yerelden sil" adımına geçmedi; gerçek veri
   birkaç dakika yerel veritabanında kaldı ve elle silindi. Böyle betiklerde silme `trap` ile
   yazılır.
6. **Kurtarma kipi ilk denemede çalıştı;** Coolify değişkeni silmeye izin vermediği için
   tatbikattan sonra değeri boşaltıldı (yukarıda).

Ham notlar ve parmak izleri depoya girmez; özetleri burada.
