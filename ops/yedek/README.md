# Gece yedeği

Üretim veritabanı her gece 03:17'de (Türkiye) yedeklenir, şifrelenir ve GitHub'da 90 gün saklanır. Ücretsizdir ve üçüncü bir firma kullanmaz.

> **Sonradan düzeltme (2026-12-13, M1):** yedekler artık kurum sahibinin bilgisayarına iner ve orada **90 gün** durur; GitHub kopyası indirildikten 3 gün sonra silinir, en geç 7 günde kendiliğinden düşer. Ayrıntı: aşağıda "Bilgisayara indirme".

**Karar:** kullanıcı, 2026-10-05. Supabase Pro yerine kendi yedeğimiz; ücretsiz planda otomatik yedek de PITR de yok.

**Görev:** `.github/workflows/gece-yedegi.yml`.

## Nasıl çalışır

1. `supabase db dump` üç dosya çıkarır: roller, şema ve veri. Veri `auth` ve `public` şemalarıyla sınırlıdır: kullanıcı hesapları (şifre özetleri dahil) ve bütün uygulama tabloları. Dosya deposu (`storage`) kullanılmadığı için alınmaz; kullanılmaya başlanırsa görev güncellenmelidir. **Sonradan düzeltme (2026-12-04, A1):** kullanılmaya başlandı (ödev eki 2026-12-02, defter fotoğrafı 2026-12-03) ve görev güncellenmedi — dosyalar bugün yedekte **yok**. Depolar henüz boş; kapsayan yedek ve prova ROADMAP T4'ün alt işi.
   **Sonradan düzeltme (2026-12-13, T4):** dosyalar artık yedekte. Görev dosya listesini veritabanından (`storage.objects`) okur, dosyaları `ops/yedek/dosyalar.py` ile indirir ve arşivin `files/` klasörüne koyar; aynı açık anahtarla şifrelenir. Bunun için üçüncü bir sır gerekir (2b). Depoda dosya varken sır yoksa görev **düşer**: yarım yedek başarılı görünmesin.
2. Üç dosya tek arşive konur ve repodaki **açık anahtarla** şifrelenir.
3. Şifreli dosya, o gecenin GitHub Actions koşusuna ek (artifact) olarak konur ve 90 gün saklanır. **Sonradan düzeltme (2026-12-13):** 7 gün; asıl saklama yeri kurum sahibinin bilgisayarı ("Bilgisayara indirme").

**Kasa benzetmesi:** Açık anahtar kasayı kilitler ama açamaz; repoda durması bu yüzden sorun değildir. Kasayı açan **gizli anahtar** yalnız kurum sahibindedir.

⚠️ Repo herkese açıktır. GitHub'a giriş yapmış herkes eki indirebilir. Bu yüzden şifresiz hiçbir şey yüklenmez; şifreli dosyanın içi okunamaz.

## Kurulum (bir kez)

### 1. Anahtar çiftini üret

Bu adımı kurum sahibi kendi bilgisayarında yapar; ajan yapmaz (AGENTS.md kısıt 4). Git Bash'te, repo klasöründe:

```bash
bash ops/yedek/anahtar-uret.sh
```

- `ops/yedek/yedek-acik-anahtar.asc` oluşur. Bu dosya repoya girer.
- Masaüstüne `ORBIT-yedek-GIZLI-anahtar.asc` düşer. Bunu **şifre yöneticisine ekle, sonra masaüstünden sil.**
  - **Kaybolursa:** hiçbir yedek açılamaz.
  - **Başkasına geçerse:** bütün yedekler okunabilir. Bu durumda anahtar yenilenir (aşağıda).

### 2. Veritabanı adresini GitHub'a sır olarak gir

1. Supabase paneli → proje → **Connect** düğmesi → **Session pooler** sekmesi. Bağlantı adresini kopyala.
   - ⚠️ "Direct connection" değil. O adres IPv6'dır ve GitHub'ın makineleri IPv6'ya çıkamaz.
2. Adresteki `[YOUR-PASSWORD]` yerine veritabanı şifresini yaz.
   - Şifre bilinmiyorsa: Supabase → Project Settings → Database → **Reset database password**. Uygulama bu şifreyi kullanmaz, sıfırlamak siteyi etkilemez.
3. GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - Name: `SUPABASE_DB_URL`
   - Secret: kopyalanan adres

### 2b. Dosyalar için gizli anahtarı GitHub'a gir (2026-12-13)

Dosyaları (ödev ekleri, defter fotoğrafları, sınıf belgeleri) indirmek için Supabase'in gizli anahtarı gerekir. Yalnız bu iş için ayrı bir anahtar açılır, böylece tek başına yenilenebilir ya da silinebilir.

1. Supabase paneli → canlı proje (`orbit`) → **Project Settings → API Keys** → Secret keys → **New secret key**. Adı: `gece-yedegi`.
2. GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - Name: `SUPABASE_SECRET_KEY`
   - Secret: kopyalanan `sb_secret_…` değeri
