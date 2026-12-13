# Kendi çalıştırıcılarımız (runner) — işletme ve gözlem

> **Sonradan düzeltme (2026-12-13, akşam): şu an kapalı.** Kurum sahibi depoyu yeniden herkese açtı; bütün işler GitHub'ın makinelerinde koşuyor (`ORBIT_CALISTIRICI=github`). Sebep: sık PR döneminde Supabase'li işler tek çalıştırıcıda sıraya giriyordu ve sunucunun işlemcisi doluydu (yük 7,96 / 8 çekirdek); açık depoda GitHub'ın makineleri sınırsız ve her iş ayrı makinede koşar. Üç çalıştırıcının servisi durduruldu ve depodan çıkarıldı; kurulumları sunucuda duruyor. Karne ve nöbet değişken `github` iken kendiliğinden atlanır. Karar: `DECISION_LOG.md` — "Depo yeniden herkese açık; işler GitHub'ın makinelerinde".
>
> **Geri dönüş (sırası önemli):**
>
> 1. Depo **önce** gizliye alınır. Herkese açık depoya kendi çalıştırıcı bağlanmaz: dışarıdan açılan bir PR sunucuda kod çalıştırabilir.
> 2. GitHub → Settings → Actions → Runners → New self-hosted runner'dan kayıt kodu alınır. Her çalıştırıcı kendi kullanıcısıyla yeniden kaydedilir: `sudo -u <kullanıcı> ~/runner/config.sh --url … --token … --name … --labels … --work ~/work --unattended --replace`. Ardından servis açılır: `systemctl enable --now actions.runner.*`.
> 3. `ORBIT_CALISTIRICI` değişkeni silinir.
> 4. Supabase'li işler için ikinci çalıştırıcı düşünülüyorsa önce sunucu yüküne bakılır (karne "Sunucu" bölümü).

> GitHub Actions işlerinin çoğu 2026-12-13'ten beri ortak sunucudaki kendi çalıştırıcılarımızda koşuyor (M1). Bu belge onların nasıl gözlendiğini, hangi eşikte ne yapılacağını ve bir şey bozulduğunda geri dönüş yolunu anlatır.
>
> Kurulumun kendisi (kullanıcılar, etiketler, hangi iş nerede): `.ai/PLATFORM_SETTINGS.md` §3.18. Sunucuyu paylaşma kuralları: `ops/ortak-sunucu-yonergesi.md`.

## Kendiliğinden çalışan dört parça

| Parça                    | Nerede                                | Ne zaman                    | Ne yapar                                                                                                                                                   |
| ------------------------ | ------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Çalıştırıcı karnesi**  | `.github/workflows/runner-raporu.yml` | Her pazartesi 09:00 TR      | Son haftanın işlerini ve sunucunun disk/bellek/yükünü ölçer, aşağıdaki kurallara göre öneri yazar, `runner-raporu` etiketli issue açar (öncekini kapatır). |
| **Çalıştırıcı nöbeti**   | `.github/workflows/runner-nobeti.yml` | Üç saatte bir               | Kendi çalıştırıcımızı 30 dakikadan uzun bekleyen iş varsa kırmızı biter.                                                                                   |
| **Haftalık temizlik**    | Sunucuda `orbit-bakim.timer`          | Her pazar 04:00 TR          | Güvenle silinebilecek Docker artıklarını ve eski günlükleri siler (`ops/runner/bakim.sh`).                                                                 |
| **Kendiliğinden kalkma** | Sunucuda systemd                      | Çalıştırıcı servisi çökünce | 30 saniye sonra servisi yeniden başlatır (`ops/runner/yeniden-basla.conf`).                                                                                |

Karne ve nöbet **bilerek GitHub'ın makinesinde** koşar: gözcü, gözlediği makinenin üstünde durmaz. Sunucu tamamen düşerse karne "ölçüm alınamadı" der, nöbet kırmızı yanar. Coolify da sunucuya ulaşamazsa ayrıca e-posta atar.

**Hiçbiri kendiliğinden bir ayarı değiştirmez.** Karne yalnız ölçer ve önerir; öneriyi uygulamak insan işidir. Temizlik yalnız aşağıda sayılan artıkları siler.

### Haber nasıl gelir

