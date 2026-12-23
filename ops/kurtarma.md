# Kötü gün tarifi — bir şey bozulduğunda ne yapılır

ROADMAP 7.4 (yazılı kurtarma tarifi), 2026-12-13. Kapsam: bugünkü canlı sistem
(`app.orbitk12.com`, Supabase `orbit`, Cloudflare `orbit-v3`). İlk müşterinin ayrı
kurulumu kendi tarifini kendi deposunda taşır.

**Nasıl kullanılır:** belirtiye göre aşağıdaki tablodan senaryoyu bulun, o bölümü
yukarıdan aşağı izleyin. Her olayın sonunda en alttaki **olay kaydını** doldurun.
Kurumlara gidecek metinler `ops/acilis.md` §5'te hazır.

> **Tatbikat durumu:** bu tarifin hiçbir senaryosu henüz baştan sona prova
> edilmedi. Yedekten geri dönüş 2026-10-07'de yerelde bir kez denendi (yalnız
> veritabanı). Tam tatbikat kurum sahibinin kararıyla H1 prova sunucusunda
> yapılacak (2026-12-13). Prova edilen her senaryonun başına tarih yazılır.
>
> **Sonradan düzeltme (2026-12-21, T4):** H1 prova sunucusunda dört senaryo prova edildi:
> tam felaket (§3.2 madde 4), bir sınıfın kalıcı kaybı ve hatalı içe aktarma (§3.5),
> veritabanı ve API kesintisi (§3.2). Canlının gece yedeği kurum sahibinin bilgisayarında
> ayrıca açıldı. Süreler ve bulgular: `ops/tatbikat/README.md` "Sonuçlar". Prova
> edilmeyenler: §3.1, §3.3, §3.4, §3.6–§3.9.

## 0. Önce bunlar (her olayda)

1. **Saati not edin.** Olay kaydı ilk fark edilen andan başlar.
2. **Ne kadar kötü?** Seviyeyi seçin. Seviye, kime ne zaman haber verileceğini belirler.

   | Seviye     | Ne demek                                                              | Kurumlara haber             |
   | ---------- | --------------------------------------------------------------------- | --------------------------- |
   | **Kritik** | Kimse giremiyor, veri kayboldu ya da başkasının eline geçmiş olabilir | 30 dakika içinde (§5 metni) |
   | **Yüksek** | Bir özellik herkes için bozuk (yoklama, sınav, giriş e-postası)       | 2 saat içinde               |
   | **Düşük**  | Tek kişi ya da tek ekran; geçici çözümü var                           | Gerekmez; destek yanıtı     |

3. **Canlıya ajan yazmaz.** Ajanlar canlıyı yalnız okur (`AGENTS.md` kısıt 2). Veri
   düzeltmesi, panel ayarı ve geri yükleme insan işidir; ajan komutu hazırlar.
4. **Bir şeyi silmeden önce durun.** Yanlış silme, kurtarmanın en sık sebebidir.
   Emin değilseniz önce yedeğin o gece alındığına bakın (§3.6).

## 1. Belirtiden senaryoya

| Belirti                                                       | Senaryo |
| ------------------------------------------------------------- | ------- |
| UptimeRobot "site düştü" ya da sayfa hiç açılmıyor            | §3.1    |
| Sayfa açılıyor, her ekran hata veriyor / kimse giremiyor      | §3.2    |
| Yayından hemen sonra bir ekran ya da özellik bozuldu          | §3.3    |
| Bir göç birleşti, veri yanlış görünüyor                       | §3.4    |
| Biri yanlış veri girdi, sildi ya da yanlış Excel aktardı      | §3.5    |
| Healthchecks "yedek alınmadı" e-postası                       | §3.6    |
| Şifre sıfırlama / kurtarma e-postası gitmiyor                 | §3.7    |
| Bir hesap ele geçirildi, bir anahtar sızdı, veri dışarı çıktı | §3.8    |
| Saatlik hata özetinde yeni ve çok tekrarlayan hata            | §3.9    |

## 2. Nerede neye bakılır