3. Gece Yedeği'ni elle tetikleyin. Kayıtta "Dosyalar: N dosya" satırı görünmeli.

⚠️ Bu anahtar bütün veriye erişir; yalnız GitHub sırrında durur, başka yere yazılmaz.

### 3. İlk yedeği elle tetikle

GitHub → **Actions → Gece Yedeği → Run workflow**. Koşu yeşil biterse sayfanın altında `orbit-yedek-…` adlı ek görünür.

## Bilgisayara indirme

**Karar:** kurum sahibi, 2026-12-13 (M1). Yedekler GitHub'a bağlı kalmasın; tam otomatik olsun.

- Windows zamanlanmış görevi **"ORBIT yedek indirme"** her gün 10:00'da ve oturum açılınca `Belgeler\ORBIT-yedek\indir.ps1`'i çalıştırır. Bilgisayar o saatte kapalıysa ilk fırsatta çalışır.
- Betik (`ops/yedek/indir.ps1`) GitHub'daki her yedeği `Belgeler\ORBIT-yedek\orbit-yedek-<koşu>\` klasörüne indirir. Tek bir `.gpg` dosyası varsa ve 1 KB'tan büyükse doğrulanmış sayar.
- Bilgisayarda doğrulanmış ve **3 günden eski** yedeği GitHub'dan siler. Böylece son üç günün yedeği iki yerde birden durur.
- Bilgisayarda **90 günden eski** yedeği siler (tarih yedek dosyasının adından okunur).
- Yedekler şifreli kalır. Betik gizli anahtara dokunmaz, hiçbir yedeği açmaz.
- Her çalışma `Belgeler\ORBIT-yedek\indir.log`'a satır yazar; son çalışma zamanı `son-calisma.txt`'te.
- Gereken: GitHub CLI (`gh`) kurulu ve `gh auth login` yapılmış.

**Kurmak / güncellemek** (bir kez; betik değişince yeniden): PowerShell'de, repo klasöründe:

```powershell
powershell -ExecutionPolicy Bypass -File ops/yedek/indirmeyi-kur.ps1
```

Kurucu betiği `Belgeler\ORBIT-yedek`'e kopyalar ve görevi o kopyaya bağlar; depoda dal değiştirmek görevi bozmaz. Kaldırmak: `Unregister-ScheduledTask -TaskName 'ORBIT yedek indirme' -Confirm:$false`.

**Alarm:** günlük sağlık kontrolü (`saglik-kontrolu.yml`) GitHub'da **5 günden eski** bir yedek görürse kırmızı biter ve GitHub e-posta atar: bilgisayar en az iki gündür indirmiyor demektir. Önce `indir.log`'a bakın. Bilgisayar uzun süre kapalı kalacaksa (tatil) alarm beklenir; GitHub kopyaları yine 7 gün durur.