- **Karne:** issue açılınca GitHub depo sahibine e-posta atar. Ayrı bir e-posta anahtarı yok.
- **Nöbet:** zamanlanmış iş kırmızı bitince GitHub e-posta atar.
- **Bekleyen insan işleri:** kurum sahibinin yapması gereken her iş (panel ayarı, sır girme, hesap açma) `insan-isi` etiketli bir issue'dur. Karne açık olanları her pazartesi listeler; iş bitince issue kapatılır, liste kendiliğinden güncellenir. Ajan konuşmada yeni bir insan işi doğarsa issue açar.
- **Ajan:** oturum başında `gh issue list` zaten koşar (`AGENTS.md`); açık bir `runner-raporu` issue'su varsa ajan önerilerini kullanıcıya özetler.

## Kurallar ve eşikler

Eşikler `scripts/runner/kurallar.mjs`'teki `ESIKLER`'dir. Biri değişirse burası da değişir; `runnerRaporu.test.ts` ikisini karşılaştırır.

| Kural            | Eşik                                                                | Neden bu eşik                                                                                                         | Öneri                                                                             |
| ---------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Ortam hatası     | Kurulum adımında düşen işler, biten işlerin %5'inden fazla          | Kurulum adımları (araç kurma, imaj indirme, Supabase'i başlatma) kodla ilgisizdir; düşüyorsa makine ya da ağ bozuktur | Sunucudaki araçlara bak; düzelmezse geçici olarak GitHub'a dön                    |
| Kuyruk           | Kuyrukta bekleme (90. yüzdelik) 5 dk'yı geçerse                     | Çalıştırıcılar yetişemiyor demektir; PR'lar yavaşlar                                                                  | O etikete çalıştırıcı ekle                                                        |
| Disk             | Sunucu diski %70'ten doluysa                                        | Supabase imajları ve test ortamları büyük; %90'da işler düşmeye başlar                                                | "Disk dolarsa" bölümü                                                             |
| Yavaşlama        | Bir işin ortanca süresi üç hafta üst üste ×1.3'ten fazlaysa         | Tek kötü hafta gürültüdür; üç hafta süren yavaşlama bir şeyin bozulduğunu gösterir                                    | Önbelleğe, test sayısına, sunucu yüküne bak                                       |
| GitHub dakikası  | GitHub'ın makinelerinde aylık tahmin 1500 dk'yı geçerse             | Gizli depoda ücretsiz pay ayda 2000 dk; geri kalan pay acil dönüş için gerekir                                        | Hangi işin GitHub'a döndüğüne bak (çoğunlukla `ORBIT_CALISTIRICI` açık kalmıştır) |
| Nöbet            | Kendi çalıştırıcımızı 30 dakikadan uzun bekleyen iş                 | Normal bekleme birkaç dakikadır; yarım saat, çalıştırıcının kapalı olduğunu gösterir                                  | "Sunucu cevap vermiyorsa" bölümü                                                  |
| Yeniden başlatma | Sunucuda `/var/run/reboot-required` varsa                           | Kendiliğinden kurulan çekirdek güncellemesi yeniden başlatılana kadar devreye girmez                                  | "Yeniden başlatma" bölümü                                                         |
| Yayın            | `main`'de olup canlıya çıkmamış en eski değişiklik 7 günden eskiyse | Demo yeniyi gösterir, kurumlar eskiyi kullanır; fark büyüdükçe yayın riskli olur                                      | Yayın PR'ı aç (`ops/yayin.md`); birleştirmek insan işi                            |
| İnsan işi        | Açık `insan-isi` issue'su 14 günden eskiyse                         | Panel, şifre ve hesap işleri ajanın yapamadığı işlerdir; konuşmada kalırsa unutulur                                   | Yapıldıysa issue'yu kapat; vazgeçildiyse not düşüp kapat                          |

**Ortam hatası ile kod hatası nasıl ayrılır:** işin düşen ilk adımına bakılır. Adı `kurulum`, `setup`, `başlat`, `temizle`, `indir` içeriyorsa ya da GitHub'ın hazırlık adımıysa (`Set up job`, `checkout`, `setup-node`) ortam; geri kalanı (test, lint, derleme) koddur.

## Ne yapılır

### Sunucu cevap vermiyorsa

1. `panel.orbitk12.com` açılıyor mu? Açılmıyorsa sunucunun kendisi düşmüştür: netcup panelinden sunucuyu yeniden başlat (insan işi).
2. Panel açılıyor ama işler bekliyorsa: GitHub → Settings → Actions → Runners. Çalıştırıcı "Offline" ise sunucuda:

   ```bash
   systemctl status 'actions.runner.*'
   systemctl restart 'actions.runner.*'
   ```