| Ne                    | Nerede                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------- |
| Site ayakta mı        | UptimeRobot paneli (site, demo, `saglik`)                                               |
| Supabase genel durumu | `status.supabase.com`                                                                   |
| Cloudflare durumu     | `cloudflarestatus.com`                                                                  |
| Veritabanı ayakta mı  | `https://<proje>.supabase.co/functions/v1/saglik` (UptimeRobot da buna bakar)           |
| Uygulama hataları     | Platform paneli → Hata kayıtları; saatlik hata özeti e-postası                          |
| Sunucu kayıtları      | Supabase → Logs (Edge Functions, Postgres, Auth)                                        |
| Son yayın             | GitHub → `canli` dalının son birleşen Yayın PR'ı; Cloudflare → `orbit-v3` → Deployments |
| Gece yedeği           | GitHub → Actions → Gece Yedeği; Healthchecks paneli                                     |

## 3. Senaryolar

### 3.1 Site açılmıyor

1. `status.supabase.com` ve `cloudflarestatus.com`'a bakın. Sağlayıcı kesintisiyse
   yapacak iş beklemek ve haber vermektir (§5 "kesinti" metni).
2. Sağlayıcı sağlamsa Cloudflare → `orbit-v3` → Deployments: son dağıtım kırmızı mı?
   Öyleyse bir önceki sürüme **Rollback** (`ops/yayin.md` "Geri alma").
3. Alan adı çözülmüyorsa (`app.orbitk12.com`): Cloudflare → DNS kayıtlarına bakın.
   Geçici yol: `orbit-v3.ardaabulent71.workers.dev` adresi aynı uygulamayı açar;
   kurumlara bu adres verilebilir. Supabase Auth izinli adres listesinde olduğu
   doğrulanmadan giriş e-postası bu adrese yönlendirilmez.

### 3.2 Kimse giremiyor / her ekran hata veriyor

> **Prova edildi (2026-12-21, T4 D):** kısa bir veritabanı ya da API kesintisinde
> kullanıcı sarı şerit görür, gezdiği sayfalar tarayıcı kopyasından saatle gösterilir,
> kayıt düğmeleri kapanır; servis dönünce uygulama 30 saniye içinde kendiliğinden
> toparlanır ve oturum açık kalır. Kısa kesintide kullanıcıya bir şey yaptırmak gerekmez.

1. `saglik` adresini açın. Yanıt yoksa veritabanı ya da Supabase düşmüştür.
2. `status.supabase.com` kesinti diyorsa: bekleyin, §5 "kesinti" metnini gönderin,
   yarım saatte bir güncelleyin.
3. Supabase sağlam görünüyor ama proje yanıt vermiyorsa: Supabase paneli → proje
   durumu. **Ücretsiz plan uzun süre kullanılmayan projeyi duraklatır**; "Paused"
   görünüyorsa **Restore project**.
4. Proje kalıcı olarak kayıpsa (silinmiş, hesaba erişim yok): yeni proje + yedekten
   dönüş, `ops/yedek/README.md` "Felakette geri yükleme". Beklenen kayıp: son gece
   yedeğinden sonraki veri (en çok bir gün). Bu yol **prova edilmedi**; süre tahmini
   yok. **Sonradan düzeltme (2026-12-21, T4 A):** prova sunucusunda prova edildi —
   veritabanı ve dosya deposu silindi, boş sistem göçlerle 1 dk 48 sn'de kuruldu,
   geri yükleme 43 sn sürdü; veri, kullanıcı hesapları ve 32 dosya birebir döndü,
   dört rol girdi. Canlıda süre, yeni Supabase projesini açmak ve aşağıdaki adresleri
   çevirmekle uzar; bunlar prova edilmedi. Geri yüklemeden sonra Cloudflare'deki `VITE_SUPABASE_URL`, Supabase Auth
   adresleri, Edge sırları ve UptimeRobot/Healthchecks adresleri yeni projeye çevrilir
   (`.ai/ALTYAPI.md` §5.2 "Taşıma sırasında unutulmaması gereken üç şey").

### 3.3 Yayından sonra bir şey bozuldu

`ops/yayin.md` "Geri alma" tablosu. Özet:

- **Yalnız ekran** → Cloudflare Rollback (anında).
- **Sunucu fonksiyonu** → bozan PR `main`'de Revert, sonra Yayın PR'ı.
- **Göç** → §3.4.

