# Ortak sunucu yönergesi

> Bu belge, netcup'taki ortak sunucuyu (Coolify paneli: `panel.orbitk12.com`) kullanan herkes içindir: kurum sahibi, abisi ve ikisinin de kullandığı YZ ajanları. Bir ajanla çalışıyorsan bu belgeyi ona da ver.
>
> Kuruluş kararı: `.ai/DECISION_LOG.md` — "Ortak sunucu netcup'ta; Coolify paneli alan adıyla ve iki adımlı girişle açık". Ayarların tablosu: `.ai/PLATFORM_SETTINGS.md` §3.18.

## Kim nerede çalışır

| Kişi         | Coolify'da yetki                                                  | Kendi alanı                        |
| ------------ | ----------------------------------------------------------------- | ---------------------------------- |
| Arda (sahip) | Owner — her şey                                                   | `ORBIT` projesi, sunucunun kendisi |
| Sercan       | Member — bütün takımı **okur**, `Sercan` projesinde **tam yetki** | `Sercan` projesi                   |

İkiniz aynı sunucuyu paylaşıyorsunuz ama birbirinizin projesini değiştirmiyorsunuz. Birbirinin projesini görmek serbest.

## Sunucuya giriş ve kullanım

Sunucuya SSH ile değil, **Coolify paneliyle** girersin. Coolify, sunucudaki uygulamaları tarayıcıdan kurup yöneten bir yönetim ekranıdır: "şu GitHub deposunu al, şu alan adında yayınla" dersin, gerisini o yapar.

### İlk giriş (bir kez)

1. Davet edildiğin e-posta adresine Coolify'dan gelen davet e-postasını aç, bağlantıya tıkla. Gelmediyse gereksiz (spam) klasörüne bak.
2. Hesabını oluştur: ad ve güçlü bir şifre. Şifreyi şifre yöneticinde sakla.
3. Giriş yaptıktan sonra sağ alttaki adına tıkla → **Profile** → **Two-factor Authentication** → telefondaki doğrulama uygulamasıyla (Google Authenticator, Microsoft Authenticator vb.) kodu okut. Verilen **kurtarma kodlarını** indir ve sakla; telefon kaybolursa tek yol bunlar.
4. Davetin kabul edilince sol menüdeki **Projects** sayfasında `ORBIT` ve `Sercan` projelerini görürsün. Senin çalışacağın yer `Sercan`.

Sonraki girişlerde: tarayıcıda `https://panel.orbitk12.com` → e-posta + şifre → doğrulama kodu.

### Bir uygulamayı yayınlamak

1. **Projects → Sercan → production → + Add Resource** (Kaynak ekle).
2. Ne yayınlayacağını seç:
   - **Public Repository:** herkese açık bir GitHub deposu — adresini yapıştırman yeter.
   - **Private Repository (with GitHub App):** gizli deposu olan için. Coolify GitHub hesabına bağlanmak için izin ister; **yalnız kendi depolarını** seç.
   - **Docker Image / Docker Compose:** hazır bir imaj ya da `docker-compose.yml` dosyası.
   - **Database:** PostgreSQL, MySQL, Redis vb. — uygulaman bir veritabanı istiyorsa önce bunu kur.
3. Sunucu olarak listedeki tek sunucuyu (`localhost`) seç.
4. Uygulamanın ayar sayfasında:
   - **Domains:** uygulamanın adresi, ör. `https://uygulama.senin-alanadin.com`. Bunun çalışması için alan adının DNS'inde bu adı sunucuya yönlendiren bir **A kaydı** olmalı. Sunucunun IP adresi Coolify'da **Servers → localhost** sayfasında yazar. HTTPS sertifikasını Coolify kendisi alır.
   - **Environment Variables:** uygulamanın şifreleri ve ayarları buraya girilir, koda yazılmaz.
   - **Resource Limits:** bellek ve işlemci sınırı (aşağıdaki 4. kural).
5. Sağ üstteki **Deploy** düğmesine bas. Kurulum ekranda canlı akar; bitince uygulama adresinde açılır.

### Günlük işler