3. Hemen düzelmiyorsa **GitHub'a dön:** GitHub → Settings → Secrets and variables → Actions → Variables → `ORBIT_CALISTIRICI` = `github`. Sıradaki işleri iptal edip yeniden başlat; GitHub'ın makinelerinde koşarlar. Sunucu düzelince değişkeni sil.

### Disk dolarsa

```bash
df -h /
docker system df
du -sh /home/gh-*/work /var/lib/docker
```

- Çalıştırıcıların iş klasörü (`/home/gh-*/work`) büyüdüyse çalıştırıcı boştayken silinebilir; ilk iş yeniden kurar.
- Docker imajları büyüdüyse **adıyla** sil. `docker system prune -a` kullanma: ORBIT'in Supabase imajlarını ve ikinci kullanıcının uygulamalarını da siler (`ops/ortak-sunucu-yonergesi.md`).
- Yetmiyorsa sunucu büyütülür (netcup paneli, insan işi).

### Çalıştırıcı eklemek

Aynı etikete ikinci bir çalıştırıcı eklemek, o etiketteki işlerin ikişer koşmasını sağlar. `orbit-genel-2` böyle eklendi (2026-12-13). `orbit-supabase`'e ikinci çalıştırıcı **eklenmez**: iki yerel Supabase aynı kapıları kullanır, çakışır.

1. Sunucuda yeni bir kullanıcı aç (`useradd -m gh-<ad>`), Docker grubuna ekle, `/etc/sudoers.d/90-gh-<ad>`'a parolasız sudo yaz.
2. Var olan bir çalıştırıcının `bin`, `externals` ve `*.sh` dosyalarını `~/runner`'a kopyala.
3. Kayıt anahtarı: `gh api -X POST repos/ardabulent/orbit_v3/actions/runners/registration-token --jq .token` (bir saat geçerli).
4. `./config.sh --unattended --url https://github.com/ardabulent/orbit_v3 --token <anahtar> --name orbit-<ad> --labels <etiket> --work /home/gh-<ad>/work`
5. `./svc.sh install gh-<ad> && ./svc.sh start`, ardından `ops/runner/yeniden-basla.conf`'u servisin `.d` klasörüne koy ve `systemctl daemon-reload`.

İş klasörü (`--work`) mutlaka ev klasörünün hemen altında olmalı: GitHub'ın makinelerindeki derinlikle aynı olmazsa önbellekten gelen araçlar yanlış yere açılıyor (2026-12-13'te Supabase CLI böyle düştü).

### Yeniden başlatma

Sunucu işletim sisteminin güvenlik güncellemelerini kendisi kurar, ama çekirdek güncellemesi ancak yeniden başlatınca devreye girer. Kendiliğinden yeniden başlatma **bilerek kapalı**: ikinci kullanıcının uygulamaları da kesilir. Karne "yeniden başlatma bekliyor" derse:

1. GitHub → Actions'ta koşan iş olmadığına bak; ikinci kullanıcıya haber ver.
2. Sunucuda `reboot`. Coolify, uygulamalar ve çalıştırıcılar açılışta kendiliğinden kalkar (`Restart=always`); Docker kapı kilidi açılışta yeniden kurulur.
3. Birkaç dakika sonra GitHub → Settings → Actions → Runners'da üç çalıştırıcının "Idle" olduğuna bak.

### Haftalık temizlik

`ops/runner/bakim.sh`, sunucuda `/usr/local/sbin/orbit-bakim.sh` olarak kurulu. Günlüğü `/var/log/orbit-bakim.log`'da; her koşu öncesi ve sonrası disk doluluğunu yazar. Elle koşturmak: `systemctl start orbit-bakim.service`. Silinenler: etiketsiz Docker imajları, 7 günden eski derleme önbelleği, çalıştırıcıların 14 günden eski kendi günlükleri, 30 günden eski sistem günlüğü, apt indirme önbelleği.

Betik ya da zamanlayıcı değişirse `ops/runner/` altındaki dosyalar güncellenir ve sunucuya yeniden kurulur; sunucudaki kopya depodakiyle aynı tutulur.

## Bilinen sınırlar

- Karne ölçümü `orbit-genel` çalıştırıcısında koşar. Çalıştırıcı kapalıysa ölçüm işi kuyrukta bekler; GitHub 24 saat sonra iptal eder ve karne "ölçüm alınamadı" der. Bu arada nöbet zaten kırmızı yanmış olur.
- GitHub dakika tahmini işlerin süresinden hesaplanır; GitHub'ın faturasıyla birkaç dakika farklı olabilir. Kesin sayı: GitHub → Settings → Billing.