### 3.4 Göç sorun çıkardı

Supabase göçleri yalnız ileri gider; geri düğmesi yoktur.

1. Göçün başındaki `-- GERİ ALMA:` bölümü yeni bir göç olarak `main`'e girer, demoda
   denenir, Yayın PR'ıyla canlıya gider. Bunu ajan hazırlar.
2. Göç veri sildiyse ya da bozduysa: geri alma göçü veriyi getirmez. §3.5 "yedekten
   tek tablo / tek kurum" yolu.

### 3.5 Yanlış veri, yanlış silme, yanlış içe aktarma

Önce uygulamanın kendi geri dönüş yolları:

| Ne oldu                                                  | Uygulamadaki yol                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------- |
| Öğrenci, sınıf, veli ya da sınav yanlışlıkla arşivlendi  | Ayarlar → Arşiv'den geri açılır                                     |
| Yanlış kişi eklendi                                      | Yönetici çıkarır; gerekirse 7.3 hesap silme                         |
| Yanlış Excel aktarıldı (az kayıt)                        | Eklenen kayıtlar tek tek arşivlenir                                 |
| Yanlış Excel aktarıldı (son 7 gün, sonra veri girilmedi) | Ayarlar → Veri içe aktarma → Son aktarım → **Geri al** (2026-12-21) |
| Kurum yanlışlıkla kapatıldı                              | 30 gün içinde geri açılır (kurum kapatma kararı, 2026-10-25)        |

**Açık:** toplu içe aktarmanın "son aktarımı geri al" düğmesi yok. Yüzlerce yanlış
kayıtta tek tek arşivlemek pratik değildir; T4 tatbikatında bu senaryo denenir ve
gerekirse bir araç yazılır.
**Sonradan ek (2026-12-21, T4 C):** denendi. 300 satırlık yanlış dosya 1 saniyede
aktarıldı; ön izleme itiraz etmedi. Uygulamada geri almak ≈ 600 tek tek arşivleme
demek. Bir aktarımın bütün satırları aynı `created_at` damgasını taşıdığı için o
damgayla tek işlemde geri alma 1,6 sn sürdü ve veri aktarım öncesiyle birebir oldu.
Araç yazılıp yazılmayacağı kurum sahibinin kararı; o zamana kadar bu SQL'i ajan
hazırlar, kurum sahibi çalıştırır.
**Sonradan düzeltme (2026-12-21):** kurum sahibi aracı istedi; yukarıdaki tablonun
"son 7 gün" satırı (Ayarlar → Veri içe aktarma → Son aktarım → **Geri al**). Bu
"Açık" kapandı. 7 günden eski ya da sonradan veri girilmiş aktarımda eski yol geçerli.

Uygulamada yolu olmayan kayıp (kalıcı silme, bozan göç):

1. **Hiçbir şeyi düzeltmeye çalışmadan** kaybın kapsamını yazın: hangi kurum, hangi
   tablo, hangi saatten sonra.
2. Son gece yedeğini **ayrı, boş bir veritabanına** açın (yerel `supabase start`
   yeterli; `ops/yedek/README.md`). Canlının üzerine geri yükleme yapılmaz: o gece
   yedeğinden sonra girilen bütün veri silinir.
3. Kaybolan satırlar oradan seçilip canlıya elle eklenir. SQL'i ajan hazırlar,
   kurum sahibi okur ve çalıştırır.
   **Sonradan ek (2026-12-21, T4 B):** kaybolan öğrenciler için hazır araç
   `ops/tatbikat/ogrenci-geri-getir.sh` (ön izleme, sonra `GERI_GETIR=evet`; bağlı
   bütün tablolar, tek işlem). Prova sunucusunda 10 öğrenci ve ~2.100 bağlı satır
   1 dakikada birebir geri kondu.
4. Dosyalar (ödev eki, fotoğraf) yedeğin `files/` klasöründen
   `ops/yedek/dosyalar.py yukle` ile geri konur; yalnız gereken satırlar bırakılmış
   bir `LISTE.tsv` ile.

### 3.6 Gece yedeği alınmadı