| Ne istiyorsun                     | Nereden                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Kodda değişiklik yaptım, yayınla  | Uygulama → **Redeploy** (ya da **Configuration → Webhooks/Auto Deploy** açıksa GitHub'a gönderdiğinde kendiliğinden yayınlanır) |
| Uygulama çalışıyor mu, hata ne    | Uygulama → **Logs**                                                                                                             |
| Durdur / başlat                   | Uygulama → **Stop** / **Start**                                                                                                 |
| Uygulamanın içinde komut çalıştır | Uygulama → **Terminal** (yalnız kendi konteynerinde)                                                                            |
| Veritabanını yedekle              | Veritabanı → **Backups** — yedeği sunucunun **dışına** (S3 vb.) gönder                                                          |
| Kullanmadığım şeyi kaldır         | Kaynak → **Danger Zone → Delete**                                                                                               |

### YZ ajanıyla çalışıyorsan

Ajan Coolify'a senin hesabınla girmez; şifreni ve doğrulama kodunu ona verme. Ajandan kod, `Dockerfile` veya `docker-compose.yml` hazırlamasını iste, panelde yayınlama adımını sen yap. Ajana bu belgeyi ver: aşağıdaki kurallar onun için de geçerli.

## Değişmeyen kurallar

1. **Yalnız kendi projende çalış.** Yeni uygulama, veritabanı, servis yalnız kendi projene eklenir. Başkasının projesinde bir şeyi beğenmezsen ona söyle, kendin düzeltme.
2. **Sunucuyu ele geçirebilecek ayarları kullanma.** Coolify bir projeye yazma yetkisi olanın, aşağıdakilerle bütün sunucuya (ve öbür projelere) erişebileceğini açıkça uyarıyor. Sınır teknik değil, bu yönergedir:
   - "Privileged" (ayrıcalıklı) konteyner açmak,
   - konteyneri sunucunun ağına (`network_mode: host`) bağlamak,
   - sunucu klasörlerini konteynere bağlamak: `/`, `/root`, `/home`, `/etc`, `/data/coolify`, `/var/run/docker.sock`.
     Bunlardan birine gerçekten ihtiyaç varsa önce Arda'yla konuş.
3. **Dışarıya çıplak port açma; alan adıyla yayınla.** Uygulamayı Coolify'da bir alan adına bağla (Coolify HTTPS sertifikasını kendisi alır). Bir portu doğrudan internete açmak güvenlik duvarını dolaşır. Panelin kendi portları (8000, 6001, 6002, 8080) kilitlidir, onlara dokunma.
4. **Kaynak sınırı koy.** Her uygulamaya Coolify'da bellek ve işlemci sınırı ver (Uygulama → Resource Limits). Sunucu 8 çekirdek / 16 GB; ORBIT'in test işleri yoğun anda yaklaşık 4 çekirdek / 6 GB kullanıyor. Senin bütün uygulamalarının toplamı **en fazla 3 çekirdek / 6 GB** olsun. Daha fazlası gerekirse konuşalım; gerekirse sunucu büyütülür.
5. **Disk ortak (251 GB).** Tek seferde 20 GB'tan büyük bir şey (veri, imaj, yedek) koyacaksan önce sor. Kullanmadığın uygulamayı ve imajı sil.
6. **Gerçek kişi verisi koymadan önce konuş.** Bu sunucuda yedek alınmıyor ve iki kişi erişiyor. ORBIT'in kurum verisi burada durmaz. Senin projen de müşteri, öğrenci veya hasta verisi tutacaksa (KVKK) önce birlikte karar verelim.
7. **Yedeğini kendin al.** Sunucu çökerse ya da yeniden kurulursa Coolify'daki veritabanların gider. Önemli verinin yedeğini sunucunun dışına al.
8. **Alan adın kendinin.** `orbitk12.com` ve alt alan adları ORBIT'indir; kendi uygulamaların için kendi alan adını kullan.
9. **Hesabın sende kalsın.** İki adımlı giriş açık olsun, şifre ve kurtarma kodu kimseyle paylaşılmaz, bir ajana da verilmez.

## Dokunulmayacaklar

- Coolify'ın **Settings**, **Servers**, **Keys & Tokens**, **Notifications** sayfaları — sunucu genelidir, Arda yönetir.
- Sunucudaki `gh-genel`, `gh-genel-2`, `gh-supabase` kullanıcıları ve adı `_orbit_v3` ile biten Docker konteynerleri: bunlar ORBIT'in GitHub test çalıştırıcılarıdır. Konteyner listesinde görürsen durdurma, silme.
- Docker'ı toptan temizleyen komutlar (`docker system prune -a` gibi): ORBIT'in önbelleğini de siler. Kendi imajını adıyla sil.

## Bir şey bozulursa

- Senin uygulaman çalışmıyorsa: önce Coolify'da uygulamanın günlüğüne (Logs) bak.
- Sunucu yavaşsa, disk doluysa ya da panel açılmıyorsa: Arda'ya yaz. Sunucunun güncellenmesi, yeniden başlatılması ve SSH erişimi onun işidir.
- Bir kuralı yanlışlıkla çiğnediysen saklama, söyle; birlikte düzeltiriz.