**İlk çalışma (2026-12-13):** 69 yedek indi (2026-10-07'den beri hepsi), 65'inin GitHub kopyası silindi, hata yok.

**Bilinen sınır:** yedekler artık tek bir bilgisayarda. Bilgisayar bozulursa 3 günden eski yedekler gider. İlk gerçek kurum verisinden önce ikinci bir yer (harici disk ya da şifreli bulut kopyası) eklenir — gizli anahtarın yeriyle birlikte yeniden değerlendirilir (aşağıda "Bilinen sınırlar").

## Felakette geri yükleme

Prova 2026-10-07'de yerelde yapıldı. Sayılar birebir tuttu, kurum kodu sayacı korundu ve giriş çalıştı.

**Yapı göçlerden, veri yedekten gelir.** Yedeğin `schema.sql` dosyası, kullanıcı hesabı tablolarına (`auth.users`, `auth.audit_log_entries`) eklediğimiz üç tetikleyiciyi **taşımaz**. Yalnız ondan kurulan sistem açılır, ama yeni kullanıcıya profil açmaz. Bu açığı prova buldu. `schema.sql` yalnız başvuru için saklanıyor.

1. **Yedeği indir:** GitHub → Actions → Gece Yedeği → istenen gecenin koşusu → ek. GitHub eki zip içinde verir; zip'ten `.tar.gz.gpg` dosyasını çıkar. **Sonradan düzeltme (2026-12-13):** yedek zaten `Belgeler\ORBIT-yedek\` altında, zipsiz; GitHub'da yalnız son birkaç gün var.
2. **Boş hedef hazırla:** yeni bir Supabase projesi ya da yerel `supabase start`.
3. **Göçleri uygula:** `supabase link --project-ref <yeni-ref>`, ardından `supabase db push`. Yerelde `supabase db reset` yeterli, ama tohum verisini (seed) de ekler; o durumda 4. adımda `GERI_YUKLE_UZERINE_YAZ=evet` gerekir.
4. **Veriyi yükle:**
   ```bash
   HEDEF_DB_URL='postgresql://…' bash ops/yedek/geri-yukle.sh \
     orbit-yedek-YYYYMMDD-HHMM.tar.gz.gpg  ORBIT-yedek-GIZLI-anahtar.asc
   ```
   - Betik önce bütünlüğü denetler.
   - Hedefte kurum varsa durur; dolu bir veritabanının üzerine yanlışlıkla yazılmaz.
   - Yükleme tek işlemdir: ya hepsi yüklenir ya hiçbiri.
   - Bilgisayarda `psql` yoksa Docker'daki `psql`'i kullanır.
5. **Dosyaları yükle (2026-12-13 ve sonrası yedekler):** 4. adıma şu iki değişken de verilirse dosyalar aynı komutla yüklenir:
   ```bash
   HEDEF_DEPO_URL='https://<yeni-ref>.supabase.co' HEDEF_DEPO_ANAHTARI='sb_secret_…' \
   HEDEF_DB_URL='postgresql://…' bash ops/yedek/geri-yukle.sh …
   ```
   - Kovalar göçlerle kurulur (3. adım); betik dosyaları aynı kovaya, aynı ada ve aynı dosya türüyle koyar.
   - Değişkenler verilmezse betik veriyi yine yükler, şifresi açılmış dosyaları bulunduğunuz klasöre bırakır ve yükleme komutunu yazar. **O klasörü işiniz bitince silin**: içinde öğrenci fotoğrafları var.
   - 2026-12-13'ten önceki yedeklerde dosya bölümü yoktur; betik bunu söyler.

### Geri yüklemeden sonra

- Yeni projeyse `PLATFORM_SETTINGS.md` §3'teki panel ayarları ve `ALLOWED_ORIGINS` sırrı yeniden kurulur. Vercel'deki `VITE_SUPABASE_URL` ve `vercel.json` CSP satırı yeni adrese çevrilir.
- Dört rolle giriş denenir.

## Anahtarı yenilemek

1. Eski gizli anahtarı şifre yöneticisinde **tut**. Eski yedekler hâlâ onunla açılır, 90 gün boyunca.
2. `ops/yedek/yedek-acik-anahtar.asc` dosyasını sil, `anahtar-uret.sh`'i yeniden çalıştır ve yeni açık anahtarı bir PR'la repoya koy.

## Bilinen sınırlar

- **Gizli anahtar bugün kurum sahibinin masaüstünde duruyor.** Bu, MVP aşaması için bilinçli bir karar (kurum sahibi, 2026-10-07). Risk: bilgisayar kaybolur ya da bozulursa yedekler açılamaz; başkası erişirse yedekler okunabilir, ve şifreli yedekleri herkes indirebiliyor. **İlk gerçek kurum verisinden önce yeniden bakılacak.** Önerilen yer: iki adımlı doğrulaması açık Google Drive, artı bir USB kopya. Ajanlar bu dosyayı hiçbir koşulda okumaz ve kullanmaz (AGENTS.md, kısıt 4). **Sonradan ek (2026-12-21, T4):** tatbikatta kurum sahibi anahtarın nerede olduğunu hatırlamadı; dosya masaüstünde değil, çalışma klasöründeydi. Anahtarın yeri ve ikinci kopyası ilk gerçek kurumdan önce yazılı hâle gelmeli.
- **Dosya yedeği henüz gerçek bir geri dönüş tatbikatından geçmedi.** Betik yerelde denendi (indir → depodan sil → geri yükle → içerik birebir aynı). Tam tatbikat prova sunucusunda (ROADMAP H1) yapılacak; kurum sahibi kararı, 2026-12-13. **Sonradan düzeltme (2026-12-21, T4):** geçti — prova sunucusunda dosya deposu silindi, 32 dosya yedekten geri kondu ve içerikleri SHA256 ile birebir çıktı (`ops/tatbikat/README.md` "Sonuçlar").
- **Günde bir yedek.** Kötü günde en fazla bir günlük veri kaybolur. Saniyesi saniyesine dönüş (PITR) Supabase Pro ister.
- **Yedeğin tek kopyası GitHub'da.** GitHub hesabı kaybedilirse yedekler de gider. İkinci bir kopya (ör. ayda bir bilgisayara indirmek) elle yapılır.
- **Hata bildirimi:** gece görevi başarısız olursa GitHub, görevi son değiştirene e-posta atar.
  - **Sonradan düzeltme (2026-12-05, A3b):** görev hiç başlamazsa GitHub e-posta atmıyordu (3 Aralık'ta yedek hiç koşmadı, kimse haber almadı). Artık koşu sonunda Healthchecks.io'ya sinyal gider; son başarılı yedekten 36 saat geçerse kurum sahibine e-posta. Kurulum: `.ai/PLATFORM_SETTINGS.md` §3.8, sır `HEALTHCHECKS_YEDEK_URL`.
  - **Sonradan düzeltme (2026-12-13, D1):** görev sonunda veritabanına bir makbuz da yazılır (`backup_runs`: zaman, sonuç, boyut, koşu adresi; içerik yok). Ayarlar → Veri ve Saklama "son yedek"i buradan gösterir. Son başarılı makbuz 26 saatten eskiyse saatlik hata özeti e-postası bunu söyler. Makbuz yazılamazsa yedeğin sonucu değişmez.