1. GitHub → Actions → Gece Yedeği → son koşu. Kırmızıysa hata satırını okuyun;
   görev hata mesajlarında sebebi ve çözüm adımını yazar (`ops/yedek/README.md`).
2. Koşu hiç başlamadıysa (GitHub zamanlayıcısı bazen atlıyor): **Run workflow** ile elle.
3. İki gece üst üste alınmadıysa kritik sayın: o gün hiçbir toplu silme ya da göç
   birleştirilmez.

### 3.7 E-posta gitmiyor

1. Resend paneli → Logs: gönderim var mı, reddedilmiş mi?
2. Supabase → Logs → Edge Functions (`recovery-email`, `request-password-reset`).
3. Geçici yol: yönetici, üyenin şifresini panelden sıfırlar (Üyeler → şifre sıfırla);
   e-posta gerekmez.

### 3.8 Hesap ele geçirildi, anahtar sızdı, veri dışarı çıktı

Bu bir **kişisel veri ihlali** olabilir. KVKK'da veri sorumlusu (kurum) ihlali
öğrendiği andan itibaren **72 saat** içinde Kurul'a bildirir; ORBIT veri işleyen
olarak kuruma **gecikmeden** haber verir. Süre ve yükümlülük metni hukukçuya
doğrulatılacak (`ops/hukuk/eksikler.md`).

1. **Sızan şeyi kapatın:**
   - Kullanıcı hesabı → kurum yöneticisi şifresini sıfırlar ya da onu kurumdan
     çıkarır. Ele geçen hesap yöneticiyse platform panelinden yönetici şifresi
     sıfırlanır (`reset-admin-password`). Platformda tek bir kullanıcıyı askıya alma
     düğmesi yok.
   - Gizli anahtar → `ops/anahtar-yenileme.md` ilgili satır.
   - Yedek gizli anahtarı kaybolduysa ya da başkasına geçtiyse → `ops/yedek/README.md`
     "Anahtarı yenilemek"; eski yedekler o anahtarla açılabildiği için ihlal sayılır.
2. **Kanıtı koruyun:** Supabase Auth ve Postgres kayıtlarından ilgili saat aralığının
   ekran görüntüsünü alın. Kayıtlar sınırlı süre tutulur.
3. **Kapsamı yazın:** hangi kurum(lar), hangi kişiler, hangi veri türleri.
4. **Kuruma haber verin:** §5 "veri ihlali" metni, kurum yöneticisine telefonla
   da ulaşılarak.

### 3.9 Yeni ve çok tekrarlayan hata

1. Platform paneli → Hata kayıtları → grup. Sürüm ve sayfa yolu hangi yayının
   getirdiğini söyler.
2. Kod izi gerekirse `pnpm hata:coz <sürüm>`.
3. Kullanıcı işini yapamıyorsa §3.3; yapabiliyorsa normal düzeltme yolu.

## 4. Tek kişiye bağlı olanlar (bilinen açık)

Bugün her panel (GitHub, Supabase, Cloudflare, Resend, UptimeRobot, Healthchecks)
ve yedek gizli anahtarı kurum sahibinde. Kurum sahibi ulaşılamazsa bu tarifteki
insan adımlarının hiçbiri yapılamaz. İlk gerçek kurumdan önce en az biri için
ikinci bir yetkili ya da kapalı zarfta erişim bilgisi düşünülmeli
(`.ai/ALTYAPI.md` §2, satır 10–11).

## 5. Olay kaydı (her olaydan sonra)

Kayıt GitHub'da bir issue olarak açılır (başlık `Olay: <tarih> <kısa ad>`). Kişisel
veri yazılmaz.

```text
Ne zaman fark edildi / ne zaman bitti:
Seviye:
Belirti (kullanıcı ne gördü):
Sebep:
Ne yapıldı (saatleriyle):
Veri kaybı var mı, kaç kurum etkilendi:
Kurumlara ne zaman, hangi metinle haber verildi:
Bir daha olmaması için (PR / issue bağlantısı):
Bu tarifte eksik ya da yanlış olan:
```

Son satır önemli: tarif, her olaydan sonra o PR'da düzeltilir.
