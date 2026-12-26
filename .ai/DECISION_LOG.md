# DECISION_LOG.md — ORBIT

> Mini-ADR formatında karar kaydı. Her kayıt: **Durum · Tarih · Onaylayan · Bağlam · Karar · Gerekçe · Alternatifler.**
>
> Geçmiş kayıtlar silinmez. Bir karar değiştiğinde eskisi yerinde kalır, üzerine tarihli düzeltme notu eklenir — bkz. "Hafıza kayıtları ileriye doğru düzeltilir, geri alınmaz".
>
> **Not:** 2026-08-25 öncesi kayıtlarda geçen `PROJECT_ARCHITECT.md` ve `WORK_LOG.md` atıfları **tarihseldir**; iki dosya da o tarihte emekliye ayrıldı ve git geçmişinde durur. Bu kayıtlar geriye dönük düzeltilmez — bkz. son kayıt, "Belge sayısı değil bakım borcu".

> **Nasıl okunur (2026-10-22):** baştan sona okunmaz; aşağıdaki indeksten başlıkla aranır (Ctrl+F). Yeni katılan biri için ilk okunacak on karar `.ai/ILK_GUN.md` §5'te. Kararlar bağlayıcı olduğu için bu dosya arşive bölünmedi; yol haritasının tur kayıtları bölündü (`.ai/arsiv/`).

## İçindekiler

> **İndeks 2026-09-16'da gövdeden yeniden üretildi.** Ölçüldü: gövdede **117** karar vardı, indekste **68** satır — yani **49 karar bu listede hiç görünmüyordu** ve indeks 2026-09-11 civarında donmuştu. `AGENTS.md` bunu adıyla uyarıyor (_"indekse satır eklemeyi unutma"_) ve bu dosyanın kendi başlığı da giriş noktası olarak indeksi gösteriyor — yani eksik indeks, kaydın **%42'sini görünmez** kılmıştı (**K-08**). Bundan sonra eklenen her karar buraya da yazılır.

- Repo görünürlüğü — Private
- MoneyFlow kalıntılarının temizlenmesi ve ORBIT Eğitim Çekirdeğinin kurulması
- MVP Faz 1 Kapsamı — Saha Doğrulaması & Müşteri Görüşmesi Odaklı Mimari
- EducationPlatform Bileşen Bölünmesi, Mock Veri İzolasyonu ve ESLint Kalite Kapısı
- Sistemik Graph-First Düşünme, Blast Radius ve 6 Boyutlu Risk Protokolü
- ORBİT Vercel Ekibi + Mevcut Supabase Projesiyle Güvenli Platform Bağlantısı
- v1.1 Membership Tabanlı Auth, Tenant RLS ve Ortam Ayrımı
- Hafıza kayıtları ileriye doğru düzeltilir, geri alınmaz
- İlk production tenant'ı bir defalık istisnadır; panel hazır olunca silinip mekanizma üzerinden yeniden kurulacaktır
- Platform operatörü ayrı bir eksendir; panel `/platform` altında yaşar ve kurum içeriğine erişmez
- Stabilizasyon sırası — hafıza, güvenlik, şifre akışı, panel
- Supabase auto-deploy açık kalır; branch protection açığı tetikleyiciyle kayda geçer
- Repo görünürlüğü Public'e alındı (2026-08-17 kararını değiştirir)
- Stabilizasyon fazında tek kişilik merge'e sınırlı izin
- Kimlik ve Giriş Bilgisi Mimarisi
- Hesaplar davet e-postasıyla değil, doğrudan geçici şifreyle açılır
- Platform operatörü girişte panele düşer, dershane paneline değil
- Öğrenci ve veli ekranları mobil-öncelikli tasarlanır
- Taşınabilirlik sınırı — yetkilendirme veritabanında, veri erişimi servis katmanında
- Bir giriş hesabı tek kuruma aittir
- Sentetik adresten gerçek adrese geçiş
- Auth e-postası hiç değişmez; kurtarma linkini biz üretir, biz göndeririz
- Şifre değiştirme ile sıfırlama ayrı akışlardır; kurtarma kanalı isteğe bağlıdır ama görünürdür
- Operatör desteği üç katmanlıdır — teşhis, izinli oturum, acil erişim
- Rol, atama ve bağlantı üç ayrı kavramdır
- Belge sayısı değil bakım borcu — tek giriş noktası kuruldu, iki dosya emekliye ayrıldı
- Kilit bayrağı üç durumludur — "okunamadı" ile "değiştirmelisin" aynı ekran değildir
- `service_role` taşıyan sınır SQL'de durur, TypeScript'te değil
- Silme koruması korunacakları değil, korunmayacakları sayar
- Kimlik jeton değişince tazelenir, kullanıcı değişince değil
- Demo modu derleme zamanı sabitidir
- ORBIT tüm rollere "siz" diye hitap eder
- İş verisi RLS ile yazılır, kimlik işlemleri Edge Function'da kalır
- Zorunlu şifre değişimi kilidi iş tablolarında baştan sunucuda durur
- İş tabloları asgari kişisel veriyle açılır
- Sistem taşınabilir kurulur; sağlayıcı bir tercih, bağımlılık değildir
- Sınıf bir öğretim yılına aittir; dönem tablosu yerine arşivleme
- Veli yalnızca okur ve yalnızca kendi bağını görür
- Öğretmenin yazma yetkisi rolünden değil atamasından gelir
- Sütun maskeleme RLS'in işi değildir; sıralama bir fonksiyondan gelir
- Ödeme kurum ile aile arasındadır; öğretmen ve öğrenci görmez
- Dersin planlanması kurumun, yürütülmesi öğretmenin işidir
- Kişisel çalışma alanı kurumun değil kişinindir
- Kapsam istemcide değil veritabanında çözülür
- Kilit kullanmayı durdurur, tanıtmayı değil
- İstemci veri katmanı React Query üzerine kurulur
- Hafta yedi gündür — istemci tipi veritabanına uyar
- Staging ortamı v1.5'e ertelenir
- Yetki RLS'te, bütünlük şemada durur
- Kendi verisine erişim arşivlenmez; devredilen erişim arşivlenir
- Ders, sınıfa bağlanmaz — çünkü sınıfın ders listesi diye bir model yok
- Cache anahtarı kurumu taşır; sayfalama imleçlidir; sessiz kesme yoktur
- Servis ve sorgu hook'ları alan klasöründe, bileşenler `components/` altında
- Veli adı ve ders veren öğretmenin adı kurum içinde görülebilir bilgidir
- Devam yüzdesinde izinli ders hiç sayılmaz; geç kalma devamdır
- Katılımcı sayısı sınavın sayısıdır, okuyanın gördüğü satırların değil
- Ödeme durumu iki değerlidir; planı olmayan "Güncel" değildir
- Denetim kaydının imleci saat değil sıra numarasıdır
- Realtime tetikleyiciyle yayınlanır; kanalın adı kapsamdır
- Akademik kayıt ile giriş hesabı ayrı bir adımda bağlanır
- Kaynağı olmayan alan tek turda değil, sahibi olan dilimde karara bağlanır
- Preview'da doğrulanamayan yüzeyler açık kalır; tetikleyici v1.4 kapanışıdır
- Realtime yayını Supabase'e özgüdür ve bilerek kabul edildi
- Bağlama bir RPC'dir; Edge Function sınırı kimlik **yaratan** işlemleri tutar
- Bağlanacak üyeliğin rolü katıdır; öğretmen-veli durumu bilinen bedeldir
- Çağrı defteri özeti kimlik belirteci taşımaz
- Öğrenci numarası kurumun defterinden gelir; sunucu üretmez
- CRUD'un denetim izi tetikleyiciyle düşer
- Kontenjan sınıfın, derslik programın özelliğidir
- Denetim defterini tek bir fonksiyon yazar
- Yoklama tek nefeste kaydedilir
- Denetim kapsamı hacme göre kesilir — yoklamada ilk giriş iz bırakmaz
- Puanın tavanı vardır, tabanı yoktur
- Sınav denetimi tam tutulur — yoklamanın kesmesi buraya taşınmaz
- Kuralı olmayan kart, kural yazılarak değil kaldırılarak kapandı
- Ödev teslim takibi kendi dilimidir; ama takip edilmeyen şey bugün iddia edilmez
- Ödevin metni de denetlenir — izlenmeyen alan iz bırakmaz
- Velinin telefonu kaydın kendisinde durur, giriş hesabında değil
- Öğrenci kendi velilerini görür
- Bağ koparmak erişimi bitirir; bağ satırının görünmesi ayrı bir şeydir
- Yanlış girilmiş taksit arşivlenir — kalıptan bilinçli ayrılış
- Rapor ekranı kendi dilimidir; #239 ödeme takibini engellemiyor
- Kurumdan çıkarma role göre iki farklı iş yapar
- Üyelik yazma yolu RLS değil Edge Function'dır — ve bu ölçülerek doğrulandı
- Erişilemez bir koruma, koruma değildir — K-23 kendi kodumuzda ateşlendi
- Kurum birden fazla yönetici taşıyabilir; "devir" ayrı bir işlem değildir
- Son yönetici koruması bir SAYIMDIR, bir yasak değil (`ORB06`)
- Gereksiz ama görünür bir koşul, görünmez bir sıra bağımlılığından iyidir
- Ara denetim bir dilim değil, kapanmış dilimlerin yeniden ölçülmesidir
- Elle üç kez yapılan kontrol kapıya taşınır — çağıranı olmayan servis kalamaz
- Arşivlemenin geri alınması, arşiv ekranı değil işlemin kendisidir
- PostgREST hata gövdesinde alanın adı `details` — ve bunu yalnız ölçüm söyler
- Hatayı servis çevirir, ekran yalnız taşır
- Depoda barrel dosyası yok
- Bir kuralın değeri neyi saydığında değil, neyi saymadığındadır
- Ders yönetimi ayrı bir dilim değil, atamanın önkoşulu
- Derslik çakışması engellenmiyor — serbest metin katı kural taşımaz
- Öğretmen ataması değişmez; kaldırılır ve yeniden açılır
- Yazarın adı bir RPC'den gelir — çünkü RLS onu kimseye vermiyor
- Kişisel kayıt iz bırakmaz ve yayılmaz — deseni uygulamamak da bir karardır
- K-23'ün istediği şey testin kırmızıya dönmesi kadar ne söylediğidir
- İş kuralı şemada, biçim doğrulaması sınırda, servis yalnız çevirir
- `details` hata sınıfına göre farklı şey demek — ve asla ham basılmaz
- Bir satırın yokluğu tek anlama gelmeli — "bitirdim" bir sinyaldir
- Payda ile pay aynı kümeden gelir; gelmiyorsa oran yayımlanmaz
- Sıfır bir ölçümdür, yokluk değildir — ve ikisini kaynak ayırır
- Rapor kartlarının kapsamı okuyanın kendisidir; kurum ortalaması öğretmene açılmaz
- Sınav eğilimi yüzdedir ve sınav türü iddia edilmez
- Hesapları kişinin kendisi bağlar — iki taraflı kanıtla
- Kişi kaydı kurum-üstüdür
- Pilot onayı beklenirken altyapı yürür; pilotun kapsamı onay gününe kadar yazılmaz
- Pilot bir PWA olarak koşulur; native app'in bedeli pilotun kazancından büyük
- Supabase'de kalınır; Hetzner'e geçişin tetikleyicisi bildirim işidir
- Hesap bağını kişinin kendisi koparır
- Online tahsilat doğrudan pazaryeri olarak kurulur; kurum-başına-hesap aşaması atlanır
- Otomasyon sekmesi gizlenmez, kaldırılır
- Şirketleşme pilot sonrasına bırakılır — ve üç işi birden erteler
- Derslik bir varlıktır; çakışma serbest metinle değil kimlikle engellenir
- Deneme sınavı ders bazında kırılım taşır — tek net puan dershanenin sorusunu cevaplamıyor
- Optik okumaya girilmez — kurum okur, biz sonucu alırız
- Bağ koparma grubu dağıtmaz, ama son hesapta bağ tamamen çözülür
- CSP kapısı `VERCEL_ENV`'e bağlanır, CI'ın körlüğü kabul edilir
- Migration anahtarları saat yakalayana kadar önde kalır
- Ortaklık sona erdi; üç platform da tek sahibe döndü ve Supabase temiz kurulumla yeniden açıldı
- Arayüz dondurma kararı sona erdi; yenileme uzun ömürlü dalda yapılır, kopya klasörde değil
- Sınava girmeyen öğrencinin sonucu silinmez, "Girmedi" işaretine dönüşür
- Edge Function'lar CI'da Deno ile tip denetiminden geçer
- Ekran hataları üçüncü bir araca değil kendi Postgres'imize yazılır
- Yedek Supabase Pro'dan değil gecelik şifreli kendi dökümümüzden; yapı göçlerden, veri yedekten
- Yedek gizli anahtarı MVP'de kurum sahibinin masaüstünde durur; ajanlar dokunmaz
- C-11 yeniden üretilemedi ve ölçümle kapatıldı
- Vekil öğretmen bir öğretmenin yerine geçer, ders saatinin değil; erişim tarih aralığıyla SQL'de açılır
- Veli çocuk seçicisi üst çubukta ve bütün veli sekmelerinde ortak; "Tümü" yok, İletişim süzülmez
- Raporlar net denemeyi netle, puanlı sınavı yüzdeyle gösterir; dikkat listesi dört koşulla sunucuda süzülür
- Sınav duyurusu İletişim'de yapılır; duyurunun türü ve günü var, günlü duyuru takvimde görünür
- Ödeme planı ve taksitleri tek pencerede, tek işlemde kaydedilir
- Ders programı bir şablon olarak çizilir ve sınıflara kopyalanır
- İçe aktarma Excel'i ve kurumun kendi düzenini kabul eder; yeni paket `read-excel-file`
- Testler üretime istek atmaz; şifre izi uygulamadan da yazılır; "Giriş hesabı" terimleri
- Tarama turu düzeltmeleri: sekmeye özgü oturum, çevrimdışı hata, sekme belleği, "yalnız öğretmenler" duyurusu, paket bölme
- Liste okuması sorgu başına yetkilendirilir; eşdeğerlik ölçülerek gösterilir
- Arşiv tek ekranda toplanır: Ayarlar → Arşiv
- Deneme sonucu dosyadan tabloya dolar; kaydı kullanıcı yapar
- Uygulama içi iletişim: birebir mesaj, kişiye özel bildirim, yönetici yazışmayı okumaz
- E-posta Edge fonksiyonlarından SMTP ile gider; şimdilik kurum sahibinin Gmail'i, numarayla girenin şifresi kurtarma adresine sıfırlanır
- Öğrenci ve veliye telefonda alt gezinme çubuğu; personel kenar menüsünde kalır
- Koyu mod paletin ters çevrilmesiyle yapılır; yalnız kurum panelinde, tercih cihazda saklanır
- İki geliştiricili çalışma düzeni
- Yerel örnek veri SQL dosyasıyla değil, arayüzün API yolundan kurulur
- Telefon tek biçimde saklanır, önekten bağımsız eşleşir
- Toplu hesap açma ayrı bir fonksiyondur ve yalnız var olan, hesabı olmayan kayda açar
- Sınavın kapsamı sınıf, şube ya da kurum genelidir
- Veri şimdilik Supabase'de (Frankfurt) kalır
- Uygulama içi mesajlar 30 gün saklanır; süresi dolan kayıtları gece işi siler
- Yazı tipleri npm paketiyle kendi sitemizden sunulur
- Kurum verisi dışa aktarılırken önce iz yazılır, sonra dosya verilir
- Ayrılan kurum önce kapatılır, 30 gün sonra boşaltılır
- Her Edge Function'ın hız sınırı açıkça yazılır; değerler ilk pilottan sonra ölçülür
- Şifre sıfırlama kaynak başına sınırlanır; IP saklanmaz, anahtarlı özeti bir gün tutulur
- Personelde de kurum listeleri onları kullanan sekme açılınca okunur
- Büyük dosyalar konu dosyalarına bölünür; eski adı toplayıcı olarak kalır
- Takip sekmesi: sınırları kullanıcı yazar, bant istemcide hesaplanır
- Supabase istemcisi alt paketlerden kurulur
- Deneme ile okul sınavı puanlamadan ayrılır; sınav adı kapsamında tekildir
- Yeni sınav bildirilir; girişte "Gelişmeler" penceresi açılır
- Tarayıcının geri tuşu sekmeler arasında gezer; adres değişmez
- Ayrıntılar ortada açılan pencerede; form pencereleri numaralı adımlarla
- "Gelişmeler" penceresi kişinin tercihi; tek anahtar
- Depo gizliye alındı; CodeQL yüklemesiz koşar (2026-12-07: yeniden herkese açık)
- Günün olayları Gün Planı'nda ayrı şeritte, Genel Bakış'ta dikkat satırı olarak
- Haftanın raporu sistem içinde; açılınca hesaplanır, rol başına şablon
- Ödev ekleri gizli depoda; okuma ödeve bağlı, dosyalar kurumla birlikte silinir
- Okuyucunun .dat çıktısı da kabul edilir; şablonla tarayıcıda okunur, kurallar ekranda yazar
- Yanlış soru defteri öğrencinindir; optik yalnız "deftere ekle" önerir
- Pilot planı: sekiz haftada ilk kurum; Supabase'de kalınır, çökmeme tasarımla sağlanır
- Öğrenci velisinin adını görür; `guardians` açılmaz, yalnız ad döndüren fonksiyon
- Birleştirme yöntemi: squash şartı kalkar
- Giriş ekranı hatayı sebebine göre söyler; kayıtlı olmayan numara ayrı mesaj almaz
- Altyapı analizi (A1): API katmanı kararı ölçümle doğrulandı; izleme GitHub zamanlayıcısına emanet edilmez
- Hetzner + Coolify: canlı şimdi taşınmaz, verisiz prova ortamı kurulur; geçiş şartları ölçümle yazılır
- A2: deneme veritabanı kurulmaz; herkese açık demo sitesi ayrı Vercel projesidir, `demo` dalından elle güncellenir
- A2 düzeltmesi: demo sitesi sahte veri değil gerçek uygulamadır; ayrı demo veritabanına bağlanır, her gece sıfırlanır
- A2 demo koruması: örnek kayıtlar silinemez, örnek hesaplar değiştirilemez; ziyaretçi ekler ve düzenler; kilitler yalnız demo veritabanında
- A3 izleme: dışarıdan bekçi UptimeRobot, yedek alarmı Healthchecks.io, durum sayfası yok, hata uyarısı saatlik e-posta; gecikme ve yavaş sorgu da izlenir; uyarılar yalnız kurum sahibine
- A3c hata özeti: veritabanı saatte bir bakar, yeni hata varsa pg_net ile sunucu fonksiyonu e-posta atar; parmak izine göre gruplama, üç seviye; pg_net açıldı
- A3c-3 hatanın sebebi: sunucu hataları tek kapıdan kaydedilir (kullanıcı hataları hariç); kod izi saklanmaz, istendiğinde birebir yeniden derlemeyle çözülür; kod izi 1500 karaktere iner
- A3d yanıt süresi: tarayıcı süreleri altı aralıkta sayar, sunucu saat ve işlem başına tek satır tutar (kişi ve kurum yok, 30 gün); p95 > 3 sn saatlik e-postaya, panelde Hız sekmesi
- A3d düzeltmesi (T3a-6): yanıt süresi satırı 16 paya bölünür, paket sıralı tek deyimle yazılır, tarayıcı gönderimi rastgele yayar (eşzamanlı yazımda kilitlenme ölçüldü)
- A3e yavaş sorgu özeti: pazartesi 09:07 e-posta, en çok süre harcayan 10 sorgu; pg_stat_statements sıfırlanmaz, haftalık fotoğrafla fark alınır; yalnız değerleri gizlenmiş sorgular
- A4 robot doğrulaması: Cloudflare Turnstile, her istekte, görünmez kipte; sunucu doğrular, anahtar yoksa kapalı, Cloudflare'e ulaşılamazsa kilitli; iki PR (A4a kendi fonksiyonlarımız, A4b Supabase Auth)
- C1b: Cloudflare Workers (Pages değil); önce workers.dev, alan adı sonra; önizlemeler kapalı; yan yana kur, geç, en son kapat; başlıklar tek kaynaktan
- U6 maskot: SSS'yi kurum yazar; birebir mesajlaşma kalkar, yerine günde 5 soruluk tek cevaplı soru formu
- U7 ödeme hatırlatması: yalnız veliye, uygulama içi; 3 gün önce, vade günü, gecikmede bir kez; tutar yazar; kurum kapatabilir; her sabah 09.00
- U8 QR yoklama: 10 sn'de değişen imzalı kod, okutan hep "geldi", okutmayanı öğretmen bitirince "Gelmedi"; okutup giriş yapana 2 dk; oturumsuz fonksiyon yok; konum yok; `qrcode-generator`
- U3 ders programı oluşturucu: hesap tarayıcıda, üç senaryo, uygunluk yumuşak tercih, uygula = eskisi arşive + geri al, ders saatleri Ayarlar'da, sınıfın sabit dersliği; üç PR
- U2 öğretmen uygunluğu: gün + saat "uygun değilim" aralıkları; uygunluk dışı ders yalnız uyarı; öğretmenin değişikliği dersine denk gelirse yöneticiye bildirim; ders formu kaydetmeden önce uyarır
- U1b öğretmenin çevrim içi odası: Ayarlar'da öğretmen başına kalıcı oda; ders bağlantısı → vekilin odası → öğretmenin odası; Zoom API yok
- U1 çevrim içi ders: bağlantı her ders saatine, kilitli tabloda (gerçek şifreleme yok); "Derse katıl" yetki ve ders saatini denetler; yoklamada yalnız ipucu; Zoom + Meet + Teams
- K1a öğretmenin branşı: kurumun ders listesinden, birden çok; öneri, kural değil; yalnız öğretmen rolü (yönetici hesap geçişiyle ders verir); listede olmayan ders seçiciden eklenir; kurulu kurumlar atamalardan doldurulur
- Plan 2026-12-06: tam sıra korunur, kapsam dondurulur; yeni maddeler S0 (sınırlar), K2 (kurulum), Y (yetki), YZ0 (YZ demo arayüzü), C6 (kademeli yayın); G1'de veli kendi telefonuyla girer
- Kurum kurulum erişimi: operatöre süreli, denetlenen, kurumun gördüğü "ORBIT Kurulum" yönetici üyeliği; onay sözleşmede
- Kaynaklar: kuruma özel erişim — bağlantılar kilitli kasada (yalnız yetkiliye, gizlilik kipi), hassas belgeler ORBIT'e yüklenir; veli görmez
- Formlar: girişsiz başvuru — şablon, KVKK onayı, başvuru kodu; yanıt 1 yıl; durum = kod + telefonun son 4 hanesi
- Görüşme haftası: arayüz ve demo önce (GH1–GH7); Y, Faz 3 ve Faz 4 görüşmelerden sonra
- Dağıtım modeli: tek kod, tek veritabanı (SaaS); kademeli yayın; büyüyünce "hücre"
- G1 giriş ve hesap açma — kesin: herkese numara, kurumun sabit 6 karakterlik ilk giriş kodu (numara + kod → şifre belirleme), "İlk girişe döndür" oturumları da kapatır, telefon doğrulaması/kilit yok, tek veli hesabı
- ORBIT e-postası: destek@orbitk12.com, gönderim Resend, gelen posta Cloudflare
- Y görevlendirme yetkiye bağlanır: tek denetim fonksiyonu, rehber salt okur, ödemede günlük işler, duyuru kurum geneli, oluşturucu yalnız kurum kapsamında
- Uçtan uca testler Playwright ile, yerel Supabase üzerinde; her testin arkasında anormallik nöbetçisi
- Pilot öncesi kapsam genişler: altı iş öne alınır, önce envanter ve yarım kalanlar
- İki adımlı giriş herkes için isteğe bağlı; açanın kodsuz oturumu ortak kilitten kilitli
- Sunucu fonksiyonları yeni tip anahtarı okur ve platformun jeton denetimine yaslanmaz
- Kademeli yayın: `main` demoya, `canli` canlıya; her yeni göç geri alma notu taşır
- Kurum bazında özellik anahtarı: katalog yalnız göçle dolar, açan platform operatörü, kapı SQL'de
- Kişinin verisi silinir, kaydı adsız kalır
- Bir soru bir konuya aittir: dağılım bölüm ve kitapçık başına, konu adı serbest
- Gelişim özeti kural cümleleriyle yazılır; kurum ortalaması öğretmene en az 5 sonuçla
- İlk müşterinin sistemi ayrı depoda ve ayrı kurulumda yaşar
- Yapay zekâ: Claude, kurum başına aylık tavan, dışarıya adsız veri
- Kötü gün ve açılış: dosyalar yedeğe, tatbikat prova sunucusunda, hukuk metni hukukçuda
- Kesintide son veri tarayıcıda gösterilir (kişiye bağlı, 12 saat); çift kayıt engeli ayrı adımda
- Veri büyümesi ölçülür; eski bildirim, denetim kaydı ve yoklama ayrıntısı süreyle sınırlanır
- Ortak sunucu netcup'ta; Coolify paneli alan adıyla ve iki adımlı girişle açık
- Gece yedekleri kurum sahibinin bilgisayarına iner; GitHub'da yalnız son günler kalır
- Depo yeniden herkese açık; işler GitHub'ın makinelerinde (kendi çalıştırıcılar beklemede)
- T2: yük testi tek makinede, boyut turlarıyla
- T3: önce sorgu, sonra donanım; hedef kurum başına ~1.500 öğrenci
- Öğretmen toplu hesap: önce bekleyen öğretmen kaydı, sonra 10'arlı partiler
- Kayıt disiplini: iş, ölçüm, araştırma ve ders aynı gün repoya; git dışı not geçicidir
- Yetki yardımcıları plpgsql yazılır (plan bağlantı boyunca saklanır)
- Yoklama sayıları haftalık sayaçtan okunur (anında güncellenen türetilmiş tablo)
- H1 prova ortamı kendi kurulum dosyamızla; panel işlerini bu kez ajan yapar
- Son toplu aktarım geri alınabilir: siler, yalnız sonuncusu, 7 gün, veri girildiyse durur
- Müşteri sunucusu boyutu: 8 çekirdek / 16 GB, giriş servisi 3 çekirdek ve havuz 30 (T6)
- İletişim sekmesi ekranda "Duyurular" adını taşır; iç anahtar değişmez. Teslim günü olan görev takvimde görünür
- Takip seçimi hesaba bağlanır; kişi yalnız kendi satırını görür, iz bırakmaz
- Telefonda seçim kutusu uygulamanın kendi listesini açar; bilgisayarda tarayıcının kutusu kalır
- Telefonda tarih ve saat uygulamanın kendi seçicisiyle seçilir; seçiciler ekranın ortasında açılır
- Dosya alanları tek görünümde; yanlış defterinde telefonda "Fotoğraf çek" ve "Galeriden seç"
- Yapay zekâ analizleri tek sekmede; eski yerlerde sekmeye götüren bağlantı, benzer soru Yanlış Defteri'nde kalır
- Ölçüm ve hata kaydı oturumsuzken gönderilmez
- Yapay zekâ iki sağlayıcılı: Claude canlıya, Gemini ücretsiz katmanı yalnız yerel ve demoda
- Yapay zekâ talimatları: veri etiket içinde, ortak güvenlik kuralları, çıktıda kişisel bilgi denetimi; benzer soru üç basamak
- Yapay zekâ çıktısının yanında "Yapay zekâ hata yapabilir; kontrol edin" notu
- Müfredat ve kapsam: ulusal konu listesi bir kez göçle, kurum uyarlar, yıllık güncelleme öneri + onayla
- Kurum içi soru havuzu: konuya göre saklanır, önce havuz sonra yapay zekâ, öğrenciye yalnız doğrulanmış soru
- Havuz sorusu geri bildirimi: favori, zorluk, iki öğrenci bildirince gizlenir, öğretmen/yönetici inceler
- Yöneticinin Soru Havuzu sekmesi: Excel şablonuyla toplu ekleme, yönetici onayı yeter, soru silinmez
- "Anlamadım": yapay zekâ basit, adım adım anlatır, açıklama soruya kaydedilir; öğretmen anlaşılmayan soruları liste görür
- Yeni öğretim yılı: yapay zekâ programı kurumun konu listesiyle karşılaştırıp önerir, yönetici onaylar; konusu değişen havuz soruları da öneri listesinde
- Öğretmenler sekmesi: yönetici öğretmenleri tek listede görür; öğretmen ekleme, görevlendirme ve öğretmen odaları Ayarlar'dan buraya taşındı

---

### Karar: Repo görünürlüğü — Private

**Durum:** Alındı
**Tarih:** 2026-08-17
**Kararı Onaylayan(lar):** Arda Bülent (repo sahibi)

**Bağlam:** `ardabulent/orbit_v2` reposu public olarak oluşturulmuştu; repo gerçek bir dershane/CRM ürününün iş mantığını, veri modellerini ve ticari fikirleri içeriyor.
**Karar:** Repo GitHub üzerinde Private'a çevrildi.
**Gerekçe:** Ticari/finansal iş mantığı ve müşteri veri modelleri üçüncü tarafların erişimine kapalı tutulmalı.

**Bu karar 2026-08-23 tarihinde değiştirildi — bkz. aşağıdaki "Repo görünürlüğü Public'e alındı" kaydı.**

---

### Karar: MoneyFlow kalıntılarının temizlenmesi ve ORBIT Eğitim Çekirdeğinin kurulması

**Durum:** Alındı
**Tarih:** 2026-08-17
**Kararı Onaylayan(lar):** Arda Bülent (repo sahibi)

**Bağlam:** Repoda eski MoneyFlow döneminden kalma 15+ adet ölü bileşen, kullanılmayan 1438 satırlık vitrin ve 83 KB'lık eski tarihçe birikmişti.
**Karar:** Tüm ölü dosyalar silindi, `Home.tsx` ve stiller temizlendi. Repo saf ORBIT Eğitim Platformu haline getirildi.
**Gerekçe:** Repoyu sıfırdan başlayan net, tip güvenli ve yeni geliştiricinin anında anlayabileceği bir eğitim CRM platformuna dönüştürmek.

---

### Karar: MVP Faz 1 Kapsamı — Saha Doğrulaması & Müşteri Görüşmesi Odaklı Mimari

**Durum:** Alındı
**Tarih:** 2026-08-17
**Kararı Onaylayan(lar):** Arda Bülent & Hamza Bayrak

**Bağlam:** Hedef kitle devlet kısıtlılıklarına tabi olmayan özel kurslar (LGS/YKS kursları, butik etüt merkezleri, dil kursları). İlk hedef, birkaç gün içinde çalışan bir MVP çıkarıp potansiyel müşterilere sahada göstererek geri bildirim toplamak.
**Karar:**

1. **MVP Çekirdeği:** Sınıf & Grup Yönetimi + Öğrenci Yönetimi (Ad, No, Sınıf, Tel, Veli Ad/Tel) + 4 Rol Arayüzü (Admin, Öğretmen, Öğrenci, Veli).
2. **Auth & 3. Parti Entegrasyonlar:** Saha görüşmelerinde sürtünmeyi sıfıra indirmek amacıyla karmaşık Auth ve harici SMS/ödeme API'leri MVP sonrasına bırakıldı; tek tıkla rol değiştirilebilen interaktif demo modu benimsendi.
3. **Mock Veri İzolasyonu:** Kurumun dolu görünmesini sağlayan örnek veriler `isMock: true` bayrağı ile işaretlenecek ve istendiğinde tek tıkla temizlenebilecek.
4. **Dağıtım & Bütçe:** GitHub + Vercel entegrasyonu ile 0₺ bütçeli anlık canlıya alma.

**Gerekçe:** Hız, sıfır maliyet ve müşteriyle doğrudan temas kurarak gerçek ihtiyaçları en kısa sürede öğrenmek.

---

### Karar: EducationPlatform Bileşen Bölünmesi, Mock Veri İzolasyonu ve ESLint Kalite Kapısı

**Durum:** Alındı
**Tarih:** 2026-08-18
**Kararı Onaylayan(lar):** Arda Bülent (repo sahibi)

**Bağlam:** `EducationPlatform.tsx` 2659 satıra ulaşmış tek dosyalık bir bileşendi; `.ai/` dokümantasyonu MVP kapsamında `isMock`/localStorage/reset butonu tanımlıyordu ama kodda hiçbiri yoktu; repoda hiçbir ESLint kurulumu bulunmuyordu.

**Karar:**

1. `EducationPlatform.tsx`, rol/sayfa bazlı ayrı dosyalara bölündü (`components/education/`), gelecekteki `feat/*-profile` dallarındaki merge çakışmalarını azaltmak amacıyla.
2. Sadece gerçekten mutasyona uğrayan iki veri kümesi (`attendances`, `automations`) için `lib/demoStorage.ts` ile localStorage kalıcılığı ve sıfırlama aksiyonu eklendi; `students`/`classes`/`schedule`/`paymentRows` yalnızca `isMock: true` bayrağı ile işaretlendi (henüz mutasyon yolu olmadığı için kalıcılık eklenmedi).
3. ESLint 9 flat config + typescript-eslint + eslint-plugin-react-hooks, tip kontrollü (type-checked) kural setleri olmadan eklendi; `eslint-plugin-react-hooks` bilinçli olarak v5'e sabitlendi (v7'nin React Compiler odaklı yeni kuralları ilk kalite kapısı için gereksiz sürtünme yaratacaktı).

**Gerekçe:** Sürdürülebilirlik (dosya bölünmesi), demo sunumlarının sayfa yenilemeye dayanıklı olması (persistence), ve ekip büyürken kod kalitesinin otomatik denetlenmesi (ESLint). RLS, tam CRUD ve gerçek Auth bu kapsamın dışında bırakıldı — bunlar Aşama 3'te ele alınacak.

---

### Karar: Sistemik Graph-First Düşünme, Blast Radius ve 6 Boyutlu Risk Protokolü

**Durum:** Alındı
**Tarih:** 2026-08-18
**Kararı Onaylayan(lar):** Arda Bülent & Hamza Bayrak

**Bağlam:** Vibe-coding yapan ekiplerde YZ ajanlarının körü körüne koda atlayarak yan etkileri (blast radius), ticari maliyetleri, KVKK açıklarını ve pik yük darboğazlarını göz ardı etme riski bulunmaktadır.
**Karar:** `PROJECT_ARCHITECT.md` §00 Kural 8 ve Bölüm 08 ile `CONTRIBUTING.md` ve `.github/PULL_REQUEST_TEMPLATE.md` içine "Graph-First Düşünme Protokolü" eklendi. Tüm YZ ajanları ve geliştiriciler değişiklik öncesinde:

1. Netleştirici sorular sormak,
2. Problemi 6 Boyutlu Graf Haritası (Teknik Kod/Tipler, Ticari Bütçe, Hata/Fallback, KVKK/Gizlilik, Pik Yük, Güvenlik) olarak modellemek,
3. Risk durumunda proaktif itiraz (pushback) yaparak güvenli alternatifi sunmakla yükümlü kılınmıştır.

**Gerekçe:** Mimari bozulmaları, beklenmedik maliyet patlamalarını ve regülasyon ihlallerini daha ilk satır kod yazılmadan graf seviyesinde önlemek.

---

### Karar: ORBİT Vercel Ekibi + Mevcut Supabase Projesiyle Güvenli Platform Bağlantısı

**Durum:** Alındı
**Tarih:** 2026-08-21
**Kararı Onaylayan(lar):** Hamza Bayrak

**Bağlam:** `orbit_v3` için ayrı bir Vercel deployment'ı ve Supabase bağlantısı gerekiyordu. Supabase hesabında iki aktif ücretsiz proje bulunduğu için üçüncü proje maliyet/limit riski taşıyordu. Mevcut `orbit-dershane` projesinde belge tablosu ve storage bucket için anonim okuma, ekleme ve silme politikaları tespit edildi.

**Karar:**

1. Vercel projesi iki kişilik erişime uygun `ORBİT` ekibi altında `orbit-v3` adıyla oluşturuldu ve `Hamzabyrk/orbit_v3` GitHub reposuna otomatik deployment için bağlandı.
2. Yeni ve potansiyel olarak ücretli Supabase projesi yerine mevcut `orbit-dershane` projesi yeniden kullanıldı.
3. `VITE_SUPABASE_URL` ve yalnızca public `VITE_SUPABASE_ANON_KEY`, Vercel Production/Preview/Development ortamlarına eklendi; `service_role` anahtarı aktarılmadı.
4. Belge tablosundaki ve storage bucket'taki tüm public/anon politikalar kaldırıldı, bucket private yapıldı. Auth ve tenant sahipliği gelene kadar erişim deny-by-default kalacak.

**Gerekçe:** Ücretsiz katmanı korurken iki kişilik ekip erişimini sağlamak; public Vite anahtarının yetkisiz veri okuma/yükleme/silme aracına dönüşmesini engellemek; gerçek veri ve Auth kapsamını yol haritasındaki Aşama 3'e bırakmak.

---

### Karar: v1.1 Membership Tabanlı Auth, Tenant RLS ve Ortam Ayrımı

**Durum:** Alındı
**Tarih:** 2026-08-21
**Kararı Onaylayan(lar):** Hamza Bayrak

**Bağlam:** v1.0 demosunda login ve sağ üst rol geçişi tamamen istemci state'iyle çalışıyordu. Bu davranış production'da herhangi bir ziyaretçinin admin görünümüne geçmesine izin verdiği için gerçek kullanıcı/veri aşamasına güvenli bir temel oluşturmuyordu.

**Karar:**

1. Production kimliği Supabase Auth e-posta/şifre oturumundan, rol ve tenant kapsamı `organization_memberships` kaydından gelir; rol hiçbir zaman form veya localStorage değerinden yetki olarak kabul edilmez.
2. Local geliştirme ve Vercel Preview demo rol geçişini korur; Vercel Production derlemesi demo davranışını fail-closed biçimde kapatır.
3. Bir org-wide admin üyeliği tüm kurum şubelerini kapsar; şube üyelikleri yalnızca kendi şubesini kapsar. İlk aktif ekran bağlamı varsayılan şubedir.
4. İlk kurum/admin kurulumu public onboarding ile değil, `platform_admin` app metadata kontrolü yapan Edge Function ve yalnızca `service_role` rolüne açık atomik SQL fonksiyonuyla yürür.
5. Audit kayıtları yalnızca yetkili sunucu işlemlerinden yazılır; kişisel veri metadata'ya eklenmez. İstemci audit olayı üretemez.

**Gerekçe:** Demo hızını kaybetmeden production yetki atlatmasını kapatmak; iki kurum arasında IDOR/veri sızıntısını RLS katmanında önlemek; Supabase `auth.users` şemasını uygulama rol alanlarıyla kirletmemek.

**Alternatifler:** Rolü JWT user metadata veya frontend state'inde tutmak daha az tablo gerektirirdi; ancak çoklu kurum/şube ve rol değişikliklerinde eski token/istemci verisine güvenme riski nedeniyle reddedildi.

---

### Karar: Hafıza kayıtları ileriye doğru düzeltilir, geri alınmaz

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** PR #11'de `.ai/` dosyalarına üç doküman commit'i eklendi, ardından üçü de aynı branch içinde revert edilip PR öyle merge edildi. Commit'lerden biri kişisel veri içeriyordu ve onun temizlenmesi doğru bir refleksti; ancak tek satır düzeltmek yerine tüm zincir geri alındı. Sonuç: doğru bilgi silindi, yerine yanlış olan geri geldi ve `WORK_LOG.md` ile `PROJECT_STATE.md` birbiriyle çelişir hale geldi. `PROJECT_ARCHITECT.md` §01'in tek doğruluk kaynağı ilkesi kırıldı.

**Karar:**

1. `.ai/WORK_LOG.md` ve `.ai/DECISION_LOG.md` içindeki geçmiş girdiler silinmez, revert edilmez ve yeniden yazılmaz. Bu dosyalar bir denetim izidir.
2. Bir kayıt sonradan yanlış çıkarsa, ilgili girdinin altına `**Sonradan düzeltme (tarih, Issue #):**` bloğu eklenir; güncel durum en üstteki girdide anlatılır.
3. Kişisel veri yanlışlıkla kayda girerse yalnızca o veri maskelenir; kaydın kendisi korunur.
4. `PROJECT_STATE.md` ve `ROADMAP.md` mevcut durumu anlattığı için yerinde güncellenebilir; ancak kapanmamış bir release gate "tamamlandı" olarak işaretlenemez.

**Gerekçe:** Bir hafıza sisteminin değeri, geçmişte neyin yanlış bilindiğini de saklayabilmesinde. Revert, hatayı değil hatanın kaydını siler; aynı hataya ikinci kez düşmeyi kolaylaştırır. Farklı YZ ajanlarının sırayla çalıştığı bir projede bu maliyet katlanır.

**Alternatifler:** Yanlış satırı doğrudan düzeltmek dosyayı daha kısa tutardı; ancak "bu bilgi ne zamandan beri yanlıştı ve kim neye göre karar verdi" sorusunu cevapsız bırakacağı için reddedildi.

---

### Karar: İlk production tenant'ı bir defalık istisnadır; panel hazır olunca silinip mekanizma üzerinden yeniden kurulacaktır

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `orbitdershane` kurumu, tasarlanan `bootstrap-organization` Edge Function akışıyla değil, yetkili kontrol düzleminden doğrudan `internal_bootstrap_organization` RPC'si çağrılarak kuruldu. O anda hiçbir hesapta `platform_admin` bayrağı yoktu; bugün de yok. Dolayısıyla onboarding mekanizmasının çalıştığı hiç doğrulanmadı. Kurumda öğrenci, belge ve Storage nesnesi bulunmuyor.

**Karar:**

1. Mevcut `orbitdershane` kaydı bir **test verisi** olarak kabul edilir, referans kurulum olarak kabul edilmez.
2. Platform paneli çalışır duruma geldikten sonra (Faz F) bu kurum silinir ve ilk kurum panel üzerinden yeniden kurulur. Ekip üyelerinin kurum içi hesapları da aynı yoldan açılır.
3. Silme işlemi panelin uçtan uca doğrulanmasından **sonra** yapılır. Aksi halde mevcut tek erişim yolu da kaybedilir.
4. Bu tarihten sonra hiçbir kurum, kullanıcı veya üyelik kaydı SQL editöründen veya kontrol düzleminden elle oluşturulmaz. Tek istisna, aşağıdaki "Stabilizasyon sırası" kararında tanımlanan ilk platform operatörü hesabıdır.

**Gerekçe:** Bir mekanizmanın çalıştığının tek kanıtı onu çalıştırmaktır. Elle kurulan kayıtların üstüne inşa edersek, `bootstrap-organization`'daki bir hatayı ilk gerçek müşterinin önünde keşfederiz. Kurumda veri olmadığı için silme maliyeti bugün sıfır.

**Alternatifler:** Kaydı korumak daha hızlıydı; ancak onboarding akışını ilk müşteride test etmek anlamına geldiği için reddedildi. Kaydı "test kurumu" diye işaretleyip bırakmak da değerlendirildi, veritabanında kalıcı çöp bırakacağı için tercih edilmedi.

---

### Karar: Platform operatörü ayrı bir eksendir; panel `/platform` altında yaşar ve kurum içeriğine erişmez

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Geliştirme ekibinin yeni kurum ve kurum yöneticisi oluşturabileceği bir yönetim yüzeyi yok. Bu eksiklik nedeniyle ilk kurum elle kuruldu ve ikinci ekip üyesinin hiç hesabı olmadı. `app_role` enum'u (`admin`, `teacher`, `student`, `parent`) kurum içi rolleri tanımlar ve her zaman bir kuruma bağlıdır; platform operatörü ise hiçbir kuruma ait değildir.

**Karar:**

1. Platform operatörlüğü `app_role` enum'una **eklenmez**. Ayrı bir `platform_operators` tablosu ve `current_user_is_platform_operator()` security-definer yardımcısı ile modellenir — mevcut `current_user_has_membership()` deseninin kardeşi.
2. `auth.users.app_metadata.platform_admin` bayrağı **kullanılmaz**; tek doğruluk kaynağı tablodur. Bayrak + tablo ikilisi tutmak, aynı bilgiyi iki düzlemde saklamak demektir ve bu projede halihazırda üç kez sorun çıkarmış olan drift kalıbının aynısıdır. `bootstrap-organization` Edge Function'ı tabloyu sorgulayacak biçimde güncellenir.
3. Panel `/platform` rotası altında, `client/src/platform/` içinde kendi bileşen ağacıyla yaşar. Dershane ekranlarına (`components/education/`) dokunulmaz. Giriş formu bileşeni paylaşılabilir; ayrışma girişten sonraki kimlik çözümlemesinde olur.
4. **Rota yetkilendirme değildir.** Her platform işlemi, operatör kontrolünü sunucuda yapan bir Edge Function üzerinden yürür. İstemcideki rota koruması yalnızca kullanıcı deneyimi içindir.
5. Platform operatörü yalnızca **kabı** yönetir: kurum, şube, kurum yöneticisi hesabı, operatör listesi. Öğrenci, not, yoklama, ödev ve ödeme verisine erişimi **yoktur**. Bu, mevcut RLS politikalarının doğal sonucudur; "platform operatörü her şeyi okur" türünde bir policy eklenmeyecektir.
6. İleride destek amaçlı içerik erişimi gerekirse, kurum yöneticisinin onayladığı, süreli ve her okuması denetlenen ayrı bir mekanizma olarak tasarlanır.
   > **Sonradan düzeltme (2026-12-06):** bu madde ilk kez kurulum için işletiliyor: "Kurum kurulum erişimi" kararı (ROADMAP K2) operatöre süreli, denetlenen ve kurumun gördüğü bir kurulum üyeliği verir. 5. madde geçerliliğini korur: erişim kapanınca operatörün içeriğe erişimi yoktur.
7. `audit_events.organization_id` NOT NULL olduğu için kuruma bağlı olmayan platform işlemleri ayrı bir `platform_audit_events` tablosuna yazılır.
8. `/platform` giriş hatası, kurum girişiyle aynı ayrım yapmayan mesajı döner; "bu hesap platform operatörü değil" gibi bir yanıt operatör listesini sızdıracağı için verilmez.

**Gerekçe:** Kap ile içeriği ayırmak KVKK açısından savunulabilir tek konum — özellikle çocuk verisi işlendiği için. Ayrıca "yazılımcılar öğrencilerimin verisini göremiyor" cümlesi kuruma satış yaparken teknik bir dayanağa sahip olur. Tek Supabase projesi ve tek auth sistemi kullanmak, iki kişilik ekip için ikinci bir projenin getireceği çift migration hattı ve projeler arası kullanıcı oluşturma köprüsünden daha ucuzdur.

**Alternatifler:** Platform paneli için ayrı bir Supabase projesi maksimum izolasyon sağlardı; iki auth sistemi ve kullanıcı oluşturmada projeler arası köprü gerektirdiği için reddedildi. Beşinci bir `app_role` değeri en az kod gerektirirdi; sahte bir "platform kurumu" kaydı yaratmayı zorunlu kıldığı ve tenant modelini bozduğu için reddedildi.

---

### Karar: Stabilizasyon sırası — hafıza, güvenlik, şifre akışı, panel

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Denetimde on bir açık bulgu tespit edildi. Bunların yalnızca ikisi platform panelinin yokluğundan kaynaklanıyor; kalanı bağımsız. Ayrıca kurucu yöneticinin şifre girişi çalışmıyor, erişim süresi dolmayan tek bir davet oturumuna bağlı ve UI'da şifre belirleme ekranı yok.

**Karar:**

1. Sıra: **A** hafıza düzeltmesi → **B** güvenlik yamaları (fonksiyon grant'ları, production Auth ayarları, config drift kontrol listesi, CI sıkılaştırması) → **C1** şifre belirleme/sıfırlama akışı → **C2** `platform_operators` şeması → **D** panel → **F** test kurumunun panelden yeniden kurulması.
2. Panel, güvenlik yamalarından **sonra** gelir. Panelin yapacağı iş kurum ve kullanıcı oluşturmaktır ve bu, şu an `anon` rolüne açık olan RPC'nin üstüne kurulacaktır; yamayı sonraya bırakmak açığın yüzeyini büyütür.
3. Şifre akışı panelden **önce** gelir. Panelden davet edilen kullanıcı şifresini kuramıyorsa panel işlevsizdir; ayrıca mevcut tek erişim noktası riski bu adımla kalkar.
4. JWT secret ve `service_role` anahtarı rotasyonu, şifre akışı çalışır hale gelene kadar **yapılmaz**. Rotasyon mevcut oturumu düşürür ve sistemde erişilebilir hesap kalmaz.
5. İlk platform operatörü hesapları, panel kendi kendini oluşturamayacağı için bir defaya mahsus kontrollü biçimde eklenir. Bu, yukarıdaki "elle kayıt oluşturulmaz" kuralının tek tanımlı istisnasıdır ve ADR olarak burada kayıtlıdır.
6. v1.2 iş tabloları bu listenin tamamı bitmeden başlamaz (`PROJECT_ARCHITECT.md` §00 kural 6).

**Gerekçe:** Bulguların çoğu bugün ucuz çünkü gerçek kullanıcı, gerçek veri ve müşteri yok. Aynı liste altı ay sonra pahalı olurdu. Sıralama, her adımın bir sonrakinin ön koşulu olmasına göre kuruldu.

**Alternatifler:** Paneli önce yapmak, ekibin en çok hissettiği sorunu (giriş yapamama) daha erken çözerdi; açık RPC'nin üstüne inşa etmek anlamına geldiği için reddedildi.

---

### Karar: Supabase auto-deploy açık kalır; branch protection açığı tetikleyiciyle kayda geçer

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Supabase GitHub entegrasyonu açık: `main`e merge edilen her migration production veritabanına otomatik uygulanıyor. Buna karşılık GitHub Free planında private repo için branch protection ve ruleset **uygulanmıyor** — ruleset ekranı "GitHub Team organization account'a geçene kadar kurallar zorlanmaz" uyarısı veriyor. `CODEOWNERS` ve `CONTRIBUTING.md` zorunlu review tanımlıyor ancak PR #11, #13 ve #15 review'suz merge edildi ve sorun çıkaran commit'ler tam olarak bunlardı.

**Karar:**

1. Supabase auto-deploy **açık kalır**. Bugüne kadarki üç sorunun üçü de repo ile production'ın ayrışmasından çıktı; auto-deploy bu ayrışmayı ortadan kaldıran mekanizmadır.
2. Uygulanmayan bir ruleset **oluşturulmaz**. Çalışmayan bir koruma, korumasızlıktan daha kötüdür çünkü yanlış güven üretir.
3. `CODEOWNERS` ve `CONTRIBUTING.md` madde 3 yeniden işletilir: `main`e giden hiçbir PR karşı tarafın onayı olmadan merge edilmez. Kural araçla değil disiplinle uygulanır ve her PR'da açıkça kontrol edilir.
4. CI'a yıkıcı migration guard'ı eklenir: `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM` içeren bir migration, açık bir işaretleyici olmadan kalite kapısını düşürür.
5. **Tetikleyici:** İlk gerçek müşteri verisi sisteme girmeden önce ya GitHub Team planına geçilir ve branch protection açılır, ya da Supabase auto-deploy kapatılıp migration'lar bilinçli bir adımla uygulanır. Bu karar o noktada yeniden ele alınacaktır.

**Gerekçe:** Auto-deploy'un kapatılması repo-production ayrışmasını geri getirir ki asıl sorunumuz odur. Şu an veri ve müşteri olmadığı için yanlış bir migration'ın etki alanı düşük; ilk müşteriyle birlikte bu denge tersine döner, o yüzden karar tarihsiz bırakılmayıp tetikleyiciye bağlandı.

**Alternatifler:** Auto-deploy'u şimdi kapatmak insan kapısını geri getirirdi; migration'ların elle uygulanması repo ile production'ın yeniden ayrışmasına kapı açtığı için reddedildi. GitHub Team planı (kullanıcı başı aylık ücret) sıfır bütçe hedefiyle çeliştiği için bu aşamada alınmadı.

---

### Karar: Repo görünürlüğü Public'e alındı (2026-08-17 kararını değiştirir)

**Sonradan düzeltme (2026-12-02):** depo yeniden gizliye alındı — bkz. "Depo gizliye alındı; CodeQL yüklemesiz koşar".

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent (repo sahibi)

**Bağlam:** Vercel, Hobby planında **private** repolarda yalnızca Vercel projesine erişimi olan commit author'ların deployment tetiklemesine izin veriyor. Arda, Hamza'nın `ORBİT` Vercel takımının üyesi olmadığı için (üyelik ücretli) Arda'nın authored ettiği her PR'da Vercel check'i başarısız oluyor ve preview deployment üretilmiyordu. Vercel'in kendi dokümantasyonunda bu durum için önerilen çözümlerden biri repoyu public yapmak veya Pro plana geçmektir.

**Karar:** `Hamzabyrk/orbit_v3` reposu Public'e alındı. Bu, 2026-08-17 tarihli "Repo görünürlüğü — Private" kararını geçersiz kılar.

**Gerekçe:** Sıfır bütçe hedefi korunarak build/preview akışının açılması. Ürün geliştirme aşamasında, gerçek kullanıcısı ve müşteri verisi olmayan bir sistem için erişilebilir bir CI/preview hattının değeri, mimarinin gizliliğinden yüksek görüldü.

**Kabul edilen riskler:**

1. Repo, çok kiracılı şema tasarımını, RLS mimarisini, Edge Function mantığını ve `.ai/` altındaki yol haritası ile karar kaydını üçüncü taraflara açar. Bu ticari bir maliyettir ve bilerek kabul edilmiştir.
2. **Karar geri alınamaz.** Public yapıldıktan sonra repo klonlanabilir, GitHub araması indeksler ve üçüncü taraf arşivler kopyasını saklar. Tekrar Private'a çevirmek, yayınlanmış içeriği geri almaz.
3. `.ai/WORK_LOG.md`, kararın alındığı anda **kapatılmamış** bir güvenlik zincirini (açık `anon` RPC yetkisi + açık production signup) ayrıntısıyla anlatıyordu. Bu nedenle Issue #18 (fonksiyon yetkileri) ve production Auth ayarlarının kapatılması, planlanan sıradaki yerlerinden alınıp **zaman kritik** işler haline getirilmiştir.

**Alternatifler:** Vercel Pro planı sıfır bütçe hedefiyle çeliştiği için alınmadı. Vercel Deploy Hooks ile takım üyeliği olmadan deployment tetiklemek değerlendirildi; kurulum maliyeti nedeniyle şimdilik ertelendi, gerekirse yeniden ele alınacaktır. Preview olmadan yalnızca yerelde doğrulama yapmak da mümkündü; UI değişikliği içeren fazlarda (v1.1.2) yetersiz kalacağı için tercih edilmedi.

---

### Karar: Stabilizasyon fazında tek kişilik merge'e sınırlı izin

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `CONTRIBUTING.md` madde 3 ve yukarıdaki auto-deploy kararı, `main`e giden her PR için karşı tarafın onayını zorunlu kılıyor. Ancak GitHub Free planında private/public repo ayrımından bağımsız olarak bu kural araçla zorlanamıyor; yalnızca disiplinle uygulanıyor. Stabilizasyon çalışması sırasında ekip üyelerinden biri saatlerce müsait olmayabiliyor ve açık bir güvenlik bulgusunun kapatılması onay beklemek yüzünden gecikiyor.

Kuralı sessizce çiğnemek, bu projede tedavi edilen asıl hastalığın (belgenin bir şey, gerçeğin başka şey söylemesi) tekrarı olurdu. Bu nedenle kural çiğnenmek yerine gerçeğe uyduruldu.

**Karar:**

1. Stabilizasyon fazı boyunca (v1.1.1 ve v1.1.2 kapanana kadar), diğer ekip üyesi müsait değilken, aşağıdaki koşulların **tamamını** sağlayan bir PR tek kişi tarafından merge edilebilir:
   - Tüm CI kontrolleri yeşil (`quality-gate`, ve `supabase/**` değiştiyse `Supabase Database Tests`)
   - Mevcut production verisini silmiyor veya geri döndürülemez biçimde değiştirmiyor
   - Merge gerekçesi ve tek kişilik merge'in sebebi PR açıklamasına yazılmış
2. Tek kişilik merge edilen her PR, karşı ekip üyesi müsait olduğunda **geriye dönük olarak** gözden geçirilir; itiraz olursa düzeltme yeni bir PR ile yapılır, merge geri alınmaz.
3. Bu izin v1.1.2 kapandığında sona erer ve `CONTRIBUTING.md` madde 3'e dönülür. İzin süresizleştirilmek istenirse yeni bir ADR gerekir.
4. Veri silen, şema düşüren veya production Auth/altyapı ayarlarını değiştiren PR'lar bu iznin **dışındadır**; onlar her durumda iki kişilik onay gerektirir.

**Gerekçe:** İki kişilik bir ekipte, uygulanamayan bir kuralın kâğıt üzerinde durması onu zamanla tümüyle işlevsiz kılar. Sınırlı, tarihli ve koşullu bir izin, kuralın kalan kısmını korur. 4. maddedeki istisna, iznin gerçekten tehlikeli olabileceği tek alanı dışarıda bırakır.

**Alternatifler:** Kuralı olduğu gibi bırakıp fiilen uymamak değerlendirildi ve reddedildi; belge ile davranışın ayrışması bu projenin tekrar eden hata kalıbıdır. Kuralı tamamen kaldırmak da reddedildi; PR #11, #13 ve #15'in review'suz merge edilmesi ile sonrasında ortaya çıkan tutarsızlıklar arasındaki bağ göz önüne alındığında, onay mekanizmasının değeri kanıtlanmıştır.

---

### Karar: Kimlik ve Giriş Bilgisi Mimarisi

**Durum:** Alındı
**Tarih:** 2026-08-23
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Ürünün hedef kitlesinde herkesin e-postası yok. Kurum yöneticileri ve çoğu öğretmen e-posta kullanıyor; öğrencilerin özellikle küçük yaş grubunda çoğunun yok, velilerin ise neredeyse tamamında telefon var ama e-posta değişken. Supabase Auth ise giriş için e-posta veya telefon istiyor, kullanıcı adı desteklemiyor.

T.C. Kimlik numarası KVKK gerekçesiyle kimlik belirteci olarak kullanılmayacaktır. e-Okul'un T.C. Kimlik + okul numarası ile şifresiz giriş modeli örnek alınmamıştır; düşük güvenlikli bir tasarımdır.

Sorun üç ayrı parçadan oluşur ve genelde birbirine karıştırılır: kimlik belirteci, kimlik kanıtı ve ilk kimlik bilgisinin teslimi. Asıl zor olan üçüncüsüdür.

**Karar:**

**1. Giriş belirteci: e-posta veya 8 haneli kişi numarası.**

Giriş formu tek bir alan sorar. İstemci girdiyi şöyle yorumlar:

- `@` içeriyorsa e-posta adresidir, olduğu gibi kullanılır
- 8 haneli sayıysa `<numara>@orbit.invalid` sentetik adresine çevrilir

Numara `<kurum:4 hane><kişi:4 hane>` biçimindedir ve **global olarak benzersizdir**; bu nedenle giriş ekranında ayrıca kurum kodu sorulmaz.

- Her iki bölüm de **1000'den başlar**. Baştaki sıfır hiç oluşmaz; kullanıcı `0042`'yi `42` diye yazıp giriş yapamaz duruma düşmez.
- Kapasite: 9000 kurum × 9000 kişi.
- Numara **rol kodlamaz.** Roller değişebilir (öğrenci ileride asistan olabilir) ve rolü kimliğe gömmek, rol değişiminde kimlik değiştirmeyi gerektirirdi. Rol `organization_memberships` kaydında durur.
- Numara "öğrenci numarası" değil **kişi numarasıdır**; e-postası olmayan öğrenci, veli ve öğretmen aynı şemayı kullanır.
- Kurumun kendi iç öğrenci numarası ayrı bir alanda saklanır. İkisini birleştirmek, kuruma numaralandırma sistemini değiştirtmek anlamına gelirdi.

**2. Sentetik adresler istemcide deterministik olarak üretilir.**

Yaygın alternatif, her girişte kullanıcı adını e-postaya çeviren `service_role` yetkili bir Edge Function kullanmaktır. Bu yaklaşım **reddedilmiştir**: kullanıcı şifresi bizim sunucu kodumuzdan geçerdi ve giriş yoluna ayrıcalıklı bir bileşen eklenirdi.

Numara global olarak benzersiz olduğu için istemci sentetik adresi kendisi kurabilir ve doğrudan `signInWithPassword` çağırabilir. Giriş yolunda ayrıcalıklı hiçbir bileşen yoktur; şifre tarayıcıdan doğrudan Supabase'e gider.

`.invalid` uzantısı RFC 2606 gereği hiçbir zaman çözümlenemez; bu adreslere kimse posta gönderemez ve gerçek bir adresle çakışamaz. `.local` **kullanılmaz**; o uzantı mDNS için ayrılmıştır ve yerel ağlarda çözümleme sorunlarına yol açar.

**3. İlk şifre geçicidir, bir kez gösterilir ve asla saklanmaz.**

- Kullanıcı oluşturulurken kişiye özel, rastgele bir geçici şifre üretilir. Herkese aynı standart şifre verilmez.
- Şifre **yalnızca oluşturma anında ekranda gösterilir**; veritabanına düz metin olarak yazılmaz. Kaybolursa yönetici yenisini üretir.
- Kullanıcı ilk girişte şifresini değiştirmek **zorundadır**; değiştirmeden başka hiçbir ekrana gidemez.
- Geçici şifrenin ömrü sınırlıdır. Dağıtılıp hiç kullanılmayan kâğıtlardaki şifreler süresiz geçerli kalmaz.
- Şifre kâğıttan okunabilir olmalıdır. Onaltılık dizeler (`9b2d4a6f7c`) bu amaçla kullanılmaz.

**4. Pilot aşamada teslim yöntemi: yazdırılabilir liste ve varsa e-posta.**

Panel, oluşturma anında yazdırılabilir bir liste üretir. E-postası olan kullanıcılara ayrıca gönderilir. SMS ve WhatsApp bu aşamada kurulmaz; `profiles.phone` alanı doldurulur ama kullanılmaz, böylece ileride bir otomasyon eklendiğinde veri hazır olur.

**5. E-postası olmayan kullanıcı için sıfırlama kanalı kurum yöneticisidir.**

Bu kişiler kendi başlarına şifre sıfırlayamaz. Panelde kullanıcı başına "şifre sıfırla" işlemi bulunmak zorundadır; aksi halde kurum her unutulan şifrede geliştirme ekibine başvurur. Bunun sonucu olarak kurum yöneticisi hesabı yüksek değerli bir hedeftir ve gerçek e-posta ile korunur.

**Gerekçe:** Tek alanlı giriş, iki alanlı girişe göre sahada belirgin biçimde daha az hata üretir; hedef kitlenin bir kısmı ilkokul çağında ve kâğıttan okuyarak giriş yapacaktır. Sentetik adresin istemcide üretilebilmesi, giriş yolundan ayrıcalıklı bir bileşeni tamamen kaldırır. Geçici şifrenin bir kez gösterilip saklanmaması, düz metin şifre saklama gereğini ortadan kaldırır ve KVKK açısından savunulabilir tek konumdur.

Numarada isim taşınmaması bilinçlidir: K-12 kimlik yönetimi rehberleri, kimlik belirtecinin opak, değişmez ve kişisel veri içermeyen bir değer olmasını önerir. `ahmet.yilmaz@...` biçimi ismi belirtece gömerdi; ayrıca aynı isimli iki kişide çakışır ve isim değişikliğinde kimliğin değişmesini gerektirirdi.

**Alternatifler:**

- **Telefon numarasıyla giriş (Supabase phone auth):** Velilerin neredeyse tamamında telefon var. Reddedildi; operatörler numaraları geri dönüşüme sokuyor ve geri dönüştürülmüş bir numarayı alan kişi önceki kullanıcının hesabına erişebiliyor. Supabase de bu yöntemi bu nedenle önermiyor. Ayrıca SMS maliyeti sıfır bütçe hedefiyle çelişiyor.
- **UUID tabanlı kullanıcı adı (`user_123e4567@...`):** Benzersizliği garanti eder ancak kâğıttan okunup yazılamaz. Kimlik hem benzersiz hem kullanılabilir olmak zorundadır.
- **İsim tabanlı kullanıcı adı:** Hatırlaması kolaydır ancak belirtece kişisel veri gömer, çakışır ve isim değişikliğinde kırılır.
- **Kurum kodu + kullanıcı adı iki ayrı alan:** İlk tasarımdı. Numaraya kurum kodunun gömülmesiyle gereksiz hale geldi.
- **Kontrol hanesi (Luhn) eklemek:** Yazım hatalarını yakalar ve daha iyi hata mesajı verir. Numarayı dokuz haneye çıkardığı için tercih edilmedi; kâğıttan okunabilirlik daha değerli görüldü.

**Uygulama sırası notu:** Bu karar bugün alınmıştır ancak tamamı bugün uygulanmayacaktır. Kurum yöneticileri gerçek e-posta adresine sahip olacağı için, platform paneli onları mevcut davet ve şifre belirleme akışıyla oluşturabilir; sentetik adres ve geçici şifre makinesi ilk kez kurum yöneticisi kendi öğretmen ve öğrencilerini eklerken gerekecektir. Karar erken sabitlenmiştir çünkü kimlik şemasını sonradan değiştirmek, oluşturulmuş her hesabı etkiler.

**Ek karar (2026-08-23): Platform operatörleri için ayrı giriş ekranı yapılmayacaktır.**

Daha önceki "Platform operatörü ayrı bir eksendir" kararında `/platform` altında ayrı bir giriş ekranı öngörülmüştü. Gerekçeleri iki taneydi ve ikisi de yukarıdaki kimlik kararıyla birlikte geçersiz kaldı:

1. _"Kurum girişi kurum kodu soracağı için operatörlerde karşılığı olmaz."_ Numaraya kurum kodu gömüldüğü için giriş ekranı artık tek alan soruyor ve o alan e-postayı da kabul ediyor. Operatörler gerçek e-posta kullanır; aynı ekran ikisine de hizmet eder.
2. _"Kurum girişi ileride kuruma özel markalanabilir."_ Giriş anında hangi kurumun kullanıcısı olduğunu bilmiyoruz — kimlik ancak doğrulamadan sonra çözülüyor. Dolayısıyla giriş ekranı zaten kuruma göre markalanamaz.

**Karar:** Tek giriş ekranı, girişten sonra dallanma. Kimlik çözümlendiğinde kullanıcı `platform_operators` kaydına sahipse `/platform` paneline, kurum üyeliğine sahipse dershane paneline yönlendirilir. Panellerin kendisi ayrı kalmaya devam eder; ayrışan şey giriş değil, girişten sonraki hedeftir.

**Uygulama notu:** `authService.loadAuthenticatedIdentity` şu anda aktif bir kurum üyeliği bulamazsa hata fırlatıyor ve `AuthProvider` kullanıcıyı oturumdan atıyor. Platform operatörünün tasarım gereği hiçbir kurum üyeliği yoktur; bu nedenle kimlik çözümlemesi, üyelik bulunamadığında `platform_operators` kaydına da bakacak biçimde genişletilmelidir. Aksi halde operatör giriş yapar yapmaz sistemden atılır.

---

### Karar: Hesaplar davet e-postasıyla değil, doğrudan geçici şifreyle açılır

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** "Kimlik ve Giriş Bilgisi Mimarisi" kararının uygulama sırası notu, kurum yöneticilerinin gerçek e-postası olduğu gerekçesiyle onları mevcut davet akışıyla açmayı öngörüyordu. Sentetik adres ve geçici şifre makinesi yalnızca öğretmen/öğrenci/veli için kurulacaktı.

Bu ayrım iki sorun üretti:

1. **Davet akışı çalışmıyor.** `bootstrap-organization`, yöneticiyi `inviteUserByEmail` ile yani şifresiz yaratıyor. Davet bağlantısı `type=invite` ile dönüyor; istemci yalnızca `type=recovery` biliyor (`supabaseClient.ts`) ve yalnızca `PASSWORD_RECOVERY` olayını ayrıştırıyor (`AuthProvider.tsx`). Davetle gelen kullanıcı `SIGNED_IN` üretiyor, üyeliği olduğu için doğrudan panele düşüyor ve **şifresini hiç belirlemiyor**. O oturum kapandığında bir daha giremez. Panel bugün "çalışıyor" görünüp ilk gerçek kurumda kilitlenirdi.
2. **İki mekanizma bakılıyor.** Yönetici için davet, diğerleri için geçici şifre. Aynı işin iki yolu, iki hata yüzeyi.

**Karar:** Tüm hesaplar aynı yolla açılır — **giriş numarası + kişiye özel geçici şifre**. Davet yolu kaldırılır; `inviteUserByEmail` yerine `admin.createUser` kullanılır. Kurum yöneticisi de dahil hiç kimseye oluşturma anında e-posta sorulmaz.

- Geçici şifre yalnızca oluşturma anında bir kez gösterilir, veritabanına düz metin yazılmaz.
- Geçici şifrenin ömrü **7 gündür**.
- İlk girişte şifre değiştirmek zorunludur; değiştirilmeden hiçbir ekrana gidilemez.

**E-posta kritik yoldan çıkar ama kurtarma yolundan çıkmaz.** Bu ayrım kararın özüdür:

- **Giriş** e-postaya hiç bağlı değildir; numara ve şifreyle yapılır.
- **Kurtarma** doğrulanmış bir e-posta gerektirir. Adres doğrulanana kadar "şifremi unuttum" o adrese çalışmaz.
- **Kurum yöneticisi için e-posta eklemek ve doğrulamak ilk girişte zorunludur.** Öğretmen, öğrenci ve veli için isteğe bağlıdır.

Zorunluluğun gerekçesi: kurum yöneticisi, kendi kurumundaki herkesin şifre kurtarma kanalıdır. Kendini kilitlerse tüm kurumun sıfırlama zinciri kopar ve iş geliştirme ekibine gelir. Ayarlarda isteğe bağlı bırakılırsa çoğu yönetici hiç eklemez.

**Kurtarma zinciri:** öğretmen/öğrenci/veli → kurum yöneticisi → doğrulanmış e-postası → platform operatörü.

**Gerekçe:** Kendi kaydımız (`PLATFORM_SETTINGS.md` bölüm 5) Supabase'in paylaşımlı SMTP'sini "production için uygun değil, spam'e düşmesi olağan" diye işaretliyor. Kurum kurulumunu teslimat garantisi olmayan bir kanala bağlamak kırılgandır. Doğrudan oluşturma, kırık `type=invite` yolunu onarmak yerine tamamen siler; daha az kod ve daha az durum bırakır.

**Neyi kaybediyoruz:** Davet, adresin sahipliğini kanıtlıyordu. Doğrudan oluşturmada adres doğrulanmadan kabul edilir; yanlış yazılmış bir adres kurtarma postasını bir yabancıya gönderebilir. Telafisi yukarıdaki "doğrulanana kadar kurtarma çalışmaz" kuralıdır.

**Açık bilinmez ÖLÇÜLDÜ (2026-08-24, Faz E0).** Şüphe doğru çıktı: **"Secure email change" açıkken sentetik adresten gerçek adrese geçiş imkânsız.** Ölçüm, production ile birebir aynı GoTrue sürümüyle (v2.195.0) yapıldı; betikler ve tam tablo `supabase/tests/auth/email_change_spike/`.

- Ayar **açıkken** GoTrue iki onay maili gönderiyor: yeni adrese **ve** `@orbit.invalid` adresine. **Tek onay yetmiyor** — yeni adresin bağlantısı tıklandığında `verify` başarılı dönüyor ama adres değişmiyor. Production'da `.invalid` kutusuna posta ulaşamayacağı için değişim kalıcı olarak kilitli kalır.
- Ayar **kapalıyken** yalnızca yeni adrese tek bir onay maili gidiyor; tıklanınca adres değişiyor ve eski sentetik adres artık giriş kabul etmiyor.
- **`admin.updateUserById` bir doğrulama yolu değildir.** `email_confirm` ister `true` ister `false` olsun adres anında değişiyor ve **hiçbir doğrulama maili gitmiyor**. "Adresi admin API ile yazalım, doğrulamayı GoTrue yapsın" seçeneği yoktur; bu yol kullanılırsa adres doğrulanmadan kabul edilmiş olur — kararın "doğrulanana kadar kurtarma çalışmaz" ilkesiyle çelişir.

Sonuç: doğrulamalı tek yol ayarın kapatılmasıdır. Bunun güvenlik bedeli ve telafisi ayrı bir kararda ele alınmıştır: **"Sentetik adresten gerçek adrese geçiş"**.

**Alternatifler:**

- **Davet akışını onarmak (`type=invite` desteği eklemek):** Mümkündü ama e-posta bağımlılığını kritik yolda bırakırdı ve iki mekanizmayı korurdu.
- **Herkese aynı standart şifre:** Reddedildi; bir kişinin şifresi sızdığında herkesinki sızar.

---

### Karar: Platform operatörü girişte panele düşer, dershane paneline değil

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Kimlik iki bağımsız eksen taşıyor ve `Home` bugün üyeliği önceliyor: kurum üyeliği olan kullanıcı dershane paneline düşüyor. Hamza Bayrak hem test kurumunun yöneticisi hem platform operatörü olduğu için girişte dashboard'a düştü ve panelin var olduğunu göremedi.

Öncelik kuralı koymamak bilinçliydi ve gerekçesi **test kurumunun varlığıydı**: kurucu ekip üyeleri iki ekseni de taşıdığı için hangisini önceleseydik diğerine ulaşamayacaklardı.

**Karar:** Platform operatörü girişte `/platform` paneline düşer. Test kurumu kaldırılıp kurucu ekibin kurum üyeliği sonlandırıldığı için öncelik kuralının eski sakıncası ortadan kalkmıştır.

- Kimliğin iki eksenli modeli **korunur**; değişen yalnızca varsayılan hedeftir.
- Hem operatör hem kurum üyesi olan biri dershane paneline menüdeki bağlantıyla ulaşır.
- Platform operatörlerinin kurum üyeliği olmaz. Kurum içeriğine erişimleri yoktur ve bu, "operatör kapları yönetir, içeriği görmez" taahhüdünün doğal sonucudur.

**Terim kuralı:** Arayüzde ve yazışmada **"admin" kelimesi kullanılmaz.** `app_role` enum'unun bir değeri zaten `admin`'dir ve **kurum yöneticisi** anlamına gelir; aynı kelimeyi platform operatörü için de kullanmak bu projenin yedi kez tökezlediği isim çakışması kalıbını yeniden kurar. Doğru terimler: **platform operatörü** ve **kurum yöneticisi**.

---

### Karar: Öğrenci ve veli ekranları mobil-öncelikli tasarlanır

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Ürünü öğrenciler ve veliler ezici çoğunlukla telefondan kullanacak; öğretmenler tablet, kurum yöneticileri masaüstü ağırlıklı. Bugünkü arayüz responsive sınıflar içeriyor ve sol menü mobilde çekmece olarak çalışıyor, ancak **hiçbir gerçek cihaz testi kaydı yok** ve kırılım noktası dağılımı dengesiz.

Kararın zamanlaması bilinçlidir: öğrenci ve veli ekranlarının gerçek hâlleri **henüz yazılmadı**, hepsi mock veriyle besleniyor. Kural, o ekranlar yazılmadan önce konursa bedelsizdir; sonra konursa yeniden yazım gerektirir.

**Karar:**

- **Öğrenci ve veli ekranları mobil-öncelikli tasarlanır.** Önce dar ekran çalışır hâle getirilir, masaüstü genişletme olarak ele alınır.
- **Öğretmen ekranları tablet ve masaüstünde**, kurum yöneticisi ve platform paneli **masaüstünde** birincil kabul edilir; hepsi telefonda kullanılabilir kalır ama tasarım önceliği burada değildir.
- Yatay kaydırma gerektiren tablolar öğrenci/veli akışlarında **birincil gösterim olamaz**; kart düzeni tercih edilir.
- Her yeni ekran, dar ekranda gözden geçirilmeden teslim edilmiş sayılmaz.

**Gerekçe:** Hedef kitlenin bir bölümü ilkokul çağında ve tek cihazı ailedeki telefon. Masaüstü için tasarlanıp sonra sıkıştırılan bir arayüz, bu kullanıcılar için ürünün tamamıdır.

**Kapsam dışı:** Yerel mobil uygulama. Mimari buna uygundur — backend'in tamamı (RLS, Edge Function, giriş numarası mantığı) aynen kullanılır, yalnızca arayüz yeniden yazılır — ancak bugün planlanmamıştır.

---

### Karar: Taşınabilirlik sınırı — yetkilendirme veritabanında, veri erişimi servis katmanında

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** ORBIT ayrı bir geleneksel backend sunucusu yerine BaaS (Supabase) üzerine kuruldu (`ROADMAP.md` bölüm 1). Bu, tesisatı — HTTP sunucusu, oturum yönetimi, şifre saklama, e-posta gönderimi — kiralamak demektir. İş büyürse veya sağlayıcı kısıtları engel olursa kendi sunucumuza geçme ihtimali gerçektir; Pro plan gerektiren özellikler (sızmış şifre koruması, oturum zaman aşımı) bu kısıtın ilk örnekleridir.

Ölçüm (2026-08-24): Supabase'e özgü veritabanı yüzeyi yalnızca `auth.uid()` çağrısıdır ve **8 yerde** geçer. `client/src/components` ve `client/src/pages` altında doğrudan Supabase çağrısı **sıfırdır**; tüm erişim dört servis modülünden geçer.

**Karar:** Taşınabilirlik bir hedef değil, **korunacak bir sınırdır**. İki kural:

1. **Yetkilendirme veritabanında yaşar, uygulama kodunda değil.** Kim neyi görebilir sorusunun cevabı RLS politikalarında durur ve pgTAP ile test edilir. Edge Function'lara veya istemciye taşınmaz.
2. **Ekran bileşenleri veri katmanını doğrudan çağırmaz.** Tüm Supabase erişimi servis modüllerinden geçer (`auth/`, `platform/`, `lib/`, ileride `data/`).

İkinci kural **ESLint ile zorlanır** (`eslint.config.js`, `no-restricted-imports`). Yazılı kural unutulur; kapı sessizce kapanır ve kapandığı fark edilmez. Kuralı susturmak çözüm değildir — doğru hamle erişimi bir servis modülüne taşımaktır.

**Gerekçe:** Kendi sunucumuza geçiş, bu iki kural korunduğu sürece **dört dosyanın içini değiştirmek** demektir; 15.000 satırlık arayüz ve 640 satırlık şema olduğu gibi kalır. Yetkilendirme Edge Function'lara serpilseydi taşıma, güvenliğin sıfırdan yazılması anlamına gelirdi.

**Taşınırken yine de yeniden yazılacaklar — dürüst liste:**

- Kimlik doğrulama servisi (GoTrue). İyi haber: şifreler bcrypt ile saklanıyor ve bcrypt hash'leri çoğu sisteme taşınabilir.
- `auth.uid()` — standart Postgres'te oturum değişkeninden kimliği okuyan bir sarmalayıcıyla karşılanır. 8 çağrı.
- Realtime abonelikleri (v1.3) ve Storage (v1.6). Bunlar sağlayıcı servisleridir; alternatifleri vardır ama yeniden yazım gerektirir.

**Lock-in'i büyüten şeyler — bilinçli izlenecek:** her yeni Realtime aboneliği, her Storage yolu ve servis katmanını atlayan her sorgu.

**Alternatifler:**

- **Baştan kendi backend'imizi yazmak:** İki kişilik, sıfır bütçeli bir ekip için aylarca tesisat yazmak demekti; ürünün kendisine hiç sıra gelmezdi.
- **Taşınabilirliği tamamen yok saymak:** Daha hızlı ilerletirdi ama Pro plan kısıtları şimdiden hissediliyorken kapıyı bilerek kapatmak olurdu.

---

### Karar: Bir giriş hesabı tek kuruma aittir

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `ROADMAP.md` Soru 2'nin onaylı cevabı şöyleydi: _"Bir kullanıcı farklı kurum veya şubelerde farklı rollere sahip olabilecek; aktif üyelik oturum bağlamında seçilecek."_ Şema buna göre kuruldu — `organization_memberships` bir kullanıcıya birden fazla satır verebiliyor.

Kimlik mimarisi kararı bu vaadi farkında olmadan geçersiz kıldı. Giriş numarası `<kurum:4><kişi:4>` biçiminde ve **auth kimliğinin kendisi**: `10421000@orbit.invalid`. Bir kişinin tek auth hesabı, tek numarası, dolayısıyla numarasına gömülü tek kurumu olur. İki dershanede ders veren bir öğretmen bu şemaya sığmıyor.

Çelişki, Faz E1 `person_code` kolonunu yazmadan **önce** yakalandı. Sonradan fark edilseydi açılmış her hesabı etkilerdi.

**Karar:** Bir giriş hesabı tek kuruma aittir. İki kurumda yer alan kişi, her kurumda **ayrı bir hesap ve ayrı bir giriş numarası** alır.

- `organization_memberships` şeması değişmez; çoklu satır teknik olarak mümkün kalır ancak **giriş hesabı açılan** üyelik kurum başına birdir.
- Kimliğin iki eksenli modeli etkilenmez; platform operatörlüğü zaten kurumdan bağımsızdır.
- Kurum yöneticisi başka bir kurumun kullanıcısını göremez ve arayamaz; hesaplar birbirini tanımaz.

**Gerekçe:** Tek hesapla çoklu üyelik, giriş anında kurum seçtirmeyi gerektirir ve kimlik çözümlemesini "hangi kurum bağlamındayım" durumuna bağlar. Bu durum RLS politikalarının tamamına sızar: her politika artık yalnızca "bu kullanıcı üye mi" değil, "şu anda hangi kurum bağlamında" sorusunu da sormak zorunda kalır. Oturum bağlamı istemciden geldiği için bu, yetkilendirmeye istemci kaynaklı bir girdi eklemek demektir — bugünkü en güçlü güvenlik özelliğimizi zayıflatır.

Ayrı hesap ise izolasyonu güçlendirir: iki kurum arasında hiçbir teknik köprü kalmaz.

**Bedeli — açıkça kabul ediliyor:** İki kurumda çalışan kişi iki numara taşır ve iki kez giriş yapar. Hedef kitlede bu durum nadirdir; küçük dershanelerde öğretmenlerin çoğu tek kurumda çalışır. Nadir bir kolaylık için, yetkilendirmenin tamamını karmaşıklaştırmak doğru takas değildir.

**Soru 2'ye etkisi:** Cevabın "bir kullanıcı farklı kurumlarda rollere sahip olabilecek" kısmı, **giriş hesabı düzeyinde geçersizdir**. "Farklı şubelerde farklı roller" kısmı geçerliliğini korur — şube kurumun içindedir ve numarayı etkilemez.

**Yeniden değerlendirme tetikleyicisi:** Aynı kişinin iki kurumda hesap istemesi sahada gerçekten sorun olursa. O noktada seçenek, tek hesaba çoklu üyelik değil, **hesaplar arası geçiş** olabilir: kullanıcı yine ayrı kimliklerle var olur, yalnızca arayüz aralarında geçiş sunar. Yetkilendirme sınırı bozulmaz.

**Alternatifler:**

- **Tek hesap, girişte kurum seçimi:** Soru 2'ye sadık kalırdı. Reddedildi; yetkilendirmeye istemci kaynaklı bağlam girdisi ekliyor.
- **Numaradan kurum kodunu çıkarmak (yalnızca kişi numarası):** Numarayı kurumdan bağımsız kılardı ama global benzersizliği kaybederdi; o zaman girişte kurum kodu ayrıca sorulurdu ve tek alanlı giriş kararı çökerdi.

---

### Karar: Sentetik adresten gerçek adrese geçiş

**Durum:** ⛔ **REDDEDİLDİ** — yerine "Auth e-postası hiç değişmez" kararı alındı (aşağıda)
**Tarih:** 2026-08-24
**Ölçüm:** Faz E0 spike, `supabase/tests/auth/email_change_spike/`

> **Neden reddedildi:** Bu öneri `Secure email change` ayarının kapatılmasını savunuyordu. Arda Bülent, e-postanın hesabın kimliği olmak zorunda olmadığını sorunca ölçüm verisine yeniden bakıldı ve **raporlanmamış bir sonuç** fark edildi: e-posta değiştikten sonra sentetik adresle giriş **HTTP 400** dönüyor — yani **kişinin giriş numarası ölüyor.**
>
> Sonucu ağır: e-postasını ekleyen bir öğretmenin kâğıda yazılıp verilmiş numarası geçersizleşir. Öneri, kurum yöneticisini kurtarırken numara sisteminin tamamını bozuyordu.
>
> Kayıt silinmiyor çünkü değeri gerekçesinde: bu, ölçümü yapmış olmama rağmen **verinin bir satırını yeterince önemsememiş olduğumu** gösteriyor. Aşağıdaki karar bu yanlıştan çıktı.

**Bağlam:** Kimlik kararı gereği herkes `<numara>@orbit.invalid` sentetik adresiyle açılıyor. Kurum yöneticisinin ilk girişte gerçek bir e-posta ekleyip doğrulaması **zorunlu**; kurtarma zincirinin tamamı buna dayanıyor.

E0 ölçümü, bunun bugünkü production ayarlarıyla **mümkün olmadığını** gösterdi. Ölçümün tamamı README'de; özeti:

| Yol                        | `Secure email change` | Sonuç                                                              |
| -------------------------- | --------------------- | ------------------------------------------------------------------ |
| Kullanıcı kendi oturumuyla | **AÇIK** (bugünkü)    | İki onay maili; biri `@orbit.invalid`'e. **Değişim tamamlanmıyor** |
| Kullanıcı kendi oturumuyla | **KAPALI**            | Tek onay maili, yalnızca yeni adrese. **Çalışıyor**                |
| `admin.updateUserById`     | fark etmiyor          | Anında değişiyor, **hiç doğrulama yok**                            |

**Öneri:** Production'da **`Secure email change` kapatılsın** ve e-posta değişimi kullanıcının kendi oturumu üzerinden yapılsın.

`admin.updateUserById` yolu reddediliyor: adresi doğrulamadan kabul etmek, "doğrulanana kadar kurtarma çalışmaz" ilkesini fiilen ortadan kaldırır — kullanıcı yanlış yazdığı adresi doğrulanmış sanır ve şifresini unuttuğunda kurtarma bir yabancıya gider.

**Neyi kaybediyoruz — dürüst hâli:** Ayar açıkken, oturumu ele geçirilmiş bir kullanıcının e-postasını değiştirmek için saldırganın **eski posta kutusuna da** erişmesi gerekiyordu. Kapatınca yalnızca yeni adresteki onay yeterli hâle gelir; saldırgan hesabı kalıcı olarak devralabilir.

Bu kaybın gerçek büyüklüğü sanıldığından küçüktür:

- **Sentetik adresli kullanıcılar için ayar zaten sıfır koruma sağlıyordu.** Eski kutu `@orbit.invalid`; kimse oraya erişemez. Ayar onları korumuyor, yalnızca engelliyordu.
- Koruma yalnızca **gerçek e-postasını çoktan doğrulamış** kullanıcılar için anlamlıydı; onlar da bugün sistemde yok.

**Telafiler — bizim elimizde olanlar:**

1. **E-posta değişiminden önce şifre yeniden istenir.** Açık bırakılmış bir tarayıcı başına oturan kişiye karşı etkilidir. Sınırı dürüstçe: jetonu çalmış bir saldırgan istemci kodunu yok sayabilir; bu bir yavaşlatmadır, sınır değil.
2. **Her e-posta değişimi denetim kaydı üretir** ve kurum yöneticisi hesaplarında ilgili kişiye bildirilir.
3. **Eski adrese bildirim gider** — gerçek bir adresten gerçek bir adrese geçişte kullanıcı durumdan haberdar olur.

**Yeniden değerlendirme tetikleyicisi:** Kendi alan adımız ve işlemsel e-posta sağlayıcımız olduğunda. O noktada sentetik adresler `@orbit.invalid` yerine gerçek bir alt alan adı alabilir (`users.orbit.app`); adresler teslim edilebilir hâle gelir ve `Secure email change` yeniden açılabilir. Bu ihtimal kimlik kararında zaten öngörülmüştü.

**Alternatifler:**

- **`admin.updateUserById` ile yazmak:** Ölçüldü, çalışıyor, ama doğrulama üretmiyor. Reddedildi.
- **Auth e-postasını hiç değiştirmemek, iletişim adresini yalnızca `profiles`'ta tutmak:** Supabase'in şifre sıfırlaması auth e-postasına gider; sentetik adres kalırsa sıfırlama hiç çalışmaz. Kendi sıfırlama akışımızı yazmak ise kendi SMTP'mizi gerektirir — bugün yok.
- **Ayarı açık bırakıp e-posta doğrulamasını zorunlu olmaktan çıkarmak:** Kurum yöneticisini kurtarma kanalsız bırakır; kendini kilitlediğinde tüm kurumun sıfırlama zinciri kopar.

---

### Karar: Auth e-postası hiç değişmez; kurtarma linkini biz üretir, biz göndeririz

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent
**Ölçüm:** Faz E0 spike, `supabase/tests/auth/email_change_spike/`

**Bağlam:** Herkes `<numara>@orbit.invalid` sentetik adresiyle açılıyor. Kurum yöneticisinin gerçek bir e-posta ekleyip doğrulaması zorunlu, çünkü kurtarma zinciri buna dayanıyor. İlk plan, kullanıcının auth e-postasını sentetikten gerçeğe **değiştirmekti**.

E0 ölçümü bu planın iki ayrı sebeple yanlış olduğunu gösterdi:

1. **`Secure email change` açıkken geçiş imkânsız** — eski adres olan `@orbit.invalid` kutusuna da onay maili gidiyor ve tek onay yetmiyor.
2. **Ayar kapatılsa bile geçiş yıkıcı** — e-posta değiştikten sonra sentetik adresle giriş `HTTP 400` dönüyor. Yani kişinin **giriş numarası ölüyor.** Kâğıda yazılıp dağıtılmış numara geçersizleşir.

İkinci madde birinciden ağırdır ve ayarı kapatma seçeneğini tamamen geçersiz kılar.

**Karar:** Auth e-postası **hiçbir zaman değişmez**. `<numara>@orbit.invalid` kişinin kalıcı kimliğidir.

- **Giriş her zaman numarayladır.** Kullanıcı e-posta eklese de numarası çalışmaya devam eder.
- **Gerçek e-posta `profiles` içinde iletişim bilgisidir**, kimlik değildir.
- **`Secure email change` production'da AÇIK kalır.** Hiçbir güvenlik ayarı zayıflatılmıyor; e-posta değiştirmediğimiz için o ayar bizim yolumuza hiç girmiyor.
- **Kurtarma linkini biz üretir, biz göndeririz.** Edge Function `service_role` ile `POST /auth/v1/admin/generate_link` çağırır ve linki `profiles`'taki doğrulanmış adrese gönderir.

**Ölçüldü, varsayılmadı** (GoTrue v2.195.0, production ile aynı sürüm):

| Ölçüm                                 | Sonuç                                                   |
| ------------------------------------- | ------------------------------------------------------- |
| `generate_link` posta gönderiyor mu   | **Hayır — 0 mesaj.** Link ve kod bize dönüyor           |
| Dönen alanlar                         | `action_link`, `hashed_token`, **`email_otp`** (6 hane) |
| Üretilen jeton gerçekten çalışıyor mu | Evet — kurtarma oturumu alındı, şifre güncellendi       |
| Sonrasında yeni şifreyle giriş        | HTTP 200                                                |
| Sonrasında eski şifreyle giriş        | HTTP 400                                                |
| Tüm akış boyunca giden posta          | **0**                                                   |

`email_otp` alanı beklenmedik bir kazanç: 6 haneli kod, kâğıttan okunabilir ve ileride SMS'e taşınabilir. Link tıklanamayan durumlarda (yazdırılmış liste, telefonla iletme) kullanılabilir.

**Gerekçe:** Kimlik kararının ilkesi "numara opak, değişmez ve kalıcı bir belirteçtir" idi. E-posta eklendiğinde kimliğin değişmesi bu ilkeyle baştan çelişiyordu; ölçüm bunu somut bir arızaya çevirdi. Bu tasarımda kimlik hiç oynamıyor, e-posta yalnızca bir iletişim kanalı olarak ekleniyor — rolü neyse o.

Yan fayda: kurtarma akışı **bizim** kontrolümüzde. Hangi adrese gittiğini, kaç kez denendiğini, ne zaman süresinin dolduğunu biz belirleriz ve denetim kaydına yazarız. Supabase'in hazır akışında bunların hiçbiri elimizde değildi.

**Bedeli — açıkça kabul ediliyor:** Kendi e-posta gönderim sağlayıcımız gerekiyor. Supabase'in paylaşımlı SMTP'si yalnızca GoTrue'nun kendi akışlarını tetikliyor; biz link üretip gönderdiğimizde araya girmiyor.

Bu bir ek yük değil, **zaten planlı olan işin öne çekilmesi**: `PLATFORM_SETTINGS.md` bölüm 5, paylaşımlı SMTP'yi "production için uygun değil, spam'e düşmesi olağan" diye kaydediyor ve pilot kuruma açılmadan önce değiştirilmesini şart koşuyor. Seçenekler bölüm 7'de listeli.

**Bağlayıcı sonuç:** E-posta gönderim sağlayıcısı kurulmadan **kurtarma çalışmaz**. Bu nedenle Faz E4'ün ön koşuludur ve gerçek bir kuruma hesap açılmadan önce tamamlanmalıdır.

**E-posta doğrulaması da aynı mekanizmayla:** Kullanıcı adresini girer, `profiles.pending_email` alanına yazılır, ürettiğimiz kodu o adrese göndeririz. Kod geri girilirse adres doğrulanmıştır. Ayrı bir sistem gerekmez ve GoTrue'nun e-posta değiştirme akışına hiç dokunulmaz.

**Alternatifler:**

- **`Secure email change`'i kapatıp auth e-postasını değiştirmek:** Ölçüldü ve reddedildi — numara ölüyor. Yukarıdaki reddedilmiş karara bakın.
- **`admin.updateUserById` ile adresi doğrudan yazmak:** Ölçüldü; çalışıyor ama hiçbir doğrulama üretmiyor ve yine numarayı öldürüyor.
- **Kurtarmayı tamamen kurum yöneticisine bırakmak:** Öğretmen/öğrenci/veli için zaten böyle. Ancak kurum yöneticisinin kendisi için bir üst basamak gerekiyor; aksi halde her unutulan yönetici şifresi geliştirme ekibine geliyor.

**Durum notu (2026-08-28) — karar değişmiyor, aradaki boşluk kayda geçiyor.** E7 canlı koşusunda kurtarma denendi ve çalışmadı; sebebi araştırılınca kararla kod arasında dört açık olduğu görüldü:

1. **`profiles.pending_email` sütunu yok.** Kararın doğrulama mekanizması ("adresini girer, `profiles.pending_email` alanına yazılır") hiç oluşturulmamış bir sütuna dayanıyor. `20260825210000_recovery_contact.sql` yalnızca `phone` ve `recovery_email` ekledi — E4'ün şema yarısı tam değil.
2. ~~**Migration'ın vaat ettiği uyarı arayüzde yok.**~~ — **kapandı (2026-08-29).** Kurtarma kanalı durumu kimliğe taşındı (`recoveryChannel`, `passwordLock` ile aynı üçlü kalıp) ve Ayarlar → Güvenlik'te gösteriliyor; "Bağlantı gönderildi" yalanı da kalktı. Kalan üç madde duruyor. Eski metin: `recovery_contact` migration'ı "bugün sütun her hesapta NULL'dır ve **arayüz bunu 'kurtarma yöntemin yok' uyarısıyla gösterir**" diyor. Göstermiyor. Bunun yerine "Şifremi unuttum" ekranı gönderilmemiş bir bağlantı için **"Bağlantı gönderildi"** diyor (#118). `current_user_has_recovery_channel()` fonksiyonu var ama hiçbir yerden çağrılmıyor.
3. **Ön koşulun sırası fiilen ters döndü.** Karar, e-posta sağlayıcısını "Faz E4'ün ön koşulu, gerçek bir kuruma hesap açılmadan önce tamamlanmalı" diye bağlamıştı. E6 hesap açmayı getirdi ve E7 canlıda koştu; sağlayıcı hâlâ yok. Bugün ihlal değil — açılan hesapların hepsi test kurumunda. **Gerçek bir pilot kuruma geçmeden önce kapatılması gereken şart olarak duruyor.**
4. **Supabase'in SMTP ayarını doldurmak yetmez.** Kararın kendisi söylüyor: paylaşımlı SMTP yalnızca GoTrue'nun kendi akışlarını tetikliyor, biz `generate_link` ile linki kendimiz ürettiğimizde araya girmiyor. Gereken şey, **Edge Function'dan çağrılabilen bir gönderim sağlayıcısıdır**; Supabase panelindeki SMTP alanı yalnızca operatör hesaplarının GoTrue akışını kurtarır, kararın tasarladığı yolu kurtarmaz.

Dördü de kararın **uygulanmamış olmasından** kaynaklanıyor; kararın kendisinde değişen bir şey yok.

---

### Karar: Şifre değiştirme ile sıfırlama ayrı akışlardır; kurtarma kanalı isteğe bağlıdır ama görünürdür

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Toplu kurulumda bir dershaneye 200 öğrenci açılacak. "Herkese hem ilk şifresini hem şifre yenileme kodunu elden vermek süreci uzatır" endişesi doğdu.

Endişe, iki farklı işlemin karıştırılmasından kaynaklanıyordu ve bu ayrım kayda geçmemişti:

| İşlem          | Ne zaman                    | Ne gerektirir                                           |
| -------------- | --------------------------- | ------------------------------------------------------- |
| **Değiştirme** | Mevcut şifreyi biliyorum    | Hiçbir şey — eski şifrenin kendisi kanıt                |
| **Sıfırlama**  | Unuttum, hesaba giremiyorum | Dışarıdan bir kanal: e-posta, SMS veya kurum yöneticisi |

**Karar:**

**1. İlk giriş bir "değiştirme"dir, "sıfırlama" değil.** Kullanıcı geçici şifresiyle girer, `must_change_password` kilidi devreye girer, yeni şifresini belirler. **İletişim bilgisi gerekmez ve ikinci bir kod dağıtılmaz.** Toplu kurulumda kişi başına tek bir fiş vardır.

**2. İletişim bilgisi ilk girişte sorulur ama zorunlu değildir** — kurum yöneticisi hariç; onun için zorunludur (bkz. "Hesaplar davet e-postasıyla değil, doğrudan geçici şifreyle açılır").

Zorunlu yapılamaz: e-postası olmayan öğrenci sisteme hiç giremez hâle gelirdi. Ancak yalnızca "atla" seçeneği sunulursa çoğu kullanıcı atlar ve kurtarma sorunu geri gelir.

**Çözüm: atlanabilir ama kalıcı olarak görünür.** Kurtarma yöntemi olmayan hesap, ayarlar ekranında ve profil alanında sürekli bir uyarı taşır: _"Kurtarma yöntemin yok — şifreni unutursan kurum yöneticine başvurman gerekir."_

**3. Doğrulanmamış adres, kurtarma kanalı sayılmaz.** `ahmet@gmial.com` yazan bir kullanıcının sıfırlama postası bir yabancıya gider. Adres doğrulanana kadar hesap "kurtarma yöntemi yok" kabul edilir ve yukarıdaki uyarı görünmeye devam eder.

**4. Sıfırlama akışı kanal varlığına göre dallanır:**

- Doğrulanmış iletişim bilgisi **varsa** → linki ve 6 haneli kodu biz üretip o adrese göndeririz.
- **Yoksa** → kullanıcı kurum yöneticisine yönlendirilir; yönetici panelden yeni geçici şifre üretir.

**Gerekçe:** Toplu dağıtım tek seferliktir ve zaten kaçınılmazdır — ilk kimlik bilgisi kişiye bir şekilde ulaşmak zorunda. İkinci bir dağıtım turu hiç var olmadığı için asıl endişe ortadan kalkıyor. Sıfırlama ise bireysel ve seyrek bir olaydır; toplu bir yük oluşturmaz.

Kurtarma kanalını zorunlu yapmamak, KVKK'daki veri minimizasyonu ilkesiyle de uyumludur: giriş yapacak her çocuk için e-posta toplamak, ihtiyaç duyulmayan kişisel veri işlemek olurdu.

**Ertelenen fikir — veli üzerinden kurtarma:** Öğrencinin iletişim bilgisi yoksa, bağlı velisinin doğrulanmış adresine gönderilmesi önerildi. Fikir yöneticinin yükünü azaltır ancak iki koşul olmadan uygulanamaz:

1. **Yaş sınırı.** Küçük bir öğrencinin kurtarmasını velisine göndermek doğrudur; veli yasal temsilcidir. **Yetişkin bir kursiyerinkini göndermek değildir.** Zincir ya yaşa bağlanmalı ya da öğrencinin açık onayına dayanmalıdır.
2. **Bağlantının doğrulanmış olması.** Veri girişinde yanlış veli bağlanmışsa kimlik bilgisi yanlış kişiye gider.

`student_guardians` tablosu v1.2'de geldiği için bu karar o sürüme ertelenmiştir.

---

### Karar: Operatör desteği üç katmanlıdır — teşhis, izinli oturum, acil erişim

**Durum:** Alındı
**Tarih:** 2026-08-24
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Platform operatörü kurum içeriğini göremiyor ve bu bilinçli. Ancak geliştirme ekibi biziz: kurumda bir sorun çıktığında bize gelecekler. Hiçbir görüş olmadan sorun çözmek imkânsız veya çok yavaş olur.

**Gözlem — sorunların çoğu kişisel veri görmeyi gerektirmez.** "Öğrenci listesi yüklenmiyor" sorununu teşhis etmek için isimleri görmek gerekmez; kayıt sayıları, hata kayıtları ve ilişki bütünlüğü yeter.

**Karar:** Destek erişimi tek bir anahtar değil, üç katmandır.

**Katman 1 — Teşhis ekranı (kişisel veri yok).** Platform panelinde kurum başına yapısal görünüm: kayıt sayıları, son işlem zamanı, hata kayıtları, şema tutarsızlıkları. Hiçbir kişi adı, notu, yoklaması veya ödemesi görünmez. KVKK sınırına dokunmaz, izin gerektirmez, her zaman açıktır.

**Katman 2 — Destek oturumu (kurumun izniyle).** Kurum yöneticisi kendi panelinden "geliştirme ekibine erişim ver" der. Oturum **süre sınırlıdır** ve kendiliğinden kapanır; her okuma denetim kaydına yazılır; yönetici ne yapıldığını görebilir.

Erişim **salt okunurdur.** Sorunların neredeyse tamamı okumayla teşhis edilir; yazma yetkisi riski katlar ve "verimizi siz mi sildiniz" tartışmasına kapı açar. Düzeltme gerekiyorsa ya kurum yöneticisi uygular ya da ayrı bir migration ile yapılır.

**Katman 3 — Acil erişim.** Kurum yöneticisi kilitlendiyse izin verecek kimse kalmaz. Operatör bu durumda erişimi kendisi açabilir, ancak:

- **Gerekçe yazmak zorunludur** ve gerekçe denetim kaydına girer.
- Süre kısadır ve uzatılamaz; uzatma yeni bir kayıt üretir.
- Kurumdaki **tüm yöneticilere bildirim gider.**

**Gerekçe:** KVKK çerçevesinde kurum veri sorumlusu, ORBIT veri işleyendir. Veri işleyenin, sorumlunun talimatıyla erişmesi beklenen ve meşru olandır — Katman 2 tam olarak budur. Katman 3 ise inkâr edilen bir yetki değil, **görünür kılınmış** bir yetkidir; gizli bir arka kapıdan çok daha güvenlidir.

Bu karar, `PROJECT_STATE.md` bölüm 10'daki düzeltilmiş taahhüdün somut hâlidir: _"operatör ürün üzerinden içerik okuyamaz; yetki yükseltebilir, her yükseltme kayda geçer ve bildirilir."_

**Sıra:** Katman 1 Faz E4'te yapılabilir; kişisel veriye dokunmadığı için iş tablolarını beklemez. Katman 2 ve 3, RLS koşulları iş tablolarına yazılacağı için **v1.2 sonrasına** aittir.

**Alternatifler:**

- **Operatöre kalıcı okuma yetkisi vermek:** En kolayı. Reddedildi; "operatör kapları yönetir, içeriği görmez" taahhüdünü tamamen ortadan kaldırır ve kuruma satış yaparken savunulamaz.
- **Hiçbir erişim vermemek:** Bugünkü durum. İşlemez; her sorun için kurumdan ekran görüntüsü istemek zorunda kalırız.
- **Destek oturumunda yazma yetkisi de vermek:** Reddedildi; teşhis için gereksiz, sorumluluk açısından risklidir.

---

### Karar: Rol, atama ve bağlantı üç ayrı kavramdır

**Durum:** Alındı
**Tarih:** 2026-08-25
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** "Bir kişinin bir kurumda tek üyeliği olur" kısıtı konduktan sonra doğal soru geldi: **peki bir kişinin aynı kurumda iki yetkisi olursa ne olacak?**

Soru gerçek durumlara dayanıyor ve üçü de sahada yaygın:

1. Küçük bir dershanenin sahibi hem yönetiyor hem ders veriyor.
2. Çocuğu aynı dershanede okuyan bir öğretmen.
3. Alt sınıflara ders veren 12. sınıf öğrencisi.

İnceleme, bugünkü `app_role` enum'unun (`admin`/`teacher`/`student`/`parent`) **üç farklı kavramı tek kutuya koyduğunu** gösterdi.

**Karar:** Üç kavram ayrılır ve karıştırılmaz.

| Kavram       | Ne belirtir                    | Nerede yaşar                                     |
| ------------ | ------------------------------ | ------------------------------------------------ |
| **Rol**      | Kişinin kurumdaki temel işlevi | `organization_memberships.role`                  |
| **Atama**    | Hangi sınıf/ders/şube onun     | Ayrı atama tabloları (v1.2)                      |
| **Bağlantı** | Kime bağlı olduğu              | `student_guardians` gibi ilişki tabloları (v1.2) |

Bu ayrımın üç somut sonucu var:

**1. Ders vermek bir atama, rol değil.** Yönetici aynı zamanda ders verebilir; rolü `admin` kalır, hangi sınıfların onun olduğu atama kaydından gelir. `admin` yetkileri `teacher` yetkilerini zaten kapsar. İkinci bir üyelik gerekmez.

**2. `parent` bir rol OLARAK KALIR, ama kapsamı bağlantıdan gelir.** Rol hangi panelin açılacağını belirler; hangi öğrencinin görüleceğini `student_guardians` bağlantısı belirler.

> **Sonradan düzeltme (2026-08-25):** Bu madde ilk yazımında _"`parent` rol olmaktan çıkarılır"_ diyordu. Gerekçe, öğretmen-veli durumunun tek hesapla ifade edilememesiydi.
>
> Arda Bülent daha basit bir çözüm gösterdi: **birden fazla rolü olan kişi için ikinci bir hesap.** O zaman `parent`'ın rol olarak kalmasında hiçbir sakınca yok ve v1.2'den bir şema değişikliği eksiliyor. Enum'dan çıkarma önerisi, ikinci hesabın daha basit çözdüğü bir soruna karşı fazladan karmaşıklıktı.

> ⚠️ **Yönetici-veli durumunda çıkar çatışması vardır.** Yönetici hem notu/yoklamayı düzenleyebilen kişi hem de o öğrencinin velisidir; kendi çocuğunun kaydını değiştirebilir. Bu **teknik bir açık değildir** — yönetici zaten her öğrencinin kaydını değiştirebilir — ancak sonucu ağırdır ve fark edilmesi güçtür.
>
> Karşılığı erişimi kısıtlamak değil, **izlenebilirlik**tir: not, yoklama ve ödeme değişiklikleri kurumun kendi denetim kaydına yazılmalı ve kaydın kim tarafından yapıldığı görünmelidir. v1.4'te CRUD akışları yazılırken bu kayıtlar atlanamaz.
>
> Erişimi kısıtlamak — "yönetici kendi çocuğunun notunu düzenleyemesin" — bilinçli olarak reddedilmiştir: tek yöneticili küçük bir kurumda o öğrencinin notunu girecek başka kimse olmayabilir ve sistem kullanılamaz hâle gelir.

**3. Birden fazla rol gerektiren HER durumda kurum ikinci hesap açar.** Öğretmen-veli, yönetici-veli, öğrenci-asistan — hepsinde aynı yol.

Her hesabın kendi rolü ve kendi yetkisi vardır. Veli hesabı gerçekten velidir; tüm öğrencileri göremez, çünkü yetkisi yoktur. Yönetici hesabı ayrıdır. Yeni bir yetki mantığı gerekmez — her rolün paneli zaten var.

**Gerekçe:** İlk iki durum **rol sorunu değildi**; öyle görünmelerinin sebebi enum'un üç kavramı birleştirmesiydi. Doğru modellendiklerinde tek hesapla çözülüyorlar ve ikinci hesaba hiç gerek kalmıyor.

Üçüncü durum gerçekten iki roldür ve nadirdir. Nadir bir durum için rol kümesi, rol hiyerarşisi veya çoklu üyelik gibi kalıcı bir karmaşıklık taşımak, her RLS politikasını ve her kimlik çözümlemesini etkiler — bedeli faydasından büyüktür. İkinci hesap, kararı kuruma bırakır ve sistemde hiçbir iz bırakmaz.

**İkinci hesabın bedeli — açıkça kabul ediliyor:**

- Kişi iki giriş numarası taşır ve hangisinin ne olduğunu hatırlamak zorundadır.
- Verisi bölünür; iki hesap arasında hiçbir bağ yoktur.
- **KVKK:** aynı veri sahibinin iki kaydı olur. "Verilerimi sil" talebinde tüm hesapların bulunması gerekir; eksik silme riski doğar. Silme akışı yazılırken (v2.0) bu ihtimal hesaba katılmalıdır.

Bu bedel, **yalnızca üçüncü durum için** kabul ediliyor. İlk iki durumda ikinci hesap açmak yanlış olur: öğretmen-veli iki hesapla günde birkaç kez çıkış-giriş yapmak zorunda kalır ve pratikte veli hesabını hiç kullanmaz.

**Hesaplar arası geçiş düğmesi.**

Birden fazla rolü olan kişi, rolü kadar hesaba sahiptir. Her giriş-çıkışta şifre yazmak günlük kullanımda katlanılabilir değil; bu yüzden sağ üstte hesaplar arası geçiş düğmeleri bulunur.

**Hangi düğmelerin görüneceği kişinin gerçekten sahip olduğu hesaplardan türetilir.** Sabit bir liste veya sabit bir sayı yoktur. Örnekler — tamamı değil:

| Kişi                       | Görünen düğmeler                         |
| -------------------------- | ---------------------------------------- |
| Yalnızca öğretmen          | **Hiçbiri** — bileşen hiç render edilmez |
| Yönetici + veli            | `Yönetici` · `Veli` — öğretmen görünmez  |
| Öğretmen + veli            | `Öğretmen` · `Veli`                      |
| Yönetici + öğretmen + veli | Üçü birden                               |

**Bu bir şablon değil, bir sistemdir.** İki tasarım kuralı bağlayıcıdır:

1. **Hesap sayısı sınırsızdır.** İkili geçiş (toggle) olarak yazılmaz; N hesap üzerinden döner. Bugün en fazla üç rol var, yarın dört olabilir.
2. **Roller kodda sabitlenmez.** Düğme, kişinin hesaplarında hangi rol varsa onu gösterir; rol isimlerini kendisi bilmez. İleride `muhasebeci` gibi yeni bir rol eklendiğinde — ve o kişi aynı zamanda veli olduğunda — geçiş bileşenine **tek satır** dokunulmaz.

İkinci kural, roller büyüdükçe her yeni rolde aynı bileşeni düzenlemek zorunda kalmamak içindir. Rol listesini bileşene gömmek, bugün üç satırlık bir kolaylık, altı ay sonra unutulacak bir bakım borcudur.

**Bu düğme yeni bir yetki mantığı getirmez.** Her hesabın rolü ve yetkisi zaten kendindedir; veli hesabı tüm öğrencileri göremez çünkü yetkisi yoktur. Düğme yalnızca çıkış-giriş zahmetini kaldırır. Rollerin panelleri de zaten mevcuttur.

**Geçiş şifre sormaz.** Sorması daha güvenli olurdu ancak günde birkaç kez şifre yazmak kimsenin katlanacağı şey değildir; pratikte düğme kullanılmaz ve kişi tek hesapta kalır. Ortak bilgisayar riskini hareketsizlik sayacı karşılıyor.

**Bağlayıcı sonuç — sayaç tüm oturumları birden kapatır.** Şifresiz geçiş, iki oturumun aynı anda saklanması demektir. Hareketsizlik sayacı yalnızca aktif oturumu kapatırsa diğeri açık kalır ve sayacın var olma sebebi ortadan kalkar.

> **Zemin değişti (2026-08-29) — karar geçerli, dayandığı varsayım değil.**
>
> Yukarıdaki iki paragraf, oturumun `localStorage`'da saklandığı bir dünyada yazıldı. O gün "iki oturum aynı anda saklanır" demek, **tarayıcı genelinde** iki oturum demekti; "sayaç tüm oturumları kapatır" da tek bir depoyu temizlemek anlamına geliyordu.
>
> E7.2-A (#132) oturumu `sessionStorage`'a taşıdı: artık **her sekme kendi oturumunu** taşıyor ve sekme kapanınca oturum bitiyor. Sebebi ayrıydı ve çoklu hesapla ilgisi yoktu — paylaşılan dershane bilgisayarında ikinci sekme açan herkes öncekinin oturumuna düşüyordu.
>
> Kararın kendisi ayakta: geçiş şifre sormaz, sayaç tüm oturumları kapatır, hesaplar kişi kaydına bağlanır. Değişen, bunların **nasıl uygulanacağı**:
>
> - "İki oturumu aynı anda saklamak" artık sekme başına bir sorundur. `sessionStorage` sekmeler arasında paylaşılmadığı için, A sekmesinde yönetici B sekmesinde veli olmak **kendiliğinden** mümkün — ama aynı sekmede iki oturumu tutmak için jetonların uygulama tarafından yönetilmesi gerekir.
> - "Sayacın tüm oturumları kapatması" tek bir anahtarı silmekle olmaz. Sekme başına ayrılmış oturumlarda bu, sekmeler arası bir sinyal (`BroadcastChannel` ya da `storage` olayı) gerektirir.
> - `orbit:last-activity` de `sessionStorage`'a taşındı; sayaç artık sekme başına işliyor.
>
> **v1.3 tasarlanırken bu paragraf başlangıç noktasıdır**, yukarıdaki iki paragraf değil. Not, kararı geçersiz kılmak için değil, altı ay sonra "neden çalışmıyor" sorusunun cevabının kayıp olmaması için düşülmüştür (**K-06**).

**Hesaplar bir kişi kaydına bağlanır — ikili bağ olarak DEĞİL.** "Bu kişinin diğer hesapları hangileri" sorusunun cevabı bir yerde durmak zorunda; düğmenin çalışması için zaten gerekli.

Modelleme biçimi önemli: hesaptan hesaba işaret eden bir alan (`linked_account_id`) iki hesapta çalışır, **üçte kırılır** — üç hesabın hangi ikisinin bağlanacağı belirsizdir ve zincir kopabilir. Doğrusu **hesapların ait olduğu bir kişi kaydı**: N hesap aynı kişiye bağlanır, kaç tane olduğu fark etmez.

Aynı kayıt KVKK açısından da gerekli: aksi halde bir insanın birden fazla kaydı olur, aralarında hiçbir bağ bulunmaz ve "verilerimi sil" talebinde biri gözden kaçabilir.

**Uygulama sırası:**

- **Bugün geçerli:** bir kişi, bir kurumda, bir üyelik, bir kod, bir numara (Issue #65 ile şemada zorlanıyor).
- **v1.2:** `student_guardians` bağlantısı ve öğretmen-sınıf/ders atamaları. `parent` enum değeri **kalır**; kaldırılması gerekmiyor (yukarıdaki düzeltmeye bakın).
- **v1.3:** Hesaplar arası geçiş düğmesi ve kişi kaydı. Hareketsizlik sayacının tüm oturumları kapatacak biçimde genişletilmesi aynı işin parçasıdır.
- **v2.0:** hesap silme/anonimleştirme akışında çoklu hesap ihtimali.

**Alternatifler:**

- **Rol kümesi (`role[]`) veya rol hiyerarşisi:** Her RLS politikası "bu kişinin rollerinden herhangi biri" sorusunu sormak zorunda kalırdı. Politikaların tamamını karmaşıklaştırır ve bugün gerçek karşılığı olmayan bir esneklik için ödenir.
- **Kişi başına çoklu üyelik:** Denendi ve geri alındı (Issue #65). `person_code` üyelikte durduğu için iki üyelik iki giriş numarası üretiyor, ancak auth hesabı tek olduğundan numaralardan biri hiçbir hesaba karşılık gelmiyordu.
- **Her durumda ikinci hesap:** Kullanıcının önerisinin genel hâli. Reddedildi: öğretmen-veli günlük bir durum ve iki hesapla kullanılamaz hâle gelir.

---

### Karar: Belge sayısı değil bakım borcu — tek giriş noktası kuruldu, iki dosya emekliye ayrıldı

**Durum:** Alındı
**Tarih:** 2026-08-25
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Belge denetimi (Issue #77) beş sorun buldu. `PROJECT_ARCHITECT.md` §00'da "Zorunlu Davranış" başlıklı bir aktivasyon protokolü taşıyordu ve dosyayı okuyan her YZ ajanına keşif mülakatı başlatmasını söylüyordu — proje v1.1.2'deyken. Aynı dosya §01 ve §05'te `AGENT_WORKFLOW.md` ile doğrudan çelişen bir akış tarif ediyordu (ajan branch açar, commit atar, `.ai/` yazar). `WORK_LOG.md` 28 commit boyunca hiç güncellenmemişti. `ROADMAP.md` §0 — çalışma düzeninin tek bağlam çıpası olarak gösterdiği tablo — Faz E'yi "başlanmadı" gösteriyordu, oysa E0–E3 production'daydı. Klasör ağacı iki dosyada ayrı ayrı yaşıyor ve README'deki kopya `auth/` ile `platform/` dizinlerini hiç bilmiyordu. Git kuralları üç yerde yazılıydı ve ikisi çelişiyordu.

**Karar:**

1. `PROJECT_ARCHITECT.md` ve `.ai/WORK_LOG.md` repodan kaldırıldı. Yaşayan kuralları hedef dosyalara taşındı; geçmişleri git'te duruyor.
2. Kökte tek giriş noktası olarak `AGENTS.md` kuruldu. İçeriği **yönlendirmedir**: hangi soru için hangi dosya okunur.
3. Yinelenen içerik tek kaynağa indirildi. Klasör ağacı yalnızca `PROJECT_STATE.md` §5'te, git kuralları yalnızca `CONTRIBUTING.md`'de yaşar.
4. Belge güncellemesi `AGENT_WORKFLOW.md`'deki döngünün kapanış adımına bağlandı.

**Gerekçe:** Sorun belge sayısı değildi. Beş `.ai/` dosyasının her birinin ayrı bir sorusu var ve hepsini tek dosyada birleştirmek 2100 satırlık bir belge üretirdi — o zaman her ajan her soru için hepsini yüklemek zorunda kalırdı. Eksik olan şey daha az dosya değil, **tek bir kapıydı**; repoda `AGENTS.md` da `CLAUDE.md` de yoktu, dolayısıyla hiçbir ajan nereden başlayacağını bilmiyordu ve kökteki en büyük harfli dosya onları yanlış yere çağırıyordu.

Asıl kök neden bakım borcuydu: **hiçbir dosyayı güncellemek iş akışının bir adımı değildi.** Döngü commit, PR ve production ile bitiyordu; belge güncellemesi kimsenin adımı olmadığı için herkesin iyi niyetine kalıyor ve ilk düşen, en çok yazı isteyip en az karar taşıyan dosya oluyordu. Bu yüzden düzeltmenin kalıcı olan kısmı silinen dosyalar değil, kapanış adımına eklenen güncelleme yükümlülüğüdür.

**Neden `AGENTS.md`:** Codex bu adı kendiliğinden okur ve aktivasyon tuzağına düşme riski en yüksek ajan odur. `CLAUDE.md` ikinci bir kopya olurdu; ikinci kopya, bu kararın kapatmaya çalıştığı kaymanın ta kendisidir.

**Alternatifler:**

- **Her şeyi tek bir büyük dosyada birleştirmek:** Reddedildi. Seçmeli okumayı yok eder; en ucuz sorunun bedelini en pahalı hâle getirir.
- **`PROJECT_ARCHITECT.md`'yi yerinde bırakıp başına "uygulanmaz" notu koymak:** Reddedildi. §04'teki eskimiş `ci.yml` kopyası ve çelişen akış tarifi dosyada kalmaya devam ederdi; bir ajanın notu okuyup gerisini yok sayacağına güvenmek, bu projede zaten bir kez başarısız olmuş bir bahistir.
- **`WORK_LOG.md`'yi kısaltıp canlandırmak:** Reddedildi. Taşıdığı bilgi zaten `git log`, `DECISION_LOG.md` ve `PLATFORM_SETTINGS.md`'de yaşıyor; kaldırmadan önce tek tek doğrulandı (`ALLOW-DESTRUCTIVE` kaçış yolu workflow'un içinde, KVKK "kap/içerik" sınırı bu dosyada, lodash override'ı `package.json`'da). Uyulmayan bir kuralı üçüncü kez yazmak onu kural yapmaz.

---

### Karar: Kilit bayrağı üç durumludur — "okunamadı" ile "değiştirmelisin" aynı ekran değildir

**Durum:** Alındı
**Tarih:** 2026-08-26
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Production denemesinde (Issue #102) bir operatör, veritabanında `must_change_password = false` olmasına rağmen şifre değiştirme ekranıyla karşılaştı ve şifresini gereksiz yere değiştirmeye yönlendirildi. Kök neden `authService.ts`'te bilinçli olarak bırakılmış bir satırdı:

```ts
mustChangePassword: profileResult.data ? profileResult.data.must_change_password : true,
```

Karar doğruydu — bilinmeyen bir güvenlik durumunda kilitli tarafta kalmak K-04'tür. Yanlış olan sunumdu. Profil okuması geçici olarak başarısız olduğunda (ağ dalgalanması, soğuk başlangıç) istemci kilidi varsayıyor, kullanıcı da ekranda "şifrenizi değiştirmelisiniz" cümlesini okuyordu. Aynı anda panel verisi de yüklenemediği için tek bir geçici hata iki ayrı belirti üretiyordu ve kullanıcı hangisinin sebep hangisinin sonuç olduğunu göremiyordu.

Boolean alan üç ayrı olguyu tek kutuya topluyordu: **kilit var** · **okuma hata verdi** · **profil satırı yok**.

**Karar:**

1. `AuthIdentity.mustChangePassword: boolean` kaldırıldı; yerine `passwordLock: "required" | "clear" | "unresolved"` geçti.
2. `unresolved` durumu **panele girdirmez** — K-04 aynen korunur. Değişen tek şey, `required` ile aynı ekranı ve aynı metni paylaşmamasıdır.
3. `unresolved` kendi ekranına sahiptir: `ProfileUnavailableScreen` — "Bilgileriniz okunamadı", bir **tekrar dene** düğmesi ve çıkış bağlantısı. Şifreden hiç söz etmez.
4. Profil okuması hata alırsa 300 ms sonra **bir kez sessizce** yeniden denenir. Yeniden deneme yalnızca `error` durumunda çalışır; satırın boş dönmesi geçici bir arıza değildir.
5. Ekranda selamlama yoktur. Profil okunamadığında görünen ad sentetik e-postadan türetilir; okunamayan veriyi uydurulmuş bir isimle göstermek K-03 ihlalidir.

**Gerekçe:** Fail-closed kalmak, kullanıcıya sebebini yanlış söylemeyi haklı çıkarmaz. Güvenlik kararı ile kullanıcıya kurulan cümle iki ayrı şeydir; birincisi doğru olduğu için ikincisi denetlenmeden kalmıştı.

Üçlü alanın boolean'a tercih edilmesinin sebebi diff büyüklüğü değil, hatanın cinsidir: bu bir "çağrı noktası bilinmeyeni yanlış yorumladı" hatasıdır. Tek alanı üçe çıkarmak, üç çağrı noktasının da yeni durumu ele almasını **derleme zamanında** zorunlu kılar; unutmak mümkün değildir.

Gecikmesiz bir yeniden deneme bilinçli olarak reddedildi: aynı milisaniyede aynı hataya çarpar. 300 ms yalnızca hata yolunda ödenir ve issue'daki belirti — kullanıcının ancak üçüncü denemede düzelen oturumu — tam olarak bağlantının toparlanmasına pay bırakılmasını gerektiriyordu.

**Alternatifler:**

- **Boolean'ı koruyup yanına `profileResolved: boolean` eklemek:** Reddedildi. İki boolean üç durumu kodlar ve dördüncü, anlamsız bir kombinasyonu tip düzeyinde mümkün bırakır. Daha önemlisi mevcut çağrı noktaları derlenmeye devam eder — yani yeni alanı okumayı unutan yer bugünkü hatayı sessizce sürdürür. K-06'nın ısırdığı kalıbın aynısı.
- **Profil okunamazsa `loadAuthenticatedIdentity`'nin hata fırlatması:** Reddedildi. Geçerli oturumu olan kullanıcı tek bir ağ dalgalanmasında dışarı atılırdı — bugünkünden daha sert, üstelik tekrar deneme imkânı da kaybolurdu. Belirtiyi çözmez, yerini değiştirir.
- **`ForcePasswordChangeScreen`'e üçüncü bir dal eklemek:** Reddedildi. Ekran zaten "süresi doldu" dalını taşıyor; üçüncüsü dosyayı üç ilgisiz kaygının ortak evi yapardı. Yeni ekran kendi dosyasına gitti.
- **Boş profil satırına ayrı bir metin yazmak:** Reddedildi (bugünlük). Eksik kurulmuş bir hesapta "tekrar dene" hiçbir zaman işe yaramaz, ancak dördüncü bir durum taşımanın bedeli bugün karşılığını bulmuyor; ortak metin "sorun sürerse kurum yöneticinize başvurun" diyerek ikisini de dürüstçe karşılıyor.

**Kapsam dışı bırakıldı:** Panel verisinin aynı anda yüklenememesi (`loadOrganizations`). Kök neden ortaktır ama issue'nun istediği düzeltme kilit ekranıdır; ayrı ele alınacak.

---

### Karar: `service_role` taşıyan sınır SQL'de durur, TypeScript'te değil

**Durum:** Alındı
**Tarih:** 2026-08-26
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `create-member` (#106), kurum yöneticisinin öğretmen/öğrenci/veli hesabı açmasının sunucu yarısı. Fonksiyon `service_role` anahtarıyla çalışıyor ve o anahtar RLS'i baypas ediyor — yani "bu kişi bu kurumun yöneticisi mi" sorusu **hiçbir politikadan geçmiyor.** Aynı durum `reset-member-password`'de de vardı ve orada yetki kararı `internal_resolve_member_for_reset` içine konmuştu.

**Karar:** `service_role` ile çalışan bir Edge Function'ın yetki kararı **`SECURITY DEFINER` bir SQL fonksiyonunda** yaşar ve pgTAP ile test edilir. Fonksiyonun TypeScript tarafı yalnızca sırayı yürütür.

Bunun üç somut karşılığı `create-member`'da uygulandı:

1. **İki RPC de çağıranı ayrı ayrı doğrular.** İkisi ayrı HTTP çağrısıdır; ikincisinin "birincisi zaten baktı" varsayımına dayanması, onu sınır olmaktan çıkarır.
2. **Yetkisiz çağırana hata değil, boş sonuç döner.** Bulunamayan yetki, askıya alınmış yönetici ve başka kurumun şubesi aynı boş sonucu verir. Ayırt edilebilselerdi çağıran taraf deneme yanılmayla hangi şubelerin var olduğunu öğrenebilirdi.
3. **Hedef kullanıcı da kısıtlanır.** `internal_create_membership`, herhangi bir kurumda üyeliği olan bir kullanıcıyı reddeder ve `admin` rolünü yazmaz. İkisi de "çağıran fonksiyon doğru davranıyor" varsayımını ortadan kaldırmak içindir; ilki olmasaydı fonksiyon var olan birini çağıranın kurumuna bağlayıp görünen adını sessizce değiştirebilirdi.

**Gerekçe:** Bir sınırın sınır olması, yanlış tarafından zorlanabilmesine bağlıdır. RLS politikaları bu güvenceyi veritabanının kendisinden alır; `service_role` onu kaldırdığı anda geriye yalnızca çağıran kodun iyi niyeti kalır. SQL'e taşındığında sınır yeniden **çalıştırılabilir bir kontrole** dönüşür — `create_member.test.sql` bugün 16 iddiayla tam olarak bunu yapıyor.

**İkinci karar — kopyalar tek kaynağa indirildi.** Dört Edge Function'ın dördünde de CORS yüzeyi, üçünde geçici şifre üreticisi ve ömür sabiti, ikisinde sentetik e-posta alan adı ayrı ayrı yazılıydı. `supabase/functions/_shared/` kuruldu ve 351 satır kopya silindi.

Origin listesi bunlar arasında en kritik olanıydı: dört kopya demek, birine eklenen bir adresin diğer üçünde eksik kalması ve boşluğun yalnızca o fonksiyon çağrıldığında görünmesi demektir. Birleştirmeden önce dört kopyanın varsayılan listeleri ve izin verilen yöntemleri karşılaştırıldı; hepsi aynıydı, dolayısıyla taşıma hiçbir fonksiyonun davranışını değiştirmedi.

Sentetik e-posta alan adı ayrı bir modüle kondu çünkü **derleyicinin göremediği bir ikizi var**: `client/src/auth/loginIdentifier.ts` giriş numarasını bu adresten çözüyor. İki derleme hedefi tek dosyayı paylaşamıyor, bu yüzden bağımlılık yorumla yazıldı. İkisi sapsaydı açılan hesaplar giriş yapamaz ve sebebi hiçbir yerde görünmezdi.

**Alternatifler:**

- **Yetki kararını Edge Function'ın TypeScript'inde tutmak:** Reddedildi. Okunması daha kolay olurdu ama test edilebilir tek yolu fonksiyonu ayağa kaldırmaktır; repoda Deno testi yok ve kalite kapısının beş komutu Deno kodunu hiç çalıştırmıyor. Sınır, kapının göremediği bir yerde duramaz.
- **Tek bir RPC:** Reddedildi, teknik olarak mümkün değil. Sentetik adres giriş numarasını içeriyor, numara `person_code`'a muhtaç, auth kullanıcısı ise üyeliğin foreign key'i. Düğüm ancak "önce tahsis, sonra kullanıcı, sonra üyelik" sırasıyla çözülüyor — `bootstrap-organization` da aynı sebeple ikiye bölünmüştü.
- **`admin` rolünü yalnızca Zod şemasında engellemek:** Reddedildi. Şema girdiyi doğrular, sınırı kurmaz; SQL'in izin verdiği bir şey er ya da geç yazılır.
- **`_shared/` yerine dördüncü kopya:** Reddedildi. Kopyanın tehlikesi zaten kodun kendi yorumunda yazılıydı ve yazmak yetmemişti.

**Kapsam dışı bırakıldı:** İki RPC arasında `person_code` yarışı mümkün — tahsis ile ekleme ayrı işlemler ve advisory lock arada bırakılıyor. `organization_memberships_org_person_code_idx` benzersiz indeksi yakalıyor; ikinci istek hata alır ve yaratılan kullanıcı geri alınır. Sonuç güvenli tarafta olduğu için bilinçli olarak bırakıldı.

> **Sonradan düzeltme (2026-10-25, ana plan 5.5):** yarış kapatıldı. Yerelde aynı anda dört istek ölçüldü: biri başarılı, üçü hata — "güvenli tarafta" doğruydu ama kullanıcı hata görüyordu. Tahsis artık açılmış ama üyeliği yazılmamış hesapları da sayıyor (`internal_next_person_code`, göç `20261121000000`) ve Edge tarafı çakışmada (adres var ya da GoTrue'nun kendi yarışından kodsuz 500) kısa rastgele beklemeyle beş kez yeniden deniyor. Ölçüm: eşzamanlı 8 istekte 8 başarı, 8 farklı numara, üyeliksiz kalan hesap yok.

> 🔴 **Sonradan düzeltme (2026-11-24):** bu düzeltme **kurum kurmayı kırdı** ve beş hafta fark edilmedi. `bootstrap-organization` yöneticinin `<kurum>1000@orbit.invalid` hesabını kurulumdan **önce** açıyor; yeni tahsis o hesabı "uçuşta" sayıp 1001 bekledi ve kurulum `person code mismatch` (23514) ile geri alındı. pgTAP görmedi, çünkü kurulum fonksiyonu yalnız yetki testlerinde çağrılıyordu; Edge'in sırasını (önce hesap, sonra kurulum) uçtan uca kuran test yoktu. Bulan: Takip PR'ının (#509) tarayıcı denemesi için çalışan `yerel:tohum`. Düzeltme (göç `20261123000000`): tahsis isteğe bağlı `pending_user_id` alır, kurulum kendi açtığı hesabı saymaz; başka bekleyen hesaplar yine sayılır, yarış koruması olduğu gibi kalır. `person_code.test.sql` artık kurumu Edge'in sırasıyla kuruyor; temiz veritabanında `yerel:tohum` baştan sona geçti (kişi kodları 1000–1004 sırayla).

---

### Karar: Silme koruması korunacakları değil, korunmayacakları sayar

**Durum:** Alındı
**Tarih:** 2026-09-02
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `internal_delete_organization` (Issue #150), 2026-08-29 denetiminin bulgusu. Fonksiyon bir olaydan sonra yazılmış ve **kimliği** koruyordu: kurum silinirken platform operatörünün auth hesabı yok olmuştu. Kurumun **verisi** ise koşulsuz siliniyordu ve bu bugüne kadar zararsızdı — `students`, `classes`, `attendance`, `exams`, `payments` tablolarının hiçbiri yok, yani "dolu kurum" diye bir şey mümkün değildi. v1.2 o tabloları eklediği anda aynı düğme, aynı yerde, geri alınamaz bir veri kaybı yoluna dönüşüyordu.

Yol haritası düzeltmeyi zaten yazmıştı — _"kurumda öğrenci/sınıf/not/ödeme kaydı varsa reddetmelidir"_ — ama issue asıl sorunu başka bir yere koyuyordu: **"İki iş arasında bugün hiçbir bağ yok."** v1.2'yi yazan kişinin her yeni tabloda bu fonksiyona dönmeyi hatırlaması gerekiyordu.

**Karar:** Koruma, korunacak tabloları saymaz; **korunmayacakları** sayar. `public` şemasında `organization_id` sütunu taşıyan her tablo içerik kabul edilir ve doluysa silme reddedilir. İstisna listesi dört yapısal tablodur: `branches`, `organization_memberships`, `audit_events` (kurumla birlikte silinir) ve `platform_audit_events` (kurumla birlikte silinmez, `organization_id` NULL'a düşer).

Red, `ORB01` SQLSTATE'i ile durur; engelleyen tablo ve satır sayısı `detail` alanında taşınır ve operatöre olduğu gibi gösterilir. Reddin kendi denetim kaydını Edge Function yazar (`platform.organization_delete_refused`), çünkü exception işlemi geri sarar ve fonksiyonun içinden yazılan hiçbir satır kalmaz.

**Gerekçe:** Bu projede hatırlamaya bırakılan adım üç kez atlandı; K-08 tam olarak bunun için yazıldı. Sabit bir tablo listesi bugün **boş** olurdu — korunacak hiçbir tablo yok — ve boş bir liste, hiç yazılmamış bir korumadan ayırt edilemez. Ters çevrilmiş liste ise v1.2'nin ilk tablosunu eklendiği gün, kimse bir şey yazmadan kapsar.

Bu K-04'ün ("bilinmeyende güvenli tarafta kal") şema seviyesindeki karşılığıdır: **bilinmeyen tablo, korunan tablodur.**

Ödenen bedel bilinçli ve tersi tercih edilir: gerçekten kurumla birlikte silinmesi gereken yeni bir tablo eklendiğinde birileri istisna listesini düzenlemek zorunda kalır. Unutmanın sonucu artık veri kaybı değil, açıkça reddedilen bir silme.

**Sınır — dürüstçe kayda geçiyor:** koruma yalnızca `organization_id` sütununa bakar. Kuruma dolaylı bağlanan bir tablo (yalnızca `class_id` taşıyan bir `class_enrollments` gibi) doğrudan görülmez; pratikte kapsanır, çünkü böyle bir kayıt ancak `classes` doluyken var olabilir. Yine de v1.2'nin her dilimi şunu beyan etmelidir: **kuruma ait her tablo `organization_id` taşır.** Taşımayan bir tablo yalnızca bu korumayı değil, tenant modelinin tamamını deler.

**Koşullu kısım — K-12 gereği sahibi yazılıyor.** Bugün dolu bir kurumu silmenin **hiçbir yolu yok**; koruma mutlak. Bu bilinçli: gerçek öğrenci verisi taşıyan bir kurumun tek çağrıyla yok edilebilmesi, çözdüğünden çok sorun üretir. Ama KVKK'nın silme hakkı er ya da geç bir yol gerektirecek. **Şart:** ilk gerçek kurum verisi girdikten sonra bir silme/anonimleştirme talebi geldiğinde. **Kontrol edecek adım:** `v2.0-01` (hesap silme ve anonimleştirme) diliminin açılışı. **Yapılacak iş:** kaldırma yolunu ayrı bir yetki ve ayrı bir denetim kaydıyla tasarlamak — bu fonksiyonun korumasını gevşetmek değil.

> **Sonradan düzeltme (2026-10-25):** yol tasarlandı ve tarif edildiği gibi kuruldu — bu fonksiyonun koruması gevşetilmedi. Ayrı yetki: `platform_purge_organization`, yalnız kapatılmış ve 30 günü dolmuş kurumda, kurum kodu onayıyla; ayrı iz: `platform.organization_purged`. Ayrıca bu kaydın "kapsam dışı" bıraktığı onay ekranı sayıları artık her içerik tablosunu kapsıyor. Bkz. "Ayrılan kurum önce kapatılır, 30 gün sonra boşaltılır" (ana plan 2.5).

**Alternatifler:**

- **Sabit tablo listesi (`students`, `classes`, `exams`, …):** Reddedildi. Bariz çözümdü ve bugün yazılamazdı: tabloların hiçbiri yok. Yazılabilseydi bile her yeni tabloda hatırlamaya dayanırdı — issue'nun şikâyet ettiği şeyin ta kendisi.
- **pgTAP ile sürüklenme testi (yeni tablo eklendiğinde CI kırmızıya dönsün):** Reddedildi. Sabit listeden iyidir ama alarm **tablo eklendikten sonra** çalar ve birinin doğru tepkiyi vermesine bağlıdır. Ayrıca listeye tablo eklemekle sayım kontrolünü eklemek iki ayrı iştir; birincisi yapılıp ikincisi atlanabilir.
- **Foreign key'leri `on delete restrict` yapmakla yetinmek:** Reddedildi. Mevcut tablolar zaten öyle ve bu bir dereceye kadar korur — ama koruma tablo tasarımcısının tercihine kalır. `on delete cascade` yazan bir dilim, sessizce veri kaybeder ve hiçbir hata görünmez. Üstelik FK ihlali operatöre "silinemedi" der, **neden** silinemediğini söylemez.
- **Reddetmek yerine zorlama (`force`) parametresi eklemek:** Reddedildi (bugünlük). Yol haritası "reddetmelidir" diyor ve bir kaçış yolu, alışkanlığın oturduğu yerdir — geri alınamaz bir işlemde ilk denemede reddedilmek, ikinci denemede onaylamaktan daha değerlidir. Gerçek kaldırma ihtiyacı yukarıdaki K-12 maddesinde sahiplendirildi.
- **Reddedilen denemeyi hiç kaydetmemek:** Reddedildi. Bu, geri alınamaz bir veri kaybına kıl payı kalmış bir denemedir; iz bırakmazsa hiçbir yerde görünmez.

**Kapsam dışı bırakıldı:** Silme onay ekranındaki sayılar (`platform_organization_stats`) hâlâ yalnızca üyelik, şube ve denetim kaydı sayıyor. Yeni bir iş tablosu o görünüme eklenmezse operatör "boş" görünen bir kurumu silmeye çalışır ve reddedilir — şaşırtıcı ama zararsız. Görünümü genişletmek her v1.2 diliminin isteğe bağlı işidir; **korumanın doğruluğu ona bağlı değildir** ve bu ayrım bilinçli kuruldu.

---

### Karar: Kimlik jeton değişince tazelenir, kullanıcı değişince değil

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `AuthProvider` kimliği iki ayrı yoldan çözüyordu — açılışta `supabase.auth.getSession()`, ve `onAuthStateChange` abonelik kurulurken auth-js'in ürettiği `INITIAL_SESSION` olayı. İkisi de aynı beş tabloyu okuyordu; canlı ağ trafiğinde ölçüldü, tek bir sayfa yenilemesi **beş sorgu yerine on istek** üretiyordu (#145). Aynı çift okuma girişte de vardı: `signIn` kimliği kendisi okuyor, ardından `SIGNED_IN` olayı aynı işi tekrarlıyordu.

**Karar:** Açılış tek yola indirildi — `getSession()` kaldırıldı, kimlik yalnızca olay akışından çözülüyor. Tekrarı engelleyen koruma **erişim jetonuyla** anahtarlanıyor: aynı jeton için kimlik ikinci kez okunmaz.

**Gerekçe — ölçütün kullanıcı olMAMASI bir zorunluluktur.** Sezgisel olan "aynı kullanıcı → atla" idi ve **sessiz bir gerileme** üretirdi: zorunlu ilk şifre değişiminden sonra `completeRequiredPasswordChange` kimliği bilerek yeniden okuyor, çünkü `must_change_password` bayrağını veritabanı tetikleyicisi düşürüyor ve düşmüş bayrağı görmenin tek yolu yeniden okumaktır. Kullanıcı ölçütü o okumayı engeller, kilit ekranı açık kalırdı — K-09'un kaynağı olan #102'nin yakın akrabası. Şifre değişimi oturumu döndürdüğü için jeton yenidir ve okuma yapılır. Aynı sebeple `TOKEN_REFRESHED` de kimliği tazeler; sunucuda rolü değişmiş bir kullanıcı ısrar etmez.

**Tek yola inmek güvenli, çünkü ölçüldü.** Kurulu auth-js sürümünde (2.112.3) `onAuthStateChange`, abonelik kurar kurmaz `_emitInitialSession` çağırıyor ve o fonksiyon **her yolda** geri çağrımı tetikliyor: başarıda oturumla, hata dalında `null` ile. Olayın hiç yayılmadığı bir durum yok. Bu, kaynaktan doğrulandı — varsayılmadı (**K-10**).

**İkinci tuzak, `loading` kilidi.** Kilit karardan **bağımsız** düşürülüyor. "Kurtarma sürüyor" dalı olayı yok sayıyor; kilit karara bağlansaydı kurtarma bağlantısıyla gelen kullanıcı sonsuz spinner görürdü — bugüne kadar o kilidi kaldıran şey, kaldırılan `getSession()` yoluydu. Issue'nun _"`loading` durumunun ilk boyamada doğru kalması korunmalı"_ uyarısı tam olarak bunu kastediyordu.

Karar mantığı `client/src/auth/sessionEvents.ts`'te saf bir fonksiyon olarak duruyor. Sebebi `idleTimeout.ts`'teki `resolveIdleTracking` ile aynı: depoda bileşen testi altyapısı yok ve yeni bağımlılık eklenmiyor, dolayısıyla sınanabilir olan kısım bileşenden ayrılıyor.

**Alternatifler:**

- **Kullanıcı kimliğiyle anahtarlanan koruma:** Reddedildi. Yukarıdaki gerileme; issue'nun önerdiği iki yönden biri buydu ve olduğu gibi uygulanamazdı.
- **`getSession()`'ı bırakıp yalnızca olay yolunu korumak:** Reddedildi. Çift okumanın asıl kaynağı iki yolun varlığıdır; birini korumak, ikisini de bakımda tutmak demekti.
- **`signIn`'in kendi okumasını kaldırıp `SIGNED_IN`'e bırakmak:** Reddedildi. `signIn` okuma başarısız olduğunda kullanıcıyı dışarı alıp hatayı çağırana fırlatmak zorunda; olay yolunda fırlatılan hata kimseye ulaşmaz.

**Kapsam dışı bırakıldı — dürüstçe:** Bu değişiklik **yerelde ve preview'da hiç koşmuyor.** `isDemoMode = deploymentEnvironment !== "production"` olduğu için `AuthProvider`'ın oturum `useEffect`'i o ortamlarda en başta dönüyor. Doğrulanan şey, saf karar fonksiyonu (13 iddia) ve auth-js'in olay sözleşmesidir; **davranışın tek gerçek doğrulama yeri production'dır.** Bu yeni bir açık değil, `PLATFORM_SETTINGS.md` §5'te kayıtlı "Auth, RLS ve platform paneli preview'da doğrulanamıyor" açığının somut bedelidir.

---

### Karar: Demo modu derleme zamanı sabitidir

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Demo verisi hiçbir üretim ekranında gösterilmiyordu (#133 bunu kapatmıştı) ama JS paketinin **içinde** duruyordu: son ölçümde `Merve Karaca` 18, `Zeynep Kaya` 11 kez geçiyordu (#144). İşlevsel bir açık değil — sızıntı yok, sır yok. Ticari risk gerçek: pilot okulun bilişimcisi paketi açıp Türkçe kişi adları görürse sızmış müşteri verisi sanar.

Kod zaten doğru kalıbı kullanıyordu — `educationData.ts`'in her ihracı `isDemoMode ? demoX : []`. Ama üçlünün hiçbir dalı eleniyordu, çünkü `isDemoMode`, `resolveDeploymentEnvironment(...)` **fonksiyon çağrısından** türüyordu ve Rollup katlayamıyordu. Doğru yazılmış bir koruma, yanlış zamanda çalıştığı için hiçbir şey korumuyordu.

**Karar:** Ortam kararı `vite.config.ts`'te **bir kez** veriliyor ve `__ORBIT_DEMO_MODE__` define'ı olarak gömülüyor. `isDemoMode` bu define'ı okuyor; üretim derlemesinde literal `false` olur, üçlüler `[]`'e çöker ve `demoData.ts` ulaşılamaz hale gelip elenir.

**Bunun bir kuralı vardır ve ileriye dönük bağlayıcıdır:** `isDemoMode` bir **derleme zamanı sabiti** olarak kalmalıdır. Onu çalışma zamanında hesaplanan bir şeye (fonksiyon çağrısı, context değeri, prop) bağlayan her değişiklik demo verisini sessizce pakete geri sokar — ve bu, hiçbir testin yakalamayacağı bir gerilemedir. Gerileme yalnızca paket taranarak görülür.

**Gerekçe — isim değiştirme neden reddedildi.** Issue ucuz bir alternatif sunuyordu: demo isimleri `Demo Öğretmen 1` gibi belirgin biçimde kurgusal yapmak. Bu, ticari riski çözer ama `PROJECT_STATE.md`'de yazılı ürün kararını bozar — demo verisinin var olma sebebi _"müşteriye sunum yaparken kurumun dolu gözükmesini sağlayan gerçekçi örnek veriler"_. Bir sorunu çözerken başka bir kararı bozmak, kararı veren tarafa sorulmadan yapılmaz.

**Doğrulama iki yönlüdür ve tek yönlü olamaz.** Üretim paketinde altı demo isminin altısı da 0; preview (demo) paketinde `Merve Karaca` 18, `YKS 12-A` 17, `stu-001` 3 — hepsi yerinde. Yalnızca birinci ölçüm yapılsaydı, demo modunu tamamen kırmış olmak da aynı sonucu verirdi. Satış sunumunun temeli olan bir özelliği "temizledim" diye bozmak, düzeltilen sorundan pahalıya mal olurdu.

**Alternatifler:**

- **Demo isimlerini kurgusallaştırmak:** Reddedildi, yukarıdaki karar çakışması.
- **`demoData.ts`'i dinamik `import()` arkasına almak:** Reddedildi. Dört üretim modülü ondan içe aktarım yapıyor; hepsini asenkron hale getirmek geniş ve riskli bir refactor olurdu — üstelik kalıcı çözüm zaten daha küçük bir yerdeydi.
- **`vite.config.ts`'te ortam kararını satır içi yazmak:** Reddedildi. Aynı karar iki yerde yaşardı (config ve `runtime.ts`) ve fail-closed davranış ikizlenirdi — **K-06**. Bunun yerine saf mantık `deploymentEnvironment.ts`'e taşındı ve iki taraf da oradan okuyor.

**Kapsam dışı bırakıldı:** `roleEmail` gibi birkaç küçük demo sabiti hâlâ `demoMode` prop'una bağlı tüketicilerden erişilebilir; bunlar kişi adı taşımadığı için #144'ün gerekçesine girmiyor.

**Sonradan düzeltme (2026-10-17):** Bu koruma Vite 8 / Rolldown geçişinde **sessizce bozuldu** ve hiçbir kontrol fark etmedi. Ölçüldü: üretim paketinin giriş parçası öğrenci, ödeme ve program demo dizilerini taşıyordu (`demoData` ayrı parça olarak giriş parçasından statik içe aktarılıyordu). Sebep: Rolldown başka modülden gelen `isDemoMode`'u ağaç sarsmasından **sonra** katlıyor; `isDemoMode ? demoX : []` çıktıda `[]` oluyor ama `demoX` o ana kadar "kullanılmış" sayıldığı için paketten atılmıyor. `optimization.inlineConst` tur sayısını artırmak etkisizdi. Düzeltme: demo verisini kullanan her modül kararı **kendi içinde** derleme sabitinden okuyor (`const DEMO_BUILD = typeof __ORBIT_DEMO_MODE__ === "boolean" ? __ORBIT_DEMO_MODE__ : isDemoMode`) — `educationData.ts`, `scopeFilters.ts`, `LoginScreen.tsx`, `SettingsProfileSection.tsx`, `ReportsPage.tsx`; yukarıdaki "kapsam dışı" `roleEmail` da bu turda girdi. **Yeni kural:** "doğrulama iki yönlüdür" ilkesi artık elle değil CI'da: `scripts/check-demo-leak.mjs` derlemeden sonra paketteki yedi demo işaretini arar ve bulursa düşer (düzeltmesiz `main` üzerinde denendi, yakaladı). Demo verisini yeni bir modülde kullanan, koşulu `DEMO_BUILD` ile kurar; kapı unutulursa hatırlatır.

---

### Karar: ORBIT tüm rollere "siz" diye hitap eder

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Hitap biçimi hiçbir yerde yazılı değildi ve aynı rolde bile tutarsız uygulanıyordu (#147):

```
StudentDashboard        "bugün planın hazır"        → sen
HomeworkPage (öğrenci)  "Dersleriniz… takip edin"   → siz
SettingsProfileSection  "şifrenizi unutmanız…"      → siz
```

Öğrenciye "sen" demek bilinçli bir tercih **olabilirdi** — ama yazılı olmadığı için tercih mi kaza mı olduğu bilinemiyordu, ve her yeni metin yazan kişi kendi sezgisine göre karar veriyordu.

**Karar:** ORBIT **her role "siz" diye hitap eder.** Öğrenci dahil, istisnasız.

**Gerekçe:** Kural tek cümlede yazılabiliyor ve ihlali gözle yakalanabiliyor. Role göre dallanan bir hitap kuralı (öğrenciye "sen", yetişkinlere "siz") daha sıcak bir öğrenci deneyimi verirdi ve Türkçede çocuğa "siz" demek mesafeli durur — ama her metin yazıldığında "bu ekranı kim görüyor" sorusunun ayrıca sorulmasını gerektirirdi. Yazılı olmayan bir kuralın tutarsız uygulanması bu issue'nun sebebiydi; **uygulanması düşünme gerektiren bir kural, aynı sona daha yavaş varır.**

Ürün kuruma satılıyor ve ekranların çoğunu yetişkinler görüyor: kurum yöneticisi, öğretmen, veli. Tek biçimli "siz", pilot görüşmesinde de tutarlı bir ton veriyor.

**Alternatifler:**

- **Öğrenciye "sen", diğerlerine "siz":** Reddedildi. Mevcut `StudentDashboard` metinlerinin niyetine daha yakındı ve Türkçe konuşma normlarına daha uygundu, ancak her metin için ek bir karar gerektiriyor. Kuralın ucuz uygulanabilirliği tercih edildi.
- **Herkese "sen":** Reddedildi. Yönetici, öğretmen ve veli yetişkin müşteri; pilot görüşmesinde fazla samimi algılanma riski var.

**Kapsam dışı bırakıldı:** `demoData.ts` içindeki gün planı görev başlıkları (`"Sabah dersinin yoklamasını sisteme işle"` gibi). Bunlar uygulamanın kullanıcıya hitabı değil, kullanıcının kendi yapılacak listesindeki madde metinleridir; emir kipi orada doğaldır.

---

### Karar: İş verisi RLS ile yazılır, kimlik işlemleri Edge Function'da kalır

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-01'e kadar `authenticated` rolü hiçbir tabloda `SELECT` dışında yetki taşımıyordu; on bir RLS politikasının onu okumaydı ve tek yazma politikası `profiles_update_self`'ti. Bütün yazmalar `service_role` taşıyan Edge Function'lardan geçiyordu.

Bu, kimlik katmanı için doğru bir tercihti ve öyle kalıyor: hesap açmak, şifre sıfırlamak, kurum kurmak ve kurum silmek `auth.users`'a dokunan ayrıcalıklı işlemlerdir; hiçbiri tenant içinde kalmaz.

Ama v1.2, on iki dilim boyunca öğrenci, sınıf, yoklama, sınav, ödev ve ödeme tablolarını getiriyor. Aynı deseni sürdürmek, her CRUD işlemi için ayrı bir Edge Function demekti.

**Karar:** Kurum kapsamlı iş verisi **RLS politikalarıyla doğrudan** yazılır. Edge Function'lar kimlik ve ayrıcalıklı işlemlerde kalır.

Sınır tek soruyla çizilir: **işlem `auth.users`'a mı dokunuyor, yoksa tenant içinde mi kalıyor?**

Sınır ikinci kez sütun yetkileriyle çizilir. `students` tablosunda `auth_user_id` ve `organization_id` hiçbir yazma yetkisinde yoktur: bir öğrenciye giriş hesabı bağlamak ve bir öğrenciyi başka kuruma taşımak, adını düzeltmekle aynı sınıfta işlemler değildir. RLS politikası doğru yazılmamış olsa bile bu iki sütun yazılamaz.

**Gerekçe:** İş verisinin sınırı kurumdur ve RLS bu sınırı tam olarak ifade edebilir; Edge Function'ın ekleyeceği tek şey bir ağ atlaması olurdu. Buna karşılık her fonksiyon **elle deploy edilen ayrı bir parçadır** ve bu bizi bir kez ısırdı: #113/#114'te arayüz deploy edilmemiş bir fonksiyona bağlandı ve form sessizce çalışmadı.

Değişmeyen şey önemlidir: **yetki kararı hâlâ SQL'de yaşıyor.** Değişen, kararın nerede alındığı değil, isteğin oraya hangi yoldan gittiğidir.

**Bedeli — açıkça kabul ediliyor:** `authenticated` artık iki tabloya yazabiliyor; bir politika hatası doğrudan veri hatasıdır. Karşılığı testtir: her yazma yolunun bir olumlu ve bir olumsuz pgTAP testi var — yönetici kendi kurumuna yazabiliyor, başka kuruma yazamıyor.

**Alternatifler:**

- **Her yazma Edge Function'dan:** Reddedildi. En sıkı seçenekti ama on iki dilim × N işlem kadar fonksiyon, iki kişilik ekipte sürdürülemez; her biri ayrıca elle deploy gerektirir ve unutulan deploy sessiz bir arıza üretir.
- **Karma (okuma/güncelleme RLS, oluşturma/silme fonksiyon):** Reddedildi. Hangi işlemin hangi yoldan gittiğini her dilimde yeniden karara bağlamak gerekirdi; sınır sorusu tek ve sabit olmalı.

---

### Karar: Zorunlu şifre değişimi kilidi iş tablolarında baştan sunucuda durur

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `current_user_must_change_password()` Faz E3'te yazıldı ve süreyi de okuyor, ama **hiçbir RLS politikasında kullanılmıyordu** — kilit yalnızca istemcideydi. `ROADMAP.md` bunu ayrı bir dilime (**v1.2-11**) koymuş ve v1.2-01…09'un tamamına bağlamıştı: bütün iş tabloları yazıldıktan sonra hepsine birden eklenecekti.

**Karar:** Koşul, v1.2-01'den itibaren **her yeni iş tablosunun her politikasına yazıldığı gün** girer. `students` ve `guardians`'ın sekiz politikasının sekizi de taşıyor.

**Gerekçe:** v1.2-01 sistemin **yazma yetkisi olan ilk iş tablosunu** getirdi. Kilit bugüne kadar yalnızca istemcide durabiliyordu çünkü kilitli bir kullanıcının REST API'den ulaşabileceği tek şey kendi profiliydi; zarar teorikti. Öğrenci tablosuyla birlikte zarar gerçek oluyor.

Koşulu dokuz dilim sonraya bırakmak, o dokuz dilimin kilitsiz yaşaması demekti — ve dokuz tablo biriktikten sonra yapılacak toplu tarama, tam olarak K-08'in tarif ettiği "sonra hatırlanacak iş" sınıfına girer. Bir satır bugün, dokuz tablo sonra yapılacak bir taramadan ucuzdur.

**K-11 kaydı — bu karar başka bir kaydı geçersiz kıldı:** v1.2-11'in kapsamı daraldı. Dilim artık "her tabloya ekle" değil, **"2026-09-04 öncesi tabloları tara ve tamamla"** işidir; o tabloların listesi bilinen ve sonludur (`profiles`, `organizations`, `branches`, `organization_memberships`, `audit_events`). Not `ROADMAP.md` §4.6'daki v1.2-11 bloğuna düşüldü.

**Alternatifler:**

- **Plana sadık kalıp v1.2-11'i beklemek:** Reddedildi. Planın kendisi, iş tablolarının kilitsiz kalmasının kabul edilemez olduğunu yazıyordu; o cümleyi yazıp dokuz dilim beklemek kendi içinde tutarsız.

---

### Karar: İş tabloları asgari kişisel veriyle açılır

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `students` tablosu tasarlanırken hangi kişisel alanların taşınacağı soruldu: TC kimlik numarası, doğum tarihi, adres, telefon. Dershaneler resmî kayıt için TC istiyor ve doğum tarihinin ileride somut bir gerekçesi var — "veli üzerinden kurtarma" kararı bir yaş sınırı gerektiriyor.

Buna karşılık KVKK envanteri v1.5'e planlı ve kişisel verinin Frankfurt'ta tutulması **kayda geçmemiş bir karar** olarak `PLATFORM_SETTINGS.md` §5'te duruyor; şartı "ilk gerçek kurum verisi girmeden önce".

**Karar:** `students` ve `guardians` yalnızca ad, kurum bağı, şube ve opsiyonel giriş hesabıyla açılır. TC kimlik numarası, doğum tarihi, adres ve telefon **bu dilimde eklenmez**.

**Gerekçe:** Tabloya bugün yazan hiçbir şey yok — ekran v1.4-01'de geliyor. Dolayısıyla şimdi eklenen her kişisel alan spekülatiftir. Ve iki yön simetrik değil: **sütun eklemek ucuz bir migration, toplanmış kişisel veriyi geri almak değildir.** Yanılma maliyeti düşük olan tarafta durulur.

**Şart, sahip ve yapılacak iş (K-12):** Alanlar v1.4-01 (öğrenci kaydı CRUD) açılışında, o sırada yazılacak aydınlatma metniyle **birlikte** kararlaştırılır. Ayrı bir "alanları ekle" işi açılmaz; ekranı yazan dilim bu soruyu da cevaplar.

**Alternatifler:**

- **Doğum tarihini şimdi eklemek:** Reddedildi. Gerekçesi gerçek ama gelecekteki bir dilime ait; o dilim geldiğinde bir sütun eklemek bir migration'dır.
- **TC dahil tam set:** Reddedildi. Frankfurt/KVKK borcunu, onu ödeyecek dilim gelmeden öne çeker.

---

### Karar: Sistem taşınabilir kurulur; sağlayıcı bir tercih, bağımlılık değildir

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** İleride tüm sistemin **Hetzner** üzerinde kendi sunucumuza taşınması değerlendiriliyor. Karar henüz verilmedi, ama ihtimalin varlığı bugün alınan tasarım kararlarını etkiliyor.

Taşınabilirliğin bugünkü durumu 2026-09-04'te ölçüldü ve beklenenden iyi çıktı:

|                                                   |                                                       |
| ------------------------------------------------- | ----------------------------------------------------- |
| SQL (migration + pgTAP)                           | 4.735 satır                                           |
| Edge Function TypeScript                          | 1.186 satır                                           |
| `@supabase/supabase-js`'e dokunan istemci dosyası | 4 (biri test, biri tek dikiş)                         |
| Supabase Auth admin API yüzeyi                    | 3 çağrı: `createUser`, `deleteUser`, `updateUserById` |
| Kullanılan Supabase Storage                       | yok (`workspace_documents` ölü)                       |

Bu bir tesadüf değil: **"yetkilendirme veritabanında, veri erişimi servis katmanında"** kararının doğrudan sonucu. Yetkilendirmenin tamamı düz Postgres'te yaşıyor — RLS, `SECURITY DEFINER` fonksiyonlar, trigger'lar — ve hiçbiri Supabase'e özgü değil. İstemcide adres tek bir dikişten geliyor (`client/src/lib/supabaseClient.ts`), ESLint de `components/` katmanının Supabase'i doğrudan import etmesini engelliyor.

**Karar:** Taşınabilirlik **korunacak bir özelliktir**, sonradan kazanılacak bir şey değil.

1. Yeni bir sağlayıcı özelliği veya bağımlılık eklenirken şu soru sorulur: **"bu, düz Postgres veya standart bir arayüzle (S3, SMTP, OIDC) yapılabilir mi?"** Yapılabiliyorsa öyle yapılır.
2. Yetkilendirme SQL'de kalmaya devam eder. Bu kural zaten vardı; taşınabilirlik onun ikinci gerekçesidir.
3. **Somut ilk uygulama:** v1.6 Storage, Supabase Storage'ın kendi istemcisi yerine **S3-uyumlu** bir arayüze göre tasarlanır (Hetzner Object Storage S3-uyumludur). Bugün bedava, v1.6 yazıldıktan sonra pahalı.

**Gerekçe:** Taşınabilirlik bugün büyük ölçüde elimizde ve korumak bedava; kaybedip geri kazanmak pahalı. Kilitlenme tek bir büyük kararla oluşmaz — her biri tek başına makul görünen küçük tercihlerle birikir, ve fark edildiğinde geri dönüş maliyeti zaten ödenmiştir.

**Bunun çözmediği şey — açıkça:** Hetzner'e geçmek **veri yerleşimi sorununu çözmez.** Hetzner'in veri merkezleri Nürnberg ve Falkenstein (Almanya), Helsinki (Finlandiya), Ashburn ve Hillsboro (ABD), Singapur'dadır; **Türkiye yoktur.** Frankfurt'tan Falkenstein'a geçmek hukuken yatay bir harekettir — ikisi de KVKK anlamında yurt dışına aktarımdır. Veri yerleşimi ayrı bir karardır ve `PLATFORM_SETTINGS.md` §5'teki "Kişisel veri Frankfurt'ta" satırına aittir.

**Bedeli — açıkça kabul ediliyor:** Kendi sunucuya geçmek, bugün Supabase'in yaptığı işleri devralmak demektir: yedekleme ve **test edilmiş** geri yükleme, Postgres/GoTrue/PostgREST yamaları, izleme ve nöbet. GitHub → Supabase migration entegrasyonu da gider; migration'ları uygulayan CI adımı bizim olur. Sunucu ücreti düşer, **operasyon zamanı ücreti artar** — ve iki kişilik bir ekipte o ücret sunucu ücretinden büyüktür.

**Şart, sahip ve yapılacak iş (K-12):**

- **Taşınma kararının tetikleyicisi:** bir pilot kurum sözleşmede veri yerleşimi şartı koyduğunda, **veya** Supabase kullanımı ücretsiz katmanı aştığında. İkisinden biri gerçekleşene kadar taşınma gündeme alınmaz.
- **Taşınabilirliğin kontrol noktası:** **v1.6-01 açılışı** (Storage). Taşınabilirliği sınayacak ilk dilim odur, çünkü bugüne kadar hiç kullanılmamış tek Supabase bileşeni Storage'dır.
- **Veri yerleşiminin kontrol noktası:** ayrı ve daha erken — `PLATFORM_SETTINGS.md` §5, "ilk gerçek kurum verisi girmeden önce".

**Alternatifler:**

- **Şimdi taşınmak:** Reddedildi. v1.2'nin ortasında altyapı değiştirmek, iş tablolarını yazmayı durdurur ve hiçbir bugünkü sorunu çözmez.
- **Taşınabilirliği hiç hedeflememek:** Reddedildi. Maliyeti bugün sıfıra yakın; tek gerektirdiği, sağlayıcıya özgü bir kolaylık seçerken durup sormak.
- **Veri yerleşimi için Hetzner'e geçmek:** Reddedildi — sorunu çözmüyor. Yukarıya bakınız.

---

### Karar: Sınıf bir öğretim yılına aittir; dönem tablosu yerine arşivleme

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-02 `classes` tablosunu getirdi ve şu soruyu doğurdu: "YKS 12-A" adı her öğretim yılında yeniden kullanılacak. Sınıfı yıla bağlamanın iki yolu var — bir `academic_terms` tablosu açmak, ya da her yıl yeni bir sınıf satırı açıp eskisini arşivlemek.

Soru önemsiz değil çünkü yoklama (v1.2-04), sınav (v1.2-05) ve ders programı (v1.2-07) hep sınıfa bağlanacak. Yanlış modellenirse geçen yılın yoklaması bu yılın sınıfında görünür.

**Karar:** Dönem tablosu açılmaz. **Her öğretim yılı yeni bir `classes` satırıdır**; eski satır `archived_at` ile arşivlenir.

- Benzersizlik kısmi indekstir: `unique (organization_id, name) where archived_at is null`. Böylece ad her yıl yeniden kullanılabilir ama aynı anda iki tane olamaz.
- Aynı kalıp `organizations` ve `branches`'te zaten var; yeni bir kavram getirilmiyor.
- Kayıt ve atama satırlarında da UPDATE yalnızca `archived_at`'e açık: bir öğrenciyi sınıftan sınıfa **taşımak** yerine kaydı arşivleyip yenisini açmak gerekiyor.

**Gerekçe:** Geçmişi koruyan şey dönem etiketi değil, **her yılın kendi satırı olmasıdır.** Yoklama kaydı sınıf satırına bağlandığı için, geçen yılın 12-A'sı ayrı bir satır olduğu sürece karışma imkânı yok — dönem sütunu eklemek aynı sonucu bir tablo fazlasıyla verirdi.

Taşıma yerine arşivlemenin sebebi de aynı: bir öğrenci Kasım'da sınıf değiştirirse, Ekim'deki yoklaması hangi sınıfa aitse orada kalmalı. `class_id`'yi güncellemek o geçmişi geriye dönük olarak değiştirirdi.

**Bunun ikinci sonucu — rehberlik ile ders vermek ayrı ilişkilerdir.** Arayüz ikisini zaten ayrı gösteriyor (`ClassGroup.mentor` ve `ScheduleItem.teacher`) ve model bunu takip etti:

- **Rehber öğretmen** `classes.mentor_membership_id` sütunudur. Sütun olması "bir sınıfın en fazla bir rehberi olur" kuralını bedavaya getirir; ayrıca yazılması gereken bir kısıt olmaz.
- **Ders vermek** `class_teachers` tablosudur (üyelik + sınıf + ders) ve çoka-çoktur.
- Kapsam sorusunda ikisi **birleşir**: `current_user_teaches_class()` hem atamayı hem rehberliği sayar. Sınıfın rehberi o sınıfın öğrencilerini görebilmeli, ve bunun için ayrı bir yetki kavramı yaratmaya gerek yok.

**Bir dönem tablosu ne zaman gerekir:** Kurum "2025-2026 yılının tüm sınıflarını listele" veya "geçen döneme göre kıyasla" gibi bir raporlama isterse. O gün `classes`'a bir `term` sütunu eklemek bir migration'dır; bugün tablo açmak, kullanılmayan bir kavramı her sorguya taşımaktır.

**Alternatifler:**

- **`academic_terms` tablosu:** Reddedildi. Bugün hiçbir soruyu cevaplamıyor ve her sınıf sorgusuna bir join ekliyor.
- **Sınıfı yeniden kullanıp öğrencileri değiştirmek:** Reddedildi. Geçmiş yoklama ve sınav kayıtlarının hangi öğrenci grubuna ait olduğu belirsizleşirdi.
- **Rehberliği `class_teachers`'a bayrakla koymak:** Reddedildi. İki farklı kavramı tek tabloda taşır ve "en fazla bir rehber" kuralı ayrıca kısmi unique index gerektirirdi.

**İlgili:** [[Rol, atama ve bağlantı üç ayrı kavramdır]] — bu karar onun v1.2-02'deki uygulamasıdır.

---

### Karar: Veli yalnızca okur ve yalnızca kendi bağını görür

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-03 `student_guardians` bağını getirdi ve velinin kapsamını ilk kez gerçek hâle getirdi. İki soru cevaplanmak zorundaydı: veli ne kadar **yazabilir**, ve aynı öğrencinin **diğer velisini** görür mü?

**Karar:**

1. **Veli hiçbir tabloya yazamaz.** Öğrenci kaydını, sınıfını, kayıt satırını ve kendi bağını değiştiremez. Yalnızca okur.
2. **Veli yalnızca kendi bağlarını görür.** Aynı öğrenciye bağlı diğer veli — örneğin ayrı yaşayan diğer ebeveyn — onun için görünmez.

**Gerekçe (1):** Kurum kaydını kurum tutar. Velinin "çocuğumun şubesi yanlış girilmiş" demesi bir **talep**tir, doğrudan bir düzeltme değil; aksi hâlde kurumun kendi kaydı üzerinde denetleyemediği bir yazma yolu açılır. Aynı gerekçe öğretmen için de geçerliydi ("öğretmen öğrenci ekleyemez", 2026-08-29).

**Gerekçe (2):** Bu bilgi veliye ait değil. Velayet ve ayrılık durumları hedef kitlede yaygın ve bir ebeveynin diğerinin kuruma verdiği iletişim bilgisine erişmesi, ürünün çözmesi gereken bir sorun değil **yaratabileceği** bir sorundur. Kapalı başlayıp gerektiğinde açmak, açık başlayıp sonra daraltmaktan güvenli (K-04).

**Bir ayrıntı bilinçli:** kapsam kontrolü hem bağda hem **veli kaydında** `archived_at is null` arıyor. Yalnızca bağa bakılsaydı, kurumdan ayrılmış ve kaydı arşivlenmiş bir velinin erişimi bağ üzerinden sessizce devam ederdi. Testi var.

**Kapsam dışı — bilinçli:** `student_guardians` bir yakınlık derecesi (anne/baba/vasi) veya birincil iletişim bayrağı taşımıyor. Hiçbir politikanın buna ihtiyacı yok ve tabloya bugün yazan bir ekran da yok; alanlar v1.4'te ekranla birlikte, aydınlatma metniyle birlikte kararlaştırılır — "İş tabloları asgari kişisel veriyle açılır" kararının aynısı.

**İlgili:** [[Rol, atama ve bağlantı üç ayrı kavramdır]] — velinin kapsamının **bağlantıdan** gelmesi o kararın üçüncü ayağıdır ve bu dilimle tamamlandı.

---

### Karar: Öğretmenin yazma yetkisi rolünden değil atamasından gelir

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-04'e kadar öğretmen sistemde **hiçbir tabloya yazamıyordu**; her yerde salt okurdu. Yoklama bunu değiştirmek zorundaydı — yoklama almak öğretmenin kurumdaki asıl işidir ve her yoklama için yöneticiye gitmek ürünü kullanılamaz kılar.

Soru şuydu: yazma yetkisi **role** mi bağlansın (rolü `teacher` olan yoklama alabilir), yoksa **atamaya** mı (o sınıfa atanmış olan alabilir)?

**Karar:** Atamaya. `current_user_teaches_class()` kontrol edilir, `role = 'teacher'` değil.

Somut sonucu iki yönlü:

- Rolü `teacher` olup o sınıfa **atanmamış** biri yoklama alamaz — komşu sınıfın yoklamasına dokunamaz.
- Rolü `admin` olup o sınıfa **atanmış** biri alabilir — küçük dershanenin hem yöneten hem ders veren sahibi kendi dersinin yoklamasını alır.

**Gerekçe:** "Ders vermek bir atama, rol değildir" kararının (2026-08-25) doğal devamı. Rol, hangi panelin açılacağını belirler; **ne yapılabileceğini** atama belirler. Yetkiyi role bağlamak, o kararı yazma tarafında geri alırdı: bir kurumdaki bütün öğretmenler bütün sınıfların yoklamasını değiştirebilir hâle gelirdi.

**Okuma ile yazma kapsamı bilinçli olarak farklı.** Öğretmen, dersini verdiği öğrencinin **bütün** yoklama geçmişini okuyabilir — devamsızlık bir örüntüdür ve tek derse bakarak anlaşılmaz. Ama yalnızca **kendi oturumuna** yazabilir. Bu yüzden okuma öğrenciye (`current_user_teaches_student`), yazma oturuma (`current_user_can_record_attendance`) bağlandı.

**Yoklamayı kimin aldığı istemciden gelmez.** `recorded_by_membership_id` hiçbir yazma yetkisinde yok; bir trigger çağıranın kimliğinden dolduruyor. Sütun yazılabilir olsaydı bir öğretmen yoklamayı başkasının aldığını iddia edebilirdi ve izlenebilirliğin anlamı kalmazdı.

**Geçmişe dönük düzeltme kısıtlanmadı** ve bu da bilinçli. Tek yöneticili küçük bir kurumda dünkü yoklamayı düzeltecek başka kimse olmayabilir; süre sınırı koymak sistemi kullanılamaz hâle getirir. Karşılığı erişim kısıtı değil **izlenebilirlik** — aynı gerekçe yönetici-veli çıkar çatışması için de yazılmıştı ([[Rol, atama ve bağlantı üç ayrı kavramdır]]). `recorded_by_membership_id` bu izlenebilirliğin veri tarafındaki ilk parçası; denetim kaydı yazma işi v1.4'te CRUD akışlarıyla gelir.

**Alternatifler:**

- **Yazmayı role bağlamak:** Reddedildi. Uygulaması bir satır daha kısaydı ama kurumdaki her öğretmene her sınıfın yoklamasını verirdi.
- **Geçmişe dönük düzeltmeyi N gün sonra kilitlemek:** Reddedildi. Tek yöneticili kurumda düzeltmenin tek yolunu kapatır. Sorun erişimde değil izlenebilirlikte.

---

### Karar: Sütun maskeleme RLS'in işi değildir; sıralama bir fonksiyondan gelir

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Soru 6'nın onaylı cevabı, v1.2-05'e kadar karşılaşmadığımız bir şey istiyordu: _"Öğrenci ve veli yalnızca kendi/bağlı öğrencisinin sonucunu ve sırasını görecek; diğer öğrencilerin kimlikleri anonim olacak."_

Buradaki incelik şu: öğrenci **tüm sıralamayı** görmek zorunda. Kaçıncı olduğunu bilmesi için kaç kişinin önünde olduğunu görmesi gerekiyor; yalnızca kendi satırını görürse "sıra" diye bir bilgi kalmaz. Ama diğer isimleri görmemeli.

Yani gizlenmesi gereken şey **satır değil, aynı satırın bazı sütunları**. RLS satır gizler; bu isteği politikayla ifade etmek mümkün değil.

**Karar:** Sıralama, tablo üzerinden değil `public.exam_ranking(uuid)` fonksiyonundan okunur. Fonksiyon `SECURITY DEFINER`'dır, yetkiyi içeride çözer ve her satır için ayrı ayrı "çağıran bu öğrenciyi görebilir mi" sorusunu sorar. Cevap hayırsa **isim ve kimlik `null` döner, sıra ve puan durur.**

> **Sonradan düzeltme (2026-10-25, ana plan 5.5):** `exam_ranking` kaldırıldı (göç `20261121000000`). İstemci onu hiç çağırmadı; sınav ekranları `exam_results`'ı RLS ile okuyor. Az katılımlı sınavda maskeli satırlar kimliği ele veriyordu (iki kişilik sınavda öğrencinin görmediği tek satır öbür öğrencidir). Sıralama bir gün istenirse en az üç katılımcı kuralıyla yeniden tasarlanır; bu kararın maskeleme gerekçesi o gün yeniden okunur.

- Yetkisiz çağırana hata değil **boş küme** döner: sıralamayı görmeye hakkı olmayan biri "bu sınav var ama göremiyorsun" bilgisini de almamalı.
- Sıralamayı görme koşulu, sınavda **en az bir öğrenciyi görebiliyor olmak**. Sınava girmemiş ve orada kimseyi okutmayan biri isimsiz puan dağılımını bile göremez — o dağılım ona ait bir bilgi değil.
- Tablonun kendi RLS politikaları **ayrıdır ve daha dardır**: doğrudan okuyan yalnızca görme yetkisi olan satırları alır, maskeleme yoktur. İki yol birbirinin yerine geçmez.

**Gerekçe:** Kalıp yeni değil — `platform_organization_stats` da yetkiyi içeride çözen, yetkisiz çağırana veri değil `null` dönen bir `SECURITY DEFINER` fonksiyondu. Buradaki fark, kararın **satır bazında** verilmesi.

Maskeleme sorusu yeni bir yetki kavramı getirmiyor; v1.2-01…04'te kurulmuş dört kapsamın birleşimi: yönetici, öğrenciyi okutan öğretmen, öğrencinin kendisi, öğrencinin velisi. Bu önemli — yetkilendirme mantığı ikinci bir yerde yeniden yazılsaydı, kapsam değiştiğinde biri güncellenip diğeri unutulurdu (**K-06**).

**Sessiz bir sızıntı kapatıldı:** sonuçlar eşit puanda isme göre sıralansaydı, anonim satırların **alfabetik yeri** ele verilirdi — yeterince sınavla bir öğrencinin adının baş harfi daraltılabilirdi. Sıralama `(sıra, öğrenci kimliği)` ile yapılıyor; UUID bilgi taşımaz.

**Alternatifler:**

- **Görünüm (view) + `security_invoker = false`:** Reddedildi. Aynı işi yapardı ama fonksiyon, "yetkisiz çağırana boş küme" kuralını ve giriş doğrulamasını daha açık taşıyor; ayrıca repo'da zaten fonksiyon kalıbı var.
- **Sıralamayı istemcide hesaplamak:** Reddedildi. İstemcinin sıralayabilmesi için bütün sonuçları okuması gerekir; tam olarak engellenmek istenen şey bu.
- **Öğrenciye yalnızca kendi sırasını (tek sayı) vermek:** Reddedildi. Dağılımı göstermeden "142.'sin" demek, öğrenciye durumu hakkında hiçbir şey anlatmıyor ve ürünün akademik takip vaadini boşa çıkarıyor.

---

### Karar: Ödeme kurum ile aile arasındadır; öğretmen ve öğrenci görmez

**Durum:** Alındı
**Tarih:** 2026-09-04
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-06 ödeme planı ve taksit takibini getirdi. Bugüne kadar her dilimde kapsam **genişliyordu**: öğretmen atamadan, öğrenci kendi kaydından, veli bağdan. Ödeme, bu eğilimin tersine döndüğü ilk yer.

**Karar:** Ödeme verisini yalnızca **kurum yöneticisi ve veli** görür.

1. **Öğretmen hiç görmez.** Sistemde `current_user_teaches_student` kapsamının bilinçli olarak **kullanılmadığı** ilk yer burasıdır.
2. **Öğrenci kendi planını da görmez.**
3. **Veli okur, yazmaz.** Ödemeyi aldığını kaydeden taraf kurumdur.

**Gerekçe (1):** Bir öğretmenin bir öğrenciyi okutuyor olması, o ailenin borcunu görmesi için sebep değil. Ödeme kurum ile aile arasındaki bir ilişkidir ve öğretmen o ilişkinin tarafı değil. Dahası zararı somut: öğretmenin sınıfındaki "parası ödenmemiş çocuğu" bilmesi, öğrenciye davranışını farkında olmadan değiştirebilir.

**Gerekçe (2):** 14 yaşındaki bir öğrencinin panelinde "3.500 TL gecikmiş taksit" yazması, ürünün çözmesi gereken bir şey değil. Ailenin borcu çocuğun ekranına düşmemeli.

**Bedeli — açıkça kabul ediliyor:** E-postasız yetişkin kursiyer kendi ödemesini kendi hesabından göremez. Yol kapalı değil: o kişi için bir **veli kaydı** açılır ve kendi kendinin velisi olur. Alternatifi — "velisi olmayan öğrenci görsün" — reddedildi çünkü yetkiyi **başka bir tablodaki satırın yokluğuna** bağlardı: veli bağı silindiği anda öğrencinin erişimi sessizce açılır ve bunu kimse fark etmez.

**Bir ikinci karar aynı dilimde: taksit durumu saklanmaz.** "Ödendi", "gecikti", "yaklaşıyor" `paid_at` ve `due_date`'ten türetilir. Saklanan bir durum, vade tarihi geçtiği gün sessizce yanlışa döner ve kimse onu güncellemez — **K-02**'nin (gösterim ile karar ayrı tutulur) veri modeline yansıması.

**Ve bir sınır şemaya yazıldı:** kart numarası, IBAN, ödeme jetonu veya banka hesabı taşıyan **hiçbir sütun yok ve olmayacak.** Böyle bir sütun eklendiği gün ürün PCI-DSS kapsamına girer ve iki kişilik bir ekibin taşıyamayacağı bir uyum yükü doğar. Tahsilat gerektiğinde doğru yol, ödemeyi lisanslı bir sağlayıcıya devredip buraya yalnızca **sonucu** yazmaktır.

**Alternatifler:**

- **Öğrenci kendi planını görsün:** Reddedildi. Yetişkin kursiyer için doğal olurdu ama küçük öğrenci de görürdü.
- **Velisi olmayan öğrenci görsün:** Reddedildi. Yukarıdaki sessiz açılma sebebiyle.
- **Öğretmen kendi öğrencisinin ödeme durumunu görsün:** Reddedildi. "Takip kolaylığı" gerekçesi vardı; öğrenciye davranışı etkileme riski ondan ağır.

---

### Karar: Dersin planlanması kurumun, yürütülmesi öğretmenin işidir

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-04 öğretmene sistemdeki ilk yazma yetkisini vermişti: kendi sınıfının yoklamasını alabiliyor. v1.2-07 ders programını getirince aynı soru yeniden soruldu — öğretmen kendi sınıfının programını da düzenleyebilmeli mi?

**Karar:** Hayır. Program **yalnızca yönetici** tarafından yazılır; öğretmen okur.

Ayrım tek cümleyle: **dersin planlanması kurumun işidir, yürütülmesi öğretmenin.** Yoklama yürütmedir — o saat gerçekleşti, kim vardı. Program planlamadır — hangi sınıf, hangi saatte, hangi odada.

**Gerekçe:** Program paylaşılan kaynakları bağlar: oda, saat, öğretmenin kendisi. Bir öğretmen kendi saatini kaydırabilseydi, başka bir sınıfın odasını veya başka bir öğretmenin saatini kurumun haberi olmadan işgal edebilirdi. Yoklamada böyle bir paylaşılan kaynak yok; öğretmen yalnızca kendi dersinin olgusunu kaydediyor.

**Okuma tarafı ise bilinçli olarak geniş:** öğretmen sınıfı okutuyorsa görür, **ve ayrıca** satır doğrudan ona yazılmışsa görür. İkincisi vekil öğretmen içindir: `class_teachers`'ta ataması olmayan biri bir saati doldurabilir ve o saati görebilmesi gerekir. Bu yüzden `schedule_entries.membership_id` ile `class_teachers` arasında **tutarlılık zorlanmadı** — vekillik gerçek bir durum ve şemayı ona kapatmak, kurumu sistem dışında çalışmaya iter.

**İkinci karar: gün, beş değil yedi.** İstemcideki `WeekDay` tipi Pazartesi–Cuma taşıyor. Veritabanı bu sınırı **miras almadı**: `day_of_week` 1–7 aralığında ISO 8601 numarasıdır. Dershanelerde hafta sonu kursu yaygın ve şemayı arayüzün bugünkü darlığına göre kurmak, yarın ürünü satılamaz kılardı. Sayı enum'a tercih edildi — doğal sıralanıyor, `extract(isodow from date)` ile karşılaştırılabiliyor ve veritabanına Türkçe gösterim metni girmiyor.

**K-11 kaydı:** bu, istemciyi veritabanının gerisinde bıraktı. Kayıt `ROADMAP.md` §4.6'ya düşüldü; ekran bağlanırken (v1.2-10) ya tip genişletilecek ya da hafta sonu açıkça kapsam dışı ilan edilecek.

**Alternatifler:**

- **Öğretmen kendi sınıfının programını düzenlesin:** Reddedildi. Paylaşılan kaynak çakışmalarını kurumun göremediği bir yerden üretirdi.
- **`day_of_week`'i beş günlük enum yapmak:** Reddedildi. Arayüzle birebir örtüşürdü ama hafta sonu kursu veren bir kuruma ürün satılamazdı.
- **`membership_id`'yi `class_teachers`'a bağlamak:** Reddedildi. Tutarlılığı garanti ederdi ama vekil öğretmeni imkânsız kılardı.

---

### Karar: Kişisel çalışma alanı kurumun değil kişinindir

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-09'a kadar kurulan on beş tabloda kurum yöneticisi **her zaman** en geniş kapsama sahipti. Ödemede öğretmen ve öğrenci dışlandı ama yönetici yine görüyordu. Gün Planı (`tasks`, `calendar_events`) bu deseni ilk kez kırıyor.

Soru 5'in onaylı cevabı zaten bunu söylüyordu: _"Kayıtları yalnızca sahibi görebilir ve yönetebilir."_ Karar, o cümlenin **yöneticiyi de kapsadığını** açıkça yazıya dökmek için alındı — çünkü bu noktaya kadarki her desen tersini bekletiyordu.

**Karar:** `tasks` ve `calendar_events` üzerinde **yönetici politikası yoktur.** Kayıtları yalnızca sahibi okur, yazar ve günceller.

**Gerekçe:** Yöneticinin bir öğretmenin kendine yazdığı "veli görüşmesine hazırlan" notunu görmesi için hiçbir işlevsel sebep yok. Ve görebilseydi sonuç erişim değil **davranış** değişikliği olurdu: insanlar bu alanı kullanmayı bırakır, gerçek notlarını başka yere yazar, özellik ölü doğardı. Kişisel alanın değeri tam olarak kişisel olmasından geliyor.

Sınır, kurumun meşru ihtiyacını kesmiyor: kurumsal duyuru zaten ayrı bir tabloda (`daily_feed_posts`) ve orada yönetici en geniş kapsama sahip. Ayrım "kim yazdı" değil, **kayıt kime yönelik**: duyuru başkalarına, görev kendine.

**İki modelin ayrı tablolarda durması bu kararın önkoşulu.** Aynı tabloda birleştirilselerdi, kişisel bir notun duyuru akışına sızması tek bir politika hatası uzağında olurdu. Soru 5'in "ayrı veri modeli" cevabının pratik karşılığı budur.

**Sahiplik sütunu bilinçli olarak trigger'la doldurulmadı.** `attendance_sessions.recorded_by_membership_id` ve `homework_assignments.assigned_by_membership_id` trigger'la dolduruluyor çünkü onlar **denetim iddiası**: yanlış bir değer sessizce yanlış kalır. `owner_membership_id` ise erişimin **anahtarı**: `with check` sahipliği doğruladığı için yanlış değer zaten yazılamaz, yazılabilseydi bile kayıt yazana görünmez olurdu — kendini bozan bir hata. İki sütun aynı şekle sahip ama farklı şeyler; aynı mekanizmayı ikisine de uygulamak, farkı görünmez kılardı.

**Alternatifler:**

- **Yöneticiye okuma yetkisi vermek:** Reddedildi. "Gerekirse bakarım" ihtiyacı gerçek değil; maliyeti özelliğin kullanılmaması.
- **Tek tabloda `visibility` sütunuyla ayırmak:** Reddedildi. Kişisel ile kurumsal arasındaki sınır bir sütun değerine indirgenirdi ve tek bir politika hatası ikisini karıştırırdı.

---

### Karar: Kapsam istemcide değil veritabanında çözülür

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `scopeFilters.ts` #136'da yazıldı: kim neyi görür sorusunu istemcide cevaplayan yedi fonksiyon. O gün doğru bir çözümdü — kapsamı çözecek hiçbir şey yoktu ve üretimde **boş küme** dönmek, bilinmeyende dar tarafta kalmaktı (K-04).

v1.2-01…09 bu zemini değiştirdi: on sekiz tablo, 97 RLS politikası, altı kapsam yardımcısı. Kapsam artık **sunucuda**, çağıranın kimliğiyle çözülüyor.

**Karar:** Kapsam yalnızca veritabanında çözülür. `scopeFilters.ts`'in üretim dalı gelen satırları **olduğu gibi geçirir**; ikinci kez filtrelemez.

**Gerekçe — bu bir hazırlık değil, hata düzeltmesiydi.** Boş küme bırakılsaydı, v1.3'te veri aktığı gün sonuç şu olurdu: RLS doğru satırları getirir, istemci onları yok eder, her öğretmen ve veli boş bir panel görür. Ve sebebi hiçbir hata mesajında görünmez; kimse "filtre" aramaz çünkü filtre bir güvenlik önlemi sanılır. Koruma değil, patlamayı bekleyen bir mayındı.

**Sınırın nerede olduğu artık yazılı:** bu dosya güvenlik yapmıyor, RLS yapıyor. `if (isDemo)` dalları yalnızca satış sunumunun tutarlı görünmesi için duruyor — demo verisi RLS'ten geçmediği için kendi filtresine muhtaç.

**Geçirgenliğin tek dayanağı:** üretim dalına yalnızca RLS'ten geçmiş veri ulaşmalı. Bugün yapısal olarak garanti — `isDemoMode` derleme zamanı sabiti ve veri kaynağı aynı sabitle kapılı, yani demo verisiyle üretim dalı bir araya gelemez. **Bu ikisi bir gün ayrışırsa geçirgenlik sızıntıya döner.**

**Değişiklik sırasında yapılan hata da kayda değer:** o `return []` satırı iki iş birden yapıyordu — üretimin cevabı **ve** demo modunda filtresi olmayan rollerin kapısı. Geçirgen yapılınca demo modunda üç fonksiyon sızmaya başladı. Mevcut testler bunu yalnızca birinde yakaladı; üçünde vardı. Ders: **tek bir `return` iki farklı soruya cevap veriyorsa, birini değiştirmek diğerini sessizce bozar.**

**Alternatifler:**

- **Boş kümeyi korumak:** Reddedildi. Yukarıdaki sessiz boş panel senaryosu.
- **İstemcide de filtrelemeye devam etmek (savunma derinliği):** Reddedildi. RLS'in getirdiği satırı istemcide yeniden filtrelemek savunma değil **çift kaynak**: iki yer aynı soruya cevap verir, biri güncellenir, diğeri unutulur (K-06). Ve yanlış taraf istemci olduğunda sonuç sızıntı değil **görünmez veri** olur — teşhisi çok daha zor.

---

### Karar: Kilit kullanmayı durdurur, tanıtmayı değil

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Zorunlu şifre değişimi kilidi (`current_user_must_change_password()`) v1.2-01'den itibaren yazılan her iş tablosunun politikasına kondu. v1.2-11'in işi, daha eski tabloları taramaktı — `ROADMAP.md` beş tablo saymıştı.

Tarama sırasında `client/src/auth/authService.ts` okundu ve **dördünün kilitlenemeyeceği** görüldü.

**Karar:** Kilit, kullanıcının sistemi **kullanmasını** durdurur; kendini **tanıtmasını** durdurmaz. Kimlik katmanı kilitten muaftır.

Muaf kalan altı politika ve sebepleri:

| Politika                             | Neden muaf                                                      |
| ------------------------------------ | --------------------------------------------------------------- |
| `profiles_select_self`               | `must_change_password` buradan okunuyor — kilidin kendisi       |
| `profiles_update_self`               | İlk giriş akışının parçası; kurtarma e-postası burada ekleniyor |
| `memberships_select_self`            | Kimlik çözümlemesinin ilk adımı                                 |
| `organizations_select_member`        | Aynı akış, üstelik `.single()` ile                              |
| `branches_select_member`             | Aynı akış                                                       |
| `platform_operators_select_operator` | Operatör kimliğinin aynı hikâyesi                               |

**Gerekçe:** Kilit bir kapı, kimlik katmanı ise o kapının anahtarını uzatan el. `profiles` kilitlenseydi kullanıcı "şifreni değiştir" yerine "okunamadı" ekranını görürdü — **K-09'un tarif ettiği hatanın tam olarak kendisi** — ve o ekrandan çıkış yolu olmazdı. `organizations` `.single()` ile okunduğu için sıfır satır sorguyu hataya düşürür ve kullanıcı "kurum bilgisi yüklenemedi" diye **yanlış bir mesajla** oturumdan atılırdı.

**Sınır tablo bazlı değil soru bazlıdır.** Aynı tablo hem kimlik hem iş verisi taşıyabiliyor: `organization_memberships`'te "bu benim üyeliğim mi" kimliktir, "kurumun üye listesi" iş verisidir. Bu yüzden `memberships_select_self_or_admin` **ikiye bölündü**; tek politikada iki farklı soruya cevap verildiği sürece kilidi yalnızca birine uygulamanın yolu yoktu.

(v1.2-10'da aynı ders bir `return` için öğrenilmişti: tek bir ifade iki soruya cevap veriyorsa, birini değiştirmek diğerini bozar. Burada ifade bir politikaydı.)

**Muafiyet listesi testle sabitlendi.** `password_lock_boundary.test.sql`, kilit koşulunu taşımayan politikaların **kümesini** iddia ediyor. Yeni bir politika kilitsiz yazılırsa test kırmızıya döner ve yazarına "bu gerçekten kimlik okuması mı" diye sorar. Liste güncellenebilir — ama bilinçli bir hareketle, unutkanlıkla değil.

**Alternatifler:**

- **Beş tabloya da eklemek (maddede yazan):** Reddedildi. Kilitli kullanıcı giriş yapamaz, kilitli olduğunu öğrenemez ve kilitten çıkamazdı.
- **Kilidi yalnızca istemcide bırakmak:** Zaten reddedilmişti; REST API doğrudan çağrılabiliyor.
- **`profiles_update_self`'i de kilitlemek:** Reddedildi. İlk giriş akışında kurtarma e-postasının eklenmesi bu politikadan geçiyor olabilir; kapatmak o akışı kırma riski taşıyor ve kazancı yok — kilitli kullanıcının kendi görünen adını değiştirmesi zararsız.

### Karar: İstemci veri katmanı React Query üzerine kurulur

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.3-01 yedi servisi birden getirecek ve 37 ekran aynı desenle yazılacak. Bugün ortada **iki çelişen desen** var ve hangisinin ev kuralı olduğu hiçbir yerde yazılı değil: `@tanstack/react-query` kurulu, `main.tsx`'te `QueryClientProvider` mount edilmiş — ama uygulamada **sıfır** `useQuery` çağrısı var. Tek gerçek sorgu ekranı olan `AuditLogPage` elle `useEffect + useState + Durum` union tipiyle çalışıyor.

Karar ölçütü olarak **"ileride hangisi daha az teknik borç açar"** seçildi (Arda Bülent, 2026-09-05).

**Karar:** React Query. `AuditLogPage` bu desene taşınır ve v1.3-00'da sözleşme yazılır: cache anahtarı biçimi, sayfalama, invalidation ve hata durumu.

**Gerekçe — iki borcun karşılaştırması, "hangisi daha temiz" değil.**

Elle yazılan desenin borcu **dağıtık** olur: 37 dosyada tekrarlanan bir kalıp, her biri kendi yükleme/hata durumunu kurar. Dağıtık borç ödenmesi en zor türdür — düzeltmek 37 dosyaya dokunmayı gerektirir ve o yüzden hiç düzeltilmez.

Belirleyici olan **v1.3-05**: Realtime abonelikleri bu turda dilim aldı. Realtime'ın karşılığı tazelemedir ve React Query'de bu tek satırdır (`invalidateQueries`), elle yazılan desende **her ekranın kendi aboneliğini ve kendi tazelemesini yazması** demektir. Yani elle desenin borcu v1.3-05'te ikiye katlanır.

React Query'nin borcu ise **merkezî ve görünür**: bir bağımlılık, bir sürüm, ve cache anahtarı disiplini. Biri bozulduğunda tek yerde bozulur.

**Taşınabilirlik sınırını bozmuyor** (`DECISION_LOG` — "Taşınabilirlik sınırı"): React Query servis katmanının **üstünde** durur, Supabase'i tanımaz. Sağlayıcı değişse `queryFn`'in içi değişir, deseni değişmez.

**Reddedilen:** "Karar v1.3-00'da ölçülerek verilsin" seçeneği. İki deseni bir ekranda deneyip karşılaştırmak bir hafta alırdı ve v1.3-05 zaten cevabı belirliyordu; ölçüm bilinen bir sonucu doğrulamak için harcanmış olurdu.

### Karar: Hafta yedi gündür — istemci tipi veritabanına uyar

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-07 `schedule_entries.day_of_week`'i **ISO 8601 (1–7)** olarak yazdı ve gerekçesini kaydetti: dershanede hafta sonu kursu gerçektir. İstemcideki `WeekDay` tipi ise beş gün (Pazartesi–Cuma). Ayrım bir **K-11 kaydı** olarak bırakılmış, kararı v1.3-01'e çapalanmıştı.

**Karar:** İstemci tipi yediye genişletilir. Uygulama yeri **v1.3-00**, ekranların tabloya bağlanmasından önce.

**Gerekçe:** Beşte kalmak ücretsiz değildi — "kaydedilmiş ama hiçbir ekranda görünmeyen ders satırı" riskini kapatmak için veritabanına ayrıca bir kısıt yazmayı gerektirirdi. Yani dar seçenek **hem gerçeğe aykırı hem de daha çok iş**. Görünmeyen kayıt, kullanıcının veri kaybı sandığı ama aslında yalnızca görüntülenmeyen kayıttır ve teşhisi zordur.

### Karar: Staging ortamı v1.5'e ertelenir

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Preview derlemeleri demo modunda çalışıyor, dolayısıyla Supabase'e hiç istek gitmiyor ve **auth ile RLS davranışının tek doğrulama yeri production.** Bu `PLATFORM_SETTINGS` §5'te kabul edilmiş bir açık olarak zaten kayıtlı ve tetikleyicisi _"panel gerçek kurum verisi yönetmeye başladığında"_ yazıyor. 2026-09-05 kapsam turu bunu yeniden gündeme getirdi: v1.3 yedi servisi canlı sorguya bağlayacak ve risk büyüyor.

**Karar:** Ayrı bir Supabase staging projesi **şimdi kurulmaz**; v1.5'te ele alınır. §5'teki kayıt ve tetikleyicisi geçerliliğini korur.

**Gerekçe ve kabul edilen bedel:** v1.3 boyunca her servis bağlantısı **canlı sistemde ilk kez sınanacak.** Bu bilinerek kabul edildi. Hafifleten iki şey var: v1.3-01 yazma değil **okuma** getiriyor (yazma akışları v1.4'te), ve production'da bugün yalnızca iki test kurumu var, gerçek kurum verisi yok.

**Yeniden değerlendirme:** §5'teki tetikleyici korunuyor. Ek olarak **v1.4-00 açılışında** yeniden bakılmalıdır — orada kimlik ve akademik kayıt bağlanacak, yani yazma akışları başlayacak ve "canlı sistemde ilk kez sınama" bedeli okumadan yazmaya geçecektir.

### Karar: Yetki RLS'te, bütünlük şemada durur

**Durum:** Alındı
**Tarih:** 2026-09-05
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.2-14, iki tabloda "bir kayıt iki ucuna birden aittir" kuralını uygulayacaktı (**K-17**). Doğal refleks bunu mevcut RLS politikalarına bir koşul daha ekleyerek yapmaktı — sistemdeki bütün kapsam mantığı orada yaşıyor.

**Karar:** Bu tür kurallar RLS politikasına değil **trigger'a** yazılır. Genel biçimiyle: **"kim yazabilir" RLS'in, "yazılan satır tutarlı mı" şemanın işidir.**

**Gerekçe — üç sebep, üçü de tek başına bağlayıcı:**

1. **`service_role` RLS'i atlar.** İş tablolarında `grant all ... to service_role` var ve Edge Function'lar bu rolle yazıyor. Politikaya yazılan bir bütünlük kuralı onlar için **hiç var olmazdı** — yani kuralın en çok güvenilmesi gereken yazma yolunda hiç bulunmazdı.
2. **Bu bir yetki sorusu değil.** "Yoklama kaydının öğrencisi oturumun sınıfında mı" sorusunun cevabı çağırana göre değişmez. Çağırandan bağımsız bir doğruluk koşulunu çağırana bağlı bir mekanizmaya yazmak, kavramları karıştırmaktır.
3. **Politikalar `OLD` ile `NEW`'i karşılaştıramaz.** Kuralın tam hâli "ekleme doğru olsun" değil "ebeveyn sonradan taşınıp kuralı bozmasın" — bu ancak trigger'da ifade edilebilir.

**Zaten var olan örnekle tutarlı:** bileşik yabancı anahtarlar tenant sınırını RLS'ten bağımsız olarak veri düzeyinde tutuyor. Bu karar aynı ayrımı bir adım ileri götürüyor.

**Bedeli, bilinerek kabul edildi:** hata artık politika reddi (`42501`) değil özel bir SQLSTATE (`ORB02`). Yani istemci iki farklı ret biçimini ayırt etmek zorunda. Karşılığında ret **sebebini** taşıyor: `detail` hangi öğrenci ve hangi sınıf olduğunu, `hint` ne yapılacağını yazıyor — politika reddinin veremediği bilgi.

**Reddedilen:** aynı koşulu hem politikaya hem trigger'a yazmak. İki yerde tutulan bir olgunun biri eskir (**K-06**) ve burada eskiyen taraf sessizce açık bırakırdı.

### Karar: Kendi verisine erişim arşivlenmez; devredilen erişim arşivlenir

**Durum:** Alındı
**Tarih:** 2026-09-06
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Kapsam turu bir tutarsızlık buldu: `current_user_guards_student` hem bağın hem veli kaydının `archived_at`'ine bakıyor, `current_user_owns_student_record` ise hiçbirine bakmıyor. İlk bakışta "biri unutulmuş" gibi duruyordu.

**Karar:** Asimetri **kasıtlıdır ve korunur.** İki fonksiyon farklı bir soruyu soruyor:

- **Veli erişimi devredilmiş bir erişimdir.** Velilik bağı sona erebilir — velayet değişikliği, ayrılık, kurumun bağı kaldırması. Sona erdiğinde erişimin de bitmesi gerekir; `archived_at` kontrolü v1.2-03'ün "veli yalnızca kendi bağını görür" kararının uygulanma yeridir.
- **Öğrencinin erişimi kendi kaydınadır.** Arşivlenme "kurumdan ayrıldı" demektir, "geçmiş yoklaması artık ona ait değil" demek değildir.

**Gerekçe — simetri burada bir erdem değil hata olurdu.** `owns_student_record`'a `archived_at` eklemek, ayrılan bir öğrenciyi kendi devamsızlık ve sınav geçmişinden keserdi. KVKK açısından da savunulamaz: kişinin **kendi verisine** erişim hakkı kurumdan ayrılmasıyla bitmez.

**Karar testle çivilendi ve çivinin tuttuğu ölçüldü.** `attendance.test.sql`'e "arşivlenmiş öğrenci kendi geçmişini okur" iddiası eklendi; sonra fonksiyona geçici olarak `archived_at is null` eklenip süit koşuldu ve **yalnızca o test kırmızıya döndü**. Yani ileride biri "tutarlılık" adına aynı düzeltmeyi yaparsa sessizce geçemez.

### Karar: Ders, sınıfa bağlanmaz — çünkü sınıfın ders listesi diye bir model yok

**Durum:** Alındı
**Tarih:** 2026-09-06
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Kapsam turu, `attendance_sessions.subject_id` ve `exams.subject_id`'nin o sınıfta okutulan bir derse ait olduğunun kontrol edilmediğini buldu. Bileşik yabancı anahtarlar dersin **aynı kuruma** ait olmasını garanti ediyor, "bu sınıfın dersi" olmasını değil.

**Karar:** Kısıtlanmaz. Kontrol noktası **v1.4-02** (sınıf yönetimi).

**Gerekçe — kısıtlamak var olmayan bir modeli icat etmek olurdu.** Şemada `class_subjects` diye bir tablo yok; sınıf ile ders arasındaki tek bağ `class_teachers (class_id, subject_id)`, yani _"bir öğretmen bu sınıfta bu dersi veriyor"_. Onu "sınıfın ders listesi" saymak iki şeyi birden yapardı:

1. **Karar verilmemiş bir modeli sessizce benimsemek.** Bir sınıfın ders listesi olup olmadığı hiçbir yerde konuşulmadı.
2. **Meşru bir sırayı kırmak.** Öğretmen atanmadan o sınıfa yoklama oturumu açmak veya sınav tanımlamak imkânsız hale gelirdi; dershanede deneme sınavı öğretmen atamasından önce planlanır.

**Orantı:** yanlış ders seçmenin bugünkü bedeli ekranda görünen bir veri giriş hatasıdır — yetki sızıntısı değil. Kısıtın bedeli ise gerçek bir akışı kapatmak olurdu.

Gerekçe `comment on column` ile şemaya da yazıldı: tutarsızlığı orada gören bir sonraki kişi, kararın kendisini de orada görür.

### Karar: Cache anahtarı kurumu taşır; sayfalama imleçlidir; sessiz kesme yoktur

**Durum:** Alındı
**Tarih:** 2026-09-07
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** _"İstemci veri katmanı React Query üzerine kurulur"_ kaydı (2026-09-05) sözleşmenin **v1.3-00'da** yazılacağını söylemişti: cache anahtarı biçimi, sayfalama, invalidation ve hata durumu. Bu kayıt o borcu ödüyor.

Ölçülen bugünkü durum (2026-09-07 otomasyon turu, `ROADMAP.md` §4.9): `new QueryClient()` **varsayılansız** kurulmuş, ve yayında olan iki liste — `audit/auditService.ts:165` ile `platform/platformService.ts:190` — `.limit()` ile **sessizce** kesiliyor. İmleç yok, toplam yok, arayüzde kesildiğine dair hiçbir işaret yok.

---

**Karar 1 — cache anahtarı sonucu değiştiren her girdiyi taşır; `organization_id` istisnasız.**

Anahtar biçimi `[alan, kaynak, kapsam]`. Kapsamın içinde **her zaman** aktif kurum bulunur.

Bu bir düzen tercihi değil, bir **izolasyon kuralıdır.** Kurum kimliği anahtarda yoksa, iki kuruma da erişimi olan bir platform operatörü kurum değiştirdiğinde React Query önceki kurumun satırlarını cache'ten servis eder. RLS bunu engelleyemez — çünkü sunucuya hiç gidilmez. **Tenant sınırı bu depoda iki bağımsız mekanizmayla tutuluyor (RLS ve bileşik yabancı anahtarlar); cache üçüncü bir sınırdır ve tek koruması bu kuraldır.**

Aynı sebeple oturum kapandığında cache **temizlenir**; bir sonraki kullanıcı öncekinin verisini görmemelidir. Paylaşılan dershane bilgisayarı senaryosu (#132) bunu zorunlu kılar.

---

**Karar 2 — zamana göre sıralı listeler imleçle, sınırlı listeler tek sorguyla.**

| Liste türü                           | Yöntem                                         | Örnek                                       |
| ------------------------------------ | ---------------------------------------------- | ------------------------------------------- |
| Zamana göre sıralı, sınırsız büyüyen | **İmleç** — `.lt(sıra_sütunu, imleç).limit(n)` | denetim kaydı, günlük akış                  |
| Doğal olarak sınırlı ve kapsanmış    | **Tek sorgu**, makul üst sınırla               | bir sınıfın öğrencileri, bir günün programı |

**Offset reddedildi ve sebebi somut:** denetim kaydı `created_at desc` sıralı ve **büyüyen** bir tablo. Offset ile ikinci sayfaya bakarken yeni bir olay eklenirse bir satır iki kez görünür ya da bir satır hiç görünmez. Denetim kaydı bir **uyum yüzeyidir**; orada atlanan satır kabul edilemez. Derin sayfalarda Postgres'in yavaşlaması ikincil bir sebep.

Offset'in tek gerçek üstünlüğü — "3. sayfaya git" ve toplam sayfa sayısı — bu iki liste için kimsenin ihtiyacı olmayan şeydir.

---

**Karar 3 — kesildiği söylenmeden hiçbir liste kesilmez.**

Bir listenin sonu, ya **gerçek sonudur** ya da devamının olduğu **kullanıcıya görünür**. Üçüncü bir seçenek yok.

Bu **K-03**'ün ("çözümlenemeyen veri uydurulmuş değerle gösterilmez") liste hâlidir: eksik bir liste, eksik olduğunu söylemediği sürece **tam bir liste olduğunu iddia eder.** Bugünkü denetim kaydı yöneticiye en yeni 50 olayı gösterip "hepsi bu" diyor; oysa bilmiyor.

**Gerekçe — neden kural sayfalama değil de görünürlük üzerine yazıldı.** Sayfalama bir uygulama detayıdır ve ekrandan ekrana değişebilir; değişmemesi gereken şey, kullanıcının gördüğüne güvenebilmesidir. Kuralı "her liste sayfalanacak" diye yazsaydık, sayfalamaya ihtiyacı olmayan ekranlarda gereksiz iş üretir ve asıl meseleyi — sessizliği — yakalamazdı.

**Karşılığı ölçülebilir bir release gate maddesidir** (`ROADMAP.md` §4 v1.3): sayfa boyundan fazla satır üretilir, ekranda ya devamı ya da kesildiği görünür.

---

**Karar 4 — `QueryClient` varsayılanları açıkça yazılır.**

Varsayılanı varsayılan bırakmak da bir karardır, ama **kaydedilmemiş** bir karardır: v1.3'te bağlanacak 33 ekranın hepsi onu miras alır ve kimse ne miras aldığını bilmez.

Yeniden deneme, izin hatalarında yapılmaz. RLS'in reddettiği bir sorgu üç kez daha reddedilir; tek kazancı kullanıcının hatayı üç kat geç görmesidir.

Hata **ekranın kendisine** ulaşır. Genel bir bildirim, hangi ekranın başarısız olduğunu gizler ve v1.3-02'nin yazacağı hata durumlarını anlamsız kılar.

Kesin değerler `v1.3-00`'ın uygulamasında yazılır ve `main.tsx`'te yorumuyla birlikte durur.

**Reddedilen:** varsayılanları React Query'nin kendi seçimine bırakmak. Bugünkü `refetchOnWindowFocus` varsayılanı `true`; paylaşılan bir dershane bilgisayarında sekme değiştikçe sorgu üretir ve ücretsiz katmanda bu bedeli ölçmeden kabul etmiş oluruz.

### Karar: Servis ve sorgu hook'ları alan klasöründe, bileşenler `components/` altında

**Durum:** Alındı
**Tarih:** 2026-09-07
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Depoda iki yerleşim bir arada duruyor ve hangisinin kural olduğu yazılı değil (2026-09-07 turu, `ROADMAP.md` §4.9):

| Klasör                    | İçeriği                                                          |
| ------------------------- | ---------------------------------------------------------------- |
| `platform/`               | bileşen + servis + test bir arada — 11 dosya                     |
| `audit/`, `organization/` | yalnız servis; bileşenleri `components/education/pages/` altında |

v1.3-01 otuz üç eğitim ekranını veriye bağlayacak ve sorgu hook'larının nerede yaşayacağı bugün **hiçbir yerde** yazılı değil.

**Karar:** Servisler ve sorgu hook'ları **alan klasöründe** (`audit/`, `organization/`, `education/` …); bileşenler `components/` altında. `platform/` **belirlenmiş bir istisnadır**.

**Gerekçe — istisna neden istisna kalıyor.** `platform/` bir alan değil, **ayrı bir yüzeydir**: kendi rotası (`/platform`), kendi kabuğu (`PlatformShell`) ve kurum kullanıcılarının hiç görmediği bir izleyici kitlesi var. Bir özellik klasörü olarak durması tesadüf değil, o yüzden bozulmuyor.

**Reddedilen: her şeyi özellik klasörüne taşımak.** Tek bir tutarlı kural üretirdi, ama bedeli 33 bileşenin taşınması — v1.3-01'in önüne konan, davranış değiştirmeyen büyük bir diff ve ESLint kuralının yolla eşleşen mantığının yeniden yazılması. **Tutarlılık için ödenen bu bedel, tutarsızlığın bugüne kadar yol açtığı bir soruna karşılık gelmiyor.** Kararın asıl işi taşımak değil, **yazmaktı**.

**Bağlayıcı sonuç — ESLint kuralı genişletilir.** Taşınabilirlik sınırı (`DECISION_LOG` — "Taşınabilirlik sınırı") bugün yalnız `components/` ve `pages/` için koşuyor. `hooks/` ve `contexts/` Supabase istemcisini serbestçe import edebiliyor — **ve v1.3'ün sorgu hook'ları tam oraya yazılacak.** Kural genişletilmezse taşınabilirlik sınırı, onu ilk kez zorladığımız gün sessizce delinir.

Sorgu hook'ları servisi çağırır, Supabase'i değil. Supabase'i tanıyan tek katman servis modülleridir ve bu kararla o katmanın nerede yaşadığı da yazılı hale gelir.

### Karar: Veli adı ve ders veren öğretmenin adı kurum içinde görülebilir bilgidir

**Durum:** Alındı
**Tarih:** 2026-09-07
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.3-01/A incelemesinde canlıda ölçüldü (#228). Geçici bir öğrenci, sınıf, veli ve bağ yazılıp dört rolün kimliğiyle sorgulandı, sonra silindi:

| Rol     | öğrenci | veli  | bağ   | sınıf | profil           |
| ------- | ------- | ----- | ----- | ----- | ---------------- |
| admin   | 1       | 1     | 1     | 1     | **4**            |
| teacher | 1       | **0** | **0** | 1     | 1 (yalnız kendi) |
| student | 1       | **0** | **0** | 1     | 1 (yalnız kendi) |
| parent  | 1       | 1     | 1     | 1     | 1 (yalnız kendi) |

`guardians` yalnız `_select_admin` ve `_select_self` politikalarına sahipti; `profiles` ise self, platform operatörü ve kurum admini. Yani öğretmen, öğrettiği çocuğun velisinin adını göremiyordu; öğrenci de kendi sınıfının öğretmeninin adını.

⚠️ **Düzeltme (2026-09-08).** Bu kayıt ilk yazıldığında _"bunun bilinçli olduğuna dair hiçbir kayıt yoktu"_ diyordu. **Yanlıştı ve kaydı aramak için yeterince derine bakılmamıştı.** Kayıt `DECISION_LOG`'da değil, **testte**:

```sql
-- supabase/tests/database/student_guardians.test.sql:275
'a teacher sees no guardian links — that is not their business'
```

Yani öğretmenin veliyi görmemesi bir boşluk değil, **gerekçesi yazılmış ve teste sabitlenmiş bir sınırdı.** Karar kaydı seviyesinde değildi — migration yorumunda da gerekçe yoktu — ama açık bir niyet beyanıydı.

**Bu kayıt, o sınırın bilerek geri alınmasıdır.** Arda Bülent önceki sınır kendisine gösterildikten sonra kararını sürdürdü (2026-09-08).

**Neden geri alınıyor:** _"bu onun işi değil"_ cümlesi bir dershanenin işleyişini yanlış tarif ediyor. Öğretmenin veliyle konuşması istisna değil, işin kendisi — devamsızlık, ödev, sınav sonucu. Adını bilmediği bir veliyle iletişim kuramaz.

**Ve açılan şey dar:** `guardians` tablosunda telefon ve e-posta **yok** (2026-09-04, "İş tabloları asgari kişisel veriyle açılır"). Öğretmenin öğrendiği tek şey **velinin adı**. Sınır kaldırılmıyor, daraltılmış haliyle yeniden çiziliyor: kurumdaki her veli değil, **kendi öğrencilerinin** velisi.

**Eski test iddiası silinmiyor, tersine çevriliyor ve sebebi yanına yazılıyor.** Silinen bir iddia, o iddianın hiç var olmadığı izlenimi bırakır.

**Karar:** İkisi de görülebilir. Veli adı, çocuğu okutan öğretmene açıktır; ders veren öğretmenin adı, o dersi gören öğrenciye ve velisine açıktır. Bunlar özel bilgi değil, kurumun günlük işleyişinin gerektirdiği bilgidir — bir öğretmenin veliyle konuşabilmesi ve bir öğrencinin öğretmeninin adını bilmesi olağandır.

**Kapsam dar tutulur, "görülebilir" ile "herkese açık" aynı şey değildir.** Öğretmen kurumdaki her velinin değil, **kendi öğrencilerinin** velisini görür. Öğrenci kurumdaki her üyenin değil, **gördüğü sınıfın** öğretmenini görür. Ölçüt yine öğretim ilişkisidir; rol değil (`DECISION_LOG` — "Öğretmenin yazma yetkisi rolünden değil atamasından gelir").

**Uygulama iki farklı araç istiyor ve sebebi sütunlar.**

- **Veli adı → RLS politikası.** `guardians` tablosu ad, kurum bağı, opsiyonel giriş hesabı ve arşiv damgasından ibaret. Hassas sütun yok; satır düzeyinde açmak yeterli. `student_guardians` bağ satırları da açılır, aksi halde bağ görünmediği için veli de görünmez.
- **Öğretmen adı → fonksiyon, politika DEĞİL.** `display_name` hassas değil, ama `profiles` onunla aynı satırda `recovery_email`, `phone`, `must_change_password` ve `password_expires_at` taşıyor. RLS **satır** düzeyinde çalışır; tabloyu ada erişim için açmak, kurtarma e-postasını ve telefonu da açar. Karşılığı `DECISION_LOG` — "Sütun maskeleme RLS'in işi değildir; sıralama bir fonksiyondan gelir": `exam_ranking` aynı sebeple fonksiyondur.

**Reddedilen: `profiles` için "üyeler birbirini okuyabilir" politikası.** En kısa yol buydu ve yanlış olurdu. Bir kurumda herkesin kurtarma e-postasını ve telefonunu meslektaşlarına açardı; üstelik bunu yaparken **hiçbir hata vermezdi** — açılan şey istenen şeyden fazla olduğunda kimse fark etmez.

**Reddedilen: kurum geneli ad görünürlüğü.** "Aynı kurumdaki herkes birbirinin adını görsün" de basit olurdu, ama `organization_memberships` velileri ve öğrencileri de kapsıyor: her öğrenci her velinin adını görürdü. Soru "öğretmenimin adı" idi, cevabı "kurumdaki herkes" değil.

**Bedeli — bilinerek yazılıyor:** iki yeni kapsam yolu, iki yeni test yükü ve `guardians` üzerinde bugüne kadar olmayan bir okuma yolu. Yanlış yazılırsa bir kurumun velileri başka bir öğretmene görünür. Bu yüzden pgTAP tarafında **olumsuz senaryo** zorunludur: öğretmediği öğrencinin velisini **göremediği** ayrıca sınanır.

### Karar: Devam yüzdesinde izinli ders hiç sayılmaz; geç kalma devamdır

**Durum:** Alındı
**Tarih:** 2026-09-08
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `Student.attendance` (arayüzde "Devam %") v1.3-01/A'da opsiyonel bırakıldı, çünkü kaynağı yoktu: `students` tablosunda böyle bir sütun yok, değer `attendance_records`'tan **türetilmeli**. C parçası bunu türetecek — ama hangi kuralla türeteceği **hiçbir yerde yazılı değildi.**

Veritabanı dört durum tutuyor: `present`, `late`, `absent`, `excused` (arayüzde Katıldı / Geç kaldı / Gelmedi / İzinli).

**Karar:**

```
Devam % = (Katıldı + Geç kaldı) / (Katıldı + Geç kaldı + Gelmedi)
```

**İzinli ne payda ne paydadadır** — o ders, o öğrenci için hiç olmamış gibi ele alınır.

**Gerekçe — izinli neden iki tarafta da yok.** İki uç da yanlış bir şey söylüyor. İzinliyi **devamsız** saymak, raporlu ya da kurumdan izinli bir çocuğu cezalandırır ve velisine düşük bir yüzde gösterir. İzinliyi **devam** saymak ise hiç derse gelmemiş bir öğrenciyi %100 devam gibi gösterebilir. Üçüncü seçenek — dersi hiç saymamak — ikisinin de yalanını söylemez: izin verilmiş bir yokluk, ölçülen şeyin dışındadır.

**Geç kalma neden devam sayılıyor.** Öğrenci derste. Dakiklik ayrı bir mesele ve arayüzde zaten ayrı bir sinyal olarak görünüyor; onu devam yüzdesine katmak iki farklı olguyu tek sayıya sıkıştırır ve ikisini birden okunamaz kılar.

**Payda sıfır olabilir ve bunun cevabı var.** Bütün kayıtları izinli olan bir öğrencide payda sıfırdır. O durumda yüzde **hesaplanmaz** — `undefined` kalır ve **K-22** gereği rozet hiç çizilmez. Sıfıra bölmenin sonucu `0` değildir; "bu öğrencinin devamı ölçülemedi" demektir ve ekran bunu bir sayı uydurarak söyleyemez.

**Kaydı olmayan öğrenci de aynı yere düşer.** Hiç yoklama kaydı olmayan bir öğrencinin devamı `%0` değildir; **bilinmiyordur**.

**Reddedilen: `Katıldı / tüm kayıtlar`.** Tek ve tartışmasız bir tanım olurdu, ama derste bulunan bir öğrenciyi devamsız sayarak öğretmenin gözlemiyle çelişirdi; ayrıca izinli öğrenciyi de devamsız gösterirdi.

**Reddedilen: izinliyi devam saymak.** Payda hiç sıfır olmazdı ve her öğrencinin bir yüzdesi olurdu — ama hiç derse gelmemiş bir öğrencinin %100 görünmesi, sayının anlamını yok eder.

**Bu bir sunum kuralı değil, iş kuralıdır.** Bu yüzden türetme servis katmanında yapılır ve ekran yalnız gösterir; iki ekran aynı öğrenci için farklı yüzde hesaplamamalıdır (**K-06**).

---

### Karar: Katılımcı sayısı sınavın sayısıdır, okuyanın gördüğü satırların değil

**Durum:** Alındı
**Tarih:** 2026-09-08
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.3-01/D sınav başlığını canlıya bağlarken "54 katılımcı" ibaresini `exams` sorgusuna gömülen `exam_results` dizisinin **uzunluğunu sayarak** üretiyordu. `exam_results` üzerindeki RLS satır bazlıdır: yönetici kurumun hepsini, öğretmen yalnız okuttuğu öğrencilerin satırını, öğrenci ve veli yalnız kendisininkini görür.

Canlıda ölçüldü (`begin; … rollback;`, kalıcı satır yazılmadı). Üç kişinin girdiği bir kurum geneli denemede:

```
gerçek katılımcı : 3
yönetici görür   : 3   ✅
öğretmen görür   : 2   ❌
öğrenci görür    : 1   ❌
```

Yani öğrenci ve veli için ekranda **her zaman "1 katılımcı"**, sınava girmemiş biri için **her zaman "0 katılımcı"** yazacaktı. Sabit, yetkili görünen ve yanlış bir sayı.

**Karar:** Bir sınava kaç kişinin girdiği **sınavın kendi olgusudur**, okuyanın yetkisinin değil. Sayı `exam_participant_count(uuid)` fonksiyonundan gelir; fonksiyon `security definer`'dır ve sayımı sınavın tamamı üzerinde yapar.

**Yetki koşulu uydurulmadı, `exam_ranking`'inkinin aynısıdır:** çağıran sınavda **en az bir öğrenciyi görebiliyorsa** sayı döner. Aynı olgunun iki yerde iki farklı kurala bağlanması, birinin sessizce eskimesi demekti (**K-06**).

**Yeni bir yetki açılmıyor ve bu ölçüldü.** `exam_ranking` bugün sınavdaki **her sonuç için bir satır** döndürüyor — isimler maskeli ama satır sayısı gerçek. Aynı ölçümde yönetici, öğretmen ve öğrenci üçü de o fonksiyondan **3 satır** aldı; sınavla ilgisi olmayan üye boş küme aldı. Yani katılımcı sayısı aynı çağırana zaten türetilebilirdi; yeni fonksiyon onu ucuza veriyor.

**Yetkisize `0` değil `null` döner.** `0`, "bu sınava kimse girmedi" demektir ve bu bir iddiadır (**K-22**). `null` bir şey söylemez; istemci de o ibareyi hiç çizmez. Sonucu henüz girilmemiş bir sınav da `null` döner: "kimse girmedi" ile "sana gösterecek bir şey yok" ayrımını yapmak, ilgisiz bir üyeye "bu sınavın sonuçları girilmiş" bilgisini sızdıracak yeni bir kanal açardı.

**Reddedilen: sayıyı `exam_ranking`'ten satır sayarak almak.** Doğru sayıyı verirdi, ama 500 kişilik bir denemede başlıktaki tek sayı için 500 satır taşınırdı — ve LİSTE ekranı SIRALAMA yoluna bağlanmış olurdu. Bu günlüğün kendi cümlesi: _"İki yol birbirinin yerine geçmez."_

**Reddedilen: sayıyı yalnız yöneticiye göstermek.** Yönetici için doğru olurdu, ama istemci "yönetici her satırı görür" varsayımını kendi içinde yeniden kurardı; o varsayım RLS'in işidir ve iki yerde tutulan her olgu gibi eskirdi (**K-06**).

**Reddedilen: sayıyı hiç göstermemek.** Yanlış olmazdı ama bilinen bir şeyi saklardı. Susmak, ancak cevap bilinmiyorken doğru cevaptır.

**Bu, C parçasındaki sessiz tavanla aynı ailedendir.** Orada devam yüzdesi eksik bir satır kümesinden hesaplanıyordu; burada katılımcı sayısı süzülmüş bir satır kümesinden sayılıyordu. İkisinde de ekran, sistemin bilmediği bir şeyi biliyormuş gibi gösteriyordu.

---

### Karar: Ödeme durumu iki değerlidir; planı olmayan "Güncel" değildir

**Durum:** Alındı
**Tarih:** 2026-09-09
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Şema durumu bilerek saklamıyor. `installments` tablosunun kendi yorumu şunu yazıyor: _"Ödendi, gecikti, yaklaşıyor gibi durumlar `paid_at` ve `due_date`'ten TÜRETİLİR, saklanmaz"_ — çünkü saklanan bir durum, tarih geçtiği gün sessizce yanlışa döner.

Türetileceği yazılıydı; **hangi kuralla türetileceği hiçbir yerde yazılı değildi** (#239). Arayüz de kendi içinde tutarsızdı: `Student.payment` iki değerli (`"Güncel" | "Takip gerekli"`), ödeme ekranının `PaymentRow.status`'ü üç değerli (`"Güncel" | "Hatırlatma gerekli" | "Gecikme riski"`). Demo verisi üçüncü bir şey söylüyordu: iki satır da vadesi geçmiş, biri "Hatırlatma gerekli" biri "Gecikme riski" — yani ayrım gecikmenin **süresi** gibi duruyor ama eşik hiçbir yerde yok.

**Karar:**

```
vadesi geçmiş ödenmemiş taksit var  →  "Takip gerekli"
yok                                 →  "Güncel"
görülebilir ödeme planı yok         →  hiçbir şey (rozet çizilmez)
```

**Üçüncü satır kuralın yarısıdır.** Ödeme planı olmayan öğrenci "Güncel" **değildir** — güncel olunacak bir şey yoktur. Aynı yere ödemeyi görmeye yetkisi olmayan çağıran da düşer: öğretmen ve öğrenci boş küme alır ve boş küme "Güncel"e çevrilmez. Yetkisi olmayana "Güncel" demek, ona ödeme hakkında bir şey söylemektir (**K-22**).

**İki ekran aynı kelimeyi kullanır.** `PaymentRow.status` union'ına `"Takip gerekli"` eklendi. İki ekranın aynı olguya iki farklı ad vermesi, aynı olgunun iki yerde tutulmasının en sinsi biçimidir (**K-06**).

**Reddedilen: üç durum, "yaklaşan / geçmiş" ayrımıyla.** `"Hatırlatma gerekli"` = önümüzdeki yedi gün içinde vadesi gelen, `"Gecikme riski"` = vadesi geçmiş. Okunaklıydı ve yedi günlük pencere `educationData.ts`'te zaten yazılı. Ama demo verisiyle çelişiyordu ve asıl mesele şu: bu bir **yeni kural yazmak** olurdu, mevcut bir kuralı uygulamak değil.

**Reddedilen: üç durum, gecikme eşiğiyle.** Demo'nun ima ettiği okuma (`N günden az` / `N günden çok`). Eşiği kimse yazmamış; uydurulan bir eşik, veliye gönderilen hatırlatmanın zamanlamasını belirlerdi.

**Demo değişmedi.** Üç durum demoda eskisi gibi görünüyor. Üretim onları çizmiyor çünkü kuralları yok — eksik değil, **kuralı yazılana kadar kapsam dışı**.

**Vade karşılaştırması istemcide yapılmaz.** "Bugün" kurum saatine (`Europe/Istanbul`) göre veritabanında hesaplanır. Tarayıcının saat dilimine bırakılsaydı aynı taksit iki veliye iki farklı gün gecikmiş görünürdü (**K-06**). Ayrıntı: v1.3-15 migration'ı.

---

### Karar: Denetim kaydının imleci saat değil sıra numarasıdır

**Durum:** Alındı
**Tarih:** 2026-09-09
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** 2026-09-07 kararı ("sessiz kesme yoktur") zamana göre sıralı, sınırsız büyüyen listeler için yöntemi yazmıştı: **imleç** — `.lt(sıra_sütunu, imleç).limit(n)`. Ama **hangi sütun** olduğunu yazmamıştı. Doğal okuma `created_at` derdi.

**Karar:** Sıra sütunu ve imleç ölçütü **`id`**'dir, `created_at` değil. `created_at` ekranda gösterilmeye devam eder; değişen yalnız sıralama ve imleç ölçütüdür.

**Gerekçe — `created_at` sessizce satır atlar ve bu ölçüldü.** `created_at` varsayılanı `now()` ve `now()` **işlem başlangıç zamanıdır**. Canlıda ölçüldü: tek bir işlem içinde, arada 150 ms uyku olmasına rağmen iki `now()` çağrısı **birebir aynı** değeri döndürdü; `clock_timestamp()` ise ilerledi.

```
now()          → 2026-09-09 15:13:45.958729+00
pg_sleep(0.15)
now()          → 2026-09-09 15:13:45.958729+00
```

Yani aynı işlemde yazılan her denetim olayı **aynı zaman damgasını** taşır. `.lt(created_at, imleç)` biçiminde bir imleç, sınır zaman damgasını paylaşan satırların hepsini birden atlar. Bu, offset'in reddedilme sebebiyle aynı hatadır — sadece daha sinsisi, çünkü offset'te satır atlanması eşzamanlı yazmaya bağlıyken burada **tek bir işlemin kendisi yetiyor**.

**`id` bu sorunların hiçbirini taşımıyor.** İki denetim tablosunda da `id bigint generated always as identity`: tekil ve artan. Keyset imleci üzerinde eşitlik, atlama ya da tekrar yok. PostgREST bunu doğrudan ifade ediyor (`.lt("id", imleç)`); `(created_at, id)` bileşik keyset'i ise `or(...and(...))` cambazlığı veya ayrı bir veritabanı fonksiyonu gerektirirdi — yani daha kırılgan bir çözüm, daha kötü bir sebep için.

**Kabul edilen bedel: duvar saatinden küçük bir sapma.** İki eşzamanlı işlem, `created_at` sırasının tersine `id` alabilir: A önce başlar, B önce yazar. Bu yalnız eşzamanlı işlemlerde olur ve orada "hangisi önce oldu" sorusunun zaten kesin bir cevabı yoktur. Buna karşılık kazanılan şey, listenin **hiçbir satırı atlamayacağının garantisi**.

**Reddedilen: `(created_at, id)` bileşik keyset.** Duvar saati sırasını da korurdu. Ama PostgREST'te ifadesi kırılgan, indeksi daha geniş, ve kazandırdığı şey — eşzamanlı işlemlerde kesin sıralama — bu iki ekran için kimsenin ihtiyacı olmayan bir kesinlik.

**Reddedilen: `created_at`'i `clock_timestamp()`'e çevirmek.** Çakışmayı gerçekten çözerdi ama iki yayında olan tabloda varsayılan değiştirmek demek; üstelik `id` zaten elde hazırken.

**İndeks:** `audit_events (organization_id, id desc)`. Canlıda doğrulandı — plan hem kurum süzmesini hem imleci tek indeks taramasında karşılıyor. `platform_audit_events` süzmediği için birincil anahtar indeksi yetiyor. Eski `created_at` indeksleri **bırakıldı**: tarih aralığıyla filtreleme hâlâ onların işi.

---

### Karar: Realtime tetikleyiciyle yayınlanır; kanalın adı kapsamdır

**Durum:** Alındı
**Tarih:** 2026-09-09
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.3-05 Realtime'ı getiriyor ve **v1.4'ün release gate'i buna dayanıyor**. Bu bir otonom davranış açıyor — her açık sekme kalıcı bir WebSocket tutacak — bu yüzden mekanizma seçilmeden önce açıklandı ve onaylandı (**K-20**).

Ölçülen başlangıç: `supabase_realtime` yayını var ama **içi boş**; istemcide hiç Realtime kodu yok; `realtime.messages` RLS açık ve **sıfır politikalı** (yani her özel kanal kapalı); on bir iş tablosunun hepsinde `REPLICA IDENTITY = default`.

**Karar:** Değişiklikler **veritabanı tetikleyicisinden Broadcast** ile yayınlanır. Konu adı `org:<organization_id>`; yetki `realtime.messages` üzerindeki tek bir politikayla, **kanal düzeyinde** çözülür. `postgres_changes` kullanılmaz.

**Gerekçe 1 — silme sızıntısı.** `postgres_changes` yolunda silme olayında eski satırdan yalnız birincil anahtar kalır (`REPLICA IDENTITY = default`), yani RLS'in süzeceği `organization_id` yoktur ve **başka kurumda silinen satırın kimliği her aboneye giderdi**. Bu depoda tenant sınırı iki bağımsız mekanizmayla tutuluyor; üçüncü bir yerden delinmesine izin verilmedi.

Tetikleyici yolu sorunu ortadan kaldırıyor: tetikleyicinin `OLD` kaydı `REPLICA IDENTITY`'den bağımsız olarak **tam satırdır**. Ölçüldü — DELETE tetiklendi ve doğru kuruma gitti.

**Gerekçe 2 — kanalın adı kapsamdır.** 2026-08-21 kararı zaten şunu yazmıştı: _"kanallar kurum ve gerekli sınıf kapsamıyla sınırlandırılacak"_. `postgres_changes`'te kapsam istemci tarafı bir süzgeçtir; burada **konu adının kendisidir** ve yetki her mesajda her abone için değil, abonelikte bir kez çözülür.

**Gerekçe 3 — yayın hiçbir veri taşımıyor.** Yük yalnızca tablo adı ve işlem türü. Yayın yükü satır düzeyinde RLS'ten geçmez; içine bir kimlik bile konsa kurum içindeki rol ayrımları (öğretmen ödeme görmez, öğrenci veli listesi görmez) yayında uygulanmazdı. Yayın bir **veri kanalı değil, bir dürtme**: istemci tazeler, veri her zamanki gibi RLS'ten geçerek gelir. Böylece Realtime kapsamı genişletmiyor, **yalnızca zamanlamayı** değiştiriyor.

**Reddedilen: `postgres_changes` + `REPLICA IDENTITY FULL`.** Silme sızıntısını kapatırdı ama her UPDATE'te tüm eski satırı WAL'a yazmak demekti, ve RLS her abone için her mesajda yeniden çalışırdı.

**Reddedilen: `postgres_changes`, silme kapsam dışı.** Sızıntıyı kapatırdı ama silinen kayıt ekranda durmaya devam ederdi — "kullanıcının gördüğüne güvenebilmesi" kuralıyla doğrudan çelişir.

**Ölçümler (canlı, `begin; … rollback;`):**

- Tek INSERT deyimi iki kuruma üç satır yazdı → **her kuruma tam bir mesaj** (deyim düzeyinde tetikleyici + geçiş tablosu).
- UPDATE ve DELETE birer mesaj üretti; DELETE yükünde yalnız tablo adı ve işlem türü vardı — veri yok.
- Kanal yetkisi: A üyesi A kanalında 1, **B üyesi A kanalında 0**, uydurulmuş konu adında **0**.
- `current_user_has_membership(null)` hata vermiyor, `false` dönüyor — bozuk konu adı kendiliğinden kapalı kapıya çarpıyor.

**Bir provizyon tuzağı bulundu ve yazıldı.** `realtime.messages` bölümlenmiş bir tablo ve ilk ölçümde **sıfır bölümü** vardı; `realtime.send` sessizce düşüyordu (kendi içinde `EXCEPTION WHEN OTHERS THEN RAISE WARNING` taşıyor). Sebep provizyondu: projede Realtime hiç kullanılmamıştı. Tek bir istemci aboneliği açıldı ve servis **beş günlük bölümü kendisi yarattı**. Bölüm yaşam döngüsü Supabase'in işi; `realtime` şemasında nesne oluşturma iznimiz yok (denendi, reddedildi).

---

### Karar: Akademik kayıt ile giriş hesabı ayrı bir adımda bağlanır

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `students.auth_user_id` ve `guardians.auth_user_id` sütunları v1.2'de açıldı ve **hiçbir zaman dolmadı**. v1.4-00 açılışında zemin canlıda ölçüldü:

|                                 | Ölçüm                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| Sütunlar                        | ✅ ikisi de var, `nullable`                                                        |
| Yabancı anahtar                 | `auth.users(id)` **`on delete set null`** — hesap silinince kayıt durur, bağ kopar |
| Tekillik                        | `unique … where auth_user_id is not null` — bir hesap en fazla bir kayda bağlanır  |
| `students` / `guardians` satırı | **0 / 0**                                                                          |
| `deneme3` kurumunda             | **1 öğrenci üyeliği ve 1 veli üyeliği var, ikisinin de akademik kaydı yok**        |

RLS zinciri geçici bir satırla ölçüldü (işlem içinde, geri alındı): `auth_user_id` boşken öğrenci **0** satır görüyor, bağlandığında **1** — doğru ad, `current_user_owns_student_record` → `true`; başka kurumun yöneticisi **0**.

Üç politika (`students_select_self`, `guardians_select_self`, `student_guardians_select_guardian`) ve üç fonksiyon (`current_user_owns_student_record`, `current_user_guards_student`, `current_user_attends_class`) **tamamen** bu sütuna dayanıyor. Yani öğrenci ve veli okuma yolunun tamamı, yazılmayan bir sütuna bağlı.

**Karar:** Bağlama, `create-member` sözleşmesi genişletilerek değil **ayrı bir adım** olarak yapılır.

**Gerekçe:** Asıl sebep geriye dönük düzeltme değil — düzeltilecek kayıt yok, ölçüldü. Sebep ileriye dönük: **her öğrenci giriş hesabı almayacak.** Dershanede kaydı olup girişi olmayan öğrenci normal durumdur. Bağlama doğası gereği **isteğe bağlı ve ayrı** bir adımdır. Ayrıca `create-member` v1.2-17'de idempotency kazandı; sözleşmesi genişlerse idempotency anahtarı da değişir ve canlıda çalışan bir akış bozulur.

⚠️ **Düzeltme (aynı gün):** Bu karar sorulurken seçeneğin gerekçesinde _"bugün elimizde hesabı olmayan öğrenci kayıtları var"_ yazılmıştı. **Yanlıştı ve ölçülmeden yazılmıştı (K-11).** Doğrusu tam tersi: kaydı olmayan hesap var, hesabı olmayan kayıt yok. Karar aynı kalıyor, gerekçesi düzeltildi.

**Bunun getirdiği yükümlülük:** "bağlanmamış" bir ara durum var ve **ekranda görünmek zorunda** (**K-22**). Öğrenci üyeliği olup akademik kaydı olmayan kişi yöneticiye görünmelidir; aksi hâlde o kişi sisteme girer, boş ekran görür ve sebebini kimse bilmez.

**Bir sınır — yazılı olsun:** tekillik indeksi `auth_user_id` üzerinde **kurum ayrımı olmadan** tekildir. Bir kişi **aynı hesapla** iki kurumda birden öğrenci olamaz. Bu, çoklu hesap kararıyla (2026-08-25) tutarlıdır — o karar zaten kurum başına ayrı hesap diyor ve **v1.4-14** geçiş düğmesi bunun üzerine kuruludur.

**Alternatifler:**

- **`create-member` sözleşmesini genişletmek:** Reddedildi. Ara durumu kaldırırdı ama canlı ve idempotent bir akışın sözleşmesini değiştirirdi, ve hesapsız öğrenci kaydı için **yine** ayrı bir yol gerekirdi.

---

### Karar: Kaynağı olmayan alan tek turda değil, sahibi olan dilimde karara bağlanır

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** **#237** ve **#239** kaynağı ya da kuralı olmayan alanları topluyor: ödev tamamlama (`7/9` — teslim tablosu yok), akademik sinyal, deneme ortalaması eşiği ve diğerleri. v1.3'te hepsi **çizilmiyor** (K-22). v1.4 CRUD getiriyor, yani bir kısmı doldurulabilir hâle gelecek.

**Karar:** Alanlar tek bir kapsam turunda değil, **sahibi olan CRUD diliminde** karara bağlanır: öğrenci alanları **v1.4-01**, sınav alanları **v1.4-04**, ödev **v1.4-05**, ödeme **v1.4-06**.

**Gerekçe:** Kararı veren kişi o anda alanın **gerçek kaynağına bakıyor** olur; kaynağı henüz yazılmamış bir alan için bugün kural yazmak tahmine dayanır (**K-11**). Ayrıca hiçbir dilim başkasının alanı için beklemez.

**Bedeli — açıkça:** #237 ve #239 v1.4 boyunca **açık kalır**. Bu bir borç değil, bilinçli bir dağıtım; kapanışları v1.4'ün son CRUD dilimindedir.

**Alternatifler:**

- **Şimdi tek turda hepsini karara bağlamak:** Reddedildi. CRUD dilimleri net bir sözleşmeyle başlardı, ama kaynağı yazılmamış alanlar için uydurma kural üretme riski taşırdı.

---

### Karar: Preview'da doğrulanamayan yüzeyler açık kalır; tetikleyici v1.4 kapanışıdır

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `PLATFORM_SETTINGS.md` §5'teki _"Auth, RLS ve platform paneli preview'da doğrulanamıyor"_ açığının yeniden değerlendirme noktası **v1.4-00 açılışı** olarak yazılmıştı. O nokta geldi.

**Karar:** Açık **kapatılmıyor ve doldurulmuyor**. Tetikleyici **v1.4 kapanışı** olarak yeniden kuruluyor.

**Gerekçe:** v1.3 boyunca bu açığın maliyeti ölçüldü: **sıfır**. Doğrulama üç yoldan yapılıyor ve üçü de preview'a ihtiyaç duymuyor — canlı probe (`begin; … rollback;`), pgTAP (zorunlu `Tenant RLS` kontrolü) ve tarayıcıda gerçek oturum. v1.3'ün bütün ciddi bulguları bu üç yolla çıktı.

**Neden kapatılmıyor:** v1.4 **yazma** yolları getiriyor. Bugüne kadarki doğrulama ağırlıklı olarak okuma üzerineydi; yazma yolunda geri alınamaz bir hatanın maliyeti farklıdır. Bugün "gerek yok" demek, o dünyada da geçerli olduğu anlamına gelmez.

**Alternatifler:**

- **Supabase preview branch'lerini açmak:** Reddedildi (şimdilik). Ücretli, her PR'ı yavaşlatır, ve preview veritabanının canlıdan sapması **yeni bir yanlışlık kaynağı** olurdu (**K-11**).
- **Açığı kapatmak:** Reddedildi. Karşılığı olmayan bir borç taşımamak doğru, ama v1.4'ün yazma yolları görülmeden verilecek bir "gerek yok" kararı erken olurdu.

---

### Karar: Realtime yayını Supabase'e özgüdür ve bilerek kabul edildi

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** _"Sistem taşınabilir kurulur"_ kararının (2026-09-04) birinci maddesi şunu emrediyor: yeni bir sağlayıcı özelliği eklenirken **"bu, düz Postgres veya standart bir arayüzle yapılabilir mi?"** diye sorulur.

**v1.3-17'de bu soru sorulmadı.** Realtime Broadcast (`realtime.send`, `realtime.messages`, `realtime.topic()`) uygulandı ve bunlar düz Postgres değil, Supabase'e özgüdür. Eksik 2026-09-10 taramasında bulundu: kural yazılıydı, uygulanmadı.

**Karar:** Soru **geriye dönük** soruldu, cevabı kabul edildi: Realtime Broadcast bağımlılığı **bilinçli olarak** taşınıyor.

**Gerekçe:** Düz Postgres karşılığı `LISTEN/NOTIFY`'dır ve **kalıcı bir sunucu bağlantısı** gerektirir. Tarayıcı bunu tutamaz; arada dinleyip WebSocket'e aktaracak bir sunucu ister. Bizim böyle bir sunucumuz yok — yani seçenek yoktu, tercih değil zorunluluktu.

**Taşınabilirlik maliyeti küçük ve ölçüldü:** istemci tarafında tek bir kanal (`useOrganizationChannel`) ve o da doğrudan `supabase-js` import etmiyor, **dikişten** (`lib/supabaseClient.ts`) geçiyor. Veritabanı tarafında bir tetikleyici fonksiyon ve bir RLS politikası. Taşınma günü değiştirilecek yer sayılıdır.

**Ölçülen taşınabilirlik durumu (2026-09-10, v1.3'ün 65 dosyasından sonra):**

| Ölçü                                               | 2026-09-04  | 2026-09-10                                               |
| -------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `supabase-js`'e dokunan **gerçek** istemci dosyası | 2 (+dikiş)  | **2 (+dikiş)** ✅                                        |
| Supabase Auth admin API yüzeyi                     | 3 çağrı     | **3 çağrı** ✅                                           |
| Supabase Storage kullanımı                         | yok         | **yok** ✅                                               |
| SQL (migration + pgTAP)                            | 4.735 satır | 14.374 satır — düz Postgres, taşınabilirliğe zarar değil |

**Kural bundan sonra:** bu soru **dilim açılışında** sorulur ve cevabı briefing'e yazılır. Sorulmadığında geriye dönük sorulur; sorulmamış olması cevabın verilmediği anlamına gelmez ama **kaydın eksik olduğu** anlamına gelir.

---

### Karar: Bağlama bir RPC'dir; Edge Function sınırı kimlik **yaratan** işlemleri tutar

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-00 (#261) akademik kaydı giriş hesabına bağlıyor. Bağlanacak sütun (`students.auth_user_id`, `guardians.auth_user_id`) `authenticated` rolünün yazma yetkisinde **yok** — ve bu v1.2-01'de bilerek böyle bırakılmış, gerekçesiyle:

> "Sınır şurada duruyor: kimlik işlemleri Edge Function'da kalır. Bu yüzden `auth_user_id` hiçbir yazma yetkisinde YOK. Bir öğrenciye giriş hesabı bağlamak, adını düzeltmekle aynı sınıfta bir işlem değil; yönetici bunu doğrudan UPDATE ile yapamaz."

**Karar:** Cümlenin **birinci yarısı korunuyor, ikinci yarısı daraltılıyor.** Yönetici bu sütunu hâlâ doğrudan yazamıyor — yetki tablosu değişmedi. Yazma yolu `SECURITY DEFINER` bir RPC ailesi: `link_student_account`, `unlink_student_account`, `link_guardian_account`, `unlink_guardian_account`. Sınırın yeni ifadesi: **kimlik yaratan işlemler Edge Function'da kalır.**

**Gerekçe — ölçüldü:** Bağlama `service_role` istemiyor. Kimlik yaratmıyor, `auth` şemasına yazmıyor, Auth admin API'sine çıkmıyor; `organization_memberships`'i okuyup `public` şemasındaki bir sütunu yazıyor. `create-member`'dan farkı tam olarak bu. Buna karşılık Edge Function ayrı deploy edilen bir parçadır ve bu bizi #113/#114'te bir kez ısırdı: arayüz deploy edilmemiş bir fonksiyona bağlanmış, form sessizce çalışmamıştı. Bir RPC migration ile birlikte iner ve pgTAP ile ölçülür — bu dilimde 37 iddia.

**Bağı çözme aynı ailede ve aynı PR'da.** Sebebi tekillik indeksinin **küresel** olması: yanlış bağlanan bir hesap, çözülmediği sürece başka hiçbir kayda bağlanamaz. Çözme olmasaydı ilk yanlış bağlama elle SQL gerektiren kalıcı bir hata olurdu. Arşivlenmiş kayıt **bağlanamaz ama çözülebilir**; arşivde bağlı kalan satır o hesabı kilitler.

**Alternatifler:**

- **Edge Function (`link-account`):** Reddedildi. `config.toml` satırı, CORS, hız sınırı/idempotency guard'ı ve dağıtım kapısı testi gerekirdi; karşılığında `service_role` gerektirmeyen bir işe ağ atlaması eklemiş olurduk.
- **Sütun yetkisini açmak:** Reddedildi ve en kötüsü buydu. Bugün bağlanan hesabın aynı kurumun üyesi ve doğru rolde olduğunu doğrulayan **hiçbir şey yok**; düz bir UPDATE yetkisi, yöneticiye başka kurumun kullanıcısını kendi öğrencisine bağlama imkânı verirdi.

---

### Karar: Bağlanacak üyeliğin rolü katıdır; öğretmen-veli durumu bilinen bedeldir

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-00'ın bağlama fonksiyonu, hedef üyeliğin rolünü sormak zorunda. Katı ile gevşek arasındaki fark ölçüldü.

**Karar:** Öğrenci kaydı yalnız `student` rollü, veli kaydı yalnız `parent` rollü bir üyeliğe bağlanır. Uymayan çağrı `ORB03` ile reddedilir.

**Gerekçe:** En dar yüzey. Rol bir **kimlik** sorusu ve bağlama anında sorulmalı — v1.2-15'in kurduğu ayrımın aynısı. Durum (`status`) bilinçli olarak sorulmuyor: o bir **canlı yetki** sorusu ve RLS onu zaten her istekte soruyor; karıştırılsaydı henüz aktifleştirilmemiş bir öğrencinin kaydı bağlanamazdı.

**Bilinen bedeli — ölçüldü ve kabul edildi:** Kendi çocuğu da o kurumda okuyan bir **öğretmen**, kurumda zaten `teacher` üyeliği taşıdığı için ikinci bir `parent` üyeliği açamaz (`organization_memberships`'in `(organization_id, user_id)` tekillik indeksi). Dolayısıyla bir veli kaydına **hiç bağlanamaz** ve kendi çocuğunun panelini göremez. Aynısı yönetici-veli için de geçerli.

**Şartı ve sahibi var (K-12):** Gevşetme kararı **v1.4-10**'da (veli–öğrenci bağının kurulması) yeniden sorulur; gerçek bir kurumda bu durumun çıkıp çıkmadığı orada görülür. Gevşetmenin teknik yolu açık: `guardians_select_self` politikası role değil `auth_user_id`'ye bakıyor, yani gevşetme yalnız bu fonksiyonun rol kontrolünü değiştirir.

---

### Karar: Çağrı defteri özeti kimlik belirteci taşımaz

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `internal_function_calls`, tekrarlanan isteği ikinci kez yapmamak için tutulan çağrı defteri (v1.2-17). Kavramsal olarak tenant kaydı değil — platform operatörünün çağrısının kurumu yoktur — ve bu yüzden `organization_id` taşımıyor. Sonucu ölçülmüştü: `internal_delete_organization` o tabloyu **görmüyor**, dolayısıyla silinen bir kurumun üyelerine ait satırlar geride kalıyor ve özetlerinde **giriş numarası** taşıyorlardı.

**Karar:** Satırı temizlemeye çalışmak yerine **taşınacak bir şey bırakmamak.** Giriş numarası üç Edge Function'ın özetinden çıkarıldı (`create-member`, `reset-member-password`, `reset-admin-password`); geriye yalnız `member_created` / `password_reset` bayrakları kaldı.

**Gerekçe:** Kayıp yok — giriş numarası = kurum kodu + `person_code` ve ikisi de yöneticiye zaten açık. Kalıcı kayıt `audit_events` ve `platform_audit_events`'te duruyor; ikisi de kurum kapsamlı, ikisi de kurumla birlikte gidiyor.

**Ölçülen tek bedel:** tekrarlanan istekte istemcinin gösterdiği "(giriş no …)" parantezi artık boş kalıyor. `memberService` bunu zaten koşullu yazıyor, mesaj bozulmuyor. O koşulun kendisi artık ölü — kaldırılması **v1.4-07**'ye (üye satır işlemleri) bırakıldı, çünkü o dilim zaten aynı mesajları elden geçiriyor.

**Doğrulandı (yerel yığın, gerçek zincir):** `create-member` çağrısından sonra defterdeki satır `{"member_created": true}`. Zincir testi de yeşil — tekrarlanan istek hâlâ `replay` dönüyor.

**Alternatifler:**

- **`internal_delete_organization`'a hedefli temizlik adımı:** Reddedildi. Kurum taşımayan bir tabloyu silme fonksiyonuna tanıtmak, tablonun kavramını bozardı.

> **Sonradan düzeltme (2026-10-25):** kalan kalıntı (bir daha çağırmayan kullanıcının 7 günden eski satırları) gece işiyle temizleniyor: `internal_purge_expired_records` defterin kendi süresini (7 gün) herkese uyguluyor ve sayıyı `function_calls` olarak makbuza yazıyor. Silme fonksiyonuna dokunulmadı; red gerekçesi geçerli. Bkz. "Ayrılan kurum önce kapatılır, 30 gün sonra boşaltılır".

- **Olduğu gibi bırakmak:** Reddedildi. Tablo bugün boş, yani göç maliyeti sıfır; ilk gerçek kurum verisi girdikten sonra aynı karar bir veri temizliği işine dönerdi.

---

### Karar: Öğrenci numarası kurumun defterinden gelir; sunucu üretmez

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-01 (#264) açılışında ölçüldü: arayüzün `Student` tipinde `code` alanı **vardı**, arama kutusu _"Öğrenci adı, kodu veya sınıf ara…"_ diyordu, `studentService` ise alanı `code: v1.4-01'de gelecek` yorumuyla boş bırakıyordu. Yani arama bugüne kadar **hep boş olan** bir alanda arıyordu. `students` tablosunda böyle bir sütun yoktu.

**Karar:** `students.student_number` — **elle girilir**, **isteğe bağlıdır**, ve **kurum içinde tekildir** (dolu olduğunda; kısmi tekillik indeksi). Arşivlenen kayıt numarasını serbest bırakmaz.

**Gerekçe:** Dershanenin kendi defterinde zaten bir numara var; sunucunun ürettiği ikinci bir numara kağıtla ekranı ayrıştırır ve sahada karışıklık üretir. İsteğe bağlı, çünkü numarasız çalışan kurum da var — zorunlu kılmak numarası olmayan kurumu uydurmaya zorlardı.

**Tekilliğin kurum içinde olması bilinçli** ve `auth_user_id`'nin küresel tekilliğinden ayrılıyor: giriş hesabı bütün sistemde bir kişiyi işaret eder, öğrenci numarası ise kurumun kendi defterindeki sıradır. İki dershanenin ikisinde de "101" numaralı öğrenci olması normaldir.

**Arşiv numarayı serbest bırakmıyor:** bıraksaydı ayrılan bir öğrencinin numarası yenisine verilir ve geçmiş kayıtlar iki kişiye birden işaret ederdi.

**Alternatifler:**

- **Sunucu üretsin (`person_code` gibi):** Reddedildi. Çakışma imkânsız olurdu ama kurumun defteriyle bağı olmayan ikinci bir numara doğardı.
- **Numarayı tamamen kaldırmak:** Reddedildi. En az veriyi işleme ilkesine uygundu, ama MVP kapsamı "Öğrenci No" diyor ve giriş numarası yalnız hesabı olanlarda var — öğrencilerin çoğunun hesabı hiç olmayacak.

---

### Karar: CRUD'un denetim izi tetikleyiciyle düşer

**Durum:** Alındı
**Tarih:** 2026-09-10
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** _"v1.4'ün her CRUD dilimi denetim kaydı yazar"_ yazılıydı ama **nasıl** yazacağı yazılı değildi. v1.4-01 açılışında ölçüldü: `audit_events` `authenticated` rolü için **salt okunur**. Yani istemcinin denetim kaydı yazması teknik olarak mümkün değil.

**Karar:** İz **tetikleyiciyle** düşer (`audit_student_change`). v1.4-14'e kalan: Zod doğrulaması ve **özel metadata** isteyen mutasyonlar.

**Gerekçe:** Yalnız "mümkün olan tek yol" değil, **doğru yol**. Her mutasyon yolunun kaydı ayrı ayrı yazması gerekseydi, yazılmayan ilk yol sessizce izsiz kalırdı — ve eksik bir denetim satırı hata vermez, kimse fark etmez. K-19'un iki kez ölçtüğü ders: hatırlatma kapı değildir.

**İki tasarım kısıtı kayda geçti:**

- Tetikleyici `auth_user_id` değişimini **bilerek atlıyor**: onu v1.4-00'ın bağlama fonksiyonları kendi kayıtlarıyla yazıyor. Atlamasaydı tek bir işlem için defterde iki satır görünürdü. Ayrı bir pgTAP iddiasıyla ölçüldü.
- Güncelleme kaydı değişen **alan adlarını** yazar, eski değerleri **yazmaz**. Denetim defteri bir yedek değil; eski değeri saklamak, silinmiş sanılan veriyi ikinci bir yerde tutmak olurdu.

**Yan karar — `useMutation`'a geçilmedi.** v1.3-02a mutation katmanını bilinçli olarak kapsam dışı bırakmıştı ve bu dilim o kararı **açmadı**: yazma yolu, `MemberCreateDialog`'un zaten kullandığı desen (doğrudan servis çağrısı + `submitting` state'i + `invalidateQueries`). Katman kararı hâlâ ayrı ve verilmedi.

---

### Karar: Kontenjan sınıfın, derslik programın özelliğidir

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `PROJECT_STATE`'in MVP kapsamı _"Sınıf adı, program türü, mentor öğretmen, **öğrenci kapasitesi ve derslik** organizasyonu"_ diyordu. v1.4-02 açılışında ölçüldü: `classes` tablosunda ikisi de **yok**, ve arayüz ikisini de vaat etmiyor. Yani söz yalnızca belgede duruyordu.

**Karar:** **Kontenjan geldi** (`classes.capacity`, isteğe bağlı, 1–1000). **Derslik gelmedi** ve `classes`'a hiç gelmeyecek; karşılığı **v1.4-11**'de (ders programı ekranı). MVP kapsam cümlesi buna göre düzeltildi.

**Gerekçe:** Kontenjan sınıfın kendi özelliğidir ve bir değeri vardır. Derslik ise **ders programına** aittir: aynı sınıf pazartesi bir derslikte, çarşamba başkasında olabilir. `classes` satırına tek bir derslik yazmak, ders programı geldiğinde ya onunla çelişecek ya da taşınacak bir alan üretirdi — ve iki yerde tutulan bilginin biri her zaman eskir.

**Sıfır kontenjan reddediliyor:** "sıfır kontenjanlı sınıf", arşivlenmiş sınıf demenin dolambaçlı yoludur ve bu sistemde arşivlemenin kendi alanı var. Üst sınır 1000, çünkü dört haneli bir kontenjan bir dershane sınıfının kapasitesi değil, veri girişi hatasıdır.

**Kontenjan bir kısıt değil, bilgi.** Dolu sınıfa kayıt veritabanı tarafından **reddedilmiyor**; ekran doluluğu söylüyor ama kaydı engellemiyor. Engelleseydi arayüz, sunucuda karşılığı olmayan bir kuralı varmış gibi gösterirdi (**K-03**). Kontenjanın gerçek bir kısıt hâline gelip gelmeyeceği pilot verisiyle yeniden sorulur.

---

### Karar: Denetim defterini tek bir fonksiyon yazar

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-01, `students` için tabloya özgü `audit_student_change()` yazmıştı. Gerekçesi değişmedi — `audit_events` `authenticated` için salt okunur, dolayısıyla iz tetikleyiciyle düşmek zorunda. Ama v1.4 boyunca en az altı tablo daha aynı şeyi isteyecek: yoklama, sınav, ödev, ödeme, program, akış.

**Karar:** Tek bir `public.audit_row_change()`. Sözleşme tetikleyici argümanında: `tg_argv[0]` varlık adı, kalanı **izlenen sütunlar**. v1.4-01'in fonksiyonu buna katlandı ve düşürüldü.

**Gerekçe:** Üç tablodayken genelleştirmek, sekiz tablodayken genelleştirmekten ucuz. Daha önemlisi: sekiz neredeyse aynı fonksiyon, aralarındaki farkın **kasıtlı mı yoksa kopyalama hatası mı** olduğunu okuyana bırakırdı — ve bu projede tekrar eden bilginin biri her zaman eskiyor.

**İzlenen sütun listesi bir kapsam beyanıdır.** Listede olmayan bir sütunun değişmesi iz bırakmaz, ve bu bir eksiklik değil sözleşmenin kendisi: `students.auth_user_id` tam olarak bu yüzden listede yok — onu v1.4-00'ın bağlama fonksiyonları kendi kayıtlarıyla yazıyor, iki kez yazılsaydı tek işlem için defterde iki satır görünürdü.

**Genelleştirmenin güvenli olduğu ölçüldü:** v1.4-01'in öğrenci iddiaları **değiştirilmeden** geçti, çünkü fonksiyonun adını değil davranışını sınıyorlardı. Tek istisna fonksiyonun kendisinin `authenticated`'a kapalı olduğunu sınayan iddiaydı; o da yazıcıyla birlikte yeni dosyaya taşındı (**K-06** — aynı olgu iki dosyada tutulmaz).

---

### Karar: Yoklama tek nefeste kaydedilir

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Yoklama kaydetmek bir upsert: `attendance_records` üzerinde `unique (session_id, student_id)` var, `archived_at` yok, DELETE ne yetki ne politika olarak var. Öğrenci başına oturumda tek satır; ikinci kayıt güncellemedir.

**Ölçüldü — istemcinin düz upsert'i çalışmıyor.** v1.2-04, `authenticated`'a bu tabloda yalnız **`status`** sütununda UPDATE yetkisi verdi; bilinçliydi, çünkü bir kaydı başka bir öğrenciye taşımak yoklamayı tahrif etmektir. PostgREST'in ürettiği upsert ise yükün **her** sütununu `SET` eder. Yerel yığında üç deneme:

| Deneme                           | Sonuç                         |
| -------------------------------- | ----------------------------- |
| Düz insert                       | geçti                         |
| Tam upsert (her sütunu SET eder) | **`42501 permission denied`** |
| Yalnız `status` SET eden upsert  | geçti                         |

**Karar:** Kaydetmenin tek yolu `record_attendance(target_session_id, entries jsonb)` RPC'si.

**Gerekçe:** Bir sınıfın yoklaması **tek bir işlemdir.** Reddedilen alternatif — istemcinin "önce oku, eksikleri ekle, değişenleri güncelle" yapması — mevcut yetkilerle çalışırdı ama otuz öğrenci için otuza yakın ayrı istek demekti ve ortada kesilirse yarısı kaydedilmiş bir yoklama bırakırdı. **Yarım yoklama, hiç alınmamış yoklamadan kötüdür: alınmış görünür.**

**RPC şemanın kurallarını tekrarlamıyor** (**K-06**): öğrencinin sınıfa kayıtlı olmasını tetikleyici (`ORB02`), durumun geçerliliğini enum, kiracı bütünlüğünü bileşik yabancı anahtarlar zaten sınıyor. Aynı kuralı iki yerde tutmak, birinin sessizce eskimesi demek.

**Yan kayıt:** `attendance_sessions.id` `authenticated` için salt okunur; oturum açarken istemci kimlik **göndermez**, veritabanı üretir. Bu da ölçüldü (yük `id` taşıdığında istek `permission denied` ile dönüyor).

---

### Karar: Denetim kapsamı hacme göre kesilir — yoklamada ilk giriş iz bırakmaz

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4'ün kuralı "her CRUD dilimi iz bırakır" idi ve v1.4-01'den beri tetikleyiciyle uygulanıyor. Yoklama, bu kuralın **ilk kez pahalı** olduğu yer: §4.12 ölçtü, `attendance_records` ölçekte yılda ~90.000.000 satır (öğrenci × ders oturumu). Her kayda bir denetim satırı, defteri tek başına sistemin en büyük tablosu yapardı.

**Karar:** `attendance_sessions` tam denetlenir. `attendance_records` **yalnız UPDATE**'te iz bırakır; ilk giriş (toplu insert) bırakmaz. Fonksiyon değişmedi, yalnız INSERT tetikleyicisi takılmadı.

**Gerekçe — kesme yeri rastgele değil.** İlk yoklama girişi **beklenen ve toplu** olaydır: öğretmen o gün sınıfa girmiş ve listeyi doldurmuştur. Denetime değer olan, sonradan tek bir öğrencinin durumunun değiştirilmesidir — "yok" iken "izinli" olması. **Velinin itiraz edeceği işlem tam olarak odur ve o iz bırakıyor.**

**Bedeli açıkça yazıldı:** ilk girişte kimin ne yazdığı `attendance_records` üzerinden değil, oturumun `recorded_by_membership_id` alanından okunur. O alan tetikleyiciyle dolduğu için güvenilir; ama oturumu açan ile dolduran farklı kişilerse alan **açanı** söyler.

**"İz yok" iddiası da test edildi:** bir kararın sonucu "bir şey yazılmıyor" ise, o da en az "yazılıyor" kadar sınanmalı — yoksa bir gün sessizce yazılmaya başlar ve kimse fark etmez.

---

### Karar: Puanın tavanı vardır, tabanı yoktur

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `exams.max_score` sütunu v1.2-05'ten beri duruyor ama onu **zorlayan hiçbir şey yoktu** — `exam_results` üzerinde puanla ilgili sıfır kısıt, sıfır tetikleyici. Yerel yığında denendi ve kabul edildi: 100 puanlık bir sınavda `update exam_results set score = 500` **geçti**.

**Karar:** `enforce_exam_score_within_max()` tetikleyicisi INSERT ve UPDATE'te puanı sınavın `max_score` değerine karşı sınar; aşarsa **`ORB05`** ile reddeder. `max_score` boşken üst sınır **uygulanmaz**.

**Taban bilinçli olarak yok — ve bunu bir test öğretti.** İlk yazımda negatif puanı da reddetmiştim. v1.2-05'in pgTAP iddiası kırmızıya döndü:

> _'a negative net score is storable — wrong answers can outweigh right ones'_

Türkiye'de net puanlamada yanlış, doğruyu götürür; net eksiye düşebilir. `max_score` bir **tavan** belgeliyor, bir aralık değil. Olmayan bir kuralı şemaya yazmak veriyi korumak değil **reddetmek** olurdu.

**`max_score` boşken kural olmaması da bilinçli:** tavan bilinmiyorsa uydurulmaz. Sınavın 100 üzerinden olduğunu varsaymak, tam olarak #237'nin _"100 üzerinden uydurma olur"_ uyarısıdır.

**Neden şemada, neden yalnız RPC'de değil:** yanlış bir puan yalnız o satırı bozmuyor. `student_latest_exam_scores` onu "son puan" olarak öğrenci listesine taşıyor, ortalamaya giriyor ve veliye gidiyor. Kural RPC'de kalsaydı `service_role` veya ileride yazılacak başka bir yol onu atlardı; bütünlük şemada durur (v1.2-14 kararı).

**`ORB05` aileye yeni giren kod:** "değer izin verilen aralığın dışında". `23514`'ten ayrıldı çünkü istemcinin cevabı farklı — `23514` "biçim yanlış" der, `ORB05` "tavanı aştın, tavan şu" der ve kullanıcı düzeltebilir.

---

### Karar: Sınav denetimi tam tutulur — yoklamanın kesmesi buraya taşınmaz

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Bir dilim önce (v1.4-03) denetim kapsamı ilk kez bilinçli olarak daraltıldı: `attendance_records` yalnız UPDATE'te iz bırakıyor. Aynı gerekçenin sınava da uygulanması beklenirdi.

**Karar:** `exams` ve `exam_results` **tam** denetleniyor — INSERT de UPDATE de iz bırakıyor.

**Gerekçe — yoklamanın iki gerekçesi de burada geçersiz:**

| Yoklamada                                                                                   | Sınavda                                       |
| ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| İlk girişi kimin yaptığı `attendance_sessions.recorded_by_membership_id`'den okunabiliyordu | `exams` tablosunda öyle bir alan **yok**      |
| §4.12 tahmini ~90.000.000 satır/yıl                                                         | ~9.000.000 satır/yıl — **bir büyüklük küçük** |

**Bir notun ilk kez kim tarafından girildiği, velinin soracağı ilk sorudur.** Yoklamada "ilk giriş toplu ve beklenen olaydır" demek mümkündü; bir not için aynı şey söylenemez.

**Kayda geçen asıl şey kesmenin kendisi değil, kesmenin gerekçeye bağlı olduğu:** v1.4-03 bir izin verme değil, iki ölçüye dayanan bir istisnaydı. Ölçüler tutmadığında istisna da taşınmıyor.

---

### Karar: Kuralı olmayan kart, kural yazılarak değil kaldırılarak kapandı

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** #237 sınav ekranında kaynağı ya da kuralı olmayan beş şey saymış ve **üç soru** sormuştu: (1) farklı `max_score`'lu sınavlarda ders ortalaması ne demek, (2) "+6 · Önceki denemeye göre" hangi iki sınav, (3) "Odak alanı" hangi eşikle seçilir.

**Karar:** Üç sorudan **yalnız biri kuralla** cevaplandı; diğer ikisinin cevabı **özelliğin kaldırılması** oldu.

| Soru                        | Cevap                                                                                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ders ortalaması             | **Kuralla:** ders geneli değil, **bu sınavın** ortalaması. Yalnız `max_score` dolu sınavda ve girilmiş puan varken çizilir; kaç öğrenciyi kapsadığını kartın kendisi söyler |
| "+6 · Önceki denemeye göre" | **Kaldırıldı.** Hangi iki sınav olduğu yazılamadı; yazılamayan bir kural, çizilemeyen bir karttır                                                                           |
| "Odak alanı" eşiği          | **Kaldırıldı.** Aynı gerekçe                                                                                                                                                |

**Kaldırma kodda da yapıldı, yalnız ekranda değil.** `assessmentOverviewStatTemplates`, `assessmentStatsByRole` ve `demoAssessmentOverviewStatValues` silindi. Sebebi somut: kart ekrandan düştüğünde şablonlar kodda kalmıştı ve onlara dokunan tek yer **testlerdi** — yani testler ölü kodu koruyordu. Şablon durdukça "eşik yok" cevabı görünmez kalır ve kart bir gün geri takılır.

**Bir kartı silmek de bir karardır ve bu yüzden burada.** "Henüz öneri oluşmadı" yazan boş bir kart, olmayan bir özelliğin geleceğini iddia eder (**K-22**).

**Kapsam dışı bırakılan:** `Student.homework` ("7/9" teslim oranı) türetilemiyor çünkü şemada **teslim tablosu yok**. #237 bunu zaten §4.7'nin açık sorusuna bağlamıştı; kontrol noktası **v1.4-05** (ödev akışı).

---

### Karar: Ödev teslim takibi kendi dilimidir; ama takip edilmeyen şey bugün iddia edilmez

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `ROADMAP` §4.7 bir K-12 borcu bırakmıştı: _"Ödev sınıfa verilir, öğrenciye değil. Bu v1.2-08'de bilinçli olarak kararlaştırıldı ve kayıtlı. Ama **kişiye özel ödev** ve **teslim etti/etmedi takibi** yol haritasının hiçbir yerinde yok. Kararın 'şimdilik' mi 'kalıcı' mı olduğu yazılmamış."_ Kontrol noktası v1.4-05 açılışıydı ve geldi.

**Karar — iki parça:**

1. **Teslim takibi ayrı bir dilim: v1.4-15.** Kendi tablosu, kendi RLS'i ve öğretmene işaretleme ekranı demek; v1.4-05'e sıkıştırmak iki dilimlik işi tek dilim gibi göstermek olurdu.
2. **Ama bugün türetilemeyen üç iddia ŞİMDİ kalktı** — `HomeworkStatus`'tan `"Tamamlandı"`, `Student.homework` (`"7/9"`) ve rapor ekranının "Ödev tamamlama" kartı (`reportHomeworkValues`/`Labels` dahil).

**Gerekçe — erteleme ile iddia etmeyi birbirinden ayırmak:** v1.4-15'in ne zaman geleceği belli değil. "Nasılsa yakında gelecek" diyerek bırakılan bir etiket, o güne kadar her gün yalan söyler. Bir ödevin "tamamlandığını" sistem **bilemez**: ödev sınıfa veriliyor ve teslim tablosu yok. Kart ve etiket, olmayan bir bilgiyi varmış gibi gösteriyordu.

**Bu, v1.4-04'ün #237 kararının aynı ailesi ve aynı yöntemi** (`DECISION_LOG` — "Kuralı olmayan kart, kural yazılarak değil kaldırılarak kapandı"): kod da kaldırıldı, yalnız ekran değil. Yoksa testler ölü kodu korumaya devam eder.

**Kişiye özel ödev: şimdilik hayır.** Ödev sınıfa verilmeye devam ediyor; v1.2-08'in kararı korunuyor. Değişen tek şey, kararın artık **"şimdilik"** olduğunun yazılı olması. Açılması gerekirse yol belli: `homework_assignments`'a nullable bir `student_id`, RLS'in o durumu da kapsaması ve ekranda "sınıfa mı kişiye mi" seçimi — ve doğal yeri teslim takibiyle **aynı** dilim, çünkü ikisi aynı soruyu soruyor.

---

### Karar: Ödevin metni de denetlenir — izlenmeyen alan iz bırakmaz

**Durum:** Alındı
**Tarih:** 2026-09-11
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `audit_row_change` tetikleyiciye izlenecek alanları argüman olarak alıyor. `homework_assignments` için ilk yazımda `description` **dışarıda** bırakılmıştı; gerekçe makuldü: serbest metin, uzun olabilir, denetim defterini şişirir.

**Ölçüldü — gerekçe çöktü.** Fonksiyonun gövdesi yeniden okundu:

```sql
if cardinality(degisen) = 0 then return null; end if;
```

İzlenen alanlardan hiçbiri değişmediyse fonksiyon **hiçbir satır yazmıyor**. Yani `description` izlenmeseydi, yalnız ödev metninin değiştiği bir güncelleme **hiç iz bırakmayacaktı**. "İçeriği yazmayalım ama değiştiğini görelim" diye bir orta yol bu fonksiyonda yok: `ayrinti`, izlenen alanların **değerlerinden** kuruluyor.

**Karar:** `description` izleniyor. İzlenen alanlar: `title`, `description`, `due_date`, `subject_id`, `class_id`.

**Gerekçe:** **Ödevin metni ödevin kendisidir.** Teslim tarihinden sonra sessizce yeniden yazılan bir ödev, velinin itiraz edeceği asıl durumdur — v1.4-03'te "yok iken izinli olmak" neyse burada bu.

**Bedeli açıkça yazıldı:** her ödev denetim satırı ödev metnini taşıyor. §4.12 `audit_events`'i zaten _"tek başına en büyük tablo olabilir"_ diye işaretlemişti; bu karar o satırı biraz daha ağırlaştırıyor. Bölümleme borcu yerinde duruyor, tetikleyicisi değişmedi.

**Kayda değer olan asıl şey:** v1.4-03'ün hacim kesmesi bir **izin** değil, iki ölçüye dayanan bir **istisna**ydı. Ödevde o ölçüler tutmuyor — satır sayısı öğrenciyle değil **sınıfla** ölçekleniyor — ve istisna taşınmadı.

---

### Karar: Velinin telefonu kaydın kendisinde durur, giriş hesabında değil

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `PROJECT_STATE` MVP madde 2 şunu söylüyor: _"Öğrenci Yönetimi: Ad-Soyad, Öğrenci No, Sınıf, Telefon, **Veli Adı, Veli Telefonu**"_. Ölçüldü: telefon şemada **yalnız `profiles`'ta** — yani giriş hesabının alanı. `guardians` tablosunda telefon yoktu.

**Sonuç: giriş hesabı olmayan velinin telefonu hiçbir yerde durmuyordu** — oysa bir dershanenin veli verisini asıl kullanım biçimi tam olarak odur ve velilerin çoğunun hesabı olmayacak. Yazılı bir MVP sözü, şemada karşılığı olmadan duruyordu.

**Karar:** `guardians.phone` eklendi. Opsiyonel; kısıt `profiles.phone`'unkiyle **birebir aynı** (7–30 karakter, trim'li).

**Kısıtın aynı olması bilinçli** (**K-06**): aynı kavramın iki tabloda farklı kurallara bağlanması, birinin sessizce eskimesi demektir.

**Biçim doğrulaması bilerek yok.** Ülke kodu, sabit hat, dahili numara ve yurt dışı numarası hepsi meşru; şemaya yazılacak tek bir Türkiye kalıbı yok. İstemcide de maske konmadı — şemanın kabul ettiğini ekranın reddetmesi olurdu. Aynı aile: v1.2-11'in `recovery_email` kararı.

**Telefon zorunlu değil.** Elinde numara olmayan kurum veliyi yine de kaydedebilmeli; boş bırakmak uydurmaktan iyidir (**K-03**). Telefonu olmayan velide ekran "Telefon yok" gibi bir etiket **üretmiyor**, tire çiziyor (**K-22**).

⚠️ **KVKK etkisi kayda geçiyor:** yeni bir veri kategorisi açılmıyor (telefon zaten `profiles`'ta işleniyor) ama artık **giriş hesabı olmayan kişilerin** telefonu da tutuluyor. `PLATFORM_SETTINGS` §5'in KVKK envanteri (v1.5-02) bunu kapsamalı.

---

### Karar: Öğrenci kendi velilerini görür

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `student_guardians` üzerinde üç SELECT politikası vardı — `admin`, `guardian`, `teacher`. **Öğrenci için hiçbiri yoktu**, yani bir öğrenci kendi kaydının kime bağlı olduğunu göremiyordu.

**Bu bir kararın geri alınması DEĞİL — ve ayrım önemli.** Eski davranışı bir pgTAP iddiası çiviliyordu (_"a student does not read the guardian links either"_), ama ardında **yazılı bir gerekçe yoktu**. Kıyas öğretici: hemen üstündeki öğretmen iddiası, kararı değiştiğinde (#228) neden değiştiğini anlatan koca bir blok aldı; bu iddia hiç almadı, çünkü anlatılacak bir karar yoktu. **Politikanın yokluğu test edilmiş, kararı verilmemişti** (**K-11**).

**Karar:** `student_guardians_select_student` politikası eklendi. `current_user_owns_student_record` üzerine kuruludur — öğrenci yalnız `students.auth_user_id`'si kendisine ait satırların bağlarını okur.

**v1.2-03'ün kararı bundan ayrıdır ve yürürlüktedir:** bir veli aynı öğrencinin **diğer velisini** görmez. İki farklı soru ve testte ikisi de ayrıca sınanıyor.

---

### Karar: Bağ koparmak erişimi bitirir; bağ satırının görünmesi ayrı bir şeydir

**Durum:** Alındı (ölçümle)
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Bir testi yazarken sürpriz bir ölçüm çıktı ve buraya bu yüzden yazılıyor — ikinci kez keşfedilmesin.

`student_guardians` satırı arşivlendikten sonra **veliye görünmeye devam ediyor.** Sebebi `student_guardians_select_guardian` politikasında arşiv süzgecinin **bilerek** olmaması (20260908000000: _"eleme istemcinin işi; iki politika aynı biçimde davranmalı"_).

**Ama asıl soru o satır değil, erişimin bitip bitmediğiydi — ve bitiyor.** `current_user_guards_student` `link.archived_at is null` süzüyor; velinin **bütün** kapsamı o fonksiyona dayandığı için bağ koparıldığında veli öğrenciyi ve ona bağlı hiçbir şeyi göremiyor.

**Karar:** Politika değiştirilmedi. Test, mekanizmayı değil **sonucu** ölçecek şekilde yazıldı (**K-13**): "bağ koparıldı" iddiası, velinin `students` ve `attendance_sessions` üzerinde sıfır satır görmesiyle kanıtlanıyor. Bağ satırının görünmeye devam ettiği de ayrıca test edildi — **davranış kayda geçti, sürpriz olarak kalmadı**.

**Gerekçe:** Arşivlenmiş bir bağ satırı yalnız kimlikler taşıyor ve veli onun üzerinden hiçbir veriye ulaşamıyor. Politikaya süzgeç eklemek, altı politikanın davranışını birbirinden ayırmak olurdu — kazanç görünmezlik, bedel tutarsızlık.

---

### Karar: Yanlış girilmiş taksit arşivlenir — kalıptan bilinçli ayrılış

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-06 açılırken ölçüldü — **yanlış girilmiş bir taksiti kaldırmanın hiçbir yolu yoktu.** `installments` üzerinde `archived_at` yok, `authenticated` için DELETE yetkisi yok, DELETE politikası yok. Tutarı düzeltmek mümkündü ama **fazladan girilmiş** bir taksit defterde kalıyor ve planın toplamı kalıcı olarak yanlış oluyordu.

**Bu, yazılı bir nota aykırılıktır ve o yüzden burada.** 20260908050000 şunu diyordu:

> _"Arşiv `payment_plans`'tedir: `installments` tablosunda `archived_at` sütunu YOK — `attendance_records` ve `exam_results` ile aynı kalıp."_

**Karar:** `installments.archived_at` eklendi.

**Gerekçe — kalıp o iki tablo için doğru, taksit için değil.** `attendance_records` ve `exam_results` öğrenci başına **ölçümlerdir** ve varlıkları bir oturuma/sınava bağlıdır: oturum yanlış açıldıysa **oturum** arşivlenir, tek tek satırlar değil. Taksit ise **doğru bir planın içindeki tek yanlış satırdır**; planın tamamını arşivlemek, bir harfi düzeltmek için sayfayı yırtmaktır. Finansal bir defterde DELETE de doğru cevap değil — kayıt kalmalı, yalnız **hesaba katılmamalı**.

**Asıl iş sütun değildi ve bu kayda değer.** Ölçüldü: taksitleri okuyan **üç** fonksiyon var (`student_payment_summaries`, `payment_plan_summaries`, `payment_overview_counts`) ve hiçbiri arşiv süzmüyordu. Sütunu ekleyip durmak, **düzeltmenin hiçbir şeyi düzeltmemesi** olurdu: arşivlenmiş taksit borç olarak sayılmaya devam eder ve veli hâlâ "vadesi geçmiş ödemeniz var" görürdü. Üçü de aynı migration'da yeniden yazıldı.

**`payment_overview_counts`'ta süzgeç `where`'e kondu, `filter`'lara değil.** O fonksiyonun `having count(*) > 0`'ı "görecek taksiti olmayan çağırana hiç satır dönmesin" diyor; süzgeç `filter` içinde kalsaydı **yalnız arşivli taksiti olan** bir kurum üç sıfır okurdu ve o sıfırlar "kurumda hiç ödeme yok" demektir.

**Bir tuzak daha ölçüldü:** `installments_plan_sequence_key` **tam** bir `UNIQUE (plan_id, sequence_no)` idi. Arşivlenen taksit sıra numarasını sonsuza dek tutacağı için, 3. taksit arşivlenip yerine yenisi girilmek istendiğinde `23505` ile çarpışırdı — **arşiv özelliği ilk kullanışta kendini kilitlerdi**. Kısmi indekse çevrildi (`students.student_number` ve `student_guardians`'ın deseni).

---

### Karar: Rapor ekranı kendi dilimidir; #239 ödeme takibini engellemiyor

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** #239 _"Ödeme durumlarının kuralı ve rapor ekranının kaynağı yok"_ diye açılmıştı ve v1.4-06'nın önünde duruyor gibi görünüyordu. Ölçüldü — **kapsamı iki dilimde belirgin şekilde küçülmüş** ve beş maddesi kapanmış:

| #239'un maddesi                                | Durum                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| `PaymentRow.status` üç değerli, kuralı yok     | ✅ 2026-09-09: **iki değerli** (`overdue_count > 0` → "Takip gerekli") |
| "vadesi geçti hangi güne göre"                 | ✅ `orbit_today()` (v1.3-15), üretimde ölçüldü                         |
| "Planlanan tahsilatın %82'si" (payda tanımsız) | ✅ üretimde çizilmiyor                                                 |
| "Ödev tamamlama" kartı                         | ✅ **v1.4-05'te kaldırıldı**                                           |
| `reportActions` (üretilmiş tavsiye)            | ✅ bilinçli kapsam dışı — §5                                           |

**Karar:** Açık kalan iki kart ("Devam görünümü — Son 4 hafta" ve "Deneme gelişimi") **v1.4-16**'ya taşındı. Ödeme durumu kuralı zaten yazılı olduğu için **#239 ödeme CRUD'unu engellemiyor**.

**Gerekçe:** İki kartın kuralı üç ayrı soru soruyor (hangi dört hafta, kimin kapsamı, izinli nasıl sayılır) ve "kurum ortalaması" #237'nin en zor sorusunun kurum geneli hâli — v1.4-04 onu **tek sınava indirgeyerek** çözmüştü. Bunları ödeme CRUD'una eklemek iki farklı işi tek dilim gibi göstermek olurdu.

**Ve bekletmenin bedeli yok:** üretimde iki kartın değerleri sabit sıfır ve `ReportCard` hepsi sıfır olduğunda çubuk çizmek yerine dürüstçe _"Rapor verisi henüz yok"_ diyor.

⚠️ **O dilim açılırken düzeltilecek bir kusur ölçüldü ve #278'e yazıldı:** `ReportCard`'ın koşulu `values.every(v => v === 0)`, yani **"veri yok" ile "veri sıfır"ı karıştırıyor**. Bugün ateşlenemiyor; kartlar gerçek veriye bağlandığı gün tatil dönemindeki bir sınıf "veri yok" görür (**K-22**).

---

### Karar: Kurumdan çıkarma role göre iki farklı iş yapar

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam — üç ölçüm.**

**1. Çıkarma DELETE olamaz.** Üyeliğe bakan **sekiz yabancı anahtarın sekizi de `RESTRICT`** (`attendance_sessions.recorded_by_membership_id`, `class_teachers`, `classes.mentor_membership_id`, `schedule_entries`, `homework_assignments`, `daily_feed_posts`, `tasks`, `calendar_events`). Bir kez iş yapmış üyelik fiziksel olarak silinemiyor ve bu doğru: yoklamayı kimin aldığını silmek defteri bozar.

**2. Geriye `status` kalıyor ve `suspended` bugüne kadar hiç kullanılmamıştı** — üretimde 0 satır, hiçbir fonksiyonda geçmiyor. Bu dilim onu ilk kez çalıştırıyor.

**3. Ama `suspended` her rol için erişimi kesmiyor.** On beş kapsam yardımcısı tek tek okundu:

| Yol                                                                                         | `status = 'active'` süzülüyor mu       |
| ------------------------------------------------------------------------------------------- | -------------------------------------- |
| Yönetici — `current_user_has_membership`                                                    | ✅                                     |
| Öğretmen — `teaches_class`; `teaches_student` ve `can_record_attendance` ona **devrediyor** | ✅                                     |
| **Öğrenci** — `owns_student_record`, `attends_class`                                        | ❌ `students.auth_user_id`'ye bakıyor  |
| **Veli** — `guards_student`, `guards_class`, `can_see_payment_plan`'in veli dalı            | ❌ `guardians.auth_user_id`'ye bakıyor |

Öğrenci ve velinin kapsamı üyelikten değil **bağdan** geliyor — v1.4-00 ve v1.4-10'un kurduğu yol.

**Karar:** Çıkarma **her rolde `status = 'suspended'`** yazar (üye listesinin dürüst kalması için — ayrılmış birinin "aktif" görünmesi yanlış söyler) ve **öğrenci ile velide ek olarak bağı koparır** (erişimi fiilen kesen tek şey o).

**Reddedilen alternatif: beş kapsam yardımcısına `status` süzgeci eklemek.** Onlar RLS'in en sıcak yolu; üstelik v1.4-00'ın _"kapsam bağdan gelir"_ kararıyla çelişirdi. Bir kavramı iki eksene birden bağlamak, ikisinin ne zaman ayrıştığını kimsenin bilmemesi demektir.

⚠️ **Bedeli açıkça yazılıyor:** "çıkarma" role göre farklı şey yapıyor ve **ekran bunu söylemek zorunda**. Yoksa yönetici bir öğrenciyi çıkarır ve akademik kaydının hesaptan koptuğunu bilmez. Onay diyaloğu iki ayrı cümle kuruyor ve bu bir süs değil, kararın taşıyıcısı.

**Dördüncü bir `status` değeri (`removed`) açılmadı.** "Geçici askı" ile "kurumdan ayrılma" ayrımı bugün bir ihtiyaç değil — ikisinde de kişi üye olarak iş yapamaz ve farkı **denetim defteri** söyler. Enum'a değer eklemek geri alması zor bir iştir.

---

### Karar: Üyelik yazma yolu RLS değil Edge Function'dır — ve bu ölçülerek doğrulandı

**Durum:** Alındı (mevcut kararın doğrulanması)
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4'ün her dilimi bugüne kadar bir migration + RLS işiydi. v1.4-07 açılırken ölçüldü: `organization_memberships` üzerinde `authenticated` için **sıfır yazma yetkisi** ve yalnız **iki SELECT politikası**; INSERT/UPDATE/DELETE politikası **hiç yok**.

**Karar:** Rol değiştirme ve çıkarma iki `internal_*` `security definer` fonksiyonunda yaşıyor, iki ince Edge Function onları çağırıyor. Bu yeni bir karar değil — `DECISION_LOG`'un _"İş verisi RLS ile yazılır, kimlik işlemleri Edge Function'da kalır"_ kararının bu dilimdeki karşılığı; kayda geçme sebebi, **v1.4'ün ilk kez migration olmayan dilimi** olması.

**Çağıranın kimliği parametreyle geçiyor, `auth.uid()`'den okunmuyor.** `service_role` bağlamında `auth.uid()` boştur; denetim kaydının failini doğru yazmanın tek yolu onu Edge Function'ın doğrulanmış jetonundan alıp parametre vermektir.

---

### Karar: Erişilemez bir koruma, koruma değildir — K-23 kendi kodumuzda ateşlendi

**Durum:** Alındı
**Tarih:** 2026-09-12
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `internal_change_member_role` ve `internal_remove_member`'a _"çağıran kendini hedef alamaz"_ kapıları yazılmıştı. Gerekçe sağlamdı: son yönetici kendini indirirse kurum sıfır yöneticiyle kalır.

**K-23 mutasyonu onları kaldırdı ve 695 pgTAP iddiası YEŞİL kaldı.**

**Sebep:** çağıran zorunlu olarak **aktif bir yöneticidir** (fonksiyonun ilk kapısı bunu sınıyor), dolayısıyla kendi üyeliğinin rolü de `admin`'dir — ve `hedef.role = 'admin'` kapısı her zaman **önce** ateşleniyor. Kendi-hedef kapısı hiçbir zaman sebep olamıyordu; testi de **yanlış sebeple** geçiyordu.

**Karar:** İki erişilemez dal kaldırıldı. Gerekçe admin kapısının yorumuna taşındı.

🔴 **Ve bir borç yazıldı:** **v1.4-08** (kurum yöneticisi devri) o admin kapısını **gevşetmek zorunda**. O gün "çağıran kendini hedef alamaz" kontrolü **ayrıca yazılmalı** — bugün gereksiz olması, yarın gereksiz olacağı anlamına gelmiyor. Not migration'ın içinde, kapının tam yanında duruyor.

**Kayda değer olan genel ders:** K-23 bugüne kadar hep **yazanın** testlerinde ateşlendi. Bu, ilk kez **denetleyenin kendi kodunda** ateşlendiği yer — ve kural tam da bunun için var.

---

### Karar: Kurum birden fazla yönetici taşıyabilir; "devir" ayrı bir işlem değildir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam — ölçüldü.** "Kurum başına tek yönetici" bugüne kadar **şemada bir kural değildi**: `organization_memberships` üzerinde admin'e dair **sıfır kısıt, sıfır indeks**. Teklik yalnız yaratma yollarının sonucuydu — yöneticiyi `bootstrap-organization` yaratıyor, `internal_create_membership` ise admin üyeliği açmayı açıkça reddediyor. `admin` geçen 24 fonksiyon tarandı ve **hiçbiri tekliği varsaymıyor**.

**Karar:** Bir yönetici başkasını yönetici yapabilir ve ikisi birden kalabilir. "Devir" ayrı bir işlem değil: **terfi + kendini indirme**.

**Gerekçe ölçülü:** tek yönetici bugün **kurtarma zincirinin tek arıza noktası**. `PLATFORM_SETTINGS`'in zinciri _"öğretmen/öğrenci/veli → kurum yöneticisi → doğrulanmış e-postası → platform operatörü"_ diyor; yönetici kilitlenirse geri dönüş yalnız `reset-admin-password` ile, yani **platform operatöründen** geçiyor. İkinci bir yönetici o noktayı kaldırıyor — ve şemada kırılacak bir şey olmadığı da ölçüldü.

**`internal_create_membership` değişmedi:** yeni bir kullanıcı doğrudan yönetici olarak **açılamaz**. Yöneticilik ancak **terfi** ile verilir ve terfi denetim defterine düşer. Yaratma ile yetkilendirmeyi ayrı tutmak, "kim kimi yönetici yaptı" sorusunun cevabını tek bir yerde tutuyor.

---

### Karar: Son yönetici koruması bir SAYIMDIR, bir yasak değil (`ORB06`)

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-07 bir borç bırakmıştı ve notu şuydu — _"yönetici devri bu kapıyı gevşetmek zorunda; o gün **'çağıran kendini hedef alamaz'** kontrolü ayrıca yazılmalı."_

**Borç ödendi ama ödemesi yazıldığından farklı, ve fark kayda değer.**

**O kontrol yanlış olurdu.** İkinci bir yönetici varken kendini indirmek **meşrudur** — devir tam olarak odur. Yasak iki hatayı birden yapardı: meşru devri engellerdi, ve A'nın B'yi indirmesini serbest bırakırdı. Yani korumak istediği şeyi korumazdı.

**Karar:** Kural durumu değil **sonucu** sınıyor (**K-13**): _işlem sonrası kurumda sıfır aktif yönetici kalacaksa reddet._ Tek kural üç durumu birden kapatıyor:

| Durum                                | Sonuç                                        |
| ------------------------------------ | -------------------------------------------- |
| Tek yönetici kendini indirir/çıkarır | ❌ `ORB06`                                   |
| İki yöneticiden biri kendini indirir | ✅ **geçer — devir budur**                   |
| Terfi                                | ✅ hiçbir zaman reddedilmez (sayımı artırır) |

**`ORB06` aileye yeni giren kod:** "bu işlem son yöneticiyi götürürdü". `ORB03`'ten ayrıldı çünkü istemcinin cevabı farklı — `ORB03` _"önce şu atamaları arşivle"_ der ve yol kullanıcının elindedir; `ORB06` _"önce başka birini yönetici yap"_ der, yani **çözüm bir başkasını yetkilendirmektir**.

**Kural fonksiyonda, şemada değil.** Sayım **işlem sonrası** duruma bakıyor ve bunu bir `check` kısıtı ifade edemez; tetikleyici ifade ederdi ama her üyelik UPDATE'inde koşardı ve maliyeti ölçülmedi. `authenticated` için bu tabloda **sıfır yazma yetkisi** olduğu ölçüldüğünden (v1.4-07), `service_role` dışında yazan yol yok ve fonksiyon sınırı bugün yeterli sınır.

**İstemcide taklit edilmedi.** Yönetici sayısını istemcide sayıp düğmeyi baştan kapatmak, iki yöneticinin aynı anda inmeye çalıştığı durumda yanlış cevap verirdi. Sunucunun cevabı gösteriliyor.

---

### Karar: Gereksiz ama görünür bir koşul, görünmez bir sıra bağımlılığından iyidir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `internal_change_member_role`'daki son yönetici sayımı `if hedef.role = 'admin' and new_role <> 'admin'` koşuluyla korunuyor. **K-23 mutasyonu `and new_role <> 'admin'` kısmını kaldırdı ve 717 iddia yeşil kaldı.**

**Sebep:** yukarıdaki `ORB04` kapısı (`hedef.role = new_role` → reddet) sayesinde buraya gelindiğinde ikisi eşit olamaz; `hedef.role` `admin` ise `new_role` zorunlu olarak `admin` değildir. Koşul **gereksiz**.

**Karar: kaldırılmadı.** Ve bu, v1.4-07'de aynı durumda verilen karardan **farklı** — orada erişilemez iki dal kaldırılmıştı.

**Fark nerede:** v1.4-07'deki dallar **ayrı `if` blokları**ydı; kaldırılmaları hiçbir şeyi başka bir satıra bağlamıyordu. Buradaki ise bir **koşulun parçası** ve kaldırmak onu yukarıdaki kapının **sırasına** bağlardı: `ORB04` kontrolü bir gün aşağı taşınırsa, blok sessizce terfiyi de saymaya başlar ve terfi reddedilmeye başlardı.

**Kural olarak:** erişilemez bir **dal** kaldırılır (testi yanlış sebeple geçirir); gereksiz ama **görünür bir koşul**, görünmez bir sıra bağımlılığı yaratmıyorsa bırakılır ve **gereksizliği yazılır**. İkisinin ortak noktası şu: mutasyonun kırmızı vermemesi her zaman "testi düzelt" demek değil — bazen "kodun neden böyle olduğunu yaz" demek.

---

### Karar: Ara denetim bir dilim değil, kapanmış dilimlerin yeniden ölçülmesidir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-09 yazana verilmişken, denetleyen aynı anda **kapanmış dokuz dilimi** ve alınmış kararları taradı. Arda'nın isteği: _"agy bu işi yaparken sen de agy'nin önceden yaptığı tüm işlere ve aldığımız kararları kontrol et — bir ara kontrol noktası uygulayalım."_

**Bulguların tek bir örüntüsü vardı ve asıl kayda değer şey o:** uygulanan standartlar dilim dilim **sıkılaştı**, eski dilimler hiç geri dönülüp hizalanmadı. Bulunan her kusur bu örüntünün bir örneğiydi:

| Ne bulundu                                                             | Neden orada kaldı                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| `updateExam` / `archiveExam` çağıransız — sınav düzenleme hiç açılmadı | "Çağıranı var mı" kontrolü **v1.4-05'te** başladı; bu v1.4-04 |
| Dokuz serviste sıfır satırlı yazma "başarılı" sayılıyordu (K-14)       | K-14 koruması yalnız v1.4-05 sonrası servislerde vardı        |
| `class_teachers` ve `schedule_entries` iz bırakmıyordu                 | Denetim v1.4-02'de geldi, o turda bu iki tablo atlandı        |
| Platform defterinde ad çözülemeyince ham kimlik basılıyordu (K-22)     | Aynı kusurun ikizi v1.4-10'da düzeltilmişti, buraya bakılmadı |
| `student_count` / `guardian_count` yok                                 | K-12 kontrol noktası v1.4-01'e çapalıydı; **kimse bakmadı**   |

**Karar: bu bir dilim numarası almaz** (**K-15**). Ara denetim bir iş kalemi değil bir **tur**; numaralandırılsaydı §4.6'daki sıra "yapılacak işler" listesi olmaktan çıkardı. İzi iki commit ve bu kayıttır.

**Çıkan kural: K-24.** Sıkılaşan bir standart geriye uygulanmazsa standart değildir — ve karşılığı iki maddelidir: geriye tara **ve** kuralı kapıya taşı.

---

### Karar: Elle üç kez yapılan kontrol kapıya taşınır — çağıranı olmayan servis kalamaz

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Teslim incelemesinin yazılı adımlarından biri şu: _"İhraç ettiğin her fonksiyonun çağıranı olduğunu ayrıca kontrol edeceğim."_ Üç kez yapıldı, üçünde de bir şey buldu (v1.4-04 sınav, v1.4-05 ödev, ve `restoreStudent`/`restoreClass`).

**Karar:** kontrol `client/src/lib/deadServiceExports.test.ts` ile kapıya taşındı. Gerekçe K-19'un iki kez ölçtüğü ders: **hatırlatma kapı değildir** — ve bu kez hatırlatmayı unutan ajan değil, kuralı koyan kişiydi.

**Kapsam bilerek dar (K-19).** Yalnız `export async function` sayılıyor: `async` bir ihraç neredeyse her zaman bir ağ çağrısıdır, yani bir **servis**; çağıranı olmayan servis, ekranda karşılığı olmayan bir yetenektir. Senkron ihraçlar dışarıda, çünkü saf bir yardımcıyı yalnız kendi birim testi için ihraç etmek meşru bir desendir — ölçüldü, bugün depoda dördü öyle (`buildLoginNumber`, `weekDayToIso`, `dateToIsoWeekDay`, `__writeRawForTest`). Kapsasaydı test kuralı değil **gürültüyü** zorunlu kılardı.

**Muafiyet listesi tek satır ve kendisi de sınanıyor:** `lib/documents.ts` (`PROJECT_STATE`'te kayıtlı, v1.6-01'e ertelenmiş ölü modül). İkinci bir iddia o dosyanın **hâlâ ölü** olduğunu kontrol ediyor; kullanıldığı gün kırmızıya döner ve satırın silinmesini ister. Sınanmayan bir muafiyet listesi, bir süre sonra kuralı sessizce yiyen bir çöplüktür.

⚠️ **Testin kendisi de bir ölçüm gerektirdi ve iki kez yanıldı.** İlk hâli 87 sağlam fonksiyonu "ölü" gösterdi (`/g` bayraklı regex `.test()` çağrıları arasında `lastIndex` taşıyor; ayrıca düz şablon dizisinde `\b` kelime sınırı değil **backspace** karakteri). K-23 mutasyonu üçüncü bir zaafı gösterdi: adı yalnız bir **yorumda** geçen fonksiyonu "çağrılıyor" sayıyordu — oysa ölü bir fonksiyonun en sık bulunduğu yer onu anlatan yorumdur.

---

### Karar: Arşivlemenin geri alınması, arşiv ekranı değil işlemin kendisidir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `restoreStudent` ve `restoreClass` yazıldıkları günden beri çağıransızdı. Çağıran yazmak için önce şu soru cevaplanmalıydı: **kullanıcı arşivlenmiş bir kaydı nerede görüyor?** Cevap: hiçbir yerde — `loadStudents` ve `loadClasses` `archived_at is null` süzüyor ve bu süzgeç seçenekli değil.

**Üç yol vardı:**

1. **Arşiv ekranı açmak** — liste, süzgeç, geri al düğmesi. Bu bir **dilim**, denetim düzeltmesi değil; brifing ister.
2. **Ölü ihracı silmek** — v1.4-05'teki ölü kart şablonlarında verilen karar buydu. Ama oradaki şablonlar **uydurma**ydı; bunlar çalışan, sınanmış, sunucu karşılığı olan fonksiyonlar.
3. **İşlemin kendisinde geri almak** — kullanıcı arşivledi, bildirim "Geri al" sunuyor.

**Karar: üçüncüsü.** Ve seçilme sebebi kısalığı değil, **deseni depoda zaten karara bağlanmış olması**: v1.4-10'da veli bağı koparma tam olarak böyle geri alınıyor. Yani bu yeni bir ürün yüzeyi değil, mevcut desenin uygulanmadığı iki yere uygulanması — ara denetimin tanımı.

⚠️ **Arşiv ekranı yine de yok ve bu bir sınır.** Bildirim kapandıktan sonra geri almanın yolu kalmıyor. Kayda geçiyor: arşivlenmiş kayıtları listeleyen bir ekran gerektiğinde bu bir dilim olarak açılır; bugün gerekliliği **ölçülmedi**, varsayılmadı.

---

### Karar: PostgREST hata gövdesinde alanın adı `details` — ve bunu yalnız ölçüm söyler

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-09, `ORB03`'ün üç halini birbirinden ayırmak için hatanın `detail` alanını okuyordu. Böyle bir alan yok. **Yerel yığında ölçüldü** (gerçek `PATCH /rest/v1/branches` cevabı):

```json
{
  "code": "ORB03",
  "details": "öğrenci=1, sınıf=0, üyelik=0",
  "hint": "Önce bu kayıtları başka bir şubeye taşıyın veya arşivleyin.",
  "message": "Bu şube kapatılamaz: içinde aktif kayıtlar var."
}
```

`@supabase/postgrest-js`'in tipi de aynısını söylüyor: `details`, `hint`, `code`.

**Kayda değer olan, hatanın kendisi değil neden görünmez olduğu.** Üç halin ikisi **doğru** çalışıyordu — ama birincil `detail` dalından değil, ikincil olarak yazılmış `message.includes(...)` dalından. Yani ekran doğru cümleyi söylüyor, sebebi yanlış yerden alıyordu. Üçüncü hal — tek sayı taşıyan hal — sayıları kaybediyordu.

**On sekiz testin hiçbiri yakalamadı** çünkü testler hata nesnesini kendileri kuruyor ve içine `detail` koyuyordu. Test, kodun **varsayımıyla** anlaşıyordu; gerçekle değil. **K-23'ün üçüncü boş biçimi budur** ve kurala eklendi: bir dış sistemin gövdesini taklit eden test, o gövdeyi **ölçmeden** yazılmışsa hiçbir şeyi korumaz.

**Kural olarak:** bir dış sistemin cevabına dayanan her çeviri, o cevabın **ölçülmüş** bir örneğiyle sınanır. Depoda bunun bir yeri var — bu ölçüm `curl` ile yerel PostgREST'e yapıldı ve tekrarlanabilir.

---

### Karar: Hatayı servis çevirir, ekran yalnız taşır

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Bu depoda servisler hatayı çevirip `throw new Error(çeviri)` yapıyor. Ekranlar da yakaladıkları hatayı **bir kez daha** çevirmenden geçiriyordu (v1.4-10'dan beri). Bu zararsızdı çünkü çevirmenlerin son satırı `return message` ile cümleyi olduğu gibi geçiriyordu.

v1.4-09'un R5'i o satırı kaldırdı — ham Postgres mesajının arayüze sızmaması için, ve **bunu denetleyen istedi**. İkinci geçişin o satıra bağlı olduğu görülmedi. Ölçüldü:

|                  |                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------- |
| servis üretiyor  | "Bu şube kapatılamaz: içinde aktif **3 öğrenci, 2 sınıf, 1 üye** kaydı bulunuyor…" |
| ekran gösteriyor | "Şube işlemi gerçekleştirilemedi. Lütfen tekrar deneyin."                          |

Yani R1'in bütün kazancı ekran sınırında yok oluyordu; K-14 mesajları da aynı yerde kayboluyordu. 758 test yeşildi çünkü hepsi çevirmeni **doğrudan** sınıyor, çift çeviri yolunu hiç geçmiyordu.

**Karar: çeviri tek yerde, serviste. Ekran `err.message` okur.** Depoda bu desen zaten vardı (öğrenci ve sınıf arşivleme yolları); v1.4-09 ve v1.4-10 onun dışına düşmüştü.

⚠️ **`guardianService` hâlâ eski düzende** ve bugün çalışıyor — çünkü `translateGuardianError`'ın son satırı `message`'ı geçiriyor. Ama aynı tuzağın üstünde duruyor: o satır bir gün "sebep uydurma" gerekçesiyle sıkılaştırılırsa veli ekranları sessizce genel cümleye düşer. **Sahibi:** denetleyen. **Kontrol noktası:** veli ekranlarına dokunan ilk dilim (**K-12**).

**Korumanın biçimi dürüstçe yazıldı:** kusur yalnız bir yazma **başarısız olduğunda** ortaya çıkıyor ve statik çizimde hiçbir yazma koşmuyor. Bu yüzden bileşen tarafındaki iddia **yapısaldır** — "bileşen `translateBranchError` çağırmaz". Çevirmenin çift geçişte yedeğe düştüğü ise ayrıca çivilendi.

---

### Karar: Depoda barrel dosyası yok

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `client/src/realtime/index.ts` sekiz şey yeniden ihraç ediyordu ve **yedisinin hiç tüketicisi yoktu**; sekizincisi (`useOrganizationChannel`) tek bir dosyadan çağrılıyordu. Ölçüldü: `client/src` altındaki **tek** `index.ts` oydu — diğer bütün modüller doğrudan import ediliyor.

**Karar: kaldırıldı**, tek tüketici asıl modüle bağlandı. Gerekçe tutarlılık: bir depoda tek bir barrel varsa o barrel bir kural değil bir istisnadır, ve istisnalar hangi importun nereden geleceğini tahmin edilemez yapar.

⚠️ **Bu kararın nasıl ortaya çıktığı da kayda geçiyor, çünkü kısmen yanlış bir sebeple alındı.** Ara denetimde eklediğim re-export kapısı dizin importlarını (`from "@/realtime"`) çözemiyordu ve barrel'ın **kullanılan** re-export'unu da "sahipsiz" gösteriyordu — sekiz yanlış pozitif. Yazan testi gevşetmedi (brifing öyle diyordu) ve mimariyi kurala uydurdu; ama kararı hatalı bir kapı zorladı. Kapı düzeltildi (`index.ts` artık iki adla aranıyor: kendi yolu ve bulunduğu dizin) ve **düzeltilmiş haliyle de yedi ölü re-export duruyordu** — yani karar ayakta kalıyor, dayanağı değişiyor.

**Ders:** bir kapı yanlış pozitif verdiğinde, onu izleyen kişinin aldığı karar da o kapının hatasını taşır. Kapıyı kuran, çıktısını **tamamını okuyarak** bildirmek zorundadır — bu turda ben grep'le süzdüm ve sekiz satırın yedisini görmeden "tek çıktısı şu" dedim.

---

### Karar: Bir kuralın değeri neyi saydığında değil, neyi saymadığındadır

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-11 "okutulan ders arşivlenemez" kuralını getirdi. `subjects`'e bakan **beş** yabancı anahtar var ve hepsi `RESTRICT` — yani hepsi DELETE'i engelliyor, hiçbiri arşivlemeyi sınamıyordu.

| Tablo                  | Ne taşıyor             | Sayılıyor mu |
| ---------------------- | ---------------------- | ------------ |
| `class_teachers`       | canlı öğretmen ataması | ✅           |
| `schedule_entries`     | canlı program satırı   | ✅           |
| `attendance_sessions`  | geçmiş yoklama         | ❌           |
| `exams`                | geçmiş sınav           | ❌           |
| `homework_assignments` | geçmiş ödev            | ❌           |

**Karar: yalnız canlı olanlar sayılır.**

**Gerekçe:** beşi de sayılsaydı kural **işe yaramazdı** — bir kez yoklaması alınmış ders bir daha asla arşivlenemez, "artık bu dersi vermiyoruz" demenin yolu kalmazdı. Geçmiş kayıt zaten engellememeli: **arşiv silme değildir.** Satır duruyor, adı çözülmeye devam ediyor; eski bir sınavın "Astronomi" yazması doğrudur ve doğru kalmalıdır.

Engellenen şey bugün birine erişim veren atama ve bu hafta okutulan program satırı. Arşivlenmiş bir derse bağlı **canlı** bir atama, listelerden düşmeyen ama "yok" sayılan bir yapı olurdu — v1.4-09'un dolu şubesiyle aynı cümle.

**K-23 bu kuralda testi değiştirtti.** Fonksiyondaki "yalnız arşive geçiş sınanır" satırını etkisizleştirdiğimde **hiçbir iddia kırmızıya dönmedi**. Sınırın gerekli olduğu ayrıca ölçüldü: `class_teachers`'ın yabancı anahtarı dersin arşivli olup olmadığını **sormuyor**, yani arşivli bir derse canlı atama yazılabiliyor — sınır olmasaydı o ders bir daha asla arşivden çıkarılamazdı. İki iddia eklendi ve aynı mutasyon artık kırmızı veriyor.

---

### Karar: Ders yönetimi ayrı bir dilim değil, atamanın önkoşulu

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `class_teachers.subject_id` **NOT NULL** ve üretimde **0 ders** vardı; `subjects`'e yazan 0 istemci kodu, 0 fonksiyon. Yani öğretmen ataması ekranı yazılsaydı **ilk günden boş bir seçim listesiyle** açılırdı.

**Karar:** ders CRUD v1.4-11'in parçası. Ayrı dilim yapılsaydı öğretmen ataması bir tur geciker, ya da daha kötüsü, çalışmayan bir ekran olarak inerdi.

**Bu üçüncü kez aynı biçimde karşımıza çıktı** ve artık bir desen: v1.4-00'da bağlanacak öğrenci kaydı yoktu, v1.4-10'da bağlanacak veli kaydı yoktu, v1.4-11'de atanacak ders yoktu. Üçünde de dilimin adı **ilişkiyi** söylüyordu ve ilişkinin uçlarından biri hiç yaratılamıyordu. K-10 turunun ilk sorusu artık şu olmalı: _"bu dilimin bağladığı şeylerin ikisi de üretilebiliyor mu?"_

---

### Karar: Derslik çakışması engellenmiyor — serbest metin katı kural taşımaz

> **Sonradan düzeltme (2026-09-16): bu karar tersine çevrildi.** Derslik çakışmasının engellenmesi, _"bir kurumun yönetimi için temel gereklilikler"_ listesine girdi ve `v1.5-15` olarak açıldı. Aşağıdaki gerekçeler **yanlış çıkmadı** — üçüncüsü (`rooms` tablosu + seçim listesi) yeni dilimin **tarifi** oldu, ikincisi ("Online", "Bahçe" gibi paylaşılan değerler) ise onun bir gereksinimine dönüştü. Değişen tek şey, o dilimin artık yapılmaya değer bulunması. Yeni karar: "Derslik bir varlıktır; çakışma serbest metinle değil kimlikle engellenir".

**Durum:** Alındı → **2026-09-16'da değiştirildi (`v1.5-15`)**
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `schedule_entries.room` serbest metin. Öğretmen ve sınıf çakışması şemada zaten engelli (`schedule_entries_teacher_slot_idx`, `schedule_entries_class_slot_idx` — ikisi de kısmi tekil indeks); derslik değil.

**Karar: engellenmiyor.** Üç gerekçe:

1. **Yazım farkı kuralı deler.** "A-101" ile "A101" farklı değerlerdir; indeks ikisini ayrı sayar ve gerçek çakışma geçer. Sonuç, koruduğunu sanan ama korumayan bir kural olurdu.
2. **Doğal olarak paylaşılan değerler var** — "Online", "Bahçe", "Salon". Katı bir kural bunlar için istisna isterdi.
3. Güvenilir çözüm `rooms` tablosu + seçim listesi olurdu; bu yeni bir tablo, RLS ve CRUD ekranı demek ve dilimi belirgin biçimde büyütürdü.

⚠️ **Ekran engelliyormuş gibi görünmemeli.** Çakışmayı gösterebilir; engelleyemez (**K-22** — bir koruma iddiası da bir iddiadır).

---

### Karar: Öğretmen ataması değişmez; kaldırılır ve yeniden açılır

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `class_teachers`'ın `authenticated` için UPDATE yetkisi **yalnız `archived_at`** sütununu kapsıyor (ölçüldü).

**Karar: bu bir kısıt değil bir tasarım ve korunuyor.** Bir atamanın sınıfı, öğretmeni veya dersi değiştiyse o **başka bir atamadır** — eskisi arşivlenir, yenisi açılır. Denetim defteri de bunu böyle okur: iki ayrı olay, biri kapanmış biri açılmış.

Ekranda "Düzenle" düğmesi **yok**. Olsaydı, arkasında yapılacak tek şey yine kaldır+ekle olurdu ve kullanıcıya tek bir işlem yapıyormuş gibi görünürdü.

⚠️ **Ölçüm notu:** bu kısıtın bir **sütun yetkisi** olduğunu görmek için `role_column_grants`'a bakmak gerekti. `role_table_grants` üç tabloda da yalnız `SELECT` gösteriyor ve ona bakıp "politikalar var ama GRANT yok, yani politikalar ölü" sonucuna varmak üzereydim. v1.4-09'daki `is_default` hatasıyla aynı aile: **doğru yere bakmadan yokluk iddia edilmez.**

---

### Karar: Yazarın adı bir RPC'den gelir — çünkü RLS onu kimseye vermiyor

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-12 duyuru panosunu açtı ve ilk teslimde **kurum geneli her duyuru ekranda "adı okunamadı" diyordu.** Ölçüldü (istemci birim testi): kurum geneli bir duyuruda ad çözen RPC **hiç çağrılmıyor**, yazar yedeğe düşüyor.

Sebep bir kod hatası değil, **yanlış kaynağa sorulmasıydı**: ad `class_staff_names`'ten çözülüyordu ve o fonksiyon tanımı gereği yalnız **sınıfın** mentorunu, atanmış öğretmenlerini ve programdaki vekilini döndürür. Kurum geneli duyuruda sınıf yoktur — ve onu yalnız yönetici yazabilir.

**Ve istemcide çözülemiyor.** `profiles`'ın SELECT politikaları üç tane: kişinin kendisi, kurum yöneticisi, platform operatörü. Bir öğrenci, veli veya öğretmen başka bir üyenin profilini **okuyamaz** — bu v1.3-01'de bilinçle çizilmiş bir sınır (#228 tam oradan doğdu).

**Karar: `feed_post_authors(uuid[])`.** `class_staff_names`'in aynası — `security definer`, `authenticated`'a açık, ve çağıranın **görebildiği** kapsamla sınırlı. Farkı kapsamın birimi: sınıf değil **duyuru**.

⚠️ **Görünürlük koşulu uydurulmadı, `daily_feed_posts`'un beş SELECT politikasından kopyalandı.** `security definer` RLS'i atladığı için bu kopya **zorunlu** — bir politikayı fonksiyondan çağırmanın yolu yok. Bu, K-06'nın ("aynı olgu iki yerde tutulursa biri eskir") bilinçli kabul edilmiş bir istisnası ve bedeli yazılı: bir politika değişirse burası da değişmeli. Karşılığı test — `feed_post_authorship.test.sql` beş rolü de sınıyor.

**Advisor sayısı 28'den 29'a çıktı ve bu kararın parçası.** `0029` `authenticated` tarafından çağrılabilen her `security definer` fonksiyonu sayar; bu fonksiyonun çağrılabilir olması işin **tanımı**. Artışın kendisi uyarı değildir; **açıklanamayan** artış uyarıdır (`PLATFORM_SETTINGS` §6).

**Kayda değer ikinci şey — testler kusuru neden kaçırdı.** Mevcut testler **yedeği** sınıyordu: _"ad çözülemediğinde `adı okunamadı` döner"_. Doğruydu ve geçiyordu. Ama kusur tam da **her zaman** yedeğe düşülmesiydi. **Doğru davranışı çivileyen bir test, yanlış olanı yakalamaz.** K-23'ün bir akrabası: test kodun yaptığı şeyi değil, kodun yapması gerekeni ölçmeli.

---

### Karar: Kişisel kayıt iz bırakmaz ve yayılmaz — deseni uygulamamak da bir karardır

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-05'ten bu yana **dokuz** tabloya üst üste denetim ve yayın tetikleyicisi eklendi. v1.4-13 bu desenin yanlış olduğu ilk yeri getirdi.

`tasks` ve `calendar_events` **kesin kişisel**: altı politikanın altısı da `current_user_owns_membership(owner_membership_id)`. Kurum yöneticisi bile başkasının görevini okuyamıyor.

| Ne                    | Karar       | Gerekçe                                                                                                        |
| --------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| Denetim tetikleyicisi | **yok**     | `audit_events` kurum yöneticisine açık; koymak RLS'in bilerek sakladığı şeyi deftere taşımak olurdu            |
| Yayın tetikleyicisi   | **yok**     | Kanal `org:<kurum>` ve kurumun **her** üyesi abone; kişisel bir kaydı oraya yazmak herkese haber vermek olurdu |
| `set_updated_at`      | **duruyor** | Yokluk **seçici**, toptan değil                                                                                |

**Bu dilimin sunucu yarısı bu yüzden bir migration değil, bir pgTAP testi.** Şema zaten eksiksizdi — politikalar, sütun yetkileri ve indeksler v1.2-09'da doğru yazılmış. Gereken tek şey kararı **korumak**: `personal_records_stay_personal.test.sql` hem yokluğun kendisini (alışkanlıkla tetikleyici eklendiği gün kırmızıya döner) hem de kararın **dayanağını** (yönetici gerçekten okuyamıyor mu) sınıyor.

**Kayda geçen genel ders:** bir deseni dokuz kez uygulamak onu kural yapmaz. Onuncu tabloda sorulacak soru "desen ne diyor" değil, **"bu tablo ne"** olmalı. K-23 mutasyonu bu kez tersine koşuldu: beklenen tetikleyiciler **eklendi** ve üç iddia kırmızıya döndü.

---

### Karar: K-23'ün istediği şey testin kırmızıya dönmesi kadar ne söylediğidir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-13'ün R2 mutasyonu (`loadSchedule`'dan `organization_id` süzgecini kaldırmak) testi gerçekten kırmızıya döndürüyordu — ama çıktı şuydu:

```
TypeError: undefined is not iterable (cannot read property Symbol(Symbol.iterator))
```

Sebebi testin kendisiydi: spy `eqCalls`'ı `undefined` ile başlatıyor, `.eq()` hiç çağrılmayınca iddia bir tip hatasıyla patlıyordu. **Koruma gerçekti, mesajı işe yaramazdı** — o kırmızıyı gören biri süzgecin kaybolduğunu değil, testin bozulduğunu düşünürdü.

**Karar:** spy boş diziyle başlatıldı; kırmızı artık `expected [] to deep equally contain [ 'organization_id', … ]` diyor.

**Kural olarak:** K-23 bir mutasyonun testi kırmızıya döndürmesini ister; bu kayıt onu bir adım ileri götürüyor — **kırmızının nedeni okunabilir olmalı.** Bir `TypeError` "koruma çalıştı" demez, "test çöktü" der; ikisi bir sonraki kişi için aynı şey değildir.

---

### Karar: İş kuralı şemada, biçim doğrulaması sınırda, servis yalnız çevirir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-14 "Zod doğrulama" diye açılmıştı. Soru şuydu: istemci servislerine Zod girsin mi?

**Karar: hayır.** İş kuralı tek yerde kalır — **şema**. Servis sunucunun cevabını çevirir, kuralı taklit etmez. Karşılığı olarak yedi kopya doğrulama kaldırıldı (altı `length > 200` başlık kontrolü + bir `endsAt <= startsAt`); hepsi şemadaki CHECK kısıtlarının kopyasıydı (**K-06**).

**Duran şeyler:** `trim()` normalleştirmesi (kural değil, gönderilecek değerin hazırlanması) ve fail-closed kimlik korumaları (`!organizationId` → sorgu atma; **K-04**). İkisinin de şemada karşılığı yok.

🔴 **Ama kararın gerekçesindeki bir ölçüm yanlıştı ve yazan reddetti.**

Denetleyen "zod depoda hiç kullanılmıyor, bağımlılığı kaldıralım" dedi. Yazan uygulamayı denedi, K-19 kapısı kırmızıya döndü ve kanıtla geri geldi:

- `supabase/functions/_shared/deps.ts:20` → `export { z } from "npm:zod@4.5.4";`
- **7 Edge Function'ın 7'si de** `z.` kullanıyor
- `edgeDependencyPins.test.ts` `deps.ts` ↔ `package.json` paritesini zorunlu tutuyor
- `@hookform/resolvers` zod'u **peer** olarak istiyor

Hatanın kaynağı bir grep deseni: `from "zod"` arandı; oysa fonksiyonlar `{ z }`'yi deps barrel'ından, barrel da `npm:zod@4.5.4`'ten alıyor.

**Ortaya çıkan bölüşüm kararı zaten destekliyor** ve asıl kayıt bu:

| Nerede                  | Ne doğrular                                                      |
| ----------------------- | ---------------------------------------------------------------- |
| Edge Function (**Zod**) | **Dışarıdan gelen** istek gövdesinin biçimi (`AGENTS.md` kuralı) |
| Şema (**CHECK**)        | İş kuralı — "başlık 1–200 karakter"                              |
| Servis                  | Hiçbiri — sunucunun cevabını çevirir                             |

Zod bu depoda **sınırda** duruyor ve kuralı tekrar etmiyor; kaldırılsaydı bozulacak olan şey doğrulama değil **sınır** olurdu.

**Süreç açısından kayda değer olan:** yazan bir talimatı reddetti, gerekçesini ölçümle sundu ve **haklıydı**. Denetleyenin ölçümü de ölçümdür — ve yanlış olabilir. Bu turda iki kez oldu: bu, ve daha önce `role_table_grants`'a bakıp "politikalar ölü" diyecek olmam.

---

### Karar: `details` hata sınıfına göre farklı şey demek — ve asla ham basılmaz

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-09'da "alanın adı `detail` değil `details`" öğrenilmişti. v1.4-14'te bir adım daha çıktı: **`details`'in içeriği hata sınıfına göre değişiyor.** Yerel PostgREST'e ölçüldü:

| Kod                     | `message`      | `details`                                                    |
| ----------------------- | -------------- | ------------------------------------------------------------ |
| `23505` (tekillik)      | kısıt adı      | `Key (class_id, day_of_week, starts_at)=(…) already exists.` |
| `23514` (CHECK)         | **kısıt adı**  | `Failing row contains (…)` — **tüm satır**                   |
| `ORB03` (bizim `raise`) | bizim cümlemiz | `detail =` ile yazdığımız                                    |

**Sonuç 1:** CHECK ihlalinde kısıt adı **`message`**'ta aranır. `dayPlanService` `details`'te arıyordu; üç ayrım da hiç eşleşmiyor, her `23514` genel cümleye düşüyordu. Kusur görünmüyordu çünkü istemcideki kopya doğrulama sunucuya varmadan reddediyordu — kopya kaldırılınca görünür hâle gelecekti.

**Sonuç 2 ve daha önemlisi:** `details` **asla ham basılmaz**. `23514`'te bu, kullanıcıya kendi satırının tamamını — kimlikler ve diğer sütunlar dahil — göstermek olurdu.

**Kural olarak:** bir dış sistemin hata gövdesinden okunan her alan, **o hata sınıfı için** ölçülerek doğrulanır. "Alan adı doğru" yetmez; o alanın **ne taşıdığı** da sınıfa bağlıdır.

---

### Karar: Bir satırın yokluğu tek anlama gelmeli — "bitirdim" bir sinyaldir

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `homework_submissions` "satırın **varlığı** teslimi anlatır" modeliyle tasarlandı ve tasarım denetleyenindi. O modelde bir satırın **yokluğu iki farklı şey** demek:

1. Öğretmen sınıfı işaretledi, bu öğrenci getirmedi.
2. Öğretmen henüz bu öğrenciyi işaretlemedi.

İlk teslim bunu bir sezgiyle çözdü — _"bir ödevde en az bir teslim varsa o ödev takip ediliyor sayılır"_ — ve sezgi **"hiç işaretlenmemiş" durumunu doğru kapatıyordu**. Kapatmadığı şey **yarım** işaretlenmiş ödevdi: öğretmen 15 öğrencinin 3'ünü işaretleyip bıraktığında kalan 12'si "getirmedi" sayılıyordu. Ve o sayı öğrencinin kartında duruyor, **veliye de görünüyor** (**K-03**).

**Karar: öğretmen bitirdiğini söyler.** `homework_assignments.submissions_recorded_at` — boş bırakılabilir, geri alınabilir. `null` iken ekran o ödev için oran **üretmez**.

**Alan adı bilerek `completed_at` değil:** tamamlanan şey ödev değil **işaretleme işi**. Ad, iddia ettiği şeyi doğru söylemeli.

**Genel ders — ve bu, K-22'nin bir katmanı:** K-22 "bir yokluk etiketi de bir iddiadır" der. Buradaki daha derin: **yokluğun kendisi belirsizse, ondan üretilen her sayı belirsizdir.** Bir modelde "kayıt yok"un birden fazla anlamı varsa, çözüm ekranda bir cümle bulmak değil, **şemaya ayırt edici bir sinyal koymaktır**.

⚠️ Kabul edilen bedel yazılı: "bitirdim" demeyi unutan öğretmende oran **hiç çıkmaz**. Yanlış çıkmasından iyidir.

---

### Karar: Payda ile pay aynı kümeden gelir; gelmiyorsa oran yayımlanmaz

**Durum:** Alındı
**Tarih:** 2026-09-13
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.4-15'te ödev kartındaki `X / Y teslim` oranının iki sayısı **farklı kümelerden** geliyordu: payda sınıfın **aktif** öğrencilerini sayıyor, pay ise sınıftan ayrılmış öğrencilerin teslimlerini de sayıyordu (tetikleyici onları bilerek kabul ediyor). 10 aktif öğrencilik bir sınıfta **"12 / 10 teslim"** çıkabiliyordu.

**İlk düzeltme yanlıştı ve yeni bir kusur açtı.** Payda `Math.max(totalStudents, submissionCount)` ile şişirildi ki "12 / 10" görünmesin. İki sonucu oldu:

1. **Payda uyduruldu.** 10 aktif + 2 ayrılmış teslimci = gerçekte 12 kişilik bir kümede ekran **"7 / 10"** yazıyordu. **Makul görünen ve yanlış olan bir sayı, saçma görünen ve doğru olandan kötüdür** — ilki sorgulanmaz.
2. **Durum bozuldu.** Türetme de o paydayı kullanıyordu: `submissionCount > totalStudents` olduğu an `submissionCount >= effectiveTotalStudents` **her zaman** doğru oluyor ve ödev **"Tamamlandı"** görünüyordu — mevcut sınıfın yarısı getirmemişken.

**Karar iki parçalı:**

**1. Payda birleşimdir.** Sınıfın aktif öğrencileri **∪** o ödevi teslim edenler. Bunun için sayaçlar sayı değil **kimlik** döndürüyor; birleşimin boyutu tek doğru paydadır.

**2. Tutarsız çiftten oran üretilmez.** `mapHomeworkRow`'a pay > payda gelirse iki sayı aynı kümeden gelmiyor demektir: payda **yayımlanmaz** ve "Tamamlandı" **türetilmez**. Bilinmeyen bir şeyi iddia etmektense hiçbir şey söylememek doğrudur (**K-22**).

**Kural olarak:** bir oranın iki sayısı **aynı kümeden** gelmek zorundadır. Gelmiyorsa çözüm, küçük olanı büyütmek ya da büyüğünü kırpmak **değildir** — ya küme düzeltilir ya oran yayımlanmaz. Bu, v1.3-01/D'nin (`exam_participant_count`) ve v1.3-01/C'nin (devam yüzdesi) aynı ailesi: **bir sayı, neyi saydığı bilinmeden gösterilemez.**

⚠️ Üçüncü bir ayrım da kayda geçti: sayaçlar artık `null` ("ölçülemedi" — tavan ya da hata) ile boş küme ("ölçüldü, kimse yok") arasında ayrım yapıyor. İlki sayı üretmez, ikincisi `0` üretir. İkisini birbirine karıştırmak, `submissions_recorded_at` kararının kaldırdığı belirsizliği geri getirirdi.

---

### Karar: Sıfır bir ölçümdür, yokluk değildir — ve ikisini kaynak ayırır

**Durum:** Alındı
**Tarih:** 2026-09-14
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** `ReportCard`'ın boş durum koşulu `values.every(value => value === 0)`
idi. Bugün ateşlenemiyordu çünkü üretim değerleri sabit `[0, 0, 0, 0]`; kartlar
canlı veriye bağlandığı gün **canlı bir kusur** olacaktı — dört hafta boyunca
gerçekten %0 devam eden bir sınıf (kapanmış şube, tatil dönemi) _"Rapor verisi
henüz yok"_ görecekti (**K-22**).

**Karar:** Ayrım **ekranda değil kaynakta** kurulur.

| Kaynağın söylediği | Anlamı         | Ekran        |
| ------------------ | -------------- | ------------ |
| sayılar `NULL`     | ölçülmedi      | bar yok      |
| sayılar `0`        | ölçüldü, sıfır | sıfır çubuğu |

`report_attendance_weeks()` ve `report_homework_weeks()` **her zaman tam dört
satır** döndürür; ölçülmemiş hafta boş sayılarla gelir. `ReportCard`'ın değer
tipi `(number | undefined)[]` olur ve boş durum **yalnız dördü de `undefined`**
iken çizilir.

**Gerekçe — eksen neden sunucuda.** İlk yazımda yalnız verisi olan haftalar
dönüyordu. O tasarım ekseni istemciye kurduruyordu: üç haftası boş bir sınıfta
tek satır döner, kalan üç haftanın tarihini istemci **kendi saatiyle**
hesaplamak zorunda kalırdı. `orbit_today()` ile kapatılan saat dilimi tuzağı
(#239) arka kapıdan geri girerdi.

**Bu, `null` / boş küme ayrımının aynısıdır** (v1.4-15, ödev oranları): orada
`null` "ölçülemedi", boş `Map` "ölçüldü, kimse yok" demişti. Aynı ayrım, bu kez
SQL'de.

---

### Karar: Rapor kartlarının kapsamı okuyanın kendisidir; kurum ortalaması öğretmene açılmaz

**Durum:** Alındı
**Tarih:** 2026-09-14
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Rapor ekranının alt başlıkları öğretmene _"Sınıf ve genel
ortalama"_, yöneticiye _"TYT kurum ortalaması"_ diyordu. "Kimin kapsamı"
sorusu #239'dan beri açıktı.

**Karar:** Üç fonksiyon da **`security invoker`**. Kapsamı RLS çizer: öğretmen
okuttuğu öğrencileri, yönetici kurumun tamamını görür. Öğretmene kurum
ortalaması **gösterilmez**; alt başlıklar bunu söyler ("Sınıflarınızın
ortalaması" / "Kurum ortalaması").

**Gerekçe.** Cevap zaten şemadaydı (2026-09-14'te ölçüldü):
`attendance_records` ve `exam_results` politikaları yöneticiye kurum genelini,
öğretmene `current_user_teaches_student` kadarını veriyor. Ve "Raporlar"
bölümü `educationAccess.ts`'te yalnız yönetici ve öğretmende — öğrenci/veli bu
ekranı hiç görmüyor. Kurum ortalamasını öğretmene açmak **`security definer`**
bir toplam gerektirirdi: yeni bir yetki genişlemesi, +1 advisor ve kendi
olumsuz senaryosu.

⚠️ **`exam_participant_count`'un dersiyle karıştırılmamalı.** O kararda
(2026-09-08) "okuyanın gördüğü satır sayısı" yanlıştı, çünkü iddia **sınavın
katılımcı sayısıydı** — okuyandan bağımsız bir olgu. Burada iddia zaten
okuyanın kapsamı. Aynı görünen iki durum, farklı iki soru; ayrım migration
yorumunda da yazılı.

---

### Karar: Sınav eğilimi yüzdedir ve sınav türü iddia edilmez

**Durum:** Alındı
**Tarih:** 2026-09-14
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** "Deneme gelişimi — TYT kurum ortalaması" kartı #239'dan beri
çizilemiyordu: farklı `max_score`'lu sınavlarda ortalama kuralı yazılı değildi.

**Karar:** Her sonuç **kendi sınavının tam puanına** oranlanıp yüzdeye çevrilir;
son dört sınav eskiden yeniye çizilir. **"TYT" etiketi kaldırılır.**

**Gerekçe.** Şemada **sınav türü sütunu yok** (2026-09-14'te ölçüldü). Bir
sınavın TYT olduğunu söyleyen hiçbir veri yokken kartın öyle demesi, #239'un
baştan beri şikâyet ettiği şeydi. Tür eklemek ayrı bir dilimdir (yeni sütun,
yeni form alanı, yeni testler) ve bu kartı beklemeye almaya değmez.

⚠️ **Ölçülen tuzak:** `exams.max_score` için **hiç CHECK yok** — tablodaki tek
CHECK `name` uzunluğu. Yani `0` da negatif de girilebilir ve sıfıra bölmeyi
şema engellemiyor. Süzgeç fonksiyonda: `max_score > 0` (**K-04**). Tavanı
yazılmamış sınav bir yüzde üretemez; bu v1.4-04'ün aynı sebeple aldığı kararın
kurum geneli hâli.

⚠️ Ve o süzgecin **tek** koşul olması bir ölçümün sonucu: yanında bir
`max_score is not null` daha vardı, mutasyon turunda kaldırıldığında **hiçbir
test kırmızıya dönmedi** (**K-23**). Sebep SQL'in kendisi — `null > 0` sonucu
`NULL`'dır. Ölü koşul kaldırıldı: okuyana iki ayrı kural varmış gibi
görünüyordu (**K-06**).

---

### Karar: Hesapları kişinin kendisi bağlar — iki taraflı kanıtla

**Durum:** Alındı
**Tarih:** 2026-09-14
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Yol haritası v1.4-17'yi açarken "mevcut kullanıcıya ikinci üyelik
açmanın guard'ı nasıl gevşetilir" diye soruyordu. Ölçüm sorunun yanlış
olduğunu gösterdi.

**Ölçülenler (2026-09-14):**

1. `organization_memberships_org_user_idx` **tam** bir UNIQUE
   (`organization_id, user_id`). Bir auth kullanıcısının bir kurumda ikinci
   üyeliği **zaten** olamaz. "Rolü kadar hesap" modeli buradan çıkıyor.
2. `internal_create_membership`'in guard'ı gevşetilseydi açılan şey başka bir
   kurumdaki kullanıcıya üyelik yazmaktı — ve fonksiyon aynı işlemde
   `profiles`'a `display_name` **ve** `must_change_password = true` yazıyor.
   Yani guard bir "ad karışır" koruması değil, bir **hesap ele geçirme**
   korumasıdır.

**Karar:** Guard **yerinde kalıyor**. Bağlamayı **kişinin kendisi** yapar:
hesap A bir kod üretir, hesap B'ye girilip o kod tüketilir. Kurum yöneticisi
bağlayamaz.

**Gerekçe.** Yanlış bağlanan bir hesaba **geçiş düğmesiyle girilir** — yani
bağlama, oturum açmakla eşdeğer bir yetkidir. Yönetici kendi kurumundaki
herhangi iki hesabı birleştirebilseydi, kendi hesabını bir öğretmeninkine
bağlayıp onun paneline geçebilirdi. İki taraflı kanıt bunu kapatıyor: iki
hesaba da girebilmek gerekir.

**Ek koşul — `must_change_password` kapalı olmalı.** Yönetici üyeyi kâğıt
fişteki geçici şifreyle yaratıyor ve o şifre `must_change_password` ile
kilitli. Kilit kalkmadan hesabın "sahibi" belirsizdir; geçici şifreyi bilen
yönetici de olabilir. Bağlama ancak kişi kendi şifresini belirledikten sonra
bir sahiplik kanıtıdır.

**Kod uzunluğu bir güvenlik kararıdır, okunabilirlik tercihi değil.** Kodu
bilen iki hesabı bağlayabiliyor; yani kod bir oturum açma sırrıyla aynı
ağırlıkta. 6 hane 10 dakikalık pencerede kaba kuvvetle denenebilirdi; 12
onaltılık karakter (≈2,8 × 10¹⁴) denenemez. Kod **hash'lenmiş** saklanıyor ve
yeni kod üretmek eskisini **siler** — kullanıcının bilmediği bir sır açık
kalmamalı.

**Reddedilen: kişi kayıtlarının birleştirilmesi.** Zaten başka bir kişiye
bağlı bir hesap için kayıtlar birleştirilmiyor (`ORB04`). İki insanın
hesaplarını tek gruba toplama riski taşır ve geri alınması zordur; ihtiyaç
doğduğunda ayrı bir karar olarak açılır (**K-04**).

---

### Karar: Kişi kaydı kurum-üstüdür

**Durum:** Alındı
**Tarih:** 2026-09-14
**Kararı Onaylayan(lar):** Arda Bülent

**Karar:** `people` tablosu **`organization_id` taşımaz** ve bu, `public`
şemasındaki **tek kurum-üstü iş tablosu** olur. RLS'i kurumdan değil
**sahiplikten** gelir.

**Gerekçe.** Bir kişi A kurumunda öğretmen, B kurumunda veli olabilir. Kurum
kimliği taşısaydı bu kişi iki kişi olurdu ve KVKK "verilerimi sil" talebinde
biri gözden kaçardı — 2026-08-25 kararının kişi kaydını gerektiren sebebi tam
buydu.

⚠️ Bunun bir bedeli var ve yazılıyor: §4.12'nin "her CRUD dilimi açık
`organization_id` süzgeci koyar" kuralını burada arayan biri bulamayacak.
Eksiklik değil, tasarım.

**Tablonun alanı yoktur ve olmamalıdır.** Ad `profiles`'ta, rol
`organization_memberships`'ta durur (**K-06**). `people` yalnız bir gruplama
anahtarıdır.

---

### Karar: Pilot onayı beklenirken altyapı yürür; pilotun kapsamı onay gününe kadar yazılmaz

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** v1.5 planlanırken pilot bir tarih gibi ele alınıyordu ve bütün iş ona göre sıralanıyordu. Ama pilot onayı bizim elimizde değil.

**Karar:** v1.5 **iki kola** ayrılır.

- **Altyapı kolu** (`v1.5-06 … v1.5-14`) pilot onayından **bağımsız** yürür. Amacı genel altyapının tamamlanması.
- **Pilot kolu** (`v1.5-01 … v1.5-05`) onaya bağlıdır. Onay geldiğinde kurum ihtiyaçlarına odaklı 1-2 haftalık bir tur koşulur, sonra denemeye geçilir.

**Pilot kolunun kapsamı bugün YAZILMAZ.** Hangi roller açılacak, kaç sınıf ve öğrenci girilecek, hangi ekranlar gerekiyor — hepsi kurumla konuşulunca belli olacak. Bugün yazılacak bir kapsam **tahmin** olurdu ve bu depo tahminlerin kod olarak biriktiğini bir kez ölçtü: v1.3'te 22 PR'lık ekran yazıldı ve hiçbiri gerçek kullanımda görülmedi (`ROADMAP` §4.12).

**Gerekçe.** Beklemek boşa gün, ama tahmin etmek boşa kod. İkisinden de kaçınmanın yolu, onaya bağlı olanı **bilinçli olarak boş bırakmak** (**K-10**).

**Bugünkü ekip durumu bu kararın parçasıdır:** Hamza rakip analizi topluyor ve arayüz sekme/bağlantı listesi o analiz bitince çıkacak. Liste gelmeden arayüz dilimi yazılamaz; bu yüzden iki kol gerçekten paralel.

⚠️ **Liste geldiğinde kodlamadan ÖNCE veri modeline karşı okunur** — hangi sekme hangi tabloya bakıyor, olmayan bir tablo var mı. Aksi halde arayüz işi bizim tarafta yapılmış işi revize ettirir.

---

### Karar: Pilot bir PWA olarak koşulur; native app'in bedeli pilotun kazancından büyük

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** "Web çok profesyonel değil, app yapsak daha iyi olur" değerlendirmesi yapıldı. Hissin kendisi gerçek; sebebi araştırıldı.

**Ölçülenler — hissi yaratan üç şey ve maliyetleri:**

| Sebep                             | Çözümü                                     | Maliyeti             |
| --------------------------------- | ------------------------------------------ | -------------------- |
| `orbit-v3-kappa.vercel.app`       | Alan adı (zaten alınıyor)                  | `v1.5-13`            |
| Adres çubuğunun görünmesi         | PWA "Ana Ekrana Ekle" — kendi ikonu ve adı | Bir manifest dosyası |
| İlk açılışın yavaşlığı (1.166 kB) | Kod bölme                                  | `v1.5-11`            |

**Karar:** Pilot **PWA** olarak koşulur. Native app pilot kapsamı dışındadır.

**Gerekçe — native'in ölçülmüş bedeli** (analiz `ROADMAP` §4.7'de, 2026-09-05):

- **App Store 4.2.6:** şablondan üretilen uygulamalar, içeriğin sahibi göndermedikçe reddediliyor. ORBIT elli dershane için elli uygulamayı kendi hesabından yükleyemez.
- **App Store 4.2 "asgari işlevsellik":** yalnız siteyi saran uygulama **push bildirimi olmadan reddediliyor.** Yani app kararı, aynı turda uygulama içine indirilen bildirim altyapısını **geri zorunlu kılıyor** — ve arka plan işçisi bugün yok.
- **Apple Developer hesabı** tüzel kişilik doğrulaması istiyor; şirketleşme pilot sonrasına bırakıldı.
- **Her güncelleme mağaza incelemesi** — `v1.5-14`'ün (kademeli açılış) tam tersi yönde çalışır ve eski sürümde kalan kullanıcı üretir.

**Ve bir şey native'de YAPILAMIYOR:** ana ekrandaki isim ve ikon manifest'ten, **kurulum anında** okunuyor. Kurum başına alt alan adı kendi manifest'ini sunarsa veli telefonuna "Orbit"i değil **kendi dershanesini** kurar. Native'de uygulama adı derleme anında sabitlenir.

**Tetikleyici:** pilot kurum "mağazada olsun" derse o gerçek kanıttır ve app, şirketleşme sonrası push ile birlikte yapılır.

---

### Karar: Supabase'de kalınır; Hetzner'e geçişin tetikleyicisi bildirim işidir

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Karar:** Bugün taşınma **yapılmaz**. Hetzner, **n8n/bildirim aşamasında** gündeme gelir. Ekstra maliyet üretilmez.

**Gerekçe.** `PLATFORM_SETTINGS` §3.7'deki A/B/C/D ayrımı ölçülmüştü: **B** (Hetzner frontend + Supabase Cloud) ve **C** (her şey Docker'da self-hosted) **sıfır kod değişikliği** istiyor, **D** (Supabase'siz) bir backend yazma projesi. Yani beklemek bizi bir yere mahkûm etmiyor — **C her zaman açık kalıyor** ve maliyeti zamanla artmıyor.

**Tetikleyici bildirimdir, barındırma değil.** Aynı bölümün cümlesi: _"Backend'i doğuracak olan barındırma değil, kimse ekranın başında değilken çalışması gereken iş."_ Bugün arka plan işçisi **yok**; bildirim onu doğuruyor. Dolayısıyla `v1.6-00` ile Hetzner aynı turun parçası olur.

⚠️ **n8n bir kısayol değil, aynı tetikleyicinin parçası.** n8n bir kanal değil orkestratör: WhatsApp düğümü de aynı Cloud API'ye bağlanır. Ve n8n'in **bir yerde çalışması** gerekir — yani "n8n ile çözelim" demek "bir sunucu ayağa kaldıralım" demektir.

🔴 **Taşınma veri yerleşimini ÇÖZMÜYOR.** Hetzner'in veri merkezleri Almanya, Finlandiya, ABD ve Singapur'dadır; **Türkiye yoktur.** Frankfurt'tan Falkenstein'a geçmek KVKK açısından yatay bir harekettir. Değişen tek şey veri işleyen zincirinden **Supabase Inc. (ABD şirketi)** çıkması; konum aynı kalır.

---

### Karar: Hesap bağını kişinin kendisi koparır

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent
**Ölçüm:** 2026-09-16 açılış taraması, `ROADMAP` §4.15 (B1 · B2)

**Bağlam:** 2026-09-14 kararı bağlamayı iki taraflı kanıta bağladı ve _"yanlış bağlanan bir hesap"_ ifadesini kendisi kullandı — yani yanlış bağlamanın olabileceği kabul edilmişti. Ama karşılığı yalnız **önleme**ydi.

**Ölçüldü:** bağı koparan **hiçbir yol yok** — ne canlı şemada, ne migration'larda, ne `accountLinkService`'te, ne arayüzde. `person_id` yalnız değer alıyor, hiçbir yerde `null`'a çekilmiyor; `authenticated` onu yazamıyor ve bunu sabitleyen bir test var. Kalan tek yol `service_role` ile elle müdahale — kuralın yasakladığı şey.

**Karar:** `unlink_accounts()` eklenir ve yetkisi **kişinin kendisindedir.**

**Gerekçe.** Bağlama iki taraflı kanıt ister çünkü iki hesaba da girebilmek bir **sahiplik** kanıtıdır. Koparma tek taraflı olabilir: bir hesabın "ben bu gruptan çıkıyorum" demesi kimseye zarar vermez ve yanlış ya da zorla kurulmuş bir bağı **kurbanın kendisi** kesebilir. Asıl ihtiyacı karşılayan şey budur.

**Reddedilen: kurum yöneticisine koparma yetkisi.** Yönetici bağı **kuramıyor** (2026-09-14 kararı bunu bilerek kapattı); koparabilmesi asimetri yaratırdı.

**Aynı dilimde kapanan ikinci şey — şart kodun bir yarısında duruyordu.** 2026-09-14 kararı _"Ek koşul — `must_change_password` kapalı olmalı"_ diyor ve gerekçesini de yazıyor: _"geçici şifreyi bilen yönetici de olabilir."_ Ölçüldü: şart `link_accounts`'ta (tüketen) **var**, `issue_account_link_code`'da (üreten) **yok.** pgTAP da aynı asimetriyi taşıyor — tüketen taraf için iddia var, üreten taraf için yok.

Açtığı yol, kararın kapattığını söylediği yolun **tam kendisi**: yönetici kâğıt fişteki geçici şifreyle üyenin hesabına girer, kod üretir, kendi hesabında tüketir → `switch-account` ona o üyenin oturumunu **üye kendi şifresini belirledikten sonra da** verir. Şifre sıfırlamadan farkı önemli: sıfırlama **gürültülüdür**, üyenin şifresi çalışmaz ve fark eder. Bu yol sessizdir.

✅ **Ölçüldü: `people` canlıda 0 satır** — geriye dönük veri düzeltmesi gerekmiyor, temiz sayfa.

---

### Karar: Online tahsilat doğrudan pazaryeri olarak kurulur; kurum-başına-hesap aşaması atlanır

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** Kurumların veliden aldığı taksitleri uygulama içinden tahsil etmesi isteniyor. İlk düşünce "önce kurum başına iyzico hesabı, sonra pazaryeri"ydi.

**Karar:** **Doğrudan pazaryeri** (alt üye işyeri). Ara aşama yapılmaz. Şirketleşmeye bağlı olduğu için **pilot sonrası** (`v1.9-01`).

**Gerekçe.** (a)'dan (b)'ye sonradan geçmek entegrasyonu **ikinci kez yazmak** demek: üye işyerinin kim olduğu değişir, veri modeli değişir, mutabakat değişir ve o ana kadar gelen **her kurumla yeniden masaya oturulur.**

Üstüne (a)'nın kalıcı bir güvenlik yükü var: kurum başına iyzico API anahtarı saklamak, veritabanı sızarsa **o kurumun üyeliğinden kart çekilebilmesi** demektir. Bugün şemada kart/IBAN/jeton kalıbına uyan **0 sütun** var; bu duruşu bozmaya değmez.

**Kart verisi bizim alan adımıza hiç girmez:** barındırılan ödeme sayfası + 3DS yönlendirmesi. Saklı kart kullanılırsa token iyzico'da durur, bizde yalnız referansı.

🔴 **İsim çakışması karara bağlanmadan kod yazılmaz.** iyzico'da "taksit" **bankanın karta yaydığı** taksittir; ORBIT'te "taksit" **kurumun ödeme planındaki aydır.** İkisi aynı ekranda görünecek. Üçünün de mümkün olduğu ölçüldü: aylık taksitin tek çekimle ödenmesi, yıllığın karta bölünmesi, ve saklı kartla otomatik aylık tahsilat.

**Komisyonu kurum yutar; banka taksitinde vade farkı veliye yansır** ve seçim kurum başına ayardır. Gerekçe: **ücret sıfırla değil bugünkü tahsilat maliyetiyle kıyaslanır** — veli arama, geciken ve hiç ödenmeyen taksitler, nakit taşıma, elle mutabakat. Her online kart işleminin bir maliyeti var (tek çekimde bile) ve taksitte artıyor; ama tahsilat oranını birkaç puan iyileştirmesi bunu kat kat karşılar. Her şeyi veliye yansıtmak **kullanımı öldürür** ve amaca ters.

**Veri modeli sonucu:** `charged_amount`, `net_amount`, `fee_amount` ve `bank_installment_count` ayrı durur. `paid_at` **"kurumun alacağı kalmadı"** demektir, komisyondan bağımsız.

⏳ **Kaydı düşülen alternatif:** havale/EFT (FAST) + ödeme referansıyla otomatik eşleştirme. Veli için bedava, kurum için çok düşük; bedeli banka entegrasyonu. Tetikleyici: komisyon tutarı, eşleştirme işinin maliyetini geçtiğinde.

---

### Karar: Otomasyon sekmesi gizlenmez, kaldırılır

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Karar:** Otomasyon sekmesi, ekranı, tipleri ve demo verisi **silinir** (`v1.5-10`). Menüden gizlenip kod bırakılmaz.

**Gerekçe.** Arkasında **tablo yok, servis yok**; yalnız ekran var ve demo verisinden besleniyor (`PROJECT_STATE` bağlantı matrisi: Otomasyon satırı "Tablo ❌ Servis ❌ Ekran ✅"). Gizlemek ölü kod bırakır, "çağıranı olmayan servis kalamaz" kapısıyla çatışır ve ileride okuyan biri **çalıştığını sanır.**

**Emsal kendi geçmişimizde:** v1.4-05 türetilemeyen üç öğeyi (`"Tamamlandı"`, `Student.homework` "7/9", "Ödev tamamlama" kartı) beklemeye bırakmadı, **kaldırdı** — ve bu depo aynı kararı bir kez daha verdi: _"Kuralı olmayan kart, kural yazılarak değil kaldırılarak kapandı."_

**Geri getirme yolu kayıtlı:** ekran görüntüsü elde ve git geçmişinde duruyor. İleride eklenirse stil bozulmadan eklenir.

⚠️ Bir ayrım: **silinen şey arayüzdeki sekme.** n8n'in ileride **altyapı** olarak gelmesi ayrı bir iştir (`v1.6-00`) ve bu kararla çelişmez.

---

### Karar: Şirketleşme pilot sonrasına bırakılır — ve üç işi birden erteler

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Karar:** Şirketleşme **pilot sonrası.** Pilot, tüzel kişilik gerektirmeyen kapsamla koşulur.

**Bu kararın kapsamı, adından geniştir.** Üç ayrı iş tüzel kişiliğe bağlıydı ve üçü birlikte pilot dışına çıkıyor:

| İş                     | Neden şirkete bağlı                           | Yeni yeri                    |
| ---------------------- | --------------------------------------------- | ---------------------------- |
| iyzico pazaryeri       | Ana üye işyeri sözleşmesi tüzel kişilik ister | `v1.9-01`                    |
| Apple Developer hesabı | D-U-N-S + tüzel kişilik doğrulaması           | Native app erteleniyor → PWA |
| WhatsApp Cloud API     | Meta Business doğrulanmış işletme ister       | `v1.6-00`                    |

**Gerekçe.** Üçü de pilotun **amacı** değil: pilot, kurumun operasyonunu yönetebildiğimizi görmek için koşuluyor. Tahsilat, mağaza dağıtımı ve WhatsApp bildirimi bunun kanıtı değil, sonrasının ürünü.

✅ **Pilotun bunlara ihtiyacı olmadığı doğrulandı:** tahsilat bugünkü gibi elle işaretlenir · dağıtım PWA ile yapılır · bildirim uygulama içinde kalır · kurtarma maili spam'a düşse bile tek yol değildir, çünkü **yönetici üyenin, operatör de yöneticinin** şifresini sıfırlayabiliyor.

---

### Karar: Derslik bir varlıktır; çakışma serbest metinle değil kimlikle engellenir

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent
**Değiştirdiği karar:** "Derslik çakışması engellenmiyor — serbest metin katı kural taşımaz" (2026-09-13)

**Bağlam:** Derslik çakışmasının engellenmesi _"bir kurumun yönetimi için temel gereklilikler"_ listesine girdi. 2026-09-13'te bu bilinçli olarak açık bırakılmıştı ve gerekçesi üç maddeydi.

**O gerekçeler yanlış çıkmadı — biri planın tarifi oldu, biri gereksinime dönüştü:**

1. _"Yazım farkı kuralı deler"_ ("A-101" ≠ "A101") — **hâlâ doğru**, ve tam olarak bu yüzden çözüm serbest metne indeks koymak değil. Serbest metin **kaldırılıyor**.
2. _"Doğal olarak paylaşılan değerler var"_ ("Online", "Bahçe", "Salon") — **hâlâ doğru**, ve `rooms` tablosunda bir **"paylaşılabilir"** bayrağına dönüşüyor. Paylaşılabilir bir derslik çakışma kuralının dışında kalır.
3. _"Güvenilir çözüm `rooms` tablosu + seçim listesi olurdu; bu dilimi belirgin biçimde büyütürdü"_ — **bu cümle yeni dilimin tarifidir.** Değişen tek şey, o büyüklüğün artık yapılmaya değer bulunması.

**Karar:** `rooms` tablosu eklenir; `schedule_entries.room` serbest metni `room_id`'ye döner ve çakışma kısmi tekil indeksle engellenir.

**Ölçülenler (2026-09-16):**

- ✅ **Öğretmen ve sınıf çakışması şemada ZATEN engelli** — `schedule_entries_teacher_slot_idx` ve `schedule_entries_class_slot_idx`, ikisi de kısmi tekil indeks. Açık olan **yalnız derslikti**; yani bu dilim eksik üçüncü bacağı tamamlıyor.
- ✅ **`schedule_entries` üretimde 0 satır** — serbest metinden kimliğe geçişte **veri göçü yok.** Bu dilimin bugün yapılmasının en ucuz olduğu an; ilk gerçek program girildikten sonra aynı iş bir göç işi olur.

**Genişletme (2026-10-12, göç `20261030000000`, kullanıcı isteği):** süre kesişmesi kuralı sınıfa ve öğretmene de uygulandı; aynı-başlangıç indeksleri son güvence olarak kalır, Türkçe sebebi tetikleyici verir. Üretimde kesişen satır yoktu (ölçüldü).

**Uygulama (2026-10-12, göç `20261029000000`):** karar uygulandı, iki eklemeyle — çakışma aynı başlangıca değil **süre kesişmesine** bakar (indeks yerine tetikleyici + dersliğe kilit), ve serbest metin sütunu **genişlet–daralt** ile kaldırılır: bu göçte yalnız okunur bir kopya olarak kalır, ayrı bir göçte düşer. Gerekçe: göç merge anında uygulanıyor, açık sekmeler eski uygulamayla o sütunu okumaya devam ediyor.

⚠️ **K-22 uyarısı yönü değişiyor.** Eski karar _"ekran engelliyormuş gibi görünmemeli"_ diyordu. Artık gerçekten engelliyor — dolayısıyla yeni yükümlülük tersi: **engellendiğinde sebebi söylenmeli** ("A-101 bu saatte 11-A dersinde"), yoksa kullanıcı neyin çakıştığını bilmez.

---

### Karar: Deneme sınavı ders bazında kırılım taşır — tek net puan dershanenin sorusunu cevaplamıyor

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent

**Bağlam:** "Deneme girişi" temel gereklilik listesine girdi. İlk bakışta bir ekran işi gibi görünüyordu; ölçüm başka söyledi.

**Ölçülenler (2026-09-16, canlı şema):**

| Ne                       | Sonuç                                                           |
| ------------------------ | --------------------------------------------------------------- |
| `exams.class_id`         | **nullable** — kurum geneli bir deneme kaydedilebilir           |
| `exams.subject_id`       | **nullable** — tek derse bağlı olmayan bir sınav kaydedilebilir |
| `exam_results` sütunları | `exam_id`, `student_id`, **`score numeric(6,2)`** — tek sayı    |

Yani şema bir denemeyi **bir satır olarak** tutabiliyor, ama **ders bazında doğru/yanlış/net tutacak hiçbir yeri yok.**

**Karar:** Ders bazında kırılım eklenir. Bir denemede Türkçe/Matematik/Sosyal/Fen ayrı ayrı girilir; net = doğru − yanlış/4.

**Gerekçe.** Bir dershanenin denemeden beklediği şey öğrencinin toplam neti değil, **hangi derste zayıf olduğu** — öğretmene neyi düzelteceğini söyleyen tek bilgi o. Tek `score` ile "Matematik neti düşük" sorusu **hiçbir şekilde** cevaplanamaz; türetilecek bir veri yok, saklanmamış bir veri var.

**Reddedilen: pilotta tek net, kırılım sonra.** Bu depo aynı durumu bir kez yaşadı ve dersi yazılı: v1.4-05'te türetilemeyen üç öğe (`"Tamamlandı"`, `Student.homework` "7/9", "Ödev tamamlama" kartı) beklemeye bırakılmadı, **kaldırıldı** — çünkü söz verilip gelmeyen bir alan, bir veriyi değil bir **beklentiyi** gösterir (`DECISION_LOG` — "Ödev teslim takibi kendi dilimidir; ama takip edilmeyen şey bugün iddia edilmez"). Kırılımı erteleyip ekranda ders adları göstermek aynı kalıba düşerdi.

**Kapsam — bir ekran değil bir şema dilimi:**

- Ders bazında sonuç tablosu (`exam_id` + `student_id` + `subject_id` → doğru, yanlış, net) ve RLS'i
- Toplu giriş ekranı: sınıf listesi üzerinden, ders ders
- **`exam_ranking()` toplamı anlamak zorunda** — sıralama bugün tek `score`'a bakıyor; kırılım gelince toplam net türetilmiş bir değer olur ve sıralamanın kaynağı netleşmeli
- Eksi net **kabul edilir** — mevcut karar aynen geçerli: "Puanın tavanı vardır, tabanı yoktur"

⚠️ **Açık bırakılan soru:** net katsayısı (yanlış/4) sınav türüne göre değişir ve bugün şemada **sınav türü kavramı yok** — mevcut karar bunu bilerek reddetmişti ("Sınav eğilimi yüzdedir ve sınav türü iddia edilmez"). Katsayının nerede yaşayacağı dilim açılışında karara bağlanır: sabit mi, deneme başına mı, yoksa ders başına mı.

---

### Karar: Optik okumaya girilmez — kurum okur, biz sonucu alırız

**Durum:** Alındı
**Tarih:** 2026-09-16
**Kararı Onaylayan(lar):** Arda Bülent
**İlgili karar:** "Deneme sınavı ders bazında kırılım taşır" (2026-09-16) — bu karar o verinin **nasıl geldiğini** belirler

**Bağlam:** Deneme sonuçlarının sisteme girişi araştırıldı. İlk tasarım telefon kamerasıyla **optik form okumaydı** (OMR): öğrenci/öğretmen cevap kâğıdını çeker, sistem baloncukları okur, cevap anahtarıyla karşılaştırır, net hesaplar. Araştırma ciddiydi ve teknik olarak yapılabilir olduğunu gösterdi (OpenCV, perspektif düzeltme, template eşleme, güven skoru).

**Karar: OMR yapılmıyor.** Kurum denemeyi **kendi mevcut okuyucusuyla** okur; platform **yalnız sonucu** alır.

**Gerekçe — üç ayrı sebep ve üçü de bağımsız olarak yeterli:**

1. **Asıl zorluk bizim optiğimiz değil, yayınevlerinin optiği.** Her yayınevinin formu farklı: soru numaralandırması, bölüm başlıkları, baloncuk yerleşimi. Kendi formumuza QR/marker koyabilirdik ama **yayınevinin basılı formuna koyamayız.** Yani her yayınevi için bir "template" tanımlamak ve bakımını yapmak gerekirdi — ürünün asıl işi olmayan, sürekli büyüyen bir bakım borcu.
2. **Hatalar sessiz değil, ama pahalı.** Silgi izi, hafif işaretleme, iki şık, gölge, parlama, kırışık kâğıt, düşük kamera — hepsi doğruluğu düşürüyor. Karşılığı "güven skoru + kullanıcıya sor" olurdu; yani kullanıcı yine tek tek kontrol edecekti. **Kurumun zaten çalışan bir optik okuyucusu varken** bu iş net bir kayıp.
3. **Kurumun çalışma düzenini değiştirmiyoruz.** Dershane denemeyi bugün de okuyor. Ondan "okuma yönteminizi bırakın" istemek, satışta sürtünme; "sonucu bize de verin" istemek ise kolay.

**Ürünün değer önerisi de bu kararla netleşiyor** — ve OMR'dan daha güçlü bir yerde duruyor:

> Hangi yayınevinin, hangi optik okuyucusunun veya hangi sınav sisteminin kullanıldığı önemli değil; **sonuçlar tek yerde birleşir.**

Öğrenci X Yayınları'nda 85, Y'de 79, kurum denemesinde 82 net yaptıysa üçü **aynı grafikte** görünür. Yayınevinin kendi uygulaması bunu yapamaz, çünkü yalnız kendi denemesini bilir.

**Kapsam — `v1.5-16`:**

- Kurum yöneticisi Excel/CSV yükler; **sütun eşleme** ekranı gelir (her yayınevinin/kurumun başlıkları farklı: `TR_D` · `Türkçe Doğru` · `turkce_dogru`)
- **Öğrenci eşleştirmesi isimle DEĞİL `students.student_number` ile.** Anahtar zaten yerinde ve kararı da yazılı: "Öğrenci numarası kurumun defterinden gelir; sunucu üretmez". İsimle eşleştirme aynı adlı iki öğrencide sessizce yanlış sonuç yazardı.
- Ders bazında **doğru / yanlış / boş** saklanır; net **türetilir**, saklanmaz (tek doğruluk kaynağı — **K-06**)
- Sabit sütunlar (`TurkishCorrect`, `MathCorrect` …) **kullanılmaz**; ders bazında satır tutulur. Sebep: TYT/AYT/LGS ve kurum içi sınavların ders kümeleri farklı ve sabit sütun her yeni sınav türünde şema değişikliği isterdi.
- Deneme metadata'sı: yayınevi, deneme adı, kitapçık, yıl

🔗 **Bu dilim `v1.7-02`'ye bağlı ve onu öne çekiyor.** `v1.7-01/02` (CSV/Excel toplu aktarım, sütun eşleme, idempotent import) Phase 2'de duruyordu; deneme sonucu içe aktarma **tam olarak o makineyi** istiyor. İkisini iki kez yazmamak için altyapı bir kez kurulur ve iki tüketici de onu kullanır.

⚠️ **Sınav türü kavramına dokunuyor.** Yayınevi ve kitapçık metadata'sı gerekiyor; mevcut karar ise "Sınav eğilimi yüzdedir ve **sınav türü iddia edilmez**" diyor. O karar sınav türünü _iddia etmemeyi_ seçmişti; burada tür bir **veri alanı** olarak geri geliyor. Dilim açılışında ikisi karşılaştırılmalı — çelişki mi, kapsam genişlemesi mi.

**Reddedilen ama kaydı düşülen:** OMR bir gün ürüne değer katabilir — ama **kendi** oluşturduğumuz optiklerde, QR/marker ile ve kurum içi sınavlar için. Yayınevi formlarını okumak hedef değil. Tetikleyici: kurumların "kendi kurum içi sınavımızı da okutalım" talebi.

> **Sonradan düzeltme (2026-12-02):** karar yerinde, ama kapsamı genişledi: kurumun okuyucusunun **ham .dat çıktısı** da kabul ediliyor (şablonla tarayıcıda okunur, cevap anahtarıyla değerlendirilir). Kâğıdı yine kurum okur; kamerayla okuma yok. Bkz. "Okuyucunun .dat çıktısı da kabul edilir" (ana plan 4.20).

**Kapsam dışı — bilinçli olarak sonraya:** yayınevi bağımsız gelişim grafikleri, sınıf/kurum karşılaştırmaları ve konu bazlı analiz. Veri modeli bunları **mümkün kılacak** biçimde kurulur ama ekranları `v1.8` (gelişmiş filtreleme ve raporlama) işidir. YZ destekli yorum (_"son beş denemede matematikte düşüş var"_) v2.0'ın LLM kapısına tabidir.

### Karar: Bağ koparma grubu dağıtmaz, ama son hesapta bağ tamamen çözülür

**Karar (2026-09-18, `v1.5-07` · #319):** `unlink_accounts()` **çağıranın kendi bağını** koparır; gruptaki diğer hesaplara dokunmaz. **İstisna:** koparmadan sonra grupta tek hesap kalacaksa, o hesabın da bağı çözülür.

**Gerekçe — iki farklı soruya iki farklı cevap:**

1. **"Bir hesabı gruptan çıkarmak" ile "yanlış kurulmuş bir bağı geri almak" aynı şey değil.** İlki bir tercih; ikincisi bir **düzeltme**. §4.15'in B1+B2'si birlikte okunduğunda ortaya çıkan senaryo ikincisidir: kâğıt fişteki geçici şifreyle açılan bir bağ, kurbanın hiç istemediği bir bağdır ve geri alınması **tam** olmak zorundadır.
2. **Yarım kalmış bir grup, geri dönüş yoludur.** A ve B bağlıysa ve A koparsa, B'nin `person_id`'si dolu kalır. B o kişi kaydına bağlı tek hesaptır; menüsü çizilmez, geçiş yapamaz — yani **işlevsel olarak** bağsızdır. Ama `person_id` durduğu için B yeni bir bağlama kodu üretip A'yı (ya da başkasını) **aynı kişi kaydına** tekrar bağlayabilir. Koparmanın amacı buysa, yarım bırakmak amacı boşa çıkarır.

**Neden gruba dokunulmuyor (istisna dışında):** üç hesabı olan biri bir tanesini ayırmak isterse, diğer ikisinin bağı onun kararı değil — o iki hesap arasındaki bağ **durmaya devam eder**. Koparma kişinin **kendi** kimliği üzerindeki bir işlem.

⚠️ **İstisna "başka birinin kaydına dokunmak" değil.** Kalan hesap tanım gereği **aynı kişi kaydına** bağlı, yani aynı kişinin hesabı. Başka bir kişinin kaydı hiç okunmuyor: `update` yalnız `person_id = kisi_id` olan satırları görüyor.

**Yetki kişinin kendisinde, yöneticide değil** (karar 2026-09-16 teyit edildi). Sebep bu dilimde daha da netleşti: yönetici koparabilse, **B1'i kullanan kişi izini de temizleyebilirdi** — bağı kurar, kullanır, koparır ve geriye yalnız iki denetim satırı kalırdı.

**Denetim izi:** etkilenen **her** hesabın **her** aktif üyeliğinin kurumuna bir `account_link.severed` satırı yazılır. Bir kurum yalnız kendi üyesine ait olayı görür; başka kurumun hesabı o kuruma yazılmaz. `severed_by_self` bayrağı koparanı işaretler — bir yönetici kendi kurumunun denetim kaydında "bu üyenin hesap bağı koparıldı, koparan kendisi değil" ayrımını görebilir.

⚠️ **Sahipsiz kalan `people` satırı SİLİNMİYOR.** İlk yazımda siliniyordu; **Yıkıcı Migration Kontrolü** o `delete`'i yakaladı ve `-- ALLOW-DESTRUCTIVE` kaçış yolu **kullanılmadı** çünkü silmeye gerek yoktu: güvenlik özelliği _"o kişi kaydına bağlı hesap kalmaması"_ ve onu `update` sağlıyor. Sahipsiz satır opak bir kimlikten başka bir şey taşımıyor, kimse ona bakmıyor — `my_linked_accounts` da geçiş kapısı da `person_id` üzerinden çalışıyor. Emsal aynı ailenin bir önceki migration'ı: eski bağlama kodu silinmek yerine süresi bitiriliyor, gerekçesi de aynı. **Kapı, gereksiz bir yıkıcı ifadeyi kaldırttı.**

**Reddedilen alternatif:** koparmayı "grubu tamamen dağıt" olarak tanımlamak. Üç hesaplı bir kişinin bir hesabını ayırmak isterken hepsini kaybetmesi, kullanıcının istemediği bir yan etki olurdu — ve geri alması için iki kod üretip iki bağ kurması gerekirdi.

### Karar: CSP kapısı `VERCEL_ENV`'e bağlanır, CI'ın körlüğü kabul edilir

**Karar:** CSP ↔ `VITE_SUPABASE_URL` karşılaştırması yalnız `process.env.VERCEL_ENV` tanımlıyken koşar. CI'a gerçek Supabase adresi **verilmez**; CI yer tutucu ile derlemeye devam eder ve gerçek karşılaştırmayı **hiç görmez**.

**Sebep:** Karşılaştırmanın anlamı, uygulamanın _gerçekten bağlanacağı_ adresi _gerçekten servis edilecek_ CSP ile eşleştirmek. Gerçek adresin tek otoritesi Vercel ortam değişkeni. CI'a o adresi yazmak kapıyı CI'da çalıştırırdı ama karşılaştırılan iki değerin ikisi de depoda olurdu — yani kapı kendi kendini onaylardı ve gerçek ayrışmayı (Vercel değişkeni değişti, `vercel.json` unutuldu) **yine göremezdi**. Üstelik `ci.yml`'ye üçüncü bir kopya eklenmiş olurdu: kaldırmaya çalıştığımız ikizi çoğaltmak.

`deploymentEnvironment`'a bağlanmadı ve sebebi ölçüldü: CI `pnpm build` koşuyor, `VERCEL_ENV` tanımsız olduğu için o değer CI'da da `"production"` çözülüyor. Kapı ona bağlansa CI yer tutucu URL yüzünden kırmızıya dönerdi.

**Reddedilen alternatifler:**

- **CI'ya gerçek adresi vermek** — yukarıdaki sebep. Adres gizli değil (`vercel.json`'da ve her pakette düz metin), yani reddin gerekçesi güvenlik değil **anlamsızlık**.
- **Yer tutucu ana adlarını kara listeye almak** (`placeholder.supabase.co` atlanır) — kara listeler çürür; bir gün başka bir yer tutucu kullanılır ve kapı sessizce atlar.

**Bedeli açıkça:** gerçek karşılaştırma yalnız dağıtım derlemesinde koşar. Karşılığı üç CI kapısı — denetleyicinin birim testleri, `vercel.json`'ın tek başına tutarlılığı (`https` ↔ `wss` aynı proje), ve gerçek `vite.config.ts` fonksiyonunu kasten yanlış bir değerle çağıran bir iddia.

---

### Karar: Migration anahtarları saat yakalayana kadar önde kalır

**Karar:** Sıradaki migration `20260928…` olarak adlandırılır. Migration damgası bir tarih değil, bir **sıralama anahtarı** olarak kabul edilir; eklenen her migration mevcut en büyük anahtardan büyük olmak zorundadır.

**Sebep:** İki yol migration'ları ayrı sırayla uyguluyor — yerel ve CI (`supabase test db`) her koşuda sıfırdan **ad sırasıyla**, üretim (Supabase GitHub entegrasyonu) yalnız uygulanmamış olanları **zaman sırasıyla**. Bugün gerçek tarihle (`20260918…`) yazılacak bir migration yerelde dokuz uygulanmış migration'dan önce, üretimde sonra koşar: aynı dosya kümesinden iki ayrı şema evrimi, testler yeşil, üretim başka bir yerde.

Saatle uyum kozmetik; üretimi koruyan özellik tek yönlü artış. Ve "önde olma" kendiliğinden kapanıyor — 2026-09-28'den sonra gerçek tarih zaten en büyük anahtar olur.

**Reddedilen alternatifler:**

- **Dokuz dosyayı yeniden adlandırmak** — uygulanmış migration'ın adı `schema_migrations`'ta kayıtlı; adı değişirse Supabase onu **yeni sanıp tekrar uygular**. Bu, düzeltmeye çalıştığımız şeyden daha ağır bir üretim olayı.
- **Gerçek tarihi kullanıp sıra ayrışmasını kabul etmek** — ayrışmanın sonucu sessiz ve testlerle görünmez.

**Kapısı:** `supabase/tests/deployment/migrationOrderIsMonotonic.test.ts`. İki sayı tutuyor (adet + en büyük anahtar) ve her yeni migration'da ikisinin güncellenmesini istiyor; güncelleme sırasında sorulan soru tam olarak sormamız gereken soru — _"benim dosyam en üstte mi?"_

---

### Karar: Ortaklık sona erdi; üç platform da tek sahibe döndü ve Supabase temiz kurulumla yeniden açıldı

**Durum:** Uygulandı (bekleyen panel ayarları bölüm sonunda)
**Tarih:** 2026-09-19
**Onaylayan:** Arda Bülent

**Bağlam:** 2026-08-22'de GitHub, Supabase ve Vercel'in üçü de Hamza'nın hesaplarına taşınmıştı. Gerekçe o tarihte yazıldı ve doğruydu: Vercel/Supabase koltuk paylaşımı ücretli plan istiyordu, Hamza'nın sahiplenmesi entegrasyonları bağlamasını sağlıyordu. Ortaklık sona erince o gerekçe ortadan kalktı. **O kayıt silinmiyor** — bugün geçersiz olması, o gün yanlış olduğu anlamına gelmez.

**Karar:**

1. **GitHub — devir.** `Hamzabyrk/orbit_v3` → `ardabulent/orbit_v3`. Yeni repo açmak yerine transfer seçildi.
2. **Supabase — yeni proje, temiz başlangıç.** `vlduktyygzfjpjdzuhxy`, org `ORBIT's Org`, bölge `eu-central-1`. 72 göç uygulandı, veri taşınmadı.
3. **Vercel — yeni proje.** `orbit-v3`, kapsam `ardabulent911-3297s-projects`, üretim adresi `orbit-v3-kappa.vercel.app`.
4. **Türkiye'ye taşınma ertelendi.** Pilot anlaşmasına kadar Supabase Cloud'da kalınıyor.
5. **Eski kopyalar silinmiyor.** Yeni kurulum uçtan uca doğrulanana kadar Hamza'daki projeler yedek olarak duruyor.

**Gerekçe:**

**Devir, yeni repo açmaya tercih edildi** çünkü transfer 218 PR, 105 issue ve Actions koşum geçmişini koruyor. Yeni repo yalnız commit geçmişini taşırdı; bu depoda kararların çoğu PR açıklamalarında yaşıyor ve onların kaybı belge kaybıdır.

**Supabase'de devir yerine yeni proje seçildi** çünkü eski proje Hamza'nın organizasyonunda ve proje transferi organizasyon sahipliği gerektiriyor. Ayrıca pilot öncesi olduğumuz için korunması gereken gerçek veri yok — temiz kurulum hem daha hızlı hem daha az riskli. **Bedeli:** kurum ve operatör bootstrap'ı yeniden yapılacak.

**Bölge bilerek `eu-central-1` bırakıldı.** Değiştirmek `ROADMAP` §4.23'ün gecikme ve eşzamanlılık kayıtlarını karşılaştırılamaz hale getirirdi. Veri yerleşimi ayrı bir konudur ve `PLATFORM_SETTINGS` §3.7'de izleniyor.

**Laravel'e geçme tavsiyesi değerlendirildi ve reddedildi.** Öneri iki iddiayı birleştiriyordu: sunucunun Türkiye'de olması gerektiği (**doğru**) ve bunun için Laravel gerektiği (**gerekmiyor**). §3.7'nin 2026-09-10 ölçümü dört seçeneği karşılaştırıyor; Türkiye yerleşimini **self-hosted Supabase** sıfır kod değişikliğiyle çözüyor. Laravel ise 55 PostgREST çağrı yeri, 16 GoTrue çağrısı, `auth` şemasına dokunan 21 göç ve tüm öğrenci/veli RLS zinciri demek — ayrıca K-01..K-29 kural birikimi ve §4.23'ün 21 bulgusu geçersizleşirdi.

**Ölçülen iki yan etki:**

- **`secret_scanning` ve `secret_scanning_push_protection` devirde kapandı.** GitHub bu ayarları transferde taşımıyor. Aynı gün geri açıldı. Public repoda ücretsizler ve push protection "yanlışlıkla anahtar commit'lemek" sınıfını **push anında** durduruyor.
- **Supabase→GitHub ve Supabase→Vercel entegrasyonları koptu.** Beklenen ve doğru: GitHub App kurulumları **hesaba** bağlıdır, repoya değil. Yeniden kurulmaları gerekiyor; o zamana kadar göçler elle uygulanıyor.

**Bir yıllık bilinmez bu turda kapandı.** `PLATFORM_SETTINGS` bölüm 5, 2026-09-04'te _"onay sayısı 0'ken Arda'nın neden merge edemediği bilinmiyor ve üçüncü bir teori uydurulmayacak"_ diye kayda geçmişti. Sebep ölçüldü: **ruleset'in yanında ayrı bir klasik dal koruması** duruyordu ve o 1 onay istiyordu. GitHub ikisini birden uygular. Eski kayıttaki _"main klasik korumayla değil ruleset ile korunuyor"_ çıkarımı yanlıştı; dayandığı 404, korumanın yokluğundan değil **Arda'nın admin olmamasından** geliyordu. Klasik kural silindi, ruleset kaldı.

> 📌 **Denetleyenin ilk teorisi de yanlıştı ve bu da kayda geçiyor.** Engelin `require_extra_approval_for_unattributed_changes` olduğu söylenmişti (commit'ler `Co-Authored-By` taşıdığı için). O ayar kapatıldı ve PR'lar **yine** engelliydi. Yani teori ölçümle çürütüldü. Aynı hata iki kez yapıldığı için sebep ayrı yazılıyor: **admin olmayan bir hesabın 404'ü, "yok" demek değildir.**

**Reddedilen alternatifler:**

- **Yeni GitHub reposu açmak** — PR ve issue geçmişini kaybederdi.
- **Eski Supabase projesini devralmak** — organizasyon sahipliği gerektiriyor ve taşınacak veri yok.
- **Şimdi Türkiye VPS'ine geçmek** — kod değişmezdi ama yedekleme, PITR, yama ve nöbet sorumluluğu bugün üstlenilirdi. Pilot anlaşması yokken bedeli erken.
- **`supabase config push` ile ayarları toplu itmek** — `config.toml` yerel yığın için yazılmıştır ve `[remotes]` bölümü yoktur; push, üretim Site URL'ini `127.0.0.1` yapar ve şifre sıfırlamayı kırar. CLI'ın kendi yardım metni de bu tuzağı adıyla anlatıyor.

---

### Karar: Arayüz dondurma kararı sona erdi; yenileme uzun ömürlü dalda yapılır, kopya klasörde değil

**Durum:** Kabul edildi
**Tarih:** 2026-09-19
**Onaylayan:** Arda Bülent

**Bağlam:** ROADMAP §1'de kayıtlı bir karar vardı: _"UI/UX tasarımı korunacak; yalnızca veri kaynağı, yetkilendirme, form davranışı, loading/error/empty durumları bağlanacak."_ v1.0 zaten bir arayüz demosuydu ve otuz üç günlük bütün altyapı işi onun **altına** yapıldı. Karar o gün doğruydu: değişen bir yüzeyin altına altyapı örmek iki işi birden yapmak olurdu.

Bugün iki şey değişti. Ortaklık bitti ve arayüz kolu sahipsiz kaldı (eski düzende rakip analizi ve ekran listesi Hamza'daydı, teslim edilmedi). İkincisi, hedef netleşti: kurumlarla görüşüp ilk müşteriyi bulmak. O sohbette gösterilecek şey arayüz.

**Karar:**

1. **Arayüz dondurma kararı sona erdi.** Yenileme başlıyor ve kapsamı şu: **13 canlı ekran × 4 rol görünümü.** `Otomasyonlar` kaldırılıyor (`v1.5-10`), yani demoya girmiyor.
2. **Yenileme `feat/arayuz-v2` dalında yapılır.** `main` etkilenmez; üretim dağıtımı tetiklenmez, göçler üretime uygulanmaz.
3. **Kopya klasör yaklaşımı reddedildi** (aşağıda).
4. **Kuruma gerçek uygulama gösterilir.** Önizleme dağıtımları **demo aracı değil, geliştirme sırasında test aracıdır**; Vercel Deployment Protection **açık kalır**.
5. **Repo şimdilik public kalıyor**, gizliye alınmıyor.
6. **Hamza'daki eski kopyalar duruyor**, bizi rahatsız ederse kendi tarafımızdan silinir.
7. **Kullanılmayan shadcn bileşenleri silinmiyor** (aşağıda).

**Gerekçe:**

**Neden önce arayüz, sonra düzeltmeler.** İki turda 32 bulgu birikti (§4.23'ten 21, §4.24'ten 11). "Önce hepsini düzeltelim" yolu bitmez, çünkü arayüz değişince o katmandaki düzeltmeler geçersizleşir. Ama karar sezgiyle değil kapsamla verildi: demo modda gezildiğinde **görünen sorunların tamamına yakını tasarım sorunu** (Genel Bakış sabit kartları, ders ekleme yerinin Ayarlar altında olması, sınav sekmesinin belirsiz amacı, takvimin ay atlaması, gün planı kategorileri, hesap bağlama karmaşası). Buna karşılık C-11, C-02, C-03, C-05, C-08 ve B4 demo modda **hiç ortaya çıkmaz**, çünkü o modda Supabase'e tek istek gitmiyor. Onlar pilot öncesi işidir, demo öncesi değil.

**Kopya klasör neden reddedildi.** Öneri, repoyu ayrı bir klasöre kopyalayıp orada geliştirmek ve sonunda kodları geri yapıştırmaktı. Üç sebeple yapılmıyor:

- **Üç kapıyı birden çöpe atar.** Yalnız hesap geçişi turunda kapılar dört şey yakaladı: k6 dosyalarındaki biçim hatası, CSP ikizinin kopması (negatif testle kanıtlandı, yapıyı durduruyor), `deps.ts` sürüm ayrışması, ortam değişkeni eksikliği. Bir günde dört.
- **"Sonunda kopyalarız" en kötü hâliyle merge problemidir.** Geçmiş yok, aşamalı inceleme yok, çakışma çözümü yok. Bu depo "tek devasa PR riski"ni zaten yazılı olarak yasaklıyor.
- **İstenen izolasyonu git zaten veriyor.** Uzun ömürlü dal `main`'i korur ve hiçbir şeyi kaybettirmez.

**Önizlemenin rolü: test, demo değil.** Ölçüldü: `isDemoEnvironment(environment) = environment !== "production"` ve `deploymentEnvironment = VERCEL_ENV ?? VITE_DEPLOYMENT_ENV`. Yani `VERCEL_ENV=preview` → **demo modu açık** → sahte veri, `demo123` girişi, Supabase'e **sıfır** istek. Geliştirme sırasında üretim verisine hiç dokunmadan denemek için ideal.

⚠️ **Ama tam bu sebeple demo aracı olamaz.** Demo modda gerçek giriş, RLS ve veri akışı **sınanamaz**; kuruma gösterilecek olan bunların çalıştığıdır. Bu yüzden Deployment Protection **açık kalıyor** — önizleme adresi paylaşılmayacak.

📌 **Bu karar bir kez ters yazıldı ve düzeltildi.** İlk plan demoyu önizleme üzerinden kurguluyordu ve oradan şu sonuç çıkmıştı: _"demoda görünen sorunların tamamına yakını tasarım sorunu."_ Arda gerçek uygulamanın gösterileceğini netleştirince **o çıkarım çöktü**: C-11 (giriş ilk denemede hata veriyor), B3 (Genel Bakış sıfır gösteriyor), C-02/C-03/C-05/C-08 (eklenen kayıt görünmüyor) ve B4 demo modda hiç ortaya çıkmazken gerçek uygulamada **ilk dakikalarda** görünür. Faz sırası buna göre değişti: veri katmanı düzeltmeleri demodan **sonraya** değil **önüne** alındı.

Bu, **K-30**'un ürün tarafındaki karşılığıdır: bir ortamda görünmeyen kusur, yok olduğunun kanıtı değildir.

**🆕 Demo verisi listede yoktu ve gerekiyor.** Üretimde şu an sıfır kurum, sıfır öğrenci, sıfır sınıf var. Gerçek uygulamayı boş bir veritabanıyla göstermek, sabit kartlı Genel Bakış'tan daha kötü görünür. Sunumdan önce üretimde gerçekçi bir kurum kurulmalı: sınıflar, öğrenciler, veliler, ders programı, birkaç sınav ve sonucu, yoklama geçmişi, ödeme planları, duyurular. Üç yol var ve **seçim henüz yapılmadı**: elle kurmak (en gerçekçi, akışları da sınar, uzun sürer) · `seed_olcum.sql` (hazır ama performans ölçümü için yazıldı, isimleri sunumda inandırıcı olmayabilir) · sunum için ayrı bir tohum yazmak. ⚠️ Bu veri **üretimin içine** giriyor ve pilot kurumla karışmamalı; adlandırmada ayırt edilebilir olmalı.

**🆕 Sunum provası zorunlu.** Gerçek uygulamayı canlı göstermek, bir şey patlarsa kurumun önünde patlaması demektir. Sunumdan önce aynı yol baştan sona bir kez koşulur: giriş, dört rol, on üç ekran, birkaç canlı kayıt. Provada çıkan her şey demoyu engelleyenler listesine eklenir.

**shadcn bileşenleri neden silinmiyor.** Tarandı: **50 bileşenden 33'ü kullanılmıyor**, yalnız 17'si çağrılıyor. Proje kendi `shared` modülüyle çalışıyor. Önce `input-otp.tsx`'in silinmesi planlanmıştı (`chart.tsx` ile aynı desen) ama ölçüm planı değiştirdi: 33 ölü dosyadan birini keyfî seçmek tutarsız olurdu, **ve yenileme o 33'ten bazılarını isteyebilir.** Doğru an, yenileme hangilerini kullandığını söyledikten sonra toplu temizlik.

⚠️ `chart.tsx` ayrıydı ve silindi: tek `dangerouslySetInnerHTML` oradaydı ve 58 paketlik bir bağımlılık ağacı taşıyordu.

**Reddedilen alternatifler:**

- **Önce bütün bulguları düzeltmek** — arayüz değişince tasarım katmanındaki düzeltmeler geçersizleşir; döngü bitmez.
- **Kopya klasörde geliştirmek** — yukarıda.
- **Repoyu şimdi gizliye almak** — GitHub Pro'da ruleset private repoda da çalışır, yani uygulanabilirdi. Ertelendi çünkü CodeQL ve secret scanning private repoda Advanced Security istiyor ve ikisi de bugün açık. Kazanç, kaybı karşılamıyor.
- **Demo için üretimi kullanmak** — gerçek veri riski ve C-11 gibi maddeler demoyu baltalar; önizleme demo modu ikisini de ortadan kaldırıyor.

### Karar: Sınava girmeyen öğrencinin sonucu silinmez, "Girmedi" işaretine dönüşür

**Durum:** Kabul edildi
**Tarih:** 2026-10-05
**Onaylayan:** Arda Bülent

**Bağlam:** Kapsamlı analiz turu (2026-10-03) şunu buldu: yoklama ve sınavda kaydedilmiş bir işaret ekrandan kaldırılınca veritabanında kalıyordu (`v1.5-23`). #431 kaldırmayı engelledi. Ama sınava girmeyen bir öğrenciye yanlışlıkla girilmiş sonucun gerçek bir "kaldırma" yolu yine yoktu.

**Karar:**

1. Kaldırılan sonucun yerine **"Sınava girmedi"** işareti konur. Ortalamaya ve sıralamaya katılmaz, veli görür.
2. İşareti **yönetici ve sınıfın öğretmeni** koyabilir.
3. Sebep isteğe bağlıdır, işaret **geri alınabilir**. Kaldırılan sonucun tam kopyası `exam_absences.saved_result`'a yazılır ve geri almada aynen döner. İşlem denetim kaydına düşer.
4. Yalnız sınavda geçerli; yoklamada böyle bir işaret yok.

**Gerekçe:** Silmek, öğretmenin yanlış tıklamasını geri dönüşsüz yapardı. "Girmedi" işareti hem gerçeği söylüyor (veli boşluk değil durum görüyor) hem de verinin kaybolmasını engelliyor. Uygulama: #433 (göç `20261023000000`, `ALLOW-DESTRUCTIVE` gerekçeli).

**Alternatifler:** Sonucu düpedüz silmek (geri dönüşsüz); "0 puan" girmek (ortalamayı bozar, yanlış bilgi verir).

### Karar: Edge Function'lar CI'da Deno ile tip denetiminden geçer

**Durum:** Kabul edildi
**Tarih:** 2026-10-05
**Onaylayan:** Arda Bülent (yeni CI bağımlılığı onayı)

**Bağlam:** 8 Edge Function (~2.241 satır) `pnpm check`'in ve vitest'in kapsamı dışındaydı. Zincir testi yalnız `create-member`'ı çağırıyordu.

**Karar:** `quality-gate`'e `denoland/setup-deno` (commit'e sabitli, v2.0.5; Deno 2.9.6) ve `deno check supabase/functions/*/index.ts` eklendi. Zincir testi her fonksiyonu beş sözleşmeyle çağırıyor (#439).

**Gerekçe:** İki kapı farklı hataları yakalıyor ve ikisi de ölçüldü:

- Bilerek bozulan bir fonksiyon açılamayıp 503 döndü; zincir testi kırmızıya döndü.
- Yanlış yazılmış bir alan adını (`TS2551`) yalnız Deno denetimi yakaladı.

**Alternatifler:** Yalnız zincir testi (tip hatası, o kod yoluna girilmezse görünmez).

### Karar: Ekran hataları üçüncü bir araca değil kendi Postgres'imize yazılır

**Durum:** Kabul edildi
**Tarih:** 2026-10-05
**Onaylayan:** Arda Bülent

**Bağlam:** Kullanıcının ekranındaki bir hata, ancak kullanıcı söylerse öğreniliyordu (`v1.5-06`). Seçenekler: Sentry (AB bölgesi), kendi veritabanımız ya da ertelemek.

**Karar:** Hatalar `client_error_reports` tablosuna yazılır (#443).

- Yazma `report_client_error` ile, okuma `list_client_error_reports` ile yapılır; okuma yalnız kilitsiz platform operatörüne açık.
- Platform panelinde "Hata Kayıtları" sekmesi var.
- Kişisel veri istemcide **ve** sunucuda ayıklanır: e-posta, 6+ haneli sayı, adres sorgusu.
  - **Sonradan düzeltme (2026-10-23):** kural boşluklu ve tireli numaraları kaçırıyordu (`0532 111 22 33`, `+90 (532) 111-22-33`, `123-456-789-01`; test turu B6/B14) ve panel yine "ayıklanmıştır" diyordu. Göç `20261107000000`: sırayla e-posta → TR IBAN → ayraçlı rakam grupları (2–4 haneli en az üç grup; tarih ve IP de bilerek düşer) → 6+ bitişik rakam. Mevcut kayıtlar aynı göçte yeniden ayıklandı. İstemci ile sunucunun aynı kuralı taşıması artık bir testle zorlanıyor (`supabase/tests/deployment/scrubRulesTwin.test.ts`); önceden elle eşit tutuluyordu.
- Operatöre kullanıcı kimliği gösterilmez, yalnız kurum adı gösterilir.
- Kişi başına saatte 30, sayfa açılışı başına 20 kayıt; kayıtlar 30 gün saklanır.
  - **Sonradan düzeltme (2026-10-21):** "30 gün saklanır" tam doğru değil. 30 günden eski kayıtlar yalnız **bir sonraki hata yazılırken** ayıklanıyor; arka plan işi yok. Hata gelmezse eski kayıtlar kalır ve panel ("son 30 gün" yazsa da) onları da listeler; `list_client_error_reports`'ta tarih süzgeci yok. Aynısı `email_deliveries` için geçerli. Düzeltme ana planın Faz 2'sinde (saklama süreleri); o güne kadar tablo yorumları da bu nottaki gibi okunmalı.

**Gerekçe:**

- Bütçe sıfır.
- Veri yurt dışında üçüncü bir firmaya gitmiyor; KVKK seti henüz hazır değil.
- Hetzner'e taşınınca aynen gelir (`AGENTS.md` kısıt 6).
- Pilot ölçeğinde (bir kurum, ~100 kişi) liste gözle izlenebilir.

**Bilinen eksikler:**

- Gruplama ve e-posta uyarısı yok.
- Yığın izi küçültülmüş kodu gösterir; işe yarayan kısım mesaj, sayfa ve sürümdür.
- Oturum açılmadan oluşan hatalar yazılmaz; anonim yazma bilinçli olarak kapalı.

**Yeniden değerlendirme tetikleyicileri:**

- ikinci ya da üçüncü kurum;
- listeyi gözle izlemenin zorlaşması;
- bir hatanın "hangi satır" sorusu yüzünden bulunamaması;
- KVKK setinin tamamlanması.

O gün iki seçenek var: Sentry'nin AB bölgesi (kişisel veri gönderimi kapalı) ya da kendi sunucumuzda GlitchTip. İkisi aynı SDK'yı kullanır.

**Alternatifler:** Sentry'yi şimdi kurmak (yeni firma, yeni yurt dışı aktarımı, CSP değişikliği); hiçbir şey yapmamak (sorunlar kullanıcıdan öğrenilmeye devam eder).

### Karar: Yedek Supabase Pro'dan değil gecelik şifreli kendi dökümümüzden; yapı göçlerden, veri yedekten

**Durum:** Kabul edildi
**Tarih:** 2026-10-05 (karar) · 2026-10-07 (kurulum ve prova)
**Onaylayan:** Arda Bülent

**Bağlam:** Organizasyon planı `free`: otomatik yedek de PITR de yok (`v1.5-08`, 2026-09-16'da ölçüldü). Bütçe 0₺.

**Karar:**

1. `.github/workflows/gece-yedegi.yml` her gece 03:17'de `supabase db dump` ile rolleri, şemayı ve `auth`+`public` verisini alır. Arşiv, repodaki **açık anahtarla** `gpg` ile şifrelenir ve Actions eki olarak **90 gün** saklanır. Tek sır `SUPABASE_DB_URL` (Session pooler).
2. Geri yüklemede **yapı göçlerden** (`db push`), **veri yedekten** gelir (`ops/yedek/geri-yukle.sh`).
3. Yeni bir firma ya da eylem eklenmedi; `gpg` hem koşucuda hem Git for Windows'ta hazır geliyor.

**Gerekçe:** Repo herkese açık ve Actions ekini GitHub'a giriş yapmış herkes indirebiliyor. Bu yüzden şifresiz hiçbir şey yüklenmiyor.

**Prova (yerel, 2026-10-07):**

- Sayılar birebir tuttu ve `organization_code_seq` korundu.
- Geri yüklenen sistemde giriş çalıştı.
- 🔴 **Bir açık buldu:** `schema.sql`, `auth.users` ve `auth.audit_log_entries` üzerindeki üç tetikleyicimizi taşımıyor. Supabase'in önerdiği "roller + şema + veri" geri yüklemesi sistemi açar, ama yeni kullanıcıya profil oluşturmaz. Kararın 2. maddesinin sebebi bu.
- Çıplak `supabase/postgres` kabına yükleme olmuyor, çünkü orada GoTrue göçleri yok. Hedef her zaman tam bir Supabase yığını olmalı.

**Bilinen sınırlar:** Günde bir yedek alınıyor (PITR yok). Yedeğin tek kopyası GitHub'da.

**Alternatifler:**

- Supabase Pro (~25$/ay, 7 günlük yedek; PITR ayrıca ücretli). İlk gerçek kurum verisinde yeniden gündeme gelebilir.
- `age` ile şifreleme. Yeni bir bağımlılık olurdu; `gpg` aynı işi görüyor.

### Karar: Yedek gizli anahtarı MVP'de kurum sahibinin masaüstünde durur; ajanlar dokunmaz

**Durum:** Kabul edildi — **geçici**
**Tarih:** 2026-10-07
**Onaylayan:** Arda Bülent

**Bağlam:** Gece yedeklerini açan tek anahtar `ORBIT-yedek-GIZLI-anahtar.asc`. Öneri, onu şifre yöneticisine ya da iki adımlı doğrulamalı Google Drive'a taşıyıp masaüstünden silmekti.

**Karar:** MVP aşamasında anahtar masaüstünde kalır. Karşılığında iki önlem alındı:

- `AGENTS.md` kısıt 4'e alt madde eklendi: hiçbir ajan bu dosyayı okumaz, kopyalamaz, içe aktarmaz ya da bir komuta vermez; yedek açmak insan işidir.
- `.gitignore`, `*GIZLI-anahtar*.asc` dosyalarını dışlar.

**Kabul edilen risk:**

- Bilgisayar kaybolur ya da bozulursa yedekler açılamaz.
- Başkası anahtara erişirse 90 günlük bütün yedekler okunabilir; şifreli yedekler herkese açık indirilebildiği için bu risk gerçektir.

**Yeniden değerlendirme:** İlk gerçek kurum verisinden önce. Önerilen yer: iki adımlı doğrulamalı Google Drive ve bir USB kopya.

### Karar: C-11 yeniden üretilemedi ve ölçümle kapatıldı

**Durum:** Kapatıldı (yeniden açılabilir) · ⚠️ **yeniden açıldı ve kök sebebiyle kapandı (2026-10-16, #470)** — aşağıdaki sonradan düzeltmeye bakın
**Tarih:** 2026-10-05
**Onaylayan:** Arda Bülent

**Bağlam:** C-11 (2026-09-19, §4.24) şuydu: _"doğru bilgilerle giriş her seferinde ilk denemede hata veriyor."_ Ölçülmemiş bir gözlemdi. §4.24, _"ağ sekmesinde ölçülmeden sebep tahmin edilmemeli"_ diyordu.

**Ölçüm (altı deneme, hepsi ilk denemede açıldı):**

- **Yerel, beş deneme:**
  - sihirli bağlantı ×2;
  - "son etkinlik" kaydı iki saat eskitilmişken;
  - e-posta + şifre;
  - 8 haneli numara + şifre, hiç oturum bilgisi olmayan yeni sekmede.
- **Üretim, bir deneme:** Kurum sahibi şifresini kendisi yazdı; temiz sekme, ağ kaydı açık. `/auth/v1/token` 200 döndü (892 ms), panel açıldı, konsolda hata yok.

**Karar:** C-11 kapatıldı. Hareketsizlik sayacı şüphesi ölçümle çürüdü. 2026-09-19'dan bu yana giriş tarafında değişiklikler yapıldı; sorunu hangisinin giderdiği kanıtlanamıyor, çünkü o günün kaydı yok.

**Tekrar görülürse:** Aynı yöntem uygulanır: temiz sekme, ağ ve konsol kaydı açık; ilk denemenin HTTP kodu ve `error_code`'u kaydedilir. Tahminle düzeltme yapılmaz.

**Yan bulgu (ölçerken):** Öğrenci ve veli girişi, kullanmadığı kurum listelerini de okuyordu (~10 boşa istek). #441 ile kapandı.

**Sonradan düzeltme (2026-10-21):** Kurum sahibi 2026-10-16'da _"ilk girişte her seferinde hata alıyorum"_ dedi; bu kez ağ kaydı alındı. İlk veri isteği 401 **PGRST303** _"JWT issued at future"_ dönüyordu: kullanıcının bilgisayar saati sunucudan birkaç saniye ilerideydi, yeni jetonun "verildiği an" PostgREST'e gelecekte görünüyordu. Altı ölçümün hepsi saati düzgün makinelerde yapıldığı için yeniden üretilemedi. Ders: _"yeniden üretilemedi"_ ile _"yok"_ aynı şey değildir; ölçümün yapıldığı ortam kayda yazılmalı. Düzeltme #470: supabase-js'e verilen `fetch` sarmalayıcısı yalnız bu hatayı alan isteği 1 sn arayla en çok 3 kez yeniden gönderir (`client/src/lib/clockSkewRetryFetch.ts`, 5 birim testi).

### Karar: Vekil öğretmen bir öğretmenin yerine geçer, ders saatinin değil; erişim tarih aralığıyla SQL'de açılır

**Durum:** Kabul edildi · uygulandı (#367, #369)
**Tarih:** 2026-09-27 (ilk karar) · 2026-09-28 (inceltme ve plan onayı)
**Onaylayan:** Arda Bülent

**Bağlam:** 2026-09-27'de ölçüldü: başka bir sınıfın dersine `schedule_entries.membership_id` ile yazılan öğretmen, ders satırını görüyor ama sınıfı göremiyor (`classes_select_teacher` yalnız `current_user_teaches_class`'a bakıyor). Yoklamayı da göremiyor. Vekilin dersi Genel Bakış'tan düşüyor, Ders Programı'nda da sınıf adı çıkmıyordu.

**Karar:**

1. Vekili **yönetici** atar, ayrı bir ekrandan: **Ders Programı · Vekiller** alt sekmesi.
2. Vekil **bir öğretmenin yerine** geçer, tek tek ders saatlerinin değil. Örneğin: _"Murat 5–20 Ekim izinli, Ayşe bakıyor"_. Murat'ın o aralıktaki bütün dersleri Ayşe'ye geçer. Tek günlük vekillikte başlangıç ve bitiş aynı gündür.
3. Süre boyunca vekil, **sınıfın öğretmeni gibi** çalışır: sınıfı ve öğrencileri görür, yoklama alır, sınıfın geçmişini de görür. Süre bitince erişim kapanır.
4. İzinli öğretmen erişimini **korur** ve kimin yerine baktığını görür.
5. "Bugün" kurum saatiyle hesaplanır (`orbit_today()`), `current_date` kullanılmaz.
6. İptal edilen vekillik erişimi hemen kapatır; atama da iptal de denetim kaydına düşer. Süren bir vekilliği olan üyeliğin rolü değiştirilemez.

**Uygulama:** `substitute_assignments` tablosu `current_user_teaches_class`'ı besler (göç `20261005000000`). pgTAP `substitute_assignments.test.sql` 25 iddia taşıyor, bunlar arasında pencere dışı, iptal, izinli öğretmenin erişimi ve denetim var. Ekran tarafı: `education/substituteService.ts`, `pages/substitutePeriods.ts`.

**Alternatifler:** Ders satırı bazında vekil yazmak. Reddedildi: izinli bir öğretmenin her dersini tek tek yeniden yazmak gerekirdi ve sınıf görünürlüğü yine açılmazdı.

### Karar: Veli çocuk seçicisi üst çubukta ve bütün veli sekmelerinde ortak; "Tümü" yok, İletişim süzülmez

**Durum:** Kabul edildi · uygulandı (#423)
**Tarih:** 2026-09-27 · ek kararlar 2026-10-02
**Onaylayan:** Arda Bülent

**Bağlam:** 2026-09-27'de ölçüldü: çocuk seçicisi yalnız velinin Genel Bakış'ında vardı. Ders Programı, Ödevler, Sınavlar ve Ödemeler'de iki çocuğun kayıtları karışık listeleniyordu ve çoğunda hangi satırın hangi çocuğa ait olduğu yazmıyordu. Üretimde iki çocuklu veli olmadığı için fark edilmemişti.

**Karar:**

1. Seçici üst çubuğa taşınır, seçim bütün veli sekmeleri için **ortak** olur ve sekme değişince korunur.
2. Tek çocuklu veliye seçici gösterilmez.
3. **"Tümü" seçeneği yok:** her ekran tek bir çocuğa aittir.
4. **İletişim süzülmez:** duyurular çocuğa göre ayrılmaz.
5. Seçim, sayfa yenilenince sekme belleğinde (`sessionStorage`, kullanıcıya göre ayrı anahtar) korunur; tarayıcı kapanınca silinir. Ortak kullanılan bir bilgisayarda bir sonraki kişiye geçmez.

**Güvenlik sınırı:** Süzme yalnız görünüm içindir. Velinin yalnız kendi çocuklarını görmesini RLS sağlar; bu karar ona dokunmuyor.

### Karar: Raporlar net denemeyi netle, puanlı sınavı yüzdeyle gösterir; dikkat listesi dört koşulla sunucuda süzülür

**Durum:** Kabul edildi · uygulandı (#391, #393, #395)
**Tarih:** 2026-09-29
**Onaylayan:** Arda Bülent

**Karar:**

1. Net denemeler **ortalama netle**, puanlı sınavlar ayrı bir kartta **yüzdeyle** gösterilir.
2. Raporlar ekranının üstünde sınıf süzgeci ve **4 / 8 / 12 hafta** seçimi var.
3. Sınıf karşılaştırma tablosu var ve **CSV** olarak indirilebiliyor.
4. **Dikkat listesi:** seçili aralıkta aşağıdaki koşullardan birine takılan öğrenci listeye girer. Birden çok koşula takılan üstte durur; ada tıklayınca öğrenci sayfası açılır.

| Koşul         | Eşik                                             | Asgari veri                  |
| ------------- | ------------------------------------------------ | ---------------------------- |
| Devam         | %80'in altı (**izinli sayılmaz**)                | 5 ölçülmüş ders              |
| Ödev          | %60'ın altı                                      | 3 bitirilmiş ödev            |
| Net düşüşü    | son deneme bir öncekinden ≥5 net düşük           | 2 net deneme                 |
| Ortalama altı | son denemede sınıf ortalamasının ≥10 net altında | sınıf ortalaması ≥3 sonuçtan |

**Uygulama:**

- Eşikler SQL'de (`report_attention_students`, göç `20261013000000`). Ekran nedeni ham sayılardan yazar, bayrağı yeniden hesaplamaz.
- Yüzde karşılaştırması ekranın yuvarlamasıyla yapılır: ekranda "%80" görünen öğrenci "%80'in altında" diye listelenmez.
- Sekiz mutasyonun sekizi de testi kırmızıya döndürdü.
- 2026-10-07'de eşiklerin kodla birebir aynı olduğu yeniden okundu.

### Karar: Sınav duyurusu İletişim'de yapılır; duyurunun türü ve günü var, günlü duyuru takvimde görünür

**Durum:** Kabul edildi · uygulandı (#407, #409)
**Tarih:** 2026-09-30
**Onaylayan:** Arda Bülent

**Karar:**

- Yeni duyuruda **tür** (Genel / Sınav / Etkinlik / Toplantı) ve isteğe bağlı **gün** seçilir. Günü olan duyuru Gün Planı takviminde görünür.
- Sınavlar sekmesi yalnız sınav kaydı ve sonuç girişi içindir. Listede sonuç durumu görünür ("Sonuç gir · 12/30"); yeni sınav açılınca sonuç ekranına geçilir.

**Uygulama:** `daily_feed_posts.kind` (4 değer) ve `event_date` (göç `20261018000000`). Eski duyurular "Genel" kalır.

⚠️ **Doğrulama boşluğu (2026-10-07):** #409 tarayıcıda denenmeden birleşti. PR'da _"birleştirmeden sonra üretimde bakılacak"_ yazıyordu ve buna dair bir kayıt yok. pgTAP (6 iddia) ve vitest geçmişti.

### Karar: Ödeme planı ve taksitleri tek pencerede, tek işlemde kaydedilir

**Durum:** Kabul edildi · uygulandı (#415)
**Tarih:** 2026-09-30 (geri bildirim) · 2026-10-01 (uygulama)
**Onaylayan:** Arda Bülent

**Bağlam:** Kullanıcı geri bildirimi: _"Ödeme planı ekleme ve taksite bölme işlemi karışık olmuş; tek ekran üzerinden tek yerden yönetebilmemiz lazım."_

**Karar:**

- Tek pencerede: öğrenci, paket, toplam, peşinat, taksit sayısı, ilk vade. Taksit tablosu kendiliğinden oluşur; satırlar düzeltilebilir; plan tek kayıtla kaydedilir.
- `save_payment_plan` (göç `20261019000000`) şu kuralları uygular:
  - plan ve bütün taksitler **tek işlemde** yazılır;
  - **ödenmiş taksitlere dokunulmaz**;
  - ödenmemiş taksitler **arşivlenir**, silinmez;
  - ödenmiş + yeni taksitler toplamı **paket tutarına eşit olmalıdır**, değilse hiçbir şey yazılmaz;
  - en çok 60 taksit.

### Karar: Ders programı bir şablon olarak çizilir ve sınıflara kopyalanır

**Durum:** Kabul edildi · uygulandı (#417)
**Tarih:** 2026-10-01
**Onaylayan:** Arda Bülent

**Bağlam:** Kullanıcı geri bildirimi: _"Ders programı bir program oluşturup sınıflara atama şeklinde olmalı."_

**Karar:**

1. Haftalık tablo (gün × saat) bir **şablon** olarak çizilir ve tek seferde birden çok sınıfa atanır.
2. Atamada iki seçenek var: **"Tamamen değiştir"** (varsayılan; sınıfın mevcut programı arşivlenir) ya da **"Yalnız boş saatleri doldur"**.
3. Atama bir **kopyadır**: şablon sonradan değişse de sınıfların programı değişmez. Şablon silinince (arşivlenince) sınıfların programı yerinde kalır.
4. Öğretmen, sınıfın ders–öğretmen eşleşmesinden gelir. Eşleşme yoksa ya da öğretmen o saatte başka sınıftaysa ders **öğretmensiz** eklenir ve kaydetmeden önceki ön izlemede "açıkta kalan dersler" olarak tek tek listelenir.
5. Ön izleme aynı hesabı yapar ama **hiçbir şey yazmaz**.

**Uygulama:** `schedule_templates`, `schedule_template_slots`, `apply_schedule_template` (göç `20261020000000`). Ekran tarafı: `education/scheduleTemplateService.ts`.

### Karar: İçe aktarma Excel'i ve kurumun kendi düzenini kabul eder; yeni paket `read-excel-file`

**Durum:** Kabul edildi · uygulandı (#419, #421)
**Tarih:** 2026-09-30 (karar, yeni paket onayı) · 2026-10-02 (uygulama)
**Onaylayan:** Arda Bülent

**Bağlam:** Kurumun öğrenci listesi farklı bir Excel düzeninde tutuluyor. Kullanıcıya göre en çok zaman kaybettiren şey: _"her girişi yeni formata elle yazmak"_.

**Karar:**

- Akış şöyle: dosya → **sütun eşleme** → ön izleme → kayıt.
- Kabul edilen biçimler **.xlsx** ve **CSV**.
- Kurumun dosyasını olduğu gibi yükleyebilmesi için:
  - bütün sayfalar okunur; sayfa adı sınıf adı sayılabilir;
  - dosyadaki her farklı sınıf adı için **bir kez** ORBIT karşılığı seçilir;
  - BÜYÜK HARFLİ adlar Türkçe kuralla düzeltilir;
  - numarası zaten kayıtlı öğrenciler atlanabilir.
- Doğrulama kuralları tek yerde kalır: `import_students`.

**Paket seçimi:** `read-excel-file` (MIT, yalnız okur, yalnız dosya seçilince yüklenir). Kullanıcı bu kararla onayladı. Elenenler:

- `xlsx` (SheetJS): npm'de 0.18.5'te kaldı ve bilinen açıkları kapatılmadı.
- `exceljs`: 2024'ten beri güncellenmiyor.

**Sınır:** .xlsx en çok **300 KB**. Paketin açıcısı büyük dosyada bir işçi (worker) başlatıyor ve CSP bunu engelliyor, dosya sessizce okunamıyor (`education/importFile.ts`).

### Karar: Testler üretime istek atmaz; şifre izi uygulamadan da yazılır; "Giriş hesabı" terimleri

**Durum:** Kabul edildi · uygulandı (#405)
**Tarih:** 2026-09-29/30
**Onaylayan:** Arda Bülent

**Bağlam ve karar:**

1. **Testler üretime istek atıyordu.** Yerel `.env` üretim adresini taşıyordu ve vitest onu okuyordu; taklit edilmemiş bir çağrı her test çalıştırmasında üretimdeki `switch-account`'a gidiyordu.
   - Düzeltme: `vitest.config.ts` hiçbir `.env` okumaz.
   - Kapı: `testsNeverReachProduction.test.ts`. Ayar geri alındığında kırmızıya döndüğü doğrulandı.
2. **Şifre değişim izi (#403) üretimde yazılmıyordu.** İz `auth.audit_log_entries` tetikleyicisine bağlıydı; barındırılan Supabase'te bu tablo hiç dolmuyor.
   - Düzeltme: başarılı şifre değişiminden sonra uygulama `log_own_password_change` çağırır.
   - Tetikleyici yerinde kalır, çünkü kendi sunucumuzda gerekebilir; aynı olay iki kez yazılmaz.
   - **Bilinen zayıflık:** uygulamayı atlayıp GoTrue'yu doğrudan çağıran biri bu izi atlayabilir.
3. **Terimler:** ekranda "Giriş hesabı ata / ayır" ve "Giriş hesabı yok" kullanılır. Seçilebilir hesaplar yalnız hiçbir kayda bağlı olmayanlardır (`organization/linkableMembers.ts`).

### Karar: Tarama turu düzeltmeleri: sekmeye özgü oturum, çevrimdışı hata, sekme belleği, "yalnız öğretmenler" duyurusu, paket bölme

**Durum:** Kabul edildi · uygulandı (#451, #453 ve bu kararı taşıyan PR)
**Tarih:** 2026-10-07…11
**Onaylayan:** Arda Bülent

**Bağlam:** 2026-10-07 tarama turu (16 açı, yakınsadı) 27 bulgu verdi; kullanıcı düzeltmelerin "tek seferde" yapılmasını ve iki eksiği istedi.

**Kararlar:**

1. **Her sekmenin kendi oturum anahtarı** (#451, B17). auth-js giriş/çıkış olayını, adı oturum anahtarı olan bir `BroadcastChannel`'dan bütün sekmelere duyuruyor; ortak anahtar, ikinci sekmedeki girişin ilk sekmeyi giriş ekranına düşürmesi demekti (tarayıcıda üretildi). Anahtar `orbit-oturum-<sekme kimliği>`; kimlik sekme belleğinde, yenilemede aynı kalır. Bilinen sınır: "sekmeyi çoğalt" kimliği kopyalar.
2. **React Query `networkMode: "always"`** (#453). Varsayılan kipte çevrimdışı sorgu duraklıyor, duraklayan sorgu ne yükleniyor ne hata sayılıyor ve ekranlar onu "veri yok" diye çiziyordu: Raporlar "Hiçbir öğrenci dört koşuldan birine takılmıyor" diyordu. Artık hata "Sunucuya ulaşılamadı" olarak görünür; bağlantı gelince yenilenir.
3. **Kullanıcıya gösterilen hata metni kuralı** (#453, B6): ağ hatası → sabit Türkçe metin; Türkçe harf içeren veritabanı uyarısı (74 `raise exception`) aynen; geri kalanı çevirmenin genel mesajına düşer (`lib/userFacingError.ts`).
4. **Açık sekme sekme belleğinde, adres çubuğunda değil** (C-01). Adresin `#` kısmını Supabase'in giriş ve kurtarma bağlantıları okuyor; çakışma riski alınmadı. Anahtar kullanıcıya özel; rolün menüsünde olmayan sekme saklıysa Genel Bakış.
5. **"Yalnız öğretmenler ve yönetim" duyurusu** (kullanıcı geri bildirimi, 2026-10-11). `audience` dördüncü değer `staff`. Yeni politika gerekmedi: `daily_feed_posts_audience` yönetici ve öğretmene her duyuruyu, öğrenci ve veliye yalnız kendi kitlesini gösteriyor. pgTAP: öğretmen ve yönetici görür, öğrenci ve veli görmez; tarayıcıda da üç rolün jetonuyla doğrulandı.
6. **Sınav sonucu girişi görünür** (kullanıcı geri bildirimi: _"sınav sonucu girme ekranı yok"_). Ekran vardı; giriş yeri listede soluk bir rozetti ve sayfada sınava tıklanacağı yazmıyordu. Rozet düğmeye çevrildi, sayfa açıklaması akışı ve sınav duyurusunun İletişim'de yapıldığını söylüyor.
7. **Paket bölme**: rota (platform, şifre ekranları), dershane paneli ve her sekme ayrı parça; `/assets/*` bir yıl `immutable`. Ana parça 1.365 → 329 KB.
8. **Öğrenci arşivi sınıf kaydını kapatır** (B19): tetikleyici, kapanışı öğrencinin damgasıyla yapar; geri almada yalnız o damgalı kayıtlar açılır, arada aynı sınıfa yeniden kayıt varsa açılmaz.
9. **Hız sınırları** (B9): hesap değiştirme 120, rol değiştirme ve üye çıkarma 60 / saat; tanınmayan işlem hâlâ 10.

**Ertelenenler (gerekçeli):** B20 arşivdekileri listeleme (ekran işi, ayrı dilim); personelin girişte bütün listeleri okuması (sekmeler arası anında geçiş bilinçli tercih; `v1.5-24` ile birlikte ölçülerek bakılacak); öğretmen/yönetici adlarının dört serviste ayrı okunması (küçük, ayrı); sınav detayının canlı güncellemesi (detay verisini sorgu değil efektle okuyor; liste güncelleniyor).

### Karar: Liste okuması sorgu başına yetkilendirilir; eşdeğerlik ölçülerek gösterilir

**Durum:** Kabul edildi · uygulandı (teknik borç PR'ı, göç `20261027000000`)
**Tarih:** 2026-10-12
**Onaylayan:** Arda Bülent (teknik borcun önce kapatılması kararı)

**Bağlam:** `v1.5-24` öğrencinin ödev listesini 691 ms ölçmüştü. Tohumlu kurumda (400 öğrenci) yeniden ölçünce sebep on iki tabloda aynı çıktı: rol başına ayrı `permissive` okuma kuralı vardı (yönetici, öğretmen, öğrenci, veli). Postgres bunları VEYA'lıyor ve **her satır için** ayrı yetki fonksiyonu çağırıyor. Kurum geneli yoklama okuması bu yüzden ~47 saniye sürüyordu.

**Karar:**

1. Her tabloda tek okuma kuralı. Kullanıcının görebileceği sınıflar, öğrenciler, kurumlar ve ödeme planları `security definer` fonksiyonlarla **sorgu başına bir kez** dizi olarak hesaplanır, satır diziyle karşılaştırılır (`col = any((select f())::uuid[])`). Bu, kiracı ön süzgecinin (`current_user_scope_org_ids`, `v1.5-19`) kalıbıdır.
2. Diziler, satır başına çağrılan eski fonksiyonların **kendileriyle** kurulur (ör. `current_user_teaches_class`); mantık iki yerde yazılmaz. Yönetici dalının şube koşulu üç diziyle birebir karşılanır.
3. Eski fonksiyonlar silinmez: yazma kuralları ve RPC'ler onları kullanıyor. Yalnız okuma kuralları değişti.
4. **Yetki kuralı değişikliği eşdeğerlik ölçümü olmadan birleşmez.** Bu turda yöntem: göçten önce ve sonra örnek kullanıcıların (200 kişi, dört rol, tohumlu ve tohumsuz kurumlar) her tabloda gördüğü satır kimliklerinin parmak izi alınır, birebir aynı olmalı. Büyük tablolarda sabit bir örneklem (tohum dışı kurumların tamamı + tohumdan 2.000 satır) yeterli. En ince dallar ayrıca pgTAP'te kilitlenir.

**Sonuç:** öğrenci ödev listesi 418 → 8 ms, yoklama ~47 sn → 2–14 ms; 1.400 karşılaştırmada fark 0.

**Alternatifler:** Ekran başına `security definer` RPC (`v1.5-17`'deki gibi) — her yeni ekran yeni RPC demek ve PostgREST'in süzme/sayfalama yeteneğini kaybettirir; elendi. Kuralları olduğu gibi bırakıp indeks eklemek — maliyet indekste değil fonksiyon çağrısında; ölçümle elendi.

**Aynı PR'daki küçük kararlar:**

- Kullanılmayan `workspace_documents` tablosu `v1.6-01`'i beklemeden kaldırıldı (#148); göç tabloda satır bulursa durur.
- Canlı güncelleme düzenleyenin yazdıklarını ezmez: veri gelirken kullanıcı yazıyorsa yazdıkları korunur ve uyarı çıkar; kendi kaydının yankısı uyarı sayılmaz (sınav detayı).
- Çalışma süresi ve kota alarmı yeni sağlayıcı olmadan GitHub Actions'ta; alarm kanalı GitHub'ın başarısız zamanlanmış iş e-postası.
- Personelin girişte listeleri birlikte okuması **değiştirilmedi**: ölçüldü, her liste artık ≤15 ms; ertelemek her sekmeye bekleme ekler. Kalan maliyet yıllık iki toplam, `v1.5-27`.

**Sonradan düzeltme (2026-11-24):** eşdeğerlik ölçümü **okumayı** karşılaştırdı, yazının geri dönüşünü değil — ve bir fark kaçtı. `branches_select_member` görünür şubeleri `branches` tablosundan sorgu başında bir kez sayıyordu; arayüz şubeyi `insert(...).select()` ile eklediği için (`branchService.createBranch`) yeni satır o listede yoktu, RETURNING okuma kuralına takıldı ve **yönetici yeni şube ekleyemedi** (5.1 birleştiğinden beri). Düzeltme (göç `20261123000000`): liste yalnız üyeliklerden çıkar — kurum geneli üyelik `organization_id` ile, şubeli üyelik `id` ile (`current_user_org_wide_member_org_ids`, `current_user_member_branch_ids`); `current_user_visible_branch_ids` kaldırıldı. Görünürlük aynı, fark aynı sorguda eklenen satırın da görünmesi (`branch_insert_reads_back.test.sql`). **Ders:** bir okuma kuralını dizi fonksiyonuna çevirirken dizi, kuralın koruduğu tablonun **kendisinden** türetiliyorsa aynı ifadedeki INSERT … RETURNING kırılır. 5.1'in diğer dizileri (kurum, üyelik, öğrenci, sınıf) korunan tablodan değil üyelik ve kayıt tablolarından türediği için bu kusuru taşımıyor; bir sonraki dönüşümde bu soru sorulur.

### Karar: Arşiv tek ekranda toplanır: Ayarlar → Arşiv

**Durum:** Kabul edildi · uygulandı (arşiv ekranı PR'ı)
**Tarih:** 2026-10-12
**Onaylayan:** Arda Bülent

**Bağlam:** B20 — öğrenci, sınıf ve veli arşivlenince geri almanın tek yolu birkaç saniyelik tosttu; sınav arşivlenince hiç yolu yoktu. Ders, şube ve duyuruda her listenin kendi "kapatılanları göster" düğmesi var.

**Karar:** Dört tür için her listeye ayrı düğme yerine **tek bir Arşiv ekranı** (Ayarlar altında, yalnız yönetici). Gerekçe: arşivden geri alma seyrek bir iş; kullanıcı "nereye gitti" diye bir yere bakmalı, dört listeyi ayrı ayrı değil. Var olan üç "kapatılanları göster" düğmesi yerinde kalır.

- Geri alma veritabanında yeni yetki açmaz; mevcut güncelleme kuralları kullanılır (öğrenci, sınıf, veli yönetici; sınav yönetici ve sınıfın öğretmeni).
- Etkin kayıtlarda tekil olan ad (sınıf; sınav adı + tarihi) arşivdeyken başkasına verilmişse geri alma durur ve kullanıcıya önce ötekinin adını değiştirmesi söylenir; otomatik yeniden adlandırma yapılmaz.
- Her türde en son arşivlenen 200 kayıt; sayfalama ihtiyaç doğunca.

### Karar: Deneme sonucu dosyadan tabloya dolar; kaydı kullanıcı yapar

**Durum:** Kabul edildi · uygulandı (v1.5-16 PR'ı)
**Tarih:** 2026-10-12
**Onaylayan:** Arda Bülent (sıra kararı: arşivden sonra deneme sonuçları)

**Bağlam:** Kurum denemeyi kendi optik okuyucusuyla ya da yayınevinin sistemiyle okur (OMR kapsam dışı, 2026-09-16); elinde öğrenci başına satır, ders başına D/Y/N sütunlu bir Excel olur. Ders bazında saklama 2026-09-28'den beri var; eksik olan aktarmaydı.

**Karar:**

1. **Aktarma kaydetmez.** Dosyadaki değerler netli sınavın tablosuna dolar; kullanıcı bakar ve "Netleri kaydet"e basar. Doğrulama (soru sayısı, tam sayı), "kaydedilmiş sonuç silinemez" kuralı ve yazma mevcut yoldan geçer; ikinci bir yazma yolu açılmaz.
2. **Eşleşme öğrenci numarasıyla**, isimle değil. Baştaki sıfır ve boşluk önemsiz. Sınavın öğrencileri arasında olmayan numara atlanır ve satır numarasıyla listelenir.
3. **Dosyadaki boş hücre mevcut değeri silmez**; sorunlu ders atlanır, aynı satırın geçerli dersleri alınır. "Sınava girmedi" işaretli öğrenci atlanır.
4. **Sütun tahmini kullanıcıya düzeltilir halde sunulur:** iki satırlı yayınevi başlığı birleştirilir ("TÜRKÇE" + "D"), ders adındaki genel kelimeler ("Temel", "Bilimleri") atlanır. Net sütunu okunmaz; net ORBIT'te hesaplanır.
5. Dosya sunucuya gitmez; tarayıcıda okunur (öğrenci aktarımının okuyucusu, 300 KB .xlsx sınırı dahil).

**Alternatifler:** Doğrudan kaydetmek — hızlı ama yanlış eşlenmiş bir sütun 100 öğrencinin sonucunu sessizce yazardı; kayıt öncesi tablo bunu görünür kılıyor. Yayınevi biçimlerine özel ayrıştırıcılar — biçim sayısı belirsiz, eşleme ekranı hepsini karşılıyor.

### Karar: Uygulama içi iletişim: birebir mesaj, kişiye özel bildirim, yönetici yazışmayı okumaz

**Durum:** Kabul edildi · uygulandı (mesajlaşma PR'ı, göç `20261031000000`)
**Tarih:** 2026-10-12

> **Sonradan düzeltme (2026-12-05, kurum sahibi):** birebir mesajlaşma **kaldırılıyor**; yerine maskottaki tek cevaplı soru formu geliyor (günde 5 soru). Gerekçe ve ayrıntı: "U6 maskot: SSS'yi kurum yazar; birebir mesajlaşma kalkar, yerine günde 5 soruluk tek cevaplı soru formu". Kaldırma U6'nın 3. PR'ında yapılır; bildirimler (duyuru, ödev, sınav sonucu, devamsızlık) aynen kalır.
> **Onaylayan:** Arda Bülent (üç soru bu oturumda soruldu ve cevaplandı)

**Kullanıcının seçimleri:**

1. **Kim kime:** öğrenci ve veli ↔ öğretmen ve yönetim. Öğretmen yalnız **bugün okuttuğu** sınıfların (atama, rehberlik, süren vekillik) öğrencilerine ve velilerine yazar; yönetici herkese; personel kendi arasında. Öğrenci–veli, veli–veli, öğrenci–öğrenci yok.
2. **Biçim:** kişiyle birebir sohbet; aynı iki üyelik arasında tek konuşma.
3. **Zil:** yeni mesaj, duyuru, ödev, sınav sonucu, devamsızlık (yalnız veliye).

**Teknik kararlar:**

- **Gizlilik:** konuşmayı yalnız iki tarafı görür; **kurum yöneticisi başkalarının yazışmasını okuyamaz**. Bir öğretmen–veli yazışmasının denetimi gerekirse bu ayrı bir karar olur (ör. kurumun "yazışma kayıtlarını görme" yetkisi ve KVKK aydınlatma metnine eklenmesi).
- **Yazma yalnız fonksiyonlardan:** tablolarda yazma yetkisi yok; "kim kime" kuralı **her mesajda** yeniden denetlenir — öğretmen sınıftan ayrılınca o velilere yazamaz, eski yazışma okunur kalır.
- **Bildirimi veritabanı yazar:** olay anında tetikleyiciyle (duyuru, ödev, sınav sonucu, devamsızlık) ve mesaj fonksiyonunda. Arka plan işçisi gerekmedi. Aynı şeyin okunmamış ikinci bildirimi yazılmaz (sınav sonucu yeniden kaydedilince, sohbet akarken).
- **Kişiye özel kanal:** `user:<kullanıcı>`; yalnız sahibi dinler (realtime kuralı). Kurum kanalı kullanılmadı — her mesaj bütün kurumun ekranını tazelerdi.
- **Sınırlar:** mesaj en çok 2000 karakter; dakikada en çok 30 mesaj.
- **Saklama:** okunmuş bildirim 90 gün sonra silinir. **Mesajlar şimdilik süresiz saklanıyor** — KVKK envanterinde (ROADMAP v1.5) saklama süresi kararı bekliyor.

> **Sonradan düzeltme (2026-12-13, D1):** "okunmuş bildirim 90 gün sonra silinir" kodda hiç uygulanmamıştı. Gece temizliği yalnız mesaj, soru ve cevap bildirimlerini 30 günde siliyordu; öteki bildirimler süresiz kalıyordu. D1 ölçümü bunu yakaladı: 300 öğrencili bir dershanede yılda ~119 MB. Kural göç `20270202000000` ile uygulandı: okunmuş 90 gün, okunmamış 1 yıl. Bkz. "Veri büyümesi ölçülür; eski bildirim, denetim kaydı ve yoklama ayrıntısı süreyle sınırlanır".

---

### Karar: E-posta Edge fonksiyonlarından SMTP ile gider; şimdilik kurum sahibinin Gmail'i, numarayla girenin şifresi kurtarma adresine sıfırlanır

**Durum:** Kabul edildi · uygulandı (şifre kurtarma PR'ı, göç `20261102000000`, #118'in ikinci yarısı)
**Tarih:** 2026-10-13
**Onaylayan:** Arda Bülent (_"mail şimdilik kendi mailimi giricem ileride orbit için mail aldığım onu yer değiştiririz"_; _"numara ile giriş yapanlar nasıl yapacak — ayarlardan burayı bağlayalım"_)

**Bağlam:** "Auth e-postası hiç değişmez; kurtarma linkini biz üretir, biz göndeririz" kararı (2026-08-24) gönderim yolunu bekliyordu. Numarayla açılan hesapların giriş adresi `<numara>@orbit.invalid` posta almaz; "Şifremi unuttum" yalnız gerçek adresli yönetici ve operatör hesaplarında işe yarıyordu.

**Karar:**

1. **Gönderen, PLATFORM_SETTINGS §7 seçenek A** (kişisel Gmail + uygulama şifresi). 2026-08-26 tavsiyesi B idi; kurum sahibi bugün A'yı seçti ve ORBIT adresi alınınca değiştirilecek. A'nın riskleri (§7) kayıtlı ve kabul edildi.
2. **Gönderimi Edge fonksiyonu yapar, GoTrue değil.** Supabase panelindeki özel SMTP ayarı yalnız GoTrue'nun kendi e-postalarını taşır (yöneticinin gerçek adresine giden sıfırlama). Kurtarma adresine giden bağlantıyı biz ürettiğimiz için (`admin.generateLink`, posta göndermez) gönderim de bizde: `_shared/mailer.ts`.
3. **Paket yok, standart SMTP.** Gereken beş komut (EHLO, AUTH, MAIL, RCPT, DATA) kırk satır; bir kütüphane `deps.ts`'e yeni pin ve zincir getirirdi. Sağlayıcı değişince yalnız `SMTP_*` gizli değerleri değişir (AGENTS.md kısıt 6).
4. **Port 465.** Supabase Edge fonksiyonlarından 25 ve 587'ye çıkış kapalı (ölçüldü: docs `functions/limits`). Gmail 465'te doğrudan TLS konuşur.
5. **Kurtarma adresi kodla doğrulanır** (Ayarlar → Profil): 6 hane, 15 dakika, 5 deneme, hash'li saklanır. `recovery_email` sütununa doğrudan yazma yetkisi yine yok.
6. **Şifremi unuttum numarayı da kabul eder.** Hedef: doğrulanmış kurtarma adresi; yoksa gerçek giriş adresi; ikisi de yoksa hiçbir şey. Yanıt her durumda aynı ve gönderim yanıttan sonra yapılır — süreye bakarak hangi numaranın gerçek olduğu anlaşılamaz (yerelde ölçüldü: dört durumda 8–27 ms). Kişi başına saatte 3, sistemde saatte 100 gönderim.

**Reddedilen:**

- _Kurtarma adresini GoTrue'nun giriş adresi yapmak_ — 2026-08-24 kararını bozar; giriş numarasının kimlik olması biter.
- _SMS ile kod_ — ücretli sağlayıcı ister ve telefon doğrulanmıyor (`profiles.phone` iletişim bilgisidir).
- _Yöneticinin velinin adresini kendi girmesi_ — adres doğrulanmadan kaydedilirdi; yanlış yazılan adres, başkasına sıfırlama bağlantısı demek.

**Sonradan ek (2026-10-14) — her e-posta deftere yazılır.** İlk canlı sıfırlama e-postası gönderilmiş ama Spam'e düşmüştü; iz olmadığı için "gönderilmedi" sanıldı. Kurum sahibinin onayıyla `email_deliveries` eklendi (göç `20261103000000`): hesap, tür, sonuç, sebep; adres/kod/bağlantı yok; 30 gün. Saatlik sıfırlama sınırı da artık buradan sayılıyor, ayrı sayaç tablosu (`password_reset_requests`) kaldırıldı (K-06). Kurum yöneticisi Ayarlar → Üyeler'de "Kurtarma e-postası" sütununda üyenin adresi olup olmadığını (adresin kendisini değil) ve son e-postanın sonucunu görür; tam yetkili yönetici kurumu, şube yöneticisi şubesini.

**Açık kalan:** gönderen adresi kişisel Gmail; dershane yöneticisine şifre bağlantısının kişisel bir adresten gelmesi oltalamaya güvenmeyi öğretir (§7 tavsiyesinin asıl gerekçesi). **İlk gerçek kurumdan önce ORBIT adresine geçilir**; geçiş yalnız `SMTP_*` değerleri ve panel SMTP ayarıdır.

**Sonradan düzeltme (2026-12-11):** geçiş yapıldı — gönderen `destek@orbitk12.com`, sağlayıcı Resend. Kodda değişiklik olmadı; söylendiği gibi yalnız `SMTP_*` ve panel SMTP ayarı değişti. Bkz. "ORBIT e-postası: destek@orbitk12.com, gönderim Resend, gelen posta Cloudflare".

---

### Karar: Öğrenci ve veliye telefonda alt gezinme çubuğu; personel kenar menüsünde kalır

**Durum:** Kabul edildi · uygulandı (Arayüz 2 PR'ı)
**Tarih:** 2026-10-15
**Onaylayan:** Arda Bülent (analiz turu raporundaki sıra: _"önerdiğin sıra uygundur"_)

**Bağlam:** "Öğrenci ve veli ekranları mobil-öncelikli tasarlanır" kararına rağmen telefonda menü sol üstteki düğmeyle açılıyordu; 14 Ekim taramasında görüldü.

**Karar:** Öğrenci ve velide telefonda (lg altı) altta beş sütunlu çubuk: dört sık ekran + "Menü" (kalanlar kenar menüsünden). Öğrenci: Özet, Program, Ödevler, Sınavlar. Veli: Özet, Program, Sınavlar, İletişim (ödemeler Menü'de). Yönetici ve öğretmen 11–13 ekranla çubuğa sığmaz; kenar menüsü kalır. Geniş ekranda çubuk görünmez.

**Reddedilen:** _Her role çubuk_ — personelin ekran sayısı beşi aşıyor; çubuğun yarısı "Menü" olurdu. _Kaydırılabilir sekme şeridi_ — telefon kullanıcısının alışkanlığı alt çubuk.

---

### Karar: Koyu mod paletin ters çevrilmesiyle yapılır; yalnız kurum panelinde, tercih cihazda saklanır

**Durum:** Kabul edildi · uygulandı (koyu mod PR'ı)
**Tarih:** 2026-10-16
**Onaylayan:** Arda Bülent (analiz turu raporundaki sıra: _"önerdiğin sıra uygundur"_)

**Bağlam:** Ayarlar → Tema "henüz hazır değil" uyarısıyla kilitliydi. Bileşenlerde yüzlerce sabit renk sınıfı var (`bg-white`, `text-slate-900`, `bg-rose-50`…); her birine `dark:` karşılığı yazmak binlerce satır değişiklik ve her yeni ekranda unutulacak bir kural demekti.

**Karar:**

1. **Palet ters çevrilir, sınıflar değişmez.** Tailwind 4 renkleri CSS değişkeni olduğu için `html.dark` altında yeniden tanımlanır (`client/src/koyu-tema.css`): `white` koyu yüzey olur, slate ölçeği ters döner, renkli tonların açık uçları (50–100) koyu tint, koyu uçları (700–900) açık ton olur; 400–500 aynı kalır. Bileşenlere `dark:` yazılmaz; yalnız tersinin yanlış olduğu birkaç yer (logo kutusu, kök zemin) `dark:` ile sabitlenir.
2. **Yalnız kurum paneli.** `dark` sınıfını yalnız `EducationPlatform` ekler, ayrılınca kaldırır. Giriş ekranı ve operatör paneli kendi koyu/açık tasarımıyla çizildi; ters palet onları bozar.
3. **Tercih cihazda.** Açık / Koyu / Sistem, `localStorage` (`orbit-tema`); hesaba yazılmaz — aynı kişi okulda açık, evde koyu kullanabilir. Okunamazsa açık tema. Tek kaynak `client/src/theme/orbitTheme.ts`; `ThemeProvider` yalnız okur.

**Reddedilen:** _Her bileşene `dark:` sınıfı_ — bakımı sürmez, yeni ekranda unutulur. _Tercihi veritabanında tutmak_ — göç ve RPC gerektirir, cihaz başına farklı tercihi engeller; ihtiyaç doğarsa sonra eklenir.

**Bilinen sınır:** Ters palet, açık temada "koyu kart" olarak tasarlanmış yerleri (ör. `bg-slate-900` düğmeler) koyu temada açık renkli yapar. Okunurluk korunur; görünüm bilinçli olarak kabul edildi.

**Ek (2026-10-17) — yumuşak palet:** Kurum sahibi koyu temayı "fazla neon" buldu; açık temayı beğendiğini, yalnız renklerin orada da fazla canlı olduğunu söyledi. Altı palet önerisi (ORBIT için iki, Nord / Catppuccin / Rosé Pine / Everforest'tan uyarlanmış dört) gösterildi; karar: _"Sis ile Catppuccin arası, başka tema olmasın, açık temadaki koyu mavi-siyah ton kalsın"_. Uygulama: slate ölçeğine ve zeminlere açık temada dokunulmadı; yedi renkli ailenin canlılığı (oklch C) açıkta %78–85'e, koyuda yazı tonlarında %60'a (en çok 0,11) kısıldı, koyudaki yazı tonları 4 puan koyulaştı, koyudaki en açık slate tonları bir kademe indi. Rozet okunurluğu açıkta 4,8–6,3, koyuda 5,3–9,8 (WCAG AA 4,5). **Reddedilen:** _Birden çok palet seçeneği_ — kurum sahibi tek açık + tek koyu istedi.

---

### Karar: İki geliştiricili çalışma düzeni

**Durum:** Kabul edildi · uygulandı (çalışma kuralları PR'ı)
**Tarih:** 2026-10-19
**Onaylayan:** Arda Bülent

**Bağlam:** Projeye bir yazılımcı ortak katıldı. Kurallar üç yerde gerçeği anlatmıyordu: `CONTRIBUTING.md` "ekip tek kişi, insan onayı istenmiyor", `AGENTS.md` "YZ ajanı commit atmaz, push etmez, göç yazmaz" diyordu; ikincisi aylardır uygulanmıyordu. `package.json` "MIT" diyordu ama `LICENSE` dosyası yoktu; herkese açık deponun hukuki durumu belirsizdi. Dal adı kuralı (`feat/<issue-no>`) da uygulanmıyordu. 18 Ekim depo denetiminin yüksek öncelikli bulgularıydı.

**Karar:**

1. **Lisans: tüm hakları saklı.** Depo herkese açık kalır ama açık kaynak değildir; `LICENSE` yalnız görüntülemeye izin verir. `package.json`: `SEE LICENSE IN LICENSE`.
2. **Birleştirme squash ile ve bir insan onayıyla.** PR `main`'e tek commit olarak girer. Onayı PR'ı açmayan geliştirici verir; GitHub kişinin kendi PR'ını onaylamasına izin vermez.
3. **Issue isteğe bağlı, dal adı tür önekli.** `feat/ fix/ perf/ ui/ docs/ chore/ test/` + kısa Türkçe ad. Birden çok PR'a yayılan ya da sonraya kalan iş issue olarak açılır.
4. **YZ ajanı PR açar, birleştirmez.** Dal, kod, göç, yerel test, commit, push ve PR ajanın; birleştirme, panel ayarı, şifre ve gizli anahtar insanın. Canlıya salt okunur bakılır.
5. **GitHub koruması ortak eklenince sıkılaşır:** 1 onay, yeni commit gelince eski onayın düşmesi, CodeQL zorunlu kontrol, yalnız squash. Ortak işbirlikçi olmadan onay zorunlu yapılırsa kurucu kendi PR'ını birleştiremez; sıra bu yüzden böyledir.

**Gerekçe:** Birleştirme düğmesi canlıyı değiştiren düğmedir (göçler Supabase'e otomatik uygulanır). Sınırı oraya çekmek, ajanın hızını korurken geri dönüşü zor adımı insanda tutar. Squash, ortak için okunur bir `main` geçmişi verir (her PR bir satır). Zorunlu issue küçük işlerde tören olurdu; tür öneki dal listesini okunur yapmaya yeter.

**Reddedilen:** _MIT ya da başka açık lisans_ — ürün ticari, kod henüz satılabilir varlık. _Depoyu özele almak_ — kurucu açık kalmasını istedi. _Ajanın da birleştirmesi_ — canlıya giden adımda insan gözü kalmaz. _Zorunlu issue_ — bkz. gerekçe.

**Eski kayıtlarla ilişki:** "Stabilizasyon fazında tek kişilik merge'e sınırlı izin" (2026-08-23) v1.1.2 ile zaten sona ermişti; bu karar onun dönmeyi öngördüğü iki kişilik onayı geri getirir, artık GitHub ayarıyla zorlanarak.

---

### Karar: Yerel örnek veri SQL dosyasıyla değil, arayüzün API yolundan kurulur

**Durum:** Kabul edildi · uygulandı (yerel kurulum PR'ı)
**Tarih:** 2026-10-21
**Onaylayan:** Arda Bülent (ana plan Faz 0 — 0.6)

**Bağlam:** Yerel veritabanı boş açılıyordu; `config.toml` olmayan bir `seed.sql`'i gösteriyordu. Operatör, kurum ve hesaplar her seferinde elle, yazılı olmayan adımlarla kuruluyordu. Projeye katılan ikinci geliştiricinin ilk günü buna takılırdı.

**Karar:** Örnek kurum `scripts/yerel-tohum.mjs` (`pnpm yerel:tohum`) ile kurulur. Betik operatörü GoTrue yönetim API'siyle açar; geri kalan her şeyi arayüzün kullandığı yoldan yazar: kurum `bootstrap-organization`, üyeler `create-member`, öğrenciler `import_students`, ders/sınav/ödeme RPC'leri ve RLS altında tablo yazımı. Her hesap ilk girişte geçici şifresini ortak yerel şifreye çevirir; kilit tetikleyiciyle kalkar. Betik yalnız `127.0.0.1` / `localhost` adresinde çalışır, kurum zaten varsa hiçbir şey yazmaz.

**Gerekçe:** `auth.users`'a doğrudan INSERT GoTrue doğrulamasını atlar (aynı gerekçe: `supabase/tests/auth/synthetic_email.sh`). API yolundan geçen tohum bir smoke test olarak da çalışır: bir göç bir akışı bozarsa tohum durur ve adımı söyler. `seed.sql` ayrıca CI'daki `supabase start`'ta da yüklenirdi; pgTAP'in 7 dosyası (11 iddia) veritabanında yalnız kendi verisinin olduğunu varsayıyor ve kırılırdı (ölçüldü).

**Reddedilen:** _`supabase/seed.sql`_ — yukarıdaki iki sebep. _Canlıdan anonimleştirilmiş kopya_ — gerçek kişi verisi yerel makineye iner (KVKK); depo herkese açık.

**Bilinen sınır:** Bilinen bir şifreyle hesap açar; yerel adres kontrolü bu yüzden betiğin ilk işidir. pgTAP'in boş veritabanı varsayımı ayrı bir iştir; o güne kadar tarif "önce `db reset`, sonra test, sonra tohum".

**Sonradan düzeltme (2026-10-22):** sayım eksikti — _"7 dosya, 11 iddia"_ yalnız `Failed test` satırları sayılarak çıkmıştı. İki dosya daha (`person_code`, `platform_operator_reads`) örnek kurumun `10001000@orbit.invalid` adresiyle çakışıp **hiç koşamıyordu** ve o satırı üretmiyordu; doğrusu 9 dosya, 15 iddia. Hepsi düzeltildi (ana plan 0.11): tüm tabloyu sayan iddialar yalnız testin kendi işleminde yazılan satırları sayar (`created_at >= now()`, `realtime.messages` için `inserted_at`), sabit test adresleri 9000'li aralığa taşındı. pgTAP artık boş ve tohumlu veritabanında aynı sonucu verir (1350/1350, ikisi de ölçüldü); "önce `db reset`" adımı kalktı.

---

### Karar: Telefon tek biçimde saklanır, önekten bağımsız eşleşir

**Durum:** Kabul edildi · uygulandı (telefon PR'ı, göç `20261108000000`)
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (ana plan Faz 1 — 1.2)

**Bağlam:** Test turu B1: içe aktarma veliyi telefonun rakamlarıyla tanıyordu; `0532 111 22 33` (05321112233) ile `+90 (532) 111-22-33` (905321112233) farklı sayıldı, kardeşlerin velisi iki kayda bölündü. Aynı numara kurumda üç ayrı yazımla durabiliyordu.

**Karar:**

1. **Karşılaştırma anahtarı `phone_key`:** rakamlar; baştaki `0090`, `90` (12 hane) ya da `0` (11 hane) atılır. Telefonla eşleşen her yer bunu kullanır (bugün `import_students`).
2. **Saklama biçimi `phone_display`:** anahtar 10 haneli bir TR numarasıysa (2–5 ile başlar, `+` varsa `+90`) `+90 5XX XXX XX XX`; değilse girildiği gibi, kırpılmış. Yurt dışı ve tanınmayan biçim korunur — `guardians.phone` yorumundaki _"biçim doğrulanmaz"_ kararı geçerli, yalnız tanınan biçim tekleşiyor.
3. **Tek nokta:** `guardians.phone` ve `profiles.phone` üzerinde BEFORE tetikleyici (`normalize_phone_column`). İçe aktarma, "Yeni öğrenci", veli düzenleme ve profil — hangi yoldan yazılırsa yazılsın aynı biçim. Mevcut telefonlar aynı göçte çevrildi (canlıda 1 profil telefonu, 0 veli telefonu vardı).

**Gerekçe:** Eşleşmeyi her yazma yolunda ayrı ayrı düzeltmek, bir yolun unutulmasını beklemek olurdu; tetikleyici veritabanında tek yerde durur (taşınabilirlik kuralıyla da uyumlu, düz Postgres). Kopya veliyi sonradan birleştirmek, oluşmasını önlemekten pahalı.

**Reddedilen:** _İstemcide biçimlendirmek_ — içe aktarma ve Edge yolları atlanır, istemciye güvenilmez. _Telefonu E.164'e zorlamak ve tanınmayanı reddetmek_ — sabit hat dahilisi, yurt dışı numarası ve elle notlu girişler meşru; kurumun verisini reddetmek içe aktarmayı kırar.

**Bilinen sınır:** Kurumda bu karardan önce açılmış kopya veli kayıtları kendiliğinden birleşmez (canlıda yok, ölçüldü). Gerekirse ayrı bir birleştirme aracı.

---

### Karar: Toplu hesap açma ayrı bir fonksiyondur ve yalnız var olan, hesabı olmayan kayda açar

**Durum:** Kabul edildi · uygulandı (toplu hesap PR'ı, göç `20261109000000`)
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (_"tek tek ve toplu birlikte"_; ana plan 1.7–1.8)

**Bağlam:** Kurum öğrencilerini Excel'le aktarıyor; hesaplar sonradan açılıyor. `create-member` yönetici başına saatte 60 hesapla sınırlı: 200 öğrencilik bir kurum (velileriyle 400 hesap) saatlerce bekler. Sınır, anahtarı ele geçirilmiş bir yöneticinin keyfi sayıda hesap üretmesine karşı konmuştu.

**Karar:**

1. **Ayrı Edge Function `create-members-bulk`.** Girdi ad değil **öğrenci kaydı kimliği** (en çok 10) ve "velilerine de" bayrağı. Ad ve şube kayıttan, **çağıranın kendi yetkisiyle (RLS)** okunur; göremediği kayıt `not_found` olur.
2. **Yalnız hesabı olmayan kayda açar.** Hesabı olan kayıt atlanır; kardeşlerin ortak velisi tek hesap alır. Açılabilecek hesap sayısı kurumdaki kayıt sayısıyla sınırlıdır — 60/saat sınırının koruduğu risk (keyfi hesap üretimi) bu fonksiyonda yapısal olarak yok. Bu yüzden sınır çağrı başına: 30 çağrı/saat (saatte 300 öğrenci).
3. **Aynı yol:** hesap `create-member` ile aynı adımlardan açılır (`_shared/memberAccount.ts`, ortak); kayda bağlama çağıranın yetkisiyle `link_*_account` RPC'leriyle. Kilit, denetim kaydı, tekrar koruması aynı.
4. **Arayüz:** Öğrenciler → "Toplu hesap aç (N)": sınıfa göre süzme, seçim, "velilerine de"; 10'arlı partiler sırayla, ilerleme; sonuçta tablo ve A4'e 8 kesme çizgili yazdırılabilir fiş. Şifreler bir kez gösterilir; "fişleri aldım" denmeden pencere kapanmaz. Bir parti başarısız olursa durulur, açılanlar kaybolmaz.

**Gerekçe:** Sınırı genişletmek yerine yetkiyi daraltmak: toplu işin ihtiyacı (çok hesap) ile güvenlik ihtiyacı (keyfi hesap yok) aynı anda karşılanıyor. Ayrı fonksiyon, tek tek açmanın sözleşmesini ve sınırını değiştirmiyor.

**Reddedilen:** _`create-member`'ın sınırını yükseltmek_ — keyfi adla hesap üretimi de büyür. _İstemcide `create-member` döngüsü_ — 60/saat'e takılır; ad istemciden gelir. _Hesapları ve şifreleri CSV olarak indirmek_ — düz metin şifre dosyası cihazda kalır; yazdırma ve ekran yeterli.

**Yan düzeltme:** Yazdırma kuralı yalnız `#root`'u gizliyordu; Radix pencereleri `body` altında olduğu için açık pencere fişin üstüne basılıyordu (tek fişte de). Artık yazdırma kökü dışındaki her şey gizlenir (`index.css`).

---

### Karar: Sınavın kapsamı sınıf, şube ya da kurum genelidir

**Durum:** Kabul edildi · uygulandı (kurum geneli deneme PR'ı, göç `20261111000000`)
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (_"Ekrana açılsın"_; ana plan 1.5)

**Bağlam:** Dershanelerde TYT/AYT denemesi birden çok sınıfın aynı gün girdiği ortak sınavdır. Veritabanı kurum geneli sınavı (`class_id` boş) baştan destekliyordu; sınav açma ekranı ise sınıfı zorunlu tutuyor, sonuç ekranı öğrenciyi yalnız sınıf kaydından topluyordu (`class_id=eq.null` → 400, test turu B8). Ortak deneme her sınıf için ayrı sınav açılarak ve aynı dosya her biri için ayrı yüklenerek yapılabiliyordu.

**Karar:**

1. **Üç kapsam:** `class_id` dolu → sınıf sınavı; `class_id` boş, `branch_id` dolu → şube geneli; ikisi de boş → kurum geneli. İkisi birden dolu olamaz (CHECK).
2. **Sonucun sınava ait olması** tetikleyicide: sınıf sınavında sınıfa kayıt, şube genelinde öğrencinin şubesi, kurum genelinde kurumun her öğrencisi. Kapsam daraltılırken sonucu dışarıda kalacak öğrenci varsa reddedilir (tek puanlı ve netli sonuçlar birlikte sayılır).
3. **Yetki değişmedi:** öğretmen yalnız okuttuğu sınıfa sınav açar; şube ve kurum geneli sınavı yönetici açar (RLS zaten `class_id is not null` şartıyla öğretmene izin veriyordu).
4. **Ekran:** sınav açarken "Kimler girecek": sınıflar + (yöneticiye) "Kurum geneli" ve her şube için "şubesi geneli". Sınıfsız sınavın sonuç ekranı ilgili bütün öğrencileri listeler, sınıfa göre süzülür (süzgeç yalnız çizimi süzer; kayıt ve dosyadan aktarma bütün listeyle). Ortalama "Sınıf / Şube / Kurum ortalaması" diye adlandırılır. Öğrenci ve veli kendi sınıflarının, şubesinin ve kurumun ortak sınavlarını görür.

**Reddedilen:** _Her sınıf için ayrı sınav_ — 8 sınıflı kurumda aynı deneme dosyası 8 kez yüklenir, karşılaştırma raporu ortak sınavı göremez. _Çok sınıflı sınav (sınav ↔ sınıflar ara tablosu)_ — şube/kurum kapsamı ihtiyacı karşılıyor; ara tablo her okumaya bir birleştirme ekler.

---

### Karar: Veri şimdilik Supabase'de (Frankfurt) kalır

**Durum:** Kabul edildi
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (_"2.1 için şimdilik supabase'den devam edicez bunu sürekli bana sormana gerek yok"_)

**Bağlam:** Kişisel veri Supabase'in eu-central-1 (Frankfurt) bölgesinde tutuluyor. `PLATFORM_SETTINGS.md` §5 bunu "kayda geçmemiş karar" diye işaretliyordu; ana plan 2.1 bu kararı istiyordu.

**Karar:** Şimdilik Supabase / Frankfurt ile devam edilir. Bu madde ajanlar tarafından tekrar karar sorusu olarak açılmaz.

> **Sonradan düzeltme (2026-12-12):** tetikleyicilerden biri gerçekleşti. İlk müşterinin sistemi Türkiye'de, kendi sunucusunda kurulacak ("İlk müşterinin sistemi ayrı depoda ve ayrı kurulumda yaşar"). ORBIT'in kendi canlısı ve demosu için bu karar değişmedi.

**Yeniden açan tetikleyiciler:** avukat görüşünün yurt dışı aktarımı engellemesi, bir müşterinin yurt içi barındırma şartı, ya da kendi sunucuya (Hetzner) taşınma kararı (`AGENTS.md` kısıt 6). KVKK aydınlatma metni ve envanter işi ayrıca sürer; bu karar onun yerine geçmez.

---

### Karar: Uygulama içi mesajlar 30 gün saklanır; süresi dolan kayıtları gece işi siler

**Durum:** Kabul edildi · uygulandı (saklama PR'ı, göç `20261115000000`)
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (_"2.3 için şimdilik 30 kalsın"_; gece işi için _"Evet, aç"_)

**Bağlam:** Mesajlar süresiz duruyordu (ana plan 2.3). Ekran hata kayıtları ve e-posta defteri "30 gün" diyordu ama ayıklama yalnız bir sonraki yazmada oluyordu; yazma gelmezse kayıt kalıyordu (2.14).

**Karar:**

1. **Mesajlar 30 gün** (e-posta defteriyle aynı). Mesaj bildirimi mesajın ilk 200 karakterini taşıdığı için onunla birlikte gider; mesajı kalmamış sohbet de. Öteki bildirim türleri bu kararın kapsamında değildir.
2. **Gece işi:** `pg_cron` eklentisi açıldı; `orbit-saklama-temizligi` her gün 00:00 UTC'de (03:00 Türkiye) `internal_purge_expired_records()`'ı çağırır. Fonksiyon yalnız beş tablodaki 30 günden eski satırları siler ve silinen sayıları döndürür; kullanıcıya kapalıdır.
3. **Ekran da süreye uyar:** hata paneli son 30 günü gösterir.

**Neden `pg_cron`:** düz Postgres eklentisidir; kendi sunucuya taşınınca aynı satır çalışır (`AGENTS.md` kısıt 6). Reddedilen: GitHub Actions'tan gece çağrısı (sır gerektirir, sır ajan işi değil) ve Edge Function zamanlayıcısı (sağlayıcıya özgü).

**Durdurmak:** `select cron.unschedule('orbit-saklama-temizligi');`. Süre değişirse fonksiyondaki tek sabit değişir.

**Sonradan ek (2026-10-23, göç `20261116000000`):** silme izsiz kalıyordu — `pg_cron` fonksiyonun dönüş değerini saklamıyor. Artık bir şey silinen gece platform denetim kaydına `platform.retention_purged` satırı düşer: yalnız tablo başına sayılar, içerik değil. Operatör panelinde "Saklama süresi (30 gün) dolan kayıtlar silindi · Sistem (gece işi) · 12 mesaj, 3 mesaj bildirimi" biçiminde görünür. Hiçbir şey silinmeyen gece satır yazılmaz.

---

### Karar: Yazı tipleri npm paketiyle kendi sitemizden sunulur

**Durum:** Kabul edildi · uygulandı (#494)
**Tarih:** 2026-10-23
**Onaylayan:** Arda Bülent (_"npm paketi (Önerilen)"_)

**Bağlam:** Üç yazı tipi Google Fonts'tan yükleniyordu: her ziyaretçinin IP'si Google'a gidiyordu (KVKK) ve metin görünmeden üç ardışık istek gerekiyordu (`PLATFORM_SETTINGS.md` §5, ana plan 2.2).

**Karar:** `@fontsource-variable/dm-sans`, `/manrope`, `/plus-jakarta-sans` (OFL-1.1, 5.3.0'a sabit) bağımlılık olarak eklendi; CSP'den `fonts.googleapis.com` ve `fonts.gstatic.com` çıktı.

**Reddedilen:** woff2 dosyalarını elle indirip `client/public/fonts`'a koymak — bağımlılık yok ama güncellemesi elle; paket sürümünü Dependabot izliyor. Paketler çalışan kod içermez, yalnız yazı tipi dosyası ve CSS.

---

### Karar: Kurum verisi dışa aktarılırken önce iz yazılır, sonra dosya verilir

**Durum:** Kabul edildi · uygulandı (dışa aktarma PR'ı, göç `20261117000000`)
**Tarih:** 2026-10-24
**Onaylayan:** Arda Bülent (ana plan 2.4 sırası; "devam et")

**Bağlam:** Gerçek kipte dışa aktarma "henüz aktif değil" diyordu (ana plan 2.4). Kurumun kendi verisini alabilmesi hem pratik (yedek, muhasebe, taşınma) hem KVKK (veri taşınabilirliği) gereği; ama dosya kişisel veriyi (veli telefonu, yoklama, not, ödeme) sistemin dışına çıkarır.

**Karar:**

1. **Kim:** yalnız kurum yöneticisi (Ayarlar → Veri Yönetimi). Okuma RLS'ten geçer; yeni yetki yok.
2. **Ne:** beş küme — öğrenciler, veliler, yoklama, sınav sonuçları, ödemeler. Öğrenci ve velide arşivdekiler "Durum" sütunuyla gelir; yoklama, sınav ve ödemede arşivlenmiş oturum/sınav/plan gelmez.
3. **Biçim:** tek Excel dosyası (küme başına sayfa) ya da küme başına CSV. Türkiye telefonu yerel biçimde (`0532 111 22 33`): "+" ile başlayan hücreyi Excel CSV'de formül sanıyor.
4. **Önce iz:** dosyalar hazırlandıktan sonra `record_data_export` denetim kaydına kim / hangi kümeler / kaç satır yazar (`organization.data_exported`); yazılamazsa dosya verilmez. İçerik yazılmaz.
5. **Kesme yok:** bir küme 200.000 satırı aşarsa eksik dosya verilmez, hata verilir.
6. **Excel yazıcı kendimizin:** `lib/xlsxWriter.ts` (sıkıştırmasız zip + satır içi metin, formül yazmaz). Yeni bağımlılık eklenmedi; doğruluğu depodaki okuyucuyla (`read-excel-file`) ve openpyxl ile sınandı.

**Reddedilen:** _Sunucuda (Edge Function) dosya üretmek_ — veri zaten RLS'le istemciye okunabiliyor; sunucu yolu yeni bir yetki yüzeyi ve sağlayıcıya bağlı kod ekler. _Excel kütüphanesi eklemek_ (`write-excel-file`, `exceljs`) — yalnız veri yazıyoruz, 200 satırlık yazıcı yetiyor. _İz yazmadan indirmek_ — KVKK'da "kim kişisel veriyi dışarı aldı" sorusunun cevabı olmazdı.

---

### Karar: Ayrılan kurum önce kapatılır, 30 gün sonra boşaltılır

**Durum:** Kabul edildi · uygulandı (kapatma/boşaltma PR'ı, göç `20261118000000`)
**Tarih:** 2026-10-25
**Onaylayan:** Arda Bülent ("İki adım + 30 gün" seçeneği)

**Bağlam:** İçinde öğrenci, not veya ödeme olan bir kurum hiçbir yolla silinemiyordu (bilinçli; "Silme koruması korunacakları değil, korunmayacakları sayar", 2026-09-02). Ama ayrılan kurumun verisini KVKK gereği silmek zorundayız ve o kararın kendisi yolu tarif etmişti: ayrı yetki, ayrı iz, korumayı gevşetmeden. Ana plan 2.5 ayrıca onay ekranındaki sayıların eksik olduğunu ve kapı defterinin temizlenmediğini yazıyordu.

**Karar:**

1. **Kapatma** (`platform_close_organization`) — platform operatörü yapar, geri alınabilir (`platform_reopen_organization`). `organizations.archived_at` dolar; kurumun bütün kullanıcıları (üyelik, öğrenci ve veli bağı) kilitlenir, veri yerinde durur. İkinci kapatma saati yeniden başlatmaz.
2. **Kilit tek yerden:** yeni bir kural 112 politikaya eklenmedi. Politikaların 108'i ve kilit soran RPC'ler zaten `current_user_must_change_password()` soruyor; kapalı kurumun kullanıcısı o soruya "evet" alır. Edge Function kapısı (`internal_begin_function_call`) da aynı kilidi uygular. Platform operatörü bu kilitten muaftır. İstemci kapalı kurumu görüp "Kurumunuzun ORBIT kullanımı kapatıldı" der.
3. **Bekleme:** kapanıştan **30 gün** sonra boşaltılabilir (`organization_purge_waiting_period()`, tek kaynak). Yanlış kurum ya da fikir değişikliği için pay.
4. **Boşaltma** (`platform_purge_organization`) — geri alınamaz. Kurum kodu onay olarak sunucuda doğrulanır. İçerik listesi katalogdan gelir (silme korumasıyla aynı ölçüt), yabancı anahtarla birbirini tutan tablolar turlarla silinir; ilerleme durursa hiçbir şey silinmez. Kurumun denetim kaydı da (kişi adları taşır) içerikle gider. İz `platform_audit_events`'e tablo başına **sayılarla** yazılır (`platform.organization_purged`), içerik yazılmaz.
5. **Sonra silme:** hesapları, üyelikleri ve şubeleri bugünkü "Kurumu sil" kaldırır; o fonksiyona ve korumasına dokunulmadı.
6. **Sayaç eksiksiz:** `platform_organization_stats` her içerik tablosunun sayısını (`content`) ve kapanış anlarını verir; silme onayı içerik varken düğmeyi kapatıp yolu gösterir.
7. **Kapı defteri:** gece işi `internal_function_calls`'un 7 günden eski satırlarını siler (defterin kendi süresi).

**Reddedilen:** _Beklemesiz iki adım_ — tek koruma kodu yazmak olurdu. _Kapatmada hesapları GoTrue'da yasaklamak (ban)_ — sağlayıcıya bağlı, açık oturum bir saate kadar sürer, yeniden açmada geri almak gerekir; SQL kilidi anında ve taşınabilir. _Silme fonksiyonuna `force` eklemek_ — 2026-09-02 kararının reddettiği kaçış yolu. _Kilidi her politikaya ayrı yazmak_ — 112 politika, aynı soruyu ikinci kez sormak.

**Bilinen sınır:** kilit tablolarda kanıtlı (pgTAP: kapalı kurumun yöneticisi ve öğrencisi bütün içerik tablolarında sıfır satır görür). Kilit sormayan `security definer` RPC'ler şifre kilidinde nasılsa burada da öyle; arayüz kapalı kurumun kullanıcısını içeri almadığı için bunlara ulaşılmaz.

---

### Karar: Her Edge Function'ın hız sınırı açıkça yazılır; değerler ilk pilottan sonra ölçülür

**Durum:** Kabul edildi · uygulandı (2.8 PR'ı, göç `20261119000000`)
**Tarih:** 2026-10-25
**Onaylayan:** Arda Bülent (ana plan 2.8 sırası; "devam et")

**Bağlam:** Ana plan 2.8 "altyapı var; değerler pilot verisiyle ayarlanır" diyordu. Pilot verisi yok. Gözden geçirmede bütün sınırlar okundu (`PLATFORM_SETTINGS` §3.3a). Bulunan tek boşluk: `recovery-email` kapının listesinde yoktu ve varsayılan 10/saat'e düşüyordu. Değer uygundu ama kimse seçmemişti.

**Karar:**

1. Kapıya verilen her fonksiyon adının sınırı `internal_begin_function_call`'da **açıkça** yazılır. Varsayılan (10) bir emniyet ağı olarak kalır, karar yerine geçmez. `functionRateLimits.test.ts` hem bunu hem de oturumla çağrılan her fonksiyonun ortak kapıdan geçtiğini zorlar.
2. `recovery-email` aynı değerle (10) yazıldı. Davranış değişmedi.
3. **Değerler bugün değiştirilmedi.** Veri olmadan değiştirmek tahmini başka bir tahminle değiştirmek olurdu. **Şart ve sahip (K-12):** ilk pilot kurumun ilk haftasından sonra, çağrı defteri ve `rate_limited` cevaplarıyla yeniden bakılır; kontrol noktası ana plan Faz 3'ün pilot başlangıcı.
4. Kurum içi filtresiz okumanın freni Supabase'in rol başına sorgu süresi (`authenticated` 8 s, `anon` 3 s). Canlıdan okundu, değiştirilmedi.

**Reddedilen:** _Uygulama düzeyinde PostgREST okuma sınırı (istek sayacı)_ — Postgres'te istek başına sayaç her okumayı yazmaya çevirir; sorgu süresi sınırı aynı işi bedelsiz görüyor. _Varsayılanı kaldırıp bilinmeyen adı reddetmek_ — yeni bir fonksiyon CI'dan önce canlıya çıkamaz, test zaten yakalıyor; çalışma anında reddetmek yalnız kesinti üretirdi.

---

### Karar: Şifre sıfırlama kaynak başına sınırlanır; IP saklanmaz, anahtarlı özeti bir gün tutulur

**Durum:** Kabul edildi · uygulandı (2.13 PR'ı, göç `20261120000000`)
**Tarih:** 2026-10-25
**Onaylayan:** Arda Bülent (ana plan 2.13 sırası; "devam et")

**Bağlam:** "Şifremi unuttum" oturumsuz çağrılır. Sınırlar kişi başına saatte 3 ve sistemde saatte 100 gönderimdi. Giriş numaraları tahmin edilebilir (kurum kodu + sıra); tek bir kaynaktan 34 gerçek numaraya üçer istek sistem sınırını doldurur ve bir saat boyunca **hiç kimse** şifresini sıfırlayamaz. Sistem sınırı kaldırılamaz: posta kotasını (kişisel Gmail SMTP) koruyor.

**Karar:**

1. Üçüncü katman: **kaynak başına saatte 10 istek.** Hesap aranmadan önce sayılır, var olmayan numaralar da sayılır. Sınırı aşan istek satır yazmaz. Yanıt her durumda aynıdır (hesabın varlığı ve sınır sızmaz).
2. **Kaynak = `cf-connecting-ip`.** Cloudflare bu başlığı kendisi yazar, istemcinin gönderdiğini ezer; canlı ağ geçidi günlüklerinde görüldü. `x-forwarded-for`'un ilk değeri istemcinin elindedir, kullanılmadı.
3. **IP saklanmaz.** Edge Function servis anahtarıyla HMAC-SHA256 özeti alır. Düz SHA-256 IPv4 uzayında geri çevrilebilirdi. Özetler bir gün sonra gece işiyle silinir (KVKK: kötüye kullanımı önleme amacı, en kısa süre).
4. **Başlık gelmezse bugünkü davranış:** kaynak "bilinmiyor" kovasına düşer, o kovanın sınırı sistem sınırına (100) eşittir. Herkesin ortak bir kovaya kilitlenmesi riski yok. Günlüğe uyarı düşer; `source_known` sütunu canlıda başlığın geldiğini gösterir.

**Reddedilen:** _CAPTCHA_ — üçüncü taraf bağımlılığı ve kişisel veri aktarımı; gerekirse sonraki adım. _Sistem sınırını yükseltmek_ — posta kotası. _`x-forwarded-for`_ — istemci tarafından yazılabilir. _IP'yi düz saklamak_ — KVKK'da gereksiz kişisel veri.

**Bilinen sınır:** on ayrı kaynağı olan bir saldırgan sistem sınırını yine doldurabilir. Bedeli artık tek bilgisayardan yapılamayacak kadar yüksek. Görülürse sıradaki adım CAPTCHA.

**Doğrulama borcu (K-12):** birleşmeden sonra canlıda bir "Şifremi unuttum" isteğiyle `source_known = true` görülmeli. `false` çıkarsa başlık fonksiyona ulaşmıyor demektir; koruma o hâlde kapalıdır ama hiçbir şeyi bozmaz.

---

### Karar: Personelde de kurum listeleri onları kullanan sekme açılınca okunur

**Durum:** Kabul edildi · uygulandı (5.2 PR'ı)
**Tarih:** 2026-10-25
**Onaylayan:** Arda Bülent (ana plan 5.2 sırası; "devam et")

**Bağlam:** Ana plan 5.2: _"Girişte 20'yi aşkın istek; tek bir açılış özeti çağrısı."_ Ölçüldü (yerel, gerçek kip): yönetici girişi **34**, öğretmen girişi **23** istek. Yarısından fazlası henüz açılmamış sekmelerin listeleri (öğrenci, veli, sınıf, ders programı, sınav, ödeme, ödev) ve onların özet çağrılarıydı. Öğrenci ve velide bu listeler 2026-10-05'ten beri yalnız onları gösteren sekmede okunuyordu (`familyTabLoading.ts`). Personelde "sekmeler anında açılsın" diye girişte okunuyordu, ama personelin Genel Bakış'ı (`AdminDashboard`, `TeacherDashboard`) bu listeleri hiç kullanmıyor; kendi sorgularıyla çalışıyor.

**Karar:**

1. Personelde de liste yalnız onu kullanan sekme açıkken okunur. Her liste için personelin sekmeleri açıkça yazılır: `shouldLoadForTab`'ın `staffTabs` dizisi.
2. Sekme dışındaki kullanımlar haritalandı ve sayıldı: sınıf paneli (Sınıflar'dan açılır, öğrenci ve ders programı ister), öğrenci paneli (veli listesi; Raporlar ve Sınıflar'dan da açılır, bu yüzden veli listesi panel açıkken de okunur), ödeme planı formu (öğrenci listesi).
3. Öğrenci ve velinin davranışı birebir aynı: `staffTabs` yalnız personele uygulanır.

**Sonuç (ölçüldü):** yönetici girişi **34 → 13**, öğretmen girişi **23 → 10** istek. Yöneticide 12 sekme, öğretmende 9 sekme ve sınıf paneli → öğrenci paneli yolu tarayıcıda tek tek açıldı; hepsi veriyle doldu, hata yok. Bedeli: bir sekme oturumda ilk açıldığında listesi o an okunur; ikinci açılışta önbellekten gelir.

**Reddedilen:** _Tek "açılış özeti" RPC'si (planın yazdığı)_. On ayrı RLS korumalı okumayı tek bir `security definer` fonksiyonda yeniden yazmak, yetki kurallarını ikinci bir yerde kopyalamak demekti (bu depo yetkiyi SQL'de tek yerde tutar) ve her listenin değişiminde iki yeri güncellemeyi gerektirirdi. Üstelik Genel Bakış'ın ihtiyacı zaten üç özet çağrısıyla karşılanıyordu; fazlalık özette değil, gereksiz listelerdeydi. _Girişten sonra arka planda önceden yükleme_: istek sayısını azaltmaz, yalnız zamana yayar; pik yük sorunu aynen kalır.

### Karar: Büyük dosyalar konu dosyalarına bölünür; eski adı toplayıcı olarak kalır

**Durum:** Kabul edildi · uygulandı (5.3 PR'ı)
**Tarih:** 2026-10-25
**Onaylayan:** Arda Bülent (ana plan 5.3 sırası; "devam et — gerekli verileri silmediğinden emin ol")

**Bağlam:** Ana plan 5.3: `EducationPlatform.tsx` (1.821 satır) ve `educationQueries.ts` (1.461 satır). İlki yedi ayrı işi birlikte taşıyordu: sekme ve pencere durumu, otuz üç sorgu ve türetmeleri, dokuz kayıt işlemi (arşivle, hesap bağla, veli bağla), kenar menü, üst çubuk, "kaydedilmemiş değişiklik" penceresi ve sekme yönlendirmesi. İkincisi elli üç hook'u tek dosyada tutuyordu. AGENTS.md'nin kuralı satır sayısı değil, bir dosyanın kaç ilgisiz kaygıyı birlikte taşıdığıdır.

**Karar:**

1. **Kod yeniden yazılmadan taşınır.** Bloklar bir betikle olduğu gibi kesilip yeni dosyalara kondu; davranış değişmedi. Kanıt: dört rolün açılışında istek sayısı önce ve sonra birebir aynı (yönetici 11, öğretmen 10, öğrenci 26, veli 30), bütün sekmeler iki kipte de tarayıcıda açıldı.
2. **Eski dosya adı toplayıcı (barrel) olarak kalır.** `educationQueries.ts` artık yalnız `queries/` altındaki on konu dosyasını dışa aktarıyor. Onu içe aktaran 65 dosya ve testlerin `vi.mock` yolları değişmedi. **Yeni hook ilgili konu dosyasına yazılır, toplayıcıya değil.**
3. `EducationPlatform.tsx` durum, sekme yönlendirmesi ve yerleşimle kaldı (996 satır). Ayrılanlar: `useEducationLists` (bütün liste sorguları ve türetmeler), `useRecordActions` (kayıt işlemleri), `EducationSidebar`, `EducationTopBar`, `UnsavedChangesDialog`.
4. **Demo kalıntısı olarak yalnız ölü kod silinir.** Ölü olduğu iki yoldan kanıtlandı: hiçbir dosya çağırmıyor ve tip denetimi temiz. Silinenler: hiçbir ekranın çağırmadığı `useLatestAttendanceSession` hook'u, onun tek kullanıcısı `loadLatestAttendanceSession` ve üç testi, hiç kullanılmayan üç tip. Demo verisi (`demoData.ts`) ve demo kipinin davranışı yerinde: demo paketinde yedi demo işaretinin yedisi duruyor, üretim paketinde hiçbiri yok.

**Reddedilen:**

- _İçe aktaran 65 dosyayı yeni yollara çevirmek._ Davranışa hiçbir şey katmaz, inceleme yükünü on katına çıkarır ve `vi.mock` yollarını tek tek değiştirmeyi gerektirirdi.
- _Demo kipini bu işte tekilleştirmek (tohumlanmış demo kurumu)._ 2026-09-14 taramasının önerdiği büyük iş (`isDemoMode` 21 dosyada); bu madde dosya bölmedir. Ayrı ve ertelenmiş.

**Bulgu (düzeltilmedi, kapsam dışı):** demo kipinde İletişim sekmesi `daily_feed_posts`'a, Denetim Kaydı sekmesi `organization_audit_feed`'e gerçek istek atıyor ve 400/401 alıyor. Bölmeden önce de birebir aynı; ekrana hata yansımıyor, yalnız demoda. Canlıyı etkilemez.

### Karar: Takip sekmesi: sınırları kullanıcı yazar, bant istemcide hesaplanır

**Durum:** Kabul edildi · uygulandı (#509, #511, #512)
**Tarih:** 2026-11-24
**Onaylayan:** Arda Bülent (keşif konuşması; her soru ayrı ayrı yanıtlandı, tasarım üç bölümde onaylandı)

**Bağlam:** Kurum sahibi: _"Yönetici ve öğretmenler sorumlu olduğu sınıf ve öğrencilerin takiplerini yapabilsin diye devam durumu, sınav netleri gibi veriler filtrelemek ve takip etmek istiyorum … %80 yazılırsa %80 altı devam durumu olanları riskli olarak sıralasın diğerlerini orta ve güvenli diye sıralasın."_ Raporlar'daki dikkat listesi (2026-09-29) bunun sabit eşikli küçük bir hâliydi.

**Karar:**

1. **Kapsam:** bugünkü veriler (devam, geç kalma, üst üste devamsızlık, toplam ve ders ders net, net eğilimi, girilmeyen deneme, ödev) ve bileşik "genel durum"; ayrıca **hedef net** (4.10b) ve **öğretmen notu / görüşme kaydı** (4.10c). **Ödeme gecikmesi Takip'e girmez:** öğretmenin öğrencinin borcunu görmesi KVKK açısından gereksiz bir ifşadır.
2. **Yer:** ayrı bir sekme değil, Raporlar'ın içinde "Genel bakış · Takip". Dikkat listesi kalır (sabit eşikleri değişmez) ve "Takip'te aç" bağlantısı alır.
3. **Bantlar:** kullanıcı **iki sınırı da** yazar (riskli, güvenli); ölçütün yönü sabittir. **Sınırın kendisi üst banda düşer** (80 yazılınca %80 orta). En az veriyi karşılamayan öğrenci "güvenli" değil **"Yetersiz veri"** sayılır ve listenin sonunda durur. Kurum sahibi: _"geçmiş veri yoksa zorla hesaplamasın, yeterli veri yok desin"_. En az veri: devam, geç kalma ve üst üste devamsızlık **5 ders**; toplam net, ders neti, net eğilimi ve girilmeyen deneme **2 deneme** (ders netinde o derste); ödev **3 bitmiş ödev**. Ekran neyin eksik olduğunu yazar ("Yetersiz veri: 1 deneme, en az 2 gerekir"); genel durum ölçülemeyen ölçütleri gerekçede ayrıca sayar.
4. **Genel durum:** önce riskli ölçüt sayısı, eşitlikte orta ölçüt sayısı. Ağırlıklı puan reddedildi: "bu puan neden 62" sorusu cevaplanamaz.
5. **Sınırların saklanması:** kurum varsayılanı veritabanında (`tracking_threshold_defaults`, yalnız tam yönetici yazar, yön kuralı `check` ile), kişinin son seçimi tarayıcıda.
6. **Hesabın yeri:** tek `security definer` fonksiyon (`tracking_student_metrics`) yalnız **ham sayı** döndürür; bant, genel durum ve sıra istemcide saf fonksiyonlarla hesaplanır. Sınırlar sorgu anahtarına girmez: 80'i 75 yapmak yeni istek doğurmaz. Kim hangi öğrenciyi görür ise sunucuda kalır: `classes_select`'in yönetici dalları (şube kapsamı dahil) ve okutan öğretmen (vekillik dahil). Kapsam dışı sınıf ya da öğrenci hata değil boş sonuç döndürür (varlık sızdırmaz).
7. **Hedef net (4.10b):** toplam ve isteğe bağlı ders ders; yönetici ve okutan öğretmen yazar, öğrenci ve veli görür ama değiştiremez. Uygulandı (4.10b PR'ı): okuma kuralı `students`'ın okuma kuralına dayanır (öğrenciyi gören hedefi görür; ikinci yetki mantığı yok); kaldırma silme değil değeri boşaltmaktır (denetim izi kalır). "Hedefe uzaklık" = hedef − son üç deneme ortalaması (ders seçiliyse ders hedefi − ders ortalaması), varsayılan 10 / 5 net; hedefi olmayan öğrencide ölçüt uygulanmaz, "yetersiz veri" de yazılmaz. **Bilinen sınır:** sınav türü (TYT/AYT) alanı yok; toplam hedef her denemenin toplamıyla karşılaştırılır, ekranda uyarı gösterilir. Sınav türü ayrı bir iştir.
8. **Notlar (4.10c):** personel görür (yönetici hepsini; öğretmen okuttuğu öğrencinin notunu, yazanı fark etmeksizin), öğrenci ve veli görmez; yalnız yazan ya da yönetici düzeltir/arşivler. Metin denetim kaydına yazılmaz. Notlar öğrenci kaydı durdukça kalır, ayrı saklama süresi yok; kurum boşaltmasıyla silinir (`organization_id` taşıyan her tablo boşaltmaya kendiliğinden girer, 2026-11-18). Uygulandı (4.10c PR'ı): türler gözlem / öğrenci görüşmesi / veli görüşmesi; tarih bugünden ileri olamaz; en fazla 2000 karakter; silme yok, arşiv var. Öğretmen başka üyenin profilini okuyamadığı için liste yazar adıyla tek bir `security definer` fonksiyondan (`student_followup_notes_list`) gelir; kapsamı tablonun okuma kuralıyla aynıdır ve pgTAP her rol için iki yolun aynı satırları verdiğini sınar. Denetim izinde metin değil yalnız "metin değişti" bilgisi durur (`~body`).

> **Sonradan düzeltme (2026-12-23):** 5. maddedeki _"kişinin son seçimi tarayıcıda"_ artık geçerli değil: seçim hesapta (`tracking_personal_prefs`), tarayıcıdaki kopya yalnız hızlı açılış ve sunucuya ulaşılamayan an için. Bkz. "Takip seçimi hesaba bağlanır".

**Ölçüldü (yerel, 1 kurum × 20 sınıf × 30 öğrenci × 12 hafta; 34.200 yoklama, 28.800 bölüm sonucu):** bütün sınıflar 12 hafta ≈ 102 ms, 4 hafta ≈ 52 ms, tek sınıf 18–35 ms, tek öğrenci ≈ 9 ms. Plan doğrusal: her kaynak bir kez geçiliyor, yoklama ve bölüm sonuçları dizinle okunuyor; dizin eklenmedi.

**Reddedilen:**

- _Sınırları sunucuya göndermek._ Her sınır değişikliği yeni sorgu olurdu; karşılığında güvenlik kazancı yok, çünkü sınır bir görünüm, yetki değil.
- _Ham tabloları istemciye çekip orada hesaplamak._ Çok veri taşır ve öğretmen kapsamını istemcide yeniden kurmak gerekir ("istemciye güvenilmez").
- _Tek sayı + sabit pay ya da sınıf ortalamasına göre orta bant._ Kurum sahibi iki sınırı kendisi yazmayı seçti.

---

### Karar: Supabase istemcisi alt paketlerden kurulur

**Durum:** Kabul edildi · uygulandı (ana plan 4.4 PR'ı)
**Tarih:** 2026-11-30
**Onaylayan:** Arda Bülent (sıradaki iş olarak 4.4'ü seçti)

**Bağlam:** `createClient` (`@supabase/supabase-js`) kurulurken beş istemcinin hepsini kurar: oturum, veri, Edge Function, canlı kanal ve dosya depolama. Bu yüzden beşi de giriş ekranının paketine giriyordu (≈ 210 kB, paketin %37'si). Canlı kanal yalnız giriş sonrası panelde kullanılıyor; dosya depolama hiç kullanılmıyor (4.7 açılmadı).

**Karar:** `client/src/lib/supabaseClient.ts` istemciyi alt paketlerden kurar (`auth-js`, `postgrest-js`, `functions-js`); dışa verdiği nesne yalnız kullandığımız yüzeydir (`auth`, `from`, `rpc`, `functions`). Canlı kanal `lib/realtimeClient.ts`'tedir ve yalnız kanal kancaları içe aktarır; panel tembel yüklendiği için `realtime-js` panelin parçasına düşer. `@supabase/supabase-js` çalışma bağımlılıklarından geliştirme bağımlılıklarına taşındı: istemci onu artık içe aktarmıyor, ama Edge Function sürüm pini (`_shared/deps.ts`, K-19) ondan okunuyor ve Dependabot onu yükseltmeye devam etmeli. Ekran bileşenleri için ESLint sınırı `@supabase/*` ve iki istemci modülünü kapsar.

**Ölçüldü (üretim derlemesi):** giriş paketi 584 → 489 kB, sıkıştırılmış 166 → 141 kB (−%15). Panel parçası 237 → 293 kB büyüdü (canlı kanal oraya geçti); dosya depolama (≈ 27 kB) hiç inmiyor.

**Bedeli ve koşulu:** `supabase-js`'in 40 satırlık yapıştırıcısı bizde yeniden yazıldı: isteklere jeton ekleme (`fetchWithAuth`) ve oturum olaylarında canlı kanala jeton verme. Kaynağı 2.118.0'dır ve dosyalarda belirtilmiştir. Alt paketler aynı sürümde tutulmalıdır; Dependabot npm güncellemelerini tek grupta açtığı için birlikte yükselirler. Supabase yeni anahtar biçimine (`sb_publishable_…`, 2.10) geçilirken `fetchWithAuth`'un Edge Function çağrısında anahtarı `Bearer` olarak göndermeme kuralı (`omitApiKeyAsBearer`) yeniden değerlendirilir; bugünkü eski biçim anahtarda davranış aynıdır.

**Reddedilen:**

- _Bütün istemciyi dinamik içe aktarmak._ Oturum ilk ekranda gerekiyor; 46 servis dosyasının `await` ile istemci beklemesi gerekirdi ve kazanç yalnız açılış sırasının değişmesi olurdu.
- _`storage-js`'i Vite takma adıyla boş modüle yönlendirmek._ Daha küçük bir değişiklik ama yalnız 27 kB kazandırır ve derleme ayarında görünmez bir hile bırakır.

---

### Karar: Deneme ile okul sınavı puanlamadan ayrılır; sınav adı kapsamında tekildir

**Durum:** Kabul edildi · uygulandı (ana plan 4.12 PR'ı)
**Tarih:** 2026-11-30
**Onaylayan:** Arda Bülent (_"hepsi uygun"_; Sınavlar sayfasının "Deneme sınavları / Okul sınavları" diye ayrılması)

**Bağlam:** Sınavlar sayfası YKS/LGS denemelerini ve yazılıları tek listede karışık gösteriyordu. Çok kurumlu örnek veri (5.6) kurulurken ayrıca iki sınıfın aynı gün aynı adlı yazılı açamadığı görüldü: `exams_organization_name_date_idx` adı ve tarihi kurum genelinde tekil tutuyordu.

**Karar:**

1. Sayfa iki sekmeye ayrılır. Ders ders netli sınav (`net_penalty` dolu) **deneme**, tek puanlı sınav **okul sınavı**dır. Ayrı bir "tür" sütunu tutulmaz; ayrım puanlamadan türetilir, yani iki bilgi birbirinden kopamaz. Yeni denemenin varsayılan puanlaması kurumun son denemesinden gelir (LGS kurumunda LGS).
2. Sınav adı ve tarihi **kapsamı içinde** tekildir: sınıf sınavı sınıfında, şube geneli şubesinde, kurum geneli kurumunda (`exams_scope_name_date_idx`). Tekilliğin amacı aynı sınavın iki kez açılmasını önlemekti; bu amaç kapsam içinde korunur.

**Reddedilen:** _Ayrı bir `exam_kind` sütunu._ "Okul sınavı ama netli" gibi tutarsız bir satıra izin verirdi; bugün böyle bir ihtiyaç yok. Quiz ile yazılı ayrımı istenirse o gün eklenir.

---

### Karar: Yeni sınav bildirilir; girişte "Gelişmeler" penceresi açılır

**Durum:** Kabul edildi · uygulandı (ana plan 4.11 PR'ı)
**Tarih:** 2026-11-30
**Onaylayan:** Arda Bülent (_"duyuru ve sınav eklendiğinde diğer kullanıcılara bildirim gitsin, bildirim uygulamaya giriş yapıldığında Gelişmeler olarak bir pop-up sayfası olarak gelsin ek olarak sağ üstteki çan simgesinde de çıksın"_; ayrıntılar _"hepsi uygun, 2b olsun"_)

**Bağlam:** Duyuru, ödev, sınav sonucu ve devamsızlık 2026-10-12'den beri çana bildirim düşürüyordu; Sınavlar sekmesinde açılan sınav düşürmüyordu. Genel duyurunun günü sorulmadığı için Gün Planı takviminde görünmüyordu. Bildirim yalnız çandaydı; kullanıcı zile bakmazsa görmüyordu.

**Karar:**

1. **Yeni sınav bildirimi** (`exams_notify_new`, tür `exam`): sınıf sınavı → sınıfın öğrencileri, velileri ve okutan öğretmenleri; şube geneli → şubenin yöneticisi, öğretmenleri ve şubedeki sınıfların aileleri; kurum geneli → bütün etkin üyeler. Açan kişiye gitmez. Yalnız bugün ya da ileri tarihli sınav bildirilir; geçmiş tarihle açılan sınav sonuç girmek içindir ve onun bildirimi sonuçla gelir.
2. **Genel duyuruya isteğe bağlı gün** (karar 2b): gün verilirse takvime düşer. Her duyuruyu yayın gününde takvime koymak (2a) takvimi kalabalıklaştırırdı.
3. **"Gelişmeler" penceresi:** okunmamış bildirim varsa sekmenin oturumunda bir kez açılır; en yeni 10 kayıt türüne göre gruplanır (yaklaşan sınavlar önde). "Gördüm" yalnız gösterilenleri okundu sayar; pencereyi başka yoldan kapatmak hiçbir şeyi okundu saymaz. Bütün roller. "Gösterildi" bilgisi sekme depolamasında; okunamazsa pencere açılmaz (her tazelemede açılmaktansa bir kez kaçırmak).
   > **Sonradan düzeltme (2026-12-07):** "sekmenin oturumunda bir kez" çıkışı kapsamıyordu: aynı sekmede çıkıp yeniden giren kişi, "Gördüm" demediği halde pencereyi bir daha görmüyordu. Kurum sahibi: _"kırmızı yanan bildirimleri her girişte göster"_. Artık oturumdan çıkışta (`SIGNED_OUT`) işaret silinir (`communication/updatesSession.ts`); okunmamış varsa pencere her girişte açılır, sayfa yenilemede açılmaz.

**Reddedilen:** _Pencerenin her girişte, okunmamış olmasa da açılması._ Boş pencere alışkanlıkla kapatılır ve dolu olduğunda da okunmaz.

---

### Karar: Tarayıcının geri tuşu sekmeler arasında gezer; adres değişmez

**Durum:** Kabul edildi · uygulandı (ana plan 4.14 PR'ı)
**Tarih:** 2026-12-01
**Onaylayan:** Arda Bülent (_"Şuan sistem içerisinde bir sekmeye girdiğimde ve geri tuşuna bastığımda komple sistemden çıkıyor bunu düzelt"_)

**Bağlam:** Açık sekme yalnız React durumunda ve sekme belleğinde (C-01, 2026-10-11) tutuluyordu; tarayıcı geçmişine hiçbir şey yazılmıyordu. Geri tuşu bir önceki sekmeye değil, uygulamadan önceki sayfaya (çoğu zaman giriş ekranı ya da giriş bağlantısı) dönüyordu.

**Karar:**

1. Her sekme geçişi tarayıcı geçmişine bir kayıt ekler (`history.pushState`). Sekme kaydın `state` alanında taşınır, **adres değişmez** (`client/src/components/education/sectionHistory.ts`). Geri ve ileri tuşları sekmeler arasında gezer; ilk sekmeden geri basmak tarayıcının olağan davranışıdır (uygulamadan çıkar).
2. Kaydedilmemiş değişiklik varken geri tuşu sayfayı terk etmez: açık sekmenin kaydı yeniden eklenir ve mevcut "Kaydedilmemiş değişiklikler" onayı sorulur. Onaylanırsa hedef sekmeye olağan geçiş yapılır.
3. Geçmişteki sekme o rolün menüsünde yoksa kayıt yok sayılır.

**Gerekçe:** Adres çubuğunun `#` kısmını Supabase'in giriş ve şifre kurtarma bağlantıları okuyor (C-01 bunu bu yüzden kullanmamıştı); sorgu dizesi ise yönlendiriciye ve paylaşılan bağlantılara sekme adı sızdırırdı. Sayfa yenilemede sekmeyi zaten sekme belleği koruyor; geçmiş kaydı yalnız geri/ileri tuşu için gerekli.

**Reddedilen:**

- _Sekmeyi adrese yazmak (`/?bolum=sinavlar` ya da `/sinavlar`)._ Paylaşılabilir bağlantı kazandırırdı ama her sekme için yönlendirici rotası, Vercel yeniden yazma kuralı ve Supabase yönlendirme izinleri demekti; bugün bir ihtiyaç yok.
- _İlk sekmede geri tuşunu yakalayıp uygulamada tutmak._ Kullanıcıyı sayfada hapsetmek tarayıcının beklenen davranışına aykırı.

**Açık kalan:** İçeri girilen görünümler (sınav detayı, yoklama listesi, yazışma, Takip öğrenci profili) kendi "listeye dön" düğmesiyle kapanır; tarayıcının geri tuşu bunların içindeyken bir önceki **sekmeye** gider, listeye değil. Gerekirse ayrı bir iş olarak bu görünümler de geçmişe yazılır.

---

### Karar: Ayrıntılar ortada açılan pencerede; form pencereleri numaralı adımlarla

**Durum:** Kabul edildi · uygulandı (ana plan 4.15, ilk PR)
**Tarih:** 2026-12-01
**Onaylayan:** Arda Bülent (_"tıklandığında pop-up sekmesi gibi direkt ekranın ortasında çıksın"_; örnekler gösterildikten sonra _"Evet, hepsine uygula"_ ve _"Uygun"_)

**Bağlam:** Öğrenci profili ve sınıf detayı 2026-09-28'den beri sağdan açılan panelde duruyordu; sınıfın ders programı düz satırlarla yazılıydı. Kurum sahibi örnek veriyle gezerken kayıt, ödeme ve ders ekleme pencerelerini "çok karışık" buldu: alanlar küçük ve sıkışık, adımlar belli değil, özet ve düğme formun içinde kayboluyordu.

**Karar:**

1. **Ayrıntı penceresi** (`DetailModal`): öğrenci profili ve sınıf detayı ekranın ortasında açılır; Esc, dışarı tıklama ve × ile kapanır. Sınıfın haftalık programı Ders Programı sayfasının tablosuyla (`ScheduleWeekGrid`, salt okunur) çizilir. Hazır `Dialog` bilerek kullanılmadı: içeriği portal ile taşıdığı için profilin "uydurma veri çizmez" testleri boş çıktı görürdü.
2. **Form düzeni** (`FormLayout`): uzun formlar numaralı adımlara (`FormStep`) bölünür; alanlar büyük, etiket üstte, ipucu altta (`FormField`); alt şerit sabit, solda durum özeti, sağda Vazgeç ve ana düğme (`FormFooter`). Uygulananlar: ödeme planı, ders programı satırı, yeni öğrenci, sınav, ödev, duyuru, sınıf, görev, takvim etkinliği, üye.
3. **Bütün pencereler için ortak görünüm** `ui/dialog.tsx`'te: yumuşak köşe, okunaklı başlık, alt şeridin üstünde ayırıcı, pencere içindeki `Input` ve `Label` aynı boyda. Seçici pencere içiyle sınırlı (`[&_[data-slot=input]]`); giriş ekranı ve sayfa içi arama kutuları etkilenmez.
4. Ortak `Input`/`Textarea` korunur (IME bileşim desteği); yalnız görünüm `FORM_INPUT` ile verilir.

**Reddedilen:** _Alt şeridi `DialogFooter`'da bütün pencerelerde sabitlemek._ Beş pencerede alt şeridin altında başka içerik (doğrulama satırı, giriş bilgisi paneli) var; sabit şerit onları örterdi. Sabit şerit yalnız `FormFooter` kullanan pencerelerde.

**Sonradan düzeltme notu:** 2026-09-28 tarihli "sağdan açılan panel" kararı bu kayıtla değişti; eski kayıt yerinde kalır.

**Ek (4.15, ikinci PR, 2026-12-01):**

5. **Dersler sekmesi Ders Programı'na taşındı** (Program › Dersler › Şablonlar › Vekiller › Derslikler); Sınıflar sayfası yalnız sınıfları gösterir. 2026-09-28'de Ayarlar'dan Sınıflar'a alınmıştı; dersin programdaki yeri (`buildSubjectUsage`) zaten programdan hesaplanıyordu.
6. **Sağ üstte profil penceresi** (`ProfileMenu`): ad, rol, kurum/şube, profildeki telefon ve kurtarma e-postası; "Profil ve ayarlar" ve "Çıkış yap". Giriş numarası bilerek yok: kimlikte tutulmuyor.
   > **Sonradan düzeltme (2026-12-04):** `ProfileMenu` kaldırıldı; yerini ortada açılan profil kartı (`profile/ProfileCard`, pilot planı Y2) aldı. Kurum sahibinin seçimi: yalnız kişinin kendi profili, role özel özetle (öğretmen sınıfları ve bugünkü dersleri, öğrenci sınıfı ve velisi, veli çocukları, yönetici kurum kodu). Kenar çubuğundaki kullanıcı kartından da açılır; "Şifre değiştir" Ayarlar → Güvenlik'i açar.
7. **Rapor kartları ölçekli** (`ReportCard`): her kart neyi ölçtüğünü bir cümleyle söyler, solda birimli ölçek ve kılavuz çizgileri var, her çubuğun üstünde değer birimiyle yazar, ölçümsüz hafta "ölçüm yok" der. Deneme ölçeği yuvarlak bir sayıda biter.
8. **Ana düğme rengi tek:** form pencerelerinde ana düğme mavi; kırmızı yalnız geri alınamaz işlemlerde (sil, kaldır, arşivle).

---

### Karar: "Gelişmeler" penceresi kişinin tercihi; tek anahtar

**Durum:** Kabul edildi · uygulandı (ana plan 4.16 PR'ı)
**Tarih:** 2026-12-01
**Onaylayan:** Arda Bülent (_"Bildirim zaten gönderiyoruz açıp kapatma olsun, eğer kapatılırsa sağ üstteki bildirim butonunda kırmızı yuvarlak olsun yeni güncelleme var anlamında ve giriş yapıldığında pop-up çıkmasın"_; seçenekler sorulduğunda _"Tek anahtar"_)

**Bağlam:** Ayarlar → Bildirimler'deki dört satır (devamsızlık, ödev hatırlatma, veli iletişimi, haftalık özet e-postası) göstermelikti; anahtarlar kapalıydı ve hiçbir şeye bağlı değildi. Girişte açılan "Gelişmeler" penceresi (4.11) kapatılamıyordu.

**Karar:**

1. `profiles.show_updates_on_login` (varsayılan açık). Yalnız sahibi değiştirir: `profiles_update_self` satırı sahibine sınırlıyor, yetki yalnız bu sütuna verildi (`updates_window_preference.test.sql`).
2. Kapalıyken bildirimler yine üretilir ve zile düşer; zildeki kırmızı sayı "yeni güncelleme var" işaretidir. Yalnız girişteki pencere açılmaz.
3. Tercih okunamazsa pencere açık sayılır: bir kez fazladan açmak, bildirimi hiç göstermemekten yeğdir.
4. Göstermelik dört satır kaldırıldı. Yerine bildirim üreten olayların (veritabanı tetikleyicilerinden doğrulanmış) bilgi listesi geldi. Haftalık özet e-postası kaldırıldı: haftalık rapor sistem içinde olacak (4.18).

**Reddedilen:** _Türe göre ayrı anahtarlar (sınav, duyuru, ödev …)._ Kurum sahibi tek anahtarı seçti; türe göre süzme istenirse aynı sütunun yanına eklenir.

**İz:** `profiles` iz kuralından ölçülerek muaf (`every_write_leaves_a_trace.test.sql`): tek yazar kişinin kendisi.

---

### Karar: Depo gizliye alındı; CodeQL yüklemesiz koşar

**Durum:** Kabul edildi · uygulandı
**Tarih:** 2026-12-02
**Onaylayan:** Arda Bülent (depoyu kendisi gizliye aldı: _"repoyu gizliye aldım hiçbir şeyin bozulmadığından emin ol CI vs."_)

**Bağlam:** Depo 2026-08-23'ten beri herkese açıktı ("Repo görünürlüğü Public'e alındı" kararı). Bazı korumalar yalnız herkese açık depoda ücretsizdi.

**Gizliye alındıktan sonra ölçülenler (2026-12-02):**

- **Actions:** çalışıyor. Sağlık kontrolü elle tetiklendi, 12 sn'de `success`; Actions sırları okunuyor. Gizli depoda ücretsiz planın aylık sınırı 2.000 dakika. Tahmini kullanım ~600 dk/ay: PR başına ~14 dk (PR + birleşme), gece yedeği ~2 dk/gün, sağlık kontrolü GitHub'ın sıkıştırmasıyla günde ~3 kez × 1 dk.
- **`main` kuralı (`main-koruma`):**
  - `branches/main` → `protected: true`.
  - Klasik koruma uç noktası "Pro'ya geçin" demiyor, "korumasız" diyor.
  - Bu, hesabın gizli depoda da kural uygulayabildiğine işaret ediyor; Free planda gizli depoda ruleset uygulanmazdı.
  - İnsan gözüyle teyit: ruleset sayfasında "uygulanmıyor" şeridi olmamalı.
- **Dependabot:** uyarılar ve güvenlik güncellemeleri çalışıyor (8 uyarının 8'i `fixed`).
- **Gizli anahtar taraması ve push koruması:** kapandı (gizli depoda ücretli). Telafi, şimdilik inceleme: PR'da gözden geçiren kişi bakar (`CONTRIBUTING.md`).
- **Kod taraması yüklemesi:** gizli depoda ücretli (`code-scanning/alerts` → "not enabled"). CodeQL olduğu gibi kalsaydı her PR'da yükleme adımında düşerdi.
- **Canlı:** Supabase göçleri ve Vercel dağıtımı depo görünürlüğünden bağımsız. Sağlık kontrolü üretimi ölçtü.

**Karar:** CodeQL analizi `upload: never` ile sürer. SARIF'te bulgu varsa iş kırmızı biter ve bulgular iş özetine yazılır; `security-events: write` yetkisi kaldırıldı. Kapı, ücretli özellik olmadan korunur.

**Reddedilen:**

- _CodeQL'i kaldırmak._ İki `high` uyarı (2026-09) bu tarama sayesinde bulunmuştu.
- _Ücretli Code Security / Secret Protection almak._ Maliyet kararı kurum sahibinin; şimdilik gerekmiyor.

**Açık kalan:** Gizli anahtar taramasının ücretsiz bir karşılığı (ör. CI'da `gitleaks`) yeni bir bağımlılık demek; kurum sahibinin onayına bağlı.

**Sonradan düzeltme (2026-12-02):** kurum sahibi onayladı (_"git leak ekleyebilirsin"_). `ci.yml`'e **Gizli Anahtar Taraması** işi eklendi: gitleaks v8.30.1 (imaj özetle sabit) yalnız PR'ın ya da push'un commit'lerini tarar, bulgu varsa kırmızı biter, değer maskelenir. Bütün geçmiş (574 commit) tarandı: tek bulgu, `PLATFORM_SETTINGS.md`'deki kasıtlı yanlış şifreli denetim tarifi; `.gitleaksignore`'da parmak iziyle ve gerekçesiyle. Kurum sahibi ayrıca `main-koruma` kuralının gizli depoda da etkin olduğunu panelden teyit etti. İşi zorunlu kontrollere eklemek panel işidir (ruleset).

**Sonradan düzeltme (2026-12-07):** depo kurum sahibi tarafından **yeniden herkese açık** yapıldı (_"bunun yerine repoyu canlıya alayım, zaten henüz kişisel bilgi de yok, ticarileşmedim de?"_). Sebep: Aralık'ın Actions payı (Pro'nun dahil kullanımı, 16,09 $) 7 Aralık'ta bitti; Actions bütçesi 0 $ olduğu için yeni çalışmalar "startup_failure" ile durdu ve PR'lar birleşemedi. Ajan önerisi açmak yerine küçük bir Actions bütçesiydi; kurum sahibi açmayı seçti. Açmadan önce bütün geçmiş tarandı: gizli anahtar kalıbı yok (servis anahtarı, erişim jetonu, özel anahtar, şifreli veritabanı adresi; tek eşleşme yerel Docker test veritabanı), gerçek kişi verisi yok (telefonlar örnek), yedeğin gizli anahtarı hiç girmemiş. Herkese açılanlar: commit e-postaları ve `.ai/` belgeleri (altyapı ayrıntıları, `PLATFORM_SETTINGS.md` §5'teki bilinçli açıklar). Açıldıktan sonra ölçülen: `main-koruma` etkin (`branches/main` → `protected: true`), gizli anahtar taraması ve push koruması kendiliğinden açıldı (açık uyarı yok), güvenlik açığı bildirimi açık. CodeQL hâlâ `upload: never` ile koşar; yüklemeyi geri açmak ayrı bir iştir. **İlk gerçek kurum verisinden önce görünürlük yeniden değerlendirilir.** Aynı gün GitHub Actions'ta genel bir kesinti vardı (githubstatus: "major outage"); gecikmeli denetimlerin bir kısmı ondandı.

---

### Karar: Günün olayları Gün Planı'nda ayrı şeritte, Genel Bakış'ta dikkat satırı olarak

**Durum:** Kabul edildi · uygulandı (ana plan 4.17 PR'ı)
**Tarih:** 2026-12-02
**Onaylayan:** Arda Bülent (_"Gün planı ve dikkat isteyenler kısımlarında o gün bir olay varsa gözüksün … sınava yönetici girmeyeceği için Gün planında olmasına gerek yok … yapılacaklar karışmasın"_; seçenekler sorulduğunda önerilenler)

**Karar:**

1. **Gün Planı "Bugün" şeridi** (`DayPlanTodayStrip`, `buildTodayStrip`): yapılacaklar panosunun üstünde, salt okunur. Görev değildir; panoya karışmaz.
   - Öğretmen: bugünkü sınavlar, teslimi bugün olan ödevler, günü bugün olan duyurular, kişisel etkinlikler.
   - Yönetici: sınav, ödev ve sınav duyurusu yok; toplantı, etkinlik, duyuru ve kişisel etkinlikler.
   - Saatli olaylar önce ve saat sırasıyla gelir.
2. **Genel Bakış "Dikkat isteyenler"** (`examAttention`):
   - Öğretmen: "sınav bugün" ve "geçmiş sınavın sonucu girilmedi".
   - Yönetici: yalnız sonucu girilmemiş sınav.
   - Öğrenci ve veli: "sınav bugün". "Ödevin teslimi bugün ya da yarın" zaten vardı.
3. **"Sonucu girilmemiş"** = son 30 günde yapılmış ve hiç sonucu olmayan sınav (`exam_averages.result_count`, sınavın tamamı). 30 günden eskiler dikkat istemez.
4. **Göç yok.** Mevcut sınav, ödev ve duyuru sorguları kullanıldı. Sınav listesi alınamazsa sınav satırları eklenmez; panel diğer satırlarla çalışır. Ödev listesi Gün Planı'nda yalnız öğretmende yüklenir.

**Reddedilen:** _Olayları yapılacaklar panosuna görev olarak eklemek._ Kurum sahibi "yapılacaklar karışmasın" dedi.

---

### Karar: Haftanın raporu sistem içinde; açılınca hesaplanır, rol başına şablon

**Durum:** Kabul edildi · uygulandı (ana plan 4.18 PR'ı)
**Tarih:** 2026-12-02
**Onaylayan:** Arda Bülent (_"mail atmayalım onun yerine sistem içinde bir yer yapalım haftanın raporu orada olsun"_; yer, hafta, içerik ve yazdırma seçenekleri soruldu, önerilenler seçildi)

**Bağlam:** İlk istek pazartesi günleri rol başına e-postaydı. Kurum sahibi dış bağımlılığı azaltmak için sistem içi sayfayı seçti. Ayarlar'daki "haftalık özet e-postası" satırı 4.16'da kaldırılmıştı.

**Karar:**

1. **Yer:** menüde "Haftalık Rapor" sekmesi (bütün roller) ve Genel Bakış'ta "Geçen haftanın raporu hazır" kartı. Kart pazartesi günleri dolu renkle öne çıkar.
2. **Hafta:** Pazartesi–Pazar. Varsayılan geçen haftadır; «» ile 10 hafta geriye gidilir. En son haftada altta "Bu haftanın planı" bulunur (sınavlar, ödev teslimleri, günlü duyurular). Ölçüler bir önceki haftaya göre yön gösterir.
3. **İçerik:**
   - **Öğrenci / veli:** devam (geldi, geç, gelmedi, izinli) ve oranı; teslimi o haftaya düşen ödevler (teslim, getirilmedi, kontrol bekliyor); o haftanın sınav sonuçları ve aynı türün bir önceki sınavına göre değişim. Velide seçili çocuğun adı başlıkta yazar.
   - **Öğretmen:** sınıflarının devam %, ödev tamamlama %, deneme ortalaması, haftanın sınavları, dikkat listesi. Kapsamı rapor fonksiyonları veritabanında daraltır.
   - **Yönetici:** kurum geneli aynı ölçüler, ayrıca ödemeler (haftada tahsil edilen, şu an vadesi geçen, bu hafta vadesi gelecek), sınıf karşılaştırması ve dikkat listesi.
4. **Hesap:** sayfa açılınca mevcut sorgulardan yapılır; zamanlanmış iş, tablo ve göç yok. Personel serileri (`report_*_weeks`) 12 haftalık istenir, seçilen hafta içinden alınır. Sınıf karşılaştırması ve dikkat listesi haftaya göre değil, "son 4 hafta" olarak gösterilir.
5. **Yazdır / PDF:** tarayıcının yazdırma penceresi. Kenar menü ve üst çubuk baskıda gizlenir; ek kütüphane yok.

**Reddedilen:**

- _Pazartesi e-postası._ Kurum sahibi vazgeçti: dış bağımlılık (e-posta sağlayıcısı, gönderim hataları) ve KVKK yükü.
- _Raporu pazartesi dondurup saklamak._ Kurum sahibi "açınca hesaplansın" dedi; geçmiş haftalar zaten aynı veriden yeniden hesaplanıyor.

**Ek (2026-12-02):** kurum sahibi Haftalık Rapor'daki yön oklarını beğendi ve Raporlar'da da istedi (_"birebir aynılarını raporlar kısmında da kullanalım"_). Ok satırı ortak `TrendBadge` bileşenine (`components/education/TrendBadge.tsx`, hesap `trend.ts`) alındı; Raporlar'daki dört grafik kartı son ölçümü ve önceki ölçüme göre yönü aynı görünümle gösteriyor ("Önceki hafta / deneme / sınav").

**Ek (2026-12-02, pazartesi bildirimi):** kurum sahibi _"her pazartesi haftalık raporunuz hazır şeklinde bildirim gönderilsin ve pop-up'ta da çıksın"_ dedi. Zamanlanmış iş olduğu için önce anlatıldı ve onaylandı (K-20; seçenekler: zamanlanmış iş / yalnız pencere; bütün roller / yalnız personel — ikisinde de önerilen seçildi). `orbit-haftalik-rapor-bildirimi` her pazartesi 06:00 TR'de açık kurumların aktif üyelerine bildirim yazar; aynı hafta ikinci çalışma kimseye yeniden yazmaz; kapatılmış kurum ve askıdaki üye atlanır. Bildirim zile düşer, Gelişmeler penceresinde en üst grup olur, tıklayınca Haftalık Rapor açılır. Rapor hâlâ açılınca hesaplanır; bildirim yalnız haber verir. Göç `20261203000000`.

---

### Karar: Ödev ekleri gizli depoda; okuma ödeve bağlı, dosyalar kurumla birlikte silinir

**Durum:** Kabul edildi · uygulandı (ana plan 4.19 PR'ı; 4.7'nin ilk kullanımı)
**Tarih:** 2026-12-02
**Onaylayan:** Arda Bülent:

- _"Yalnız öğretmen"_ (2026-12-01).
- Boşaltmada dosyalar da silinsin, ekleri ödevi gören herkes görsün (2026-12-02; ikisinde de önerilen seçenek).

**Bağlam:** Ödevlere dosya eklenemiyordu. Proje Supabase'in ücretsiz planında: 1 GB dosya alanı ve 5 GB indirme (Supabase fiyat sayfası, 2026-12-02'de teyit edildi). Öğrenci teslim dosyası alanı hızla doldurur.

**Karar:**

1. **Depo:** `homework-files`, gizli. Dosya başına 10 MB; yalnız PDF, JPG, PNG, DOCX. Sınırı depo da uygular, istemcideki denetim yalnız kullanıcı deneyimidir. Yol `<kurum>/<ödev>/<rastgele>-<ad>`.
2. **Kayıt:** `homework_attachments` tablosu.
   - Okuma, ödevin kendi okuma kuralına bağlı: ödevi gören eki görür.
   - Ekleme ve silme yalnız yönetici ve sınıfın öğretmeni.
   - Ekleyen sunucuda yazılır.
   - Ekleme ve kaldırma iz bırakır (`homework_attachment.created` / `.removed`).
3. **Depo kuralları** (`storage.objects`):
   - Yükleme ve silme, ödevi yönetebilene ve yalnız o ödevin klasörüne.
   - Okuma, kaydı görülebilen dosyaya ya da yöneticinin/öğretmenin kendi ödev klasörüne. İkincisi gerekli: depo silmeden önce dosyayı okuma kuralıyla arıyor; kayıt önce silindiği için ilk sürümde silme sessizce hiçbir şey yapmıyordu (yerelde ölçüldü). İstemci boş silme yanıtını artık hata sayıyor (K-14).
4. **İstemci:** `storage-js` yok (4.4); `lib/fileStorage.ts` standart HTTP uç noktalarıyla yükler, siler, 5 dakikalık süreli bağlantı alır. Yeni bağımlılık yok, S3 uyumlu depoya taşınabilir (AGENTS.md kısıt 6).
5. **Kurum silinince:** kayıtlar veritabanı adımıyla gider. Dosyaları `delete-organization`, veritabanı silmesi başarılı olduktan **sonra** Storage API ile siler. Supabase depo satırlarının SQL ile silinmesine izin vermiyor. Önce silinseydi ve silme reddedilseydi, kayıtları duran ama dosyası olmayan bir kurum kalırdı.
6. **Gözetim:** `saglik-kontrolu.yml` dosya deposu boyutunu (alarm 700 MB) ve sahipsiz dosya sayısını (`homework_orphan_file_count`, uyarı) raporlar. Sahipsiz dosya, kurum boşaltılıp henüz silinmediyse beklenir.

**Reddedilen:**

- _Öğrenci teslim dosyası._ Alanı hızla doldurur; Pro plan kararı gerektirir.
- _Ayrı bir "dosyaları sil" Edge Function'ı._ Silme işi zaten `delete-organization`'da; ikinci bir yol unutulmaya açık olurdu (K-19).
- _`storage-js` paketini eklemek._ Giriş paketine girer (4.4) ve yeni bağımlılık olur.

---

### Karar: Okuyucunun .dat çıktısı da kabul edilir; şablonla tarayıcıda okunur, kurallar ekranda yazar

**Durum:** Kabul edildi · ilk parça uygulandı (ana plan 4.20: şablon; aktarma penceresi sonraki PR)
**Tarih:** 2026-12-02
**Onaylayan:** Arda Bülent. Plan ve bütün seçeneklerde önerilen seçildi:

- örnek dosya yok, esnek şablon ekranı;
- anahtar .dat içindeki satırdan, A/B kitapçık ayrı; satır yoksa elle;
- deneme ve kurum içi sınav;
- net sınav türüne göre, kurum içinde sınavda seçilir;
- öğrencinin soru soru cevapları saklanır;
- çift işaret yanlış, iptal soru herkese doğru.

_"kuralları okuma ekranında bir yere yazalım … çok büyük yazmamıza gerek yok"_

**Bağlam:** Kurum sahibi deneme sonucunu optik okuyucunun .dat dosyasından almak istedi. Kurum sahibinin isteğiyle önce piyasa incelendi (2026-12-02):

- Delta Kurs Otomasyonu, okulyonetimi.net, OptikOS, Bildem Genel Sınav;
- Uşak Üniversitesi optik sistemi;
- FMT Merkezi'nin rehberleri;
- açık kaynak `fabricandofitfaber/optik-sinav`; tarayıcı demosu denendi.

Ortak kalıp:

- kurum başına bir kez sütun şablonu ve canlı önizleme;
- anahtar dosyanın başında, numarası `000000000` olan satırda ya da elle;
- kitapçık başına anahtar;
- numarayla eşleştirme;
- kayıttan önce uyarı listesi.

Çift işaret ve iptal soru kuralları ürünler arasında farklı.

**Karar:**

1. **2026-09-16 kararı bozulmuyor.** Kâğıdı yine kurumun okuyucusu okur. Biz kamerayla okumayız; yalnız okuyucunun ham çıktısını da kabul ederiz.
2. **Ham dosya sunucuya gelmez.** Tarayıcıda okunur (`client/src/education/opticalDat.ts`). Sonuç, Excel aktarmanın eşleştirmesinden ve mevcut kayıt yolundan geçer; ikinci bir eşleştirme yazılmaz (K-06).
3. **Şablon kurum başına saklanır:** `optical_form_templates`, göç `20261204000000`.
   - Yalnız yönetici yazar, kurum üyeleri okur.
   - Silinmez, arşivlenir; her yazma iz bırakır.
   - Tarifin içini istemci denetler (`templateProblem`). Sunucu yalnız nesne olduğunu ve 8 KB sınırını denetler; tarif yetki ya da kişisel veri taşımaz.
4. **Kurallar:**
   - çift işaret yanlış sayılır ve sayısı ayrıca gösterilir;
   - iptal soru herkese doğru sayılır;
   - birden çok anahtar varken kitapçığı okunamayan öğrenci değerlendirilmez, listelenir.

   Metin `OPTICAL_RULES`'ta durur, ekran oradan okur. Test, metinle kodun aynı şeyi söylediğini sınar.

5. **Başlangıç şablonu:** yaygın düzen (ad 1–25, numara 26–34, kitapçık 35, cevaplar 37'den) ve TYT/AYT/LGS dersleri. Yalnız öneridir.

**Reddedilen:**

- _.fmt dosyasını yükleyip şablonu ondan çıkarmak._ .fmt kâğıttaki kutucuk ızgarasını tarif eder, .dat sütunlarını değil; biçimi de belgelenmemiş. Örnek dosya gelince yeniden bakılır.
- _Kamerayla okuma._ 2026-09-16 kararı.
- _Çift işareti boş saymak._ Kurum sahibi yanlışı seçti.

**Ek (2026-12-02, 2. parça — aktarma penceresi):**

- Sınavın sonuç tablosunda "Optik okuyucudan" düğmesi; eski "Dosyadan aktar" düğmesinin adı "Excel'den aktar" oldu.
- Pencerenin akışı: şablon → dosya → ders eşlemesi (adla, olmazsa sırayla) → gerekirse elle anahtar (A/B ayrı) → aynı numaralı satırlarda seçim → özet ve kural notu → tabloya aktar. Kayıt yine "Netleri kaydet" ile mevcut yoldan.
- Aynı numaralı satırda seçim zorunlu: araştırmadaki Delta kalıbı. Excel aktarma ilk satırı sessizce alıyordu; optikte okuyucu bir kâğıdı iki kez okumuş olabilir.
- Atlananlar özeti iki pencerede ortak (`NetImportSkipped`). Satır numaraları .dat dosyasının gerçek satırıdır.
- Henüz yapılmayanlar:
  - kurum içi sınavda "yanlış götürmez" seçeneği: net cezası bugün yalnız 2–10, göç gerekir;
  - soru soru cevap saklama (C parçası).

**Ek (2026-12-02, kurum içi sınavda "yanlış götürmez"):**

- `exams.net_penalty = 0` yanlışın doğruyu götürmediği netli sınavdır; NULL yine tek puanlı sınav. Göç `20261205000000`.
- Bölme yapan üç fonksiyon (`recompute_exam_net`, `exam_averages`, `tracking_student_metrics`) ortak `net_value`'ya geçti; netli sınavı tanıyan diğer fonksiyonlar zaten `is not null` ile yazılmıştı.
- İstemcide `exam.netPenalty ? …` biçimindeki 15'e yakın denetim `isNetExam`e (`education/examScoring.ts`) geçti; 0 artık tek puan sanılmıyor.
- Formda dördüncü seçenek: "Ders ders net — kurum içi (yanlış doğruyu götürmez)". Bu sınav "Okul sınavları" sekmesinde durur; Deneme sekmesi yanlışın götürdüğü YKS ve LGS denemeleri içindir.

**Ek (2026-12-02, C parçası — soru soru cevap kâğıdı):**

- Kurum sahibi seçti: kâğıdı öğretmen, yönetici, öğrenci ve velisi görür; anahtar öğrenci ve veliye sonuçtan sonra açılır (ikisinde de önerilen).
- Tablolar `exam_answer_sheets` ve `exam_answer_keys` (göç `20261206000000`). Her soru bir karakter: A–E, boş " ", çift işaret "?"; anahtarda "?" iptal.
- Kâğıdın okuma kuralı sınav sonucununkiyle birebir aynı. Anahtar, kişinin o sınavda görebildiği bir kâğıt varsa açılır. Kâğıt sonuçla birlikte yazıldığı için ayrı bir "sonuç girildi" bayrağı gerekmedi.
- Yazma yalnız `record_exam_answer_sheets` ile; yetki sonuç girişiyle aynı. Satır başına değil kayıt başına tek iz (`exam.answer_sheets_recorded`, yalnız sayılar).
- Optik aktarmada kâğıtlar "Netleri kaydet"te netlerden sonra kaydedilir. Kâğıt kaydı başarısız olursa netler yerinde kalır ve kullanıcıya ayrıca söylenir.
- Görünüm: personel net tablosunda öğrenci adının altındaki "Cevap kâğıdı"ndan, öğrenci ve veli kendi sınav kartından açar. Yanlış ve boş sorunun altında doğru cevap yazar.
- Bilinen sınır: tablo optik aktarmadan sonra elle değiştirilirse kâğıt eski okumayı gösterir. Kâğıt okuyucunun kaydıdır, düzeltilmiş not değildir.

**Ek (2026-12-13, T5 — optik test seti):** okuyucu biçimleri uydurma dosyalarla sınandı (`opticalTestSet.test.ts`). Üç açık bulundu ve kapatıldı; üçü de dosyanın bütününe bakarak karar verir ve kullanıcıya okuma notu olarak söylenir:

- **Rakamla yazılan şık:** cevap sütunlarında hiç A–E harfi yoksa ve 1–5 rakamı varsa 1=A … 5=E okunur. Önceden rakamlar geçersiz işaret sayılıyordu: anahtar baştan sona "iptal" oluyor ve **herkes tam puan alıyordu**. Ayrıca anahtarında hiç şık okunamayan ders artık uyarılır; bu çoğu zaman kaymış bir şablondur.
- **Baytla hizalanmış UTF-8:** okuyucu alanı baytla dolduruyorsa Türkçe harf iki bayt tutar ve karakterle saymak sonraki alanları kaydırır. Türkçe harfli satırların uzunluğu baytla tutup karakterle tutmuyorsa sütunlar baytla okunur. Eşitlikte bugünkü gibi karakterle okunur. Windows-1254 dosyada bayt ile karakter zaten aynıdır.
- **Sondaki boşlukları silinmiş satır:** eksik sorular yine boş sayılır, ama her öğrenci için ayrı uyarı yerine tek uyarı çıkar. Numara alanına bile yetişmeyen satır kendi satırında uyarılır.

Küçük düzeltmeler: yalnız CR ile biten satırlar da ayrılır; "ilk N satır anahtar" sayılırken baştaki boş satırlar sayılmaz. 500 öğrenci × 120 soruluk dosya okunup eşleştirilir ve her hücre ayrıca hesaplanan değerle karşılaştırılır; süre ~130 ms.

---

### Karar: Yanlış soru defteri öğrencinindir; optik yalnız "deftere ekle" önerir

**Durum:** Kabul edildi · A parçası uygulandı (ana plan 4.21; B fotoğraf, C süzme ve PDF sonra)
**Tarih:** 2026-12-03
**Onaylayan:** Arda Bülent. Bütün seçeneklerde önerilen seçildi:

- fotoğraf sıkıştırılmış ve sınırlı;
- defteri öğrenci, velisi ve öğretmenleri görür;
- konu serbest metin, öneriyle;
- optik "Deftere ekle" önerisi olarak gelir.

Kurum sahibinin sorusu: _"optik sadece soruların cevaplarını göstermiyor mu soruları nasıl optikten ekleyeceğiz?"_ Sorunun kendisi kitapçıktadır; optik yalnız hangi soruların deftere konması gerektiğini söyleyebilir.

**Karar:**

1. **Tablo:** `mistake_entries` (göç `20261207000000`).
   - Yalnız öğrencinin kendisi ekler ve değiştirir.
   - Velisi, öğrenciyi okutan öğretmenler ve yönetici okur; okuma kuralı sınav sonucuyla aynı halka.
   - Silme yok, arşivlenir.
   - Kurum uyumu bileşik yabancı anahtarla: öğrenci ve ders aynı kurumun.
   - Aynı deneme sorusu defterde bir kez.
2. **İz:** ekleme, güncelleme ve arşivleme iz bırakır. Notun ve konunun **değeri** iz kaydına yazılmaz (`~`), yalnız değiştiği.
3. **Optik önerisi:** öğrencinin cevap kâğıtlarındaki yanlış, boş ve çift işaretli sorular "Denemelerdeki yanlışların" listesinde.
   - "Deftere ekle" deneme, bölüm, soru no, işaret ve doğru cevabı hazır getirir; öğrenci konuyu ve notunu yazar.
   - Defterdeki soru öneriden düşer. Süzme ekranda güncel kayıtlarla yapılır: sorguda yapıldığında, aynı anda tazelenen eski listeyle süzülüp eklenen soru öneride kalıyordu (tarayıcı denemesinde bulundu).
4. **Konu:** serbest metin. Öğrencinin daha önce yazdıkları öneri olarak çıkar ve süzgeçte kullanılır.
5. **Yer:**
   - Öğrenci ve veli menüsünde "Yanlış Defteri"; veli seçili çocuğunu okur.
   - Öğretmen ve yönetici öğrenci detayındaki "Yanlış defterini göster"den okur.
6. **Kaynak satırının dili:** "D işaretlenmiş, doğrusu E". Öğrenci, veli ve öğretmen aynı satırı okuduğu için ikinci kişiyle ("işaretledin") yazılmaz.

**Reddedilen:**

- _Optik yanlışlarının deftere kendiliğinden düşmesi._ Bir TYT'de 30–40 kayıt eder; defter dolup taşar.
- _Kurum konu listesi._ Ayrı bir yönetim işi; serbest metin ve öneri yeterli.

**Ek (2026-12-03, B parçası — fotoğraf):**

- 4.19'daki "yüklemeyi yalnız öğretmen yapar" kararının bilinçli istisnası; kurum sahibi "sıkıştırılmış ve sınırlı" seçti.
- Depo `mistake-photos` (gizli, yalnız JPG, 512 KB üstü reddedilir; göç `20261208000000`). Yol `<kurum>/<öğrenci>/<rastgele>.jpg`.
- Fotoğraf tarayıcıda küçültülür (`education/mistakePhoto.ts`): uzun kenar 1600 piksel, ~300 KB JPG; olmazsa kalite, sonra boyut düşer. Denemede 9,4 MB'lık, bilerek zor sıkışan bir görüntü 298 KB'a indi (~2,5 s).
- Kayıt başına bir fotoğraf; öğrenci başına en çok 200 (veritabanı zorlar, `54000`).
- Yalnız öğrenci kendi klasörüne yükler ve siler. Fotoğrafı, kaydını görebilen herkes görür; okuma kuralı kayıt üzerinden.
- İz kaydına fotoğrafın değiştiği yazılır, yolu yazılmaz.
- Kayıt önce, fotoğraf sonra kaydedilir: fotoğraf başarısız olursa kayıt kalır ve ayrıca söylenir. Kaldırmada önce kayıttan çözülür, sonra dosya silinir (4.19'daki sıra).
- `delete-organization` artık kurum klasörünü iki depoda da siler. `saglik-kontrolu` sahipsiz dosyayı iki depo için toplar (`homework_orphan_file_count` + `mistake_photo_orphan_count`).

**Ek (2026-12-03, C parçası — PDF):**

- "PDF indir" o an süzülmüş kayıtları basar (ör. yalnız "Tekrar edilecek", yalnız Matematik). Başlıkta öğrenci adı, tarih, süzgeç ve soru sayısı yer alır.
- Düzen: ders, sonra konu (Türkçe alfabetik; dersiz ve konusuz en sonda). Her kayıtta tarih, kaynak, durum, fotoğraf ve not.
- Tarayıcının yazdırma penceresiyle basılır; yeni bağımlılık yok. Yazdırılacak her şey `PrintPortal`dan geçer (Haftalık Rapor'un boş PDF hatası, 2026-12-02).
- Fotoğraflar süreli bağlantıyla yüklenir; yazdırma penceresi hepsi yüklendikten sonra açılır (takılan fotoğraf için 8 saniye üst sınır). Yoksa PDF'te boş kutu çıkardı.
- Öğrenci, veli, öğretmen ve yönetici aynı düğmeyi görür; her biri görebildiği defteri basar.

---

### Karar: Pilot planı: sekiz haftada ilk kurum; Supabase'de kalınır, çökmeme tasarımla sağlanır

**Durum:** Kabul edildi · uygulanıyor (ROADMAP §4.27 — "Sıra kararı (2026-12-03) — pilot planı")
**Tarih:** 2026-12-03
**Onaylayan:** Arda Bülent — _"roadmap güzel … başlayabiliriz, olabildiğince kontrollü ilerleyelim"_

**Bağlam:** 4.14 – 4.21 dizisi ve toplu kontrol bitti. Kurum sahibi 22 maddelik bir istek getirdi ve önce ürün, sonra altyapı, sonra test, en son siteler sırasını istedi. Plan önce paylaşılabilir bir sayfada sunuldu, ikinci turda beş istekle genişletildi.

**Karar:**

- **Hedef ve bütçe:** ilk gerçek kurumla 8 haftada canlı. Her şey önce ücretsiz katmanda; ücretli kalem yalnız ölçülmüş bir tetikleyicide ve yerine konabilir biçimde (kurum sahibi: _"önce çalıştığından ve satabildiğimden emin olmam lazım … gerekirse DB'i taşırız"_).
- **Sunucu:** ilk aşamada Supabase Cloud'da kalınır. _"Sistem hiç çökmesin, ufak gecikmeler olabilir"_ ilkesi daha büyük bir sunucuyla değil, tasarımla sağlanır (R1, R1b): sayfa veritabanından bağımsız açılır; son veri tarayıcıda tutulur ve önce o gösterilir; ağır sayılar özet tablolarda önceden hesaplanır; aynı anda gelen istekler birleştirilir, tekrar denemeler rastgele aralıkla yayılır; canlı bildirim sınırı dolarsa uygulama periyodik kontrole düşer; yazmalar tekrar edilebilir; sorgu süre ve hız sınırı; kesintide açık uyarı.
- **Dağıtım Docker değildir.** Arayüz Vercel'de statik, arka uç Supabase'de; Docker yalnız yerel geliştirme ve CI'da.
- **Araya ayrı bir API sunucusu konmaz.** Güvenlik sınırı RLS'tir ve pgTAP ile sınanır; yetkiyi ikinci bir katmanda yeniden yazmak iki kuralın birbirinden kaymasını getirir. Çok adımlı işler Edge Function'da toplanır (Zoom yönlendirmesi, herkese açık formlar, ders programı oluşturucu). Tam bir API katmanı taşınma (6.5) gününde yeniden değerlendirilir.
  **Sonradan düzeltme (2026-12-06):** ders programı oluşturucu Edge Function'a gitmedi; hesap tarayıcıda, yazma tek bir veritabanı fonksiyonunda (DECISION_LOG — "U3 ders programı oluşturucu"). Hesap yalnız yöneticinin zaten okuyabildiği veriyle çalışır; güvenlik sınırı yine sunucudaki yazma adımıdır.
- **300–500 eş zamanlı kullanıcıda ilk darboğaz canlı bildirim bağlantısıdır** (ücretsiz 200, Pro 500), veritabanı değil. Karar yük testinde (T2) ölçümle verilir.
- **Zoom:** bağlantı sayfaya hiç gelmez; "Derse katıl" sunucuda yetki ve ders saatini denetleyip yönlendirir. Gömme (Meeting SDK) reddedildi. Derse giren öğrencinin Zoom içinde toplantı numarasını görebileceği kurum sahibine söylendi; bekleme odası ve şifre önerildi.
- **Video:** Drive / YouTube (liste dışı) bağlantısı, uygulama içinde oynatma; ücretli video servisi sonra.
- **SSS ve kuruma sor (eski 4.13) ve ödeme bildirimi (eski 4.1) öne alındı.** Ödeme bildirimi şimdilik yalnız uygulama içi; e-posta ve SMS 4.2 ile.
- **QR yoklama:** elle yoklamanın yanında; QR 10 saniyede yenilenen imzalı, kısa ömürlü bir anahtar taşır; ders saati, sınıf kaydı ve tek okutma sunucuda denetlenir; öğretmen okutanları canlı görür ve son sözü söyler. **Konum (GPS) bilinçli olarak kullanılmaz:** KVKK açısından ek kişisel veri ve iç mekânda yanılgı.
- **Özel marka:** kuruma ayrı kopya (ayrı repo ve sunucu). Bakım bedeli kabul edildi; kopya üretici ve güncelleme hattı pilot sonrası. O güne kadar kural: kurum adı kodda hiçbir yerde sabit yazılmaz.
- **Formlar:** hazır şablon + düzenlenebilir alanlar; girişsiz doldurma, Turnstile, KVKK onayı, başvuru koduyla sonradan görme.
- **Ders programı uygunluğu** öğretmenin kendisi tarafından girilir, yönetici düzeltir.

**Gerekçe:** pilot tarihi, şart olan işlerin (her satırda işaretli) zamanında bitmesine bağlıdır; geri kalanı pilotun geri bildirimiyle sıralanmalıdır. Ücretsiz katmanın sınırları (7 gün hareketsizlikte duraklatma, 200 canlı bağlantı, 500 MB, noktasal geri dönüş yok) her biri bir plan maddesiyle karşılandı.

**Alternatifler:** kendi sunucuya (Docker / Hetzner) hemen geçmek — işletme yükü pilottan önce gereksiz, taşınabilirlik kuralı kapıyı açık tutuyor. Hemen Pro — ihtiyaç ölçülmeden ödeme. Ayrı API katmanı — yukarıda. Zoom'u uygulamaya gömmek — SDK yükü ve bağlantıyı yine tam gizlememesi.

---

### Karar: Öğrenci velisinin adını görür; `guardians` açılmaz, yalnız ad döndüren fonksiyon

**Durum:** Kabul edildi · uygulandı (pilot planı Y2 eki)
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent — _"evet görünsün"_

**Bağlam:** Y2 profil kartında öğrenciye sınıfı ve bugünkü dersleri gösteriliyordu; velisinin adı gösterilmiyordu, çünkü öğrenci `guardians` tablosunu okuyamıyor (`guardians_select` yalnız yönetici, velinin kendisi ve öğrenciyi okutan öğretmene açık). Öğrenci bağ satırını (`student_guardians`) görüyor, adı görmüyordu.

**Karar:** `public.my_guardian_names()` — `security definer`, `search_path = ''`, `authenticated`'a açık, anon'a kapalı. Kapsamı içeride çözer: çağıranın **kendi** öğrenci kaydına (`students.auth_user_id = auth.uid()`) arşivsiz bağla bağlı, arşivsiz veliler. Yalnız `guardian_id` ve `full_name` döner. Şifre değiştirme kilidinde boş döner. 6 pgTAP iddiası (`my_guardian_names.test.sql`), çoğu olumsuz: başka öğrencinin velisi, arşivlenmiş bağ, öğrenci kaydı olmayan çağıran, kilit, anon.

**Gerekçe:** `guardians_select`'i öğrenciye genişletmek satırı açar; satırda `phone` ve telefonu içeren `search_key` var ve RLS sütun gizleyemez. #228'de öğretmen adı için aynı sebeple `class_staff_names` yazılmıştı; bu onun aynası.

**Alternatifler:** Politikayı genişletip istemcide yalnız `full_name` seçmek — telefon yine API'den okunabilir olurdu, güvenlik sınırı istemciye kayardı. Ayrı bir görünüm (view) — `security_invoker` olmayan görünüm aynı definer davranışını daha az görünür biçimde yapar; fonksiyon, `function_grants` ve advisor kaydıyla zaten izlenen bir aile.

---

### Karar: Birleştirme yöntemi: squash şartı kalkar

**Durum:** Kabul edildi · uygulandı (Y5 PR'ı)
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent — _"uygundur"_

**Bağlam:** `CONTRIBUTING.md` kural 2 birleştirmenin squash ile yapılacağını söylüyordu. Y4'te ölçüldü: GitHub'da üç yöntem de açık ve `main`'in son 60 birleştirmesinin 60'ı da "Merge pull request" commit'i; squash hiç kullanılmamış.

**Karar:** Ayara dokunulmaz; kural gerçeğe uydurulur. Normal birleştirme yöntemdir, squash serbesttir. Dal commit'leri `main` geçmişine girdiği için her commit başlığı Conventional Commits formatında yazılır.

**Gerekçe:** Squash'ın getirisi dağınık ara commit'leri gizlemektir; ajan PR'ları zaten bir iki düzgün commit'le açılıyor. Yöntem CI'ı, göçlerin canlıya uygulanmasını ve güvenliği etkilemiyor. Bedeli: geçmiş biraz kalabalık, bir PR'ı geri almak `git revert -m 1` ister.

**Alternatifler:** GitHub'da yalnız squash'ı açık bırakmak (panel işi, tek tık) — geçmiş temizlenir ama bugünkü alışkanlık değişir ve bir kazanç ölçülmedi. Geçmiş kalabalıklaşırsa her zaman geçilebilir.

---

### Karar: Giriş ekranı hatayı sebebine göre söyler; kayıtlı olmayan numara ayrı mesaj almaz

**Durum:** Kabul edildi · uygulandı (pilot planı Y5)
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent — tasarım üç turda tarayıcıda sunuldu; _"uygun, başlayabilirsin"_

**Bağlam:** Başarısız her giriş tek cümleydi — "E-posta veya şifre doğrulanamadı." — ve köşede kaybolan bir bildirimdi. Numarayla giren "e-posta" okuyordu; deneme sınırı, internet kopukluğu ve sunucu kesintisi de yanlış şifre gibi görünüyordu. Telefonda açıklamalar 10–11 px'ti.

**Karar:** `client/src/auth/loginErrors.ts` sebebi ayırır: yanlış bilgi · deneme sınırı (429) · bağlantı (çevrim dışı, yeniden denenebilir fetch hatası) · sunucu kesintisi (5xx). Mesaj formun içinde, `role="alert"` kutusunda, kullanıcı yeniden deneyene kadar durur. Gönderimden önce yalnız biçim denetlenir (boş alan, 8 hane). Şifre alanında büyük harf kilidi uyarısı; "Şifremi unuttum" şifre etiketinin yanında. Açıklama ve uyarılar telefonda 12–13 px. Alan yazısı zaten 16 px'ti ve öyle kalır: `index.css`'teki katmansız `button, input { font: inherit; }` Tailwind boy sınıflarını ezer (Y5'te ölçüldü) — iPhone yakınlaşması bu yüzden hiç olmuyordu; o kurala dokunulmadı. Düzen ve renkler aynı kaldı (kurum sahibinin seçimi); sağ panelin anlamsız yazıları ("Kurum genel görünümü", "Örnek görünüm", "…giriş yaptıktan sonra görünür") yerine altı gerçek özellik ve ilk giriş notu geldi. Olması gereken şeyi marifet gibi sunan cümleler kalktı ("herkes yalnız kendi bilgisini görür", "rolünüz güvenli üyelik kaydınızdan belirlenir") — kurum sahibi: _"zaten olması gereken özellikleri marifet gibi yazmayalım"_. Telefonda ikinci turda üç seçenek sunuldu; seçilen **koyu üst bant**: logo ve ana başlık lacivert bantta, form altta beyaz yaprakta, altında ilk giriş notu. Büyük harfe çevrilen "Education" yazılarına `lang="en"` (Türkçe büyütme "EDUCATİON" yapıyordu). Ortak `AuthShell` aynı hata kutusunu ve boyları "Şifremi unuttum" sayfasına da taşır.

**Gerekçe:** "Bu numara kayıtlı değil" ile "şifre yanlış" bilerek **aynı** mesajdır: ayırmak hangi numaraların var olduğunu dışarıya söylerdi (`loginIdentifier.ts` aynı gerekçeyle çözümlenemeyen girdiyi de sunucuya gönderir). 8 hane kuralı zaten herkese açık olduğu için istemcide söylenebilir. Bilinmeyen hata "yanlış bilgi" sayılır — en sık sebep odur ve bir şey sızdırmaz. Tanıtım paneli sayı taşımaz (#144, K-03).

**Alternatifler:** Tek kart / yol gösteren (rol seçtiren) düzen — taslakları sunuldu; kurum sahibi bugünkü düzeni korumayı seçti. Rol rol fayda metni — sunuldu; tek özellik listesi seçildi.

---

### Karar: Altyapı analizi (A1): API katmanı kararı ölçümle doğrulandı; izleme GitHub zamanlayıcısına emanet edilmez

**Durum:** Kabul edildi · belge `.ai/ALTYAPI.md`
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent — A1 pilot planında onaylıydı; Cloudflare geçişi ve CodeQL düzenlemesi 2026-12-04'te onaylandı

**Bağlam:** Pilot planı A1, R1'den önce sistemin parçalarını, tek hata noktalarını, API katmanı kararını ve taşınabilirliği ölçmeyi istiyordu. Ölçüm koddan, GitHub koşu geçmişinden ve canlıdan salt okunur yapıldı.

**Karar:**

- **Ayrı API sunucusu yine yok.** Yüzey 2026-09'dan bu yana büyüdü (46 → 168 tablo çağrısı, 9 → 63 RPC, 5 → 11 Edge Function) ama büyüme ağır işi zaten SQL fonksiyonlarına ve Edge'e itiyor; güvenlik sınırı RLS'te tek yerde kalıyor. Yeniden açılma şartları `ALTYAPI.md` §3'te.
- **İzleme GitHub'ın zamanlanmış işlerine emanet edilmez.** "Yarım saatte bir" yazan sağlık kontrolü günde 2–4 kez koşuyordu ve 2–4 Aralık'ta bir sayı biçimi yüzünden sessizce kırmızıydı (#549). A3'te dışarıdan bakan bekçi şart; gece yedeğine "dün yedek yok" alarmı.
- **Dosyalar yedeğe girer** (T4 alt işi). Gece yedeği `storage` almıyordu; görev "kullanılmaya başlanırsa güncellenir" diyordu ve 4.19/4.21 güncellemedi (K-11). Depolar bugün boş.
- **Statik barındırma Cloudflare Pages'e taşınır** (kurum sahibi, 2026-12-04): Vercel Hobby ticari kullanım için değil; Pro yerine ücretsiz ve ticari kullanıma açık Cloudflare Pages seçildi. C1 ile birlikte, ilk ücretli kurumdan önce (ROADMAP C1b). **Sonradan düzeltme (2026-12-05):** Pages değil Workers; alan adı beklenmez, önce `…workers.dev` — karar "C1b: Cloudflare Workers". Uygulama statik olduğu için taşınabilirlik kuralına (kısıt 6) uygun. Depo gizliye alındığından beri GitHub Actions kotası: Pro'nun 3.000 dakikasına karşı ayda ~6.000 dakika gidişatı (Aralık'ın ilk 4 günü 755 dk, panelden); yarısı CodeQL ve gizli depoda sonuç yüklemiyor → CodeQL'in birleştirme sonrası tekrarı ve belge PR'ları kalktı, haftalık tam tarama eklendi (#551); Actions için 5 $ durduran bütçe önerildi.

**Gerekçe:** Tek hata noktalarının hiçbiri "araya sunucu olmamasından" doğmuyor; hepsi önbellek, özet tablo, yedek ve izleme işi — zaten R1/R1b/A3/T4'te. API katmanı eklemek yetkiyi iki yerde yazmak ya da RLS'i atlamak demekti.

**Alternatifler:** İnce bir API katmanı (yalnız okuma önbelleği için) — R1'in tarayıcı önbelleği ve özet tablolarıyla aynı kazancı sunucusuz veriyor; pilot sonrası ölçümle tekrar bakılır. İzlemeyi GitHub'da sıklaştırmak — zamanlayıcı zaten sözünü tutmuyor ve gizli depoda dakika harcıyor.

---

### Karar: Hetzner + Coolify: canlı şimdi taşınmaz, verisiz prova ortamı kurulur; geçiş şartları ölçümle yazılır

> **Sonradan düzeltme (2026-12-13):** prova ortamı Hetzner'de değil, kurum sahibinin aldığı **netcup** ortak sunucusunda (M1) kurulur. Kararın kendisi (canlı taşınmaz, prova verisizdir, geçiş şartları ölçümle yazılır) değişmedi. Bkz. "Ortak sunucu netcup'ta; Coolify paneli alan adıyla ve iki adımlı girişle açık".

**Durum:** Kabul edildi · ROADMAP H1 · ayrıntı `.ai/ALTYAPI.md` §5.1
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent

**Bağlam:** Ücretsiz plandaki sınırlar (özellikle 200 canlı bağlantı) konuşulurken kurum sahibi Hetzner'e Coolify ile şimdiden geçmeyi önerdi.

**Karar:** Canlı Supabase Cloud'da kalır (pilot planı kararı değişmez). Hetzner'de canlı veri taşımayan bir prova ortamı kurulur; yedekten geri dönüş (T4), yük testi karşılaştırması (T2) ve 6.5 taşınmasının provası orada yapılır. Geçiş şartları prova sonunda rakamla yazılır. Canlı bağlantı sınırı ayrıca R1'de tasarımla karşılanır: işlemsiz sekmede hat kapanır, sekmeler tek hattı paylaşır, hat yoksa periyodik kontrole düşülür. Sınır yine dolarsa Pro'da ek bağlantı satın alınır.

**Gerekçe:** Bu ölçekte Hetzner para kazandırmıyor (≈ Supabase Pro). Buna karşılık yedek, güncelleme, fonksiyon dağıtımı, göç uygulama ve tek sunucunun işletimi iki kişilik ekibe geçer. Pilottan sekiz hafta önce 2–3 haftalık bir taşıma riskini ilk kurumun önüne koyar. Prova ise bu riskleri canlıya dokunmadan ölçer.

**Alternatifler:** Şimdi taşımak — yukarıdaki işletim yükü ve takvim riski. Hiç denememek — 6.5 geldiğinde ilk kez denemek; kırılacaklar listesi o güne kadar yalnız kâğıt üstünde kalır.

---

### Karar: A2: deneme veritabanı kurulmaz; herkese açık demo sitesi ayrı Vercel projesidir, `demo` dalından elle güncellenir

> **Sonradan düzeltme (2026-12-04, aynı gün):** 1. ve 3. maddeler geri alındı. Yayına alınan veritabanısız demoda Genel Bakış boştu, sekmelerin çoğu "Sistem şu an yanıt vermiyor" diyordu: tarayıcı içi sahte veri yalnız birkaç ekranı kapsıyor. Kurum sahibinin "yereldeki gibi" dediği ekran da sahte veri değildi; yerel uygulaması `.env.local` ile canlıya bağlı. Yeni karar aşağıda: "A2 düzeltmesi: demo sitesi … ayrı demo veritabanına bağlanır". 2., 4. ve 5. maddeler (ayrı Vercel projesi, elle güncelleme, kart girişi) geçerli.

**Durum:** Kabul edildi · ROADMAP A2
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent

**Bağlam:** A2 "ikinci ücretsiz Supabase projesi + Vercel ön izlemesi" olarak yazılmıştı: geliştiricilerin değişikliği canlıdan önce gerçek bir veritabanında denemesi. Planlama sırasında kurum sahibinin asıl ihtiyacının başka olduğu ortaya çıktı: müşteri adaylarının dört rolle girip özellikleri görebileceği, herkese açık, veritabanına bağlı olmayan bir **demo sitesi**; ileride kurulacak tanıtım sitesindeki "Demoyu dene" düğmesi buraya bağlanacak.

**Karar:**

1. **Deneme veritabanı kurulmaz.** Canlıdan önce deneme, yerel Supabase kopyasında (Docker, 4 kurumlu örnek veri) yapılmaya devam eder. PR önizlemeleri eskisi gibi demo kipinde kalır.
2. **Demo sitesi ayrı bir Vercel projesidir (`orbit-demo`)**, aynı depodan yalnız `demo` dalını yayınlar. Vercel'e göre "production" olduğu için önizleme korumasına girmez, herkese açıktır. Onu demo yapan, yalnız o projede tanımlı `ORBIT_DEMO_SITE=1` değişkenidir (`vite.config.ts` → `resolveDemoBuild`).
3. **Demo sitesinde veritabanı ayarı olamaz.** `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` tanımlıysa derleme durur (fail-closed). Ziyaretçinin yaptığı her şey kendi tarayıcısında kalır (`lib/demoStorage.ts`); bir ziyaretçinin mesajı başkasına gitmez.
4. **Demo elle güncellenir.** `main`'e yapılan birleştirmeler demoya dokunmaz. Kurum sahibi istediğinde `demo` dalı o günkü `main`'e getirilir ve demo yeniden yayınlanır.
5. **Demo girişi şifresizdir:** dört rol kartı, tek tık (`DemoLoginScreen.tsx`). `demo123` şifresi koddan kaldırıldı. Canlı giriş ekranı demo dalı taşımaz; demo giriş ekranı canlı pakete girmez (`check-demo-leak.mjs` işareti).

**Gerekçe:** Para maliyeti sıfır (Hobby planında ek proje ücretsiz), ikinci bir Supabase projesinin bakımı (uykuya geçme, göç senkronu, gizli anahtarlar) yok. Demo veritabanına bağlı olmadığı için herkese açık olması canlıya hiçbir yol açmaz. Elle güncelleme, demonun her birleştirmede değişip sunum ortasında kırılmasını önler.

**Alternatifler:** (a) İkinci Supabase projesi + önizlemeleri ona bağlamak — geliştirici ihtiyacını karşılar, demo ihtiyacını karşılamaz; yerel kopya bugün bu işi görüyor. (b) Demoyu aynı Vercel projesinde bir dal önizlemesi olarak yayınlamak — önizleme koruması herkese açılmasını engeller; korumayı kaldırmak bütün PR önizlemelerini açardı.

**Yeniden açılma koşulu:** ortak geliştiricinin yerel kurulumu yetmezse ya da ilk ücretli kurumdan önce canlıya en yakın bir deneme ortamı gerekirse deneme veritabanı yeniden değerlendirilir.

---

### Karar: A2 düzeltmesi: demo sitesi sahte veri değil gerçek uygulamadır; ayrı demo veritabanına bağlanır, her gece sıfırlanır

**Durum:** Kabul edildi · ROADMAP A2 · önceki A2 kararının 1. ve 3. maddelerinin yerine
**Tarih:** 2026-12-04
**Onaylayan:** Arda Bülent

**Bağlam:** Veritabanısız demo yayına alındıktan sonra kurum sahibi Genel Bakış'ın boş olduğunu ve İletişim'in açılmadığını gördü. Ölçüldü: yönetici rolünde 14 sekmenin 12'si, öğrenci rolünde 9 sekmenin 7'si hata veriyordu. Sebep: tarayıcı içi sahte veri (`educationData.ts`) uygulamanın yalnız bir kısmını taklit ediyor, geri kalan ekranlar demo kipinde de gerçek veritabanına soruyor. İstek "yereldeki gibi" idi; yerel uygulama canlı veritabanına bağlı olduğu için dolu görünüyor.

**Karar:**

1. **Demo sitesi gerçek uygulamadır.** Ayrı, ücretsiz bir Supabase projesine (`rkvlfqqhmgoygslvtchn`) bağlanır. Bu projede yereldeki dört kurumlu **sahte** örnek veri (`yerel-tohum-coklu.mjs`) durur; gerçek kişi yoktur. Her yeni özellik demoda kendiliğinden çalışır, ayrıca sahte veri yazılmaz.
2. **Kilit tersine döndü, yine fail-closed.** `ORBIT_DEMO_SITE=1` derlemesi bir veritabanı adresi ister. Adres demo projesi değilse ya da canlı projeyse derleme durur (`resolveBuildFlavor`). Tohum betiği de canlı adresi her durumda reddeder; demo projesine yalnız `ORBIT_DEMO_TOHUM=1` ile yazar (`scripts/yerel/hedef.mjs`).
3. **Kart girişi demo hesaplarıyla yapılır.** Dört kart, demo veritabanındaki dört sahte hesaba (ilk kurum: yönetici, öğretmen, kardeşli öğrenci, iki çocuklu veli) açık yazılmış ortak bir şifreyle girer (`demoSiteAccounts.ts`). Şifre ve hesaplar canlı pakete girmez (`check-demo-leak.mjs` işaretleri).
4. **Her gece sıfırlanır.** `.github/workflows/demo-sifirla.yml`, 03.30'da çalışır:
   - tabloları boşaltır ve hesapları siler;
   - örnek veriyi yeniden kurar;
   - dört kart hesabıyla girişi sınar, olmazsa kırmızı yanar.

   İki kilidi var. İş akışı bağlantı adresinde demo projesini arar, canlıyı görürse durur. SQL betiği de veritabanında `orbit_demo_isareti` rolünü arar; bu rol canlıda yoktur.

5. **Numaralar sabit.** Giriş numaraları sırayla verilir. Toplu hesap açan fonksiyon velileri sırasız okuduğu için numaralar her kurulumda kayıyordu. Fonksiyona sabit sıra eklendi: seçilen öğrenci sırası, sonra veli adı. Canlıda da geçerli ve zararsız.
6. **Ortak hesabı kilitlemeye karşı:** demo sitesinde şifre ve kurtarma e-postası değiştirme kapalı, operatör hesabının şifresi her kurulumda rastgele. Sunucu tarafı engel değildir. API'yi doğrudan çağıran biri kart şifresini değiştirebilir ya da yönetici kartıyla veri silebilir; o durumda demo en geç ertesi gece düzelir, Actions'tan elle de çalıştırılabilir.

**Gerekçe:** Tarayıcı içi sahte veriyi bütün ekranlara yaymak 15+ ekranda ayrı iş demekti. Ayrıca her yeni özellikte demo için ayrıca veri yazmak gerekirdi; demo zamanla gerçek uygulamadan ayrışırdı. Ayrı veritabanı para maliyeti getirmiyor (ücretsiz planın ikinci projesi). Gece işi aynı zamanda projeyi uykudan korur.

**Alternatifler:** Tarayıcı içi sahte veriyi bütün ekranlara yaymak — yukarıdaki iş ve bakım yükü (kurum sahibi seçmedi). Canlı veriyi demoya kopyalamak — KVKK, olmaz.

**Bilinen sınırlar:**

- Ziyaretçiler aynı veriyi görür; biri mesaj atarsa öbürü görebilir.
- Supabase ücretsiz planı bir hafta kullanılmayan projeyi uyutur. Gece işi bunu önlemeli; ölçülmedi.
- Dosya deposundaki (ödev eki, yanlış defteri fotoğrafı) dosyalar gece silinmez, yalnız kayıtları silinir.

> **Sonradan düzeltme (2026-12-05):** 6. madde ve "dosyalar gece silinmez" sınırı geçersiz; sunucu tarafı kilit ve gece dosya temizliği geldi. Karar: "A2 demo koruması".

### Karar: A2 demo koruması: örnek kayıtlar silinemez, örnek hesaplar değiştirilemez; ziyaretçi ekler ve düzenler; kilitler yalnız demo veritabanında

**Durum:** Kabul edildi · ROADMAP A2 · "A2 düzeltmesi" kararının 6. maddesinin yerine
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi A3'ten önce demonun eksiklerinin kapanmasını istedi: _"kullanıcı sistemi bozamasın"_. Kart şifresi herkese açık. Önceki engel yalnız ekrandaydı; API'yi doğrudan çağıran biri kart şifresini değiştirebilir, örnek öğrencileri arşivleyebilirdi. Demo gece sıfırlamasına kadar herkes için bozuk kalırdı. Ayrıca gece sıfırlaması yüklenen dosyaları silmiyordu.

**Karar** (üç seçenekten kurum sahibinin seçtiği "silme kapalı"):

1. **Ziyaretçi ekler ve düzenler, örnek kayıtları silemez.**
   - Yoklama, ödeme kaydı, sınav sonucu, mesaj, yeni öğrenci ve benzeri serbest.
   - Gece kurulan satırlar silinemez ve arşivlenemez (uygulamadaki "sil" düğmeleri arşivler).
   - Ziyaretçinin kendi eklediği satırlar serbest. Ayrım satırın oluşturulma zamanının kilit zamanından önce olup olmadığıdır.
2. **Örnek hesaplar değişmez.** Şifre, e-posta, telefon ve askıya alma değişmez, hesap silinmez; bu, yöneticinin başkasının şifresini sıfırlamasını da kapsar. Üyeliğin rolü ve durumu değişmez, kişi kurumdan çıkarılamaz. Profil adı değişmez. Dört kart her durumda girer.
3. **Kilitler yalnız demo veritabanında.**
   - `scripts/demo/kilitler.sql` tetikleri `orbit_demo` şemasına kurar; canlının göçlerine hiçbir şey eklenmez.
   - `orbit_demo_isareti` rolü yoksa betik durur.
   - Gece sırası: sıfırlama önce şemayı siler, tohum kilitsiz kurulur, kilitler tohumdan sonra yeniden kurulur.
   - Betik kurduktan sonra her kilidi dener; biri tutmazsa iş kırmızı yanar.
4. **Uyarı Türkçe ve sebebiyle.** Örnek: _"Demoda örnek kayıtlar silinemez; kendi eklediğiniz kayıtları silebilirsiniz. Örnek veriler her gece 03.30'ta yenilenir."_ Ekran Türkçe veritabanı uyarısını olduğu gibi gösteriyor (`userFacingError.ts`). Oturum servisi ve sunucu fonksiyonlarından dönen retler genel hata metniyle görünür.
5. **Dosyalar gece silinir.** `scripts/demo/dosyalari-sil.mjs`, sıfırlamadan önce çalışır. Liste veritabanından okunur ve demo işaretine bağlıdır; silme dosya arayüzünden yapılır, çünkü Supabase depo kayıtlarını SQL ile sildirmez.
6. **Giriş notu:** _"gerçek kişi bilgisi girmeyin"_.

**Gerekçe:**

- Salt okunur demo en güvenlisiydi ama özellikler denenemezdi.
- Yalnız hesap kilidinde silinen kayıtlar gece sıfırlamasına kadar herkeste eksik görünürdü.
- Tetikleri göç olarak yazmak canlıya demo kodu taşırdı. Ayrı betik canlıyı hiç değiştirmiyor.

**Bilinen sınırlar:**

- Düzenleme serbest. Biri örnek öğrencinin adını bozabilir; gece düzelir.
- Silme kilidinin dışında kalan tablolar:
  - sınav sonuçları (uygulama yeniden kaydederken silip yazıyor);
  - yoklama satırları;
  - bildirim, e-posta, hata raporu, istek sayacı ve tek kullanımlık kodlar.
- Bir sınıfın programını şablonla baştan kurmak ya da programı temizlemek, örnek satırları arşivleyeceği için örnek sınıflarda reddedilir.

---

### Karar: A3 izleme: dışarıdan bekçi UptimeRobot, yedek alarmı Healthchecks.io, durum sayfası yok, hata uyarısı saatlik e-posta; gecikme ve yavaş sorgu da izlenir; uyarılar yalnız kurum sahibine

**Durum:** Kabul edildi · ROADMAP A3
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** A1 ölçtü: "yarım saatte bir" yazan GitHub sağlık kontrolü günde 2–4 kez koşuyordu ve 2–4 Aralık'ta sessizce kırmızıydı; gece yedeği 3 Aralık'ta hiç koşmadı ve kimse haber almadı; ekran hataları tabloya yazılıyor ama kimseye haber gitmiyordu. Kurum sahibi ayrıca A3'ün yalnız "açık mı" değil, gecikmeyi, sebebi ve kullanıcıların karşılaştığı sorunları da izlemesini istedi.

**Karar** (kurum sahibinin seçtikleri):

1. **Dışarıdan bekçi: UptimeRobot** (ücretsiz, 5 dakikada bir). Site, demo ve yeni oturumsuz sağlık adresi `saglik` (veritabanına tek hafif sorgu; veri döndürmez, yazmaz).
   - Sağlık adresi veritabanında `anon`'a açık bir fonksiyon değil, Edge Function: `public` şemasında hiçbir fonksiyon `anon`'a açılmaz (`function_grants.test.sql`).
2. **Yedek alarmı: Healthchecks.io** (ücretsiz, açık kaynak). Gece yedeği bitince sinyal gönderir; sinyal gelmezse e-posta.
3. **Durum sayfası yok.** Uyarılar yalnız bize.
4. **Ekran hataları kendi tablomuzda kalır** (2026-10-05 kararı geçerli); saatlik e-posta özeti, gruplama ve seviye eklenir.
5. **Gecikme ve sebep de izlenir:** kullanıcı tarafında gecikme ölçümü kendi tablomuza; haftalık yavaş sorgu özeti `pg_stat_statements`'ten.
6. **Uyarılar yalnız kurum sahibine.** Ekip bugün tek kişi (kurum sahibi, 2026-12-05).
7. Beş PR: A3a bekçi ve sağlık adresi, A3b yedek alarmı, A3c hata özeti, A3d gecikme, A3e yavaş sorgular. GitHub sağlık kontrolü günde bire iner.

**Gerekçe:**

- Bekçi GitHub'ın zamanlayıcısına emanet edilemez (ölçüldü).
- Hesap açmak sorun değilse iki tanınmış, ücretsiz servis; bekçi 5 dakikada bir bakıyor.
- İzleme düz HTTP istekleri: servis değiştirmek ya da kendi sunucumuza taşımak yalnız adres değiştirmek (`AGENTS.md` kısıt 6).
- Hata ve gecikme verisi yurt dışına üçüncü bir firmaya gitmiyor; KVKK seti henüz hazır değil.

**Alternatifler:**

- **Better Stack** (3 dakikada bir, bekçi + heartbeat + durum sayfası tek hesapta): önerilmişti; kurum sahibi UptimeRobot + Healthchecks.io'yu seçti. Durum sayfası istenmeyince Better Stack'in en büyük artısı kalktı.
- **Sentry (AB bölgesi):** gecikme, satır bilgisi ve gruplama hazır gelir; yeni bir yurt dışı aktarımı olur ve 2026-10-05 kararının tetikleyicileri (ikinci kurum, KVKK seti) oluşmadı.
- **İzlemeyi GitHub'da sıklaştırmak:** zamanlayıcı sözünü tutmuyor ve gizli depoda dakika harcıyor.

**Bilinen sınırlar:**

- UptimeRobot ücretsiz planda 5 dakikada bir bakar: kesinti en geç ~5 dakikada fark edilir.
- Hesap açmak, izleyicileri girmek ve Healthchecks.io adresini GitHub sırrı olarak eklemek kurum sahibinin işi (`AGENTS.md` kısıt 4); kurulmadıkça bekçi yok.

---

### Karar: A3c hata özeti: veritabanı saatte bir bakar, yeni hata varsa pg_net ile sunucu fonksiyonu e-posta atar; parmak izine göre gruplama, üç seviye; pg_net açıldı

**Durum:** Kabul edildi · ROADMAP A3c
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** "A3 izleme" kararının 4. maddesi: ekran hataları tabloya yazılıyor ama kimseye haber gitmiyordu. Canlıda 2026-12-05'te tek kayıt vardı (4 Aralık, yeni sürüm anındaki "Importing a module script failed"). E-posta yalnız sunucu fonksiyonlarından gidebiliyor (Gmail SMTP, `_shared/mailer.ts`); veritabanının bir sunucu fonksiyonunu çağırması için `pg_net` gerekiyordu.

**Karar** (kurum sahibi tasarımı ve eşikleri onayladı):

1. **Zamanlayıcı veritabanında:** `orbit-hata-ozeti`, saatte bir (23. dakika). Son özetten bu yana yeni hata yoksa hiçbir şey yapmaz. Varsa `pg_net` ile `hata-ozeti` sunucu fonksiyonunu çağırır.
2. **Kimlik jetonla değil ortak parolayla:** adres ve parola Vault'ta (`hata_ozeti_adresi`, `hata_ozeti_parolasi`), parolanın eşi fonksiyonun ortam değişkeninde (`HATA_OZETI_PAROLASI`). Kasada yoksa (yerel, demo, kurulmamış canlı) iş hiçbir şey göndermez.
3. **"Son özet" saati yalnız e-posta gittikten sonra ilerler.** Gitmezse bir sonraki saat yeniden dener; kayıp yok, en kötü tekrar.
4. **Gruplama:** mesajdaki kimlik, adres ve sayılar çıkarılır, kalan kalıp parmak izidir (`internal_error_fingerprint`). Panelin gruplu görünümü (A3c-2) de bunu kullanır.
5. **Seviye** (`internal_error_severity`): 3+ farklı kişide aynı hata ya da sayfa çökmesi → kritik; yeni sürüm anındaki eski dosya hatası ya da tek seferlik → düşük; geri kalan → orta. Son 7 günde görülmemiş grup "yeni".
6. **E-postada kişi kimliği yok:** yalnız sayı, kurum adı, sayfa yolu, sürüm. Alıcı yalnız kurum sahibi (`HATA_OZETI_ALICI`).

**Gerekçe:**

- `pg_net` düz bir Postgres eklentisi; Hetzner'e taşınırken birlikte gelir (`AGENTS.md` kısıt 6). Alternatiflerin hepsi yeni bir dış zamanlayıcı demekti.
- Seviye ve gruplama SQL'de: e-posta ve panel aynı kuralı kullanır, kural pgTAP ile sınanır.
- "Yeni hata yoksa hiçbir şey yapma" kuralı sessiz saatlerde fonksiyon çağrısını sıfırda tutar.

**Alternatifler:**

- **GitHub Actions'tan saatlik e-posta:** zamanlayıcı sözünü tutmuyor (A1 ölçtü); reddedildi.
- **Healthchecks.io ya da UptimeRobot'tan tetiklemek:** dış servise sır ve adres vermek; reddedildi.
- **Her hatada anında e-posta:** kötü bir sürümde dakikada onlarca e-posta; kurum sahibi saatlik özeti seçti.

**Bilinen sınırlar:**

- Eşikler pilot ölçeğine (~100 kişi) göre önerildi, ölçülmüş değil. Pilotun ilk haftalarından sonra gerçek veriye göre yeniden bakılır.
- Parola, adres ve alıcı kurum sahibinin kurulumuyla çalışır (`PLATFORM_SETTINGS.md` §3.8); kurulmadıkça iş her saat "ayarsiz" döner, e-posta gitmez.
- E-posta Gmail SMTP günlük sınırını (`PLATFORM_SETTINGS.md` §3.3) paylaşır; saatte en çok bir özet, günde en çok 24.

**Sonradan düzeltme (2026-12-05, A3c-2):** panelin gruplu görünümü için kurum sahibinin seçimleri: ekran açılınca **son 7 gün** (24 saat ve 30 gün bir tıkla); **"YENİ" = ilk görülmesi son 24 saatte** (e-postadaki "son 7 günde görülmemiş" tanımından farklı: panel uzun süreye bakar, orada "bu hafta ilk kez" çok kartı işaretlerdi). Seviye aynı fonksiyondan; "3+ kişi" kuralı e-postadaki gibi saatlik kalsın diye panelde seçili sürenin en kalabalık saatine bakılır, toplam kişi ayrıca yazılır (`list_client_error_groups`, göç `20261212000000`).

---

### Karar: A3c-3 hatanın sebebi: sunucu hataları tek kapıdan kaydedilir (kullanıcı hataları hariç); kod izi saklanmaz, istendiğinde birebir yeniden derlemeyle çözülür; kod izi 1500 karaktere iner

**Durum:** Kabul edildi · ROADMAP A3c-3
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi, sorunu kaydetmenin yanında neyden kaynaklandığının da anlaşılmasını istedi; veritabanını şişirmeden ve ileride taşınabilir biçimde. O gün üç eksik vardı:

- kod izi, sıkıştırılmış paketteki konumu gösteriyordu ("index-….js:1:52341");
- sunucudan dönen hatalar hiç kaydedilmiyordu;
- kullanıcının ne yaptığı bilinmiyordu (sayfa yolu dışında).

**Karar:**

1. **Sunucu hataları tek noktadan:** istek zincirinin en dışındaki gözcü (`observedFetch.ts`) her başarısız yanıtı tek satıra çevirir: "Sunucu · rpc/save_homework · HTTP 403 · 42501 (yetki yok)". Yeni tür `server`. İşlemin adı adresin yolundan çıkar; içerik, sorgu dizgesi ve kimlik yazılmaz.
2. **Kullanıcı hataları yazılmaz** (kurum sahibinin seçimi): oturum uçlarının 4xx yanıtları (yanlış şifre), 23505 (çift kayıt), P0001 (uygulamanın kural mesajı), iptal edilen istek, çevrimdışılık.
3. **Kod izi saklanmaz, istendiğinde çözülür:** `pnpm hata:coz <sürüm>` o sürümü Linux kapsayıcısında canlıyla aynı ayarlarla yeniden derler ve çözüm anahtarını o an üretir.
4. **Kod izi 1500 karaktere iner:** tarayıcıda ilk 10 satır, sunucuda da 1500 karakter. Önceden 4000'di.
5. **Yeni tablo ya da sütun yok.** Mevcut sınırlar aynen geçerli: 10 dakikalık tekrar süzgeci, açılış başına 20 kayıt, kişi başına saatte 30, 30 gün saklama.

**Gerekçe:**

- Tek nokta: 230'dan fazla çağrı yerine tek sarmalayıcı. Yeni eklenen her ekran kendiliğinden kapsanır.
- Çözüm anahtarı canlıya konsaydı kaynak kod herkese açılırdı; bir depoda saklansaydı her yayında megabaytlarca dosya birikirdi. Yeniden derleme ikisini de önler. **Ölçüldü (2026-12-05):** Linux'ta (`node:22`) derleme canlıyla birebir aynı dosya adlarını verdi; Windows'ta vermedi (CRLF satır sonları). Uçtan uca deneme: canlı paketteki bir konum `errorReporter.ts:60:7`'ye, yani o sürümdeki doğru satıra çözüldü.
- Taşınabilirlik: gözcü yalnız standart `fetch`'e bağlı. Çözücü Docker ve git ister; yeni bağımlılık yok, kaynak haritası okuyucusu elle yazıldı (`scripts/hata-coz/kaynakHaritasi.mjs`).

**Alternatifler:**

- **Çözüm anahtarını Vercel'de üretip gizli bir depoya yüklemek:** derlemeye sır gerekir, depolama büyür, sağlayıcıya bağ artar. Reddedildi.
- **Sentry gibi hazır bir servis:** yurt dışına yeni bir veri aktarımı demek; 2026-10-05 kararının tetikleyicileri henüz oluşmadı.
- **Her servis çağrısına elle kayıt:** 230'dan fazla yere dokunmak gerekir ve unutulan her yeni çağrı kör kalır.
- **Kullanıcının son tıklamalarını (iz) kaydetmek:** en çok bilgiyi verir ama her kayda kişisel davranış verisi ekler ve tabloyu büyütür. Şimdilik yapılmadı; sayfa yolu ve işlem adı çoğu durumda yeter.

**Bilinen sınırlar:**

- Çözücü, sürümün yerelde bulunmasını (`git fetch`) ve Docker'ı ister. İlk çözüm birkaç dakika sürer, sonrakiler geçici klasördeki önbellekten gelir.
- Derleme ortamının Node sürümü değişirse birebirlik bozulabilir. Betik bunu dosya adlarından anlar ve çözmez; `ORBIT_NODE_IMAGE` ile düzeltilir.
- Beklenen hata listesi kodun içinde (`serverFailure.ts`, `isExpectedFailure`). Pilotta gürültü çıkarsa genişletilir.
- Taşıma rehberi: `ALTYAPI.md` §5.2.

---

### Karar: A3d yanıt süresi: tarayıcı süreleri altı aralıkta sayar, sunucu saat ve işlem başına tek satır tutar (kişi ve kurum yok, 30 gün); p95 > 3 sn saatlik e-postaya, panelde Hız sekmesi

**Durum:** Kabul edildi · ROADMAP A3d
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** A3 kararı "gecikme de izlenir, kendi tablomuza" diyordu (5. madde). Kurum sahibi veritabanının gereksiz büyümemesini ve ileride taşınabilirliği şart koştu. Her isteği tek tek yazmak, 100 öğrencili bir kurumda bile günde on binlerce satır demekti.

**Karar:**

1. **Ne ölçülür:** her sunucu isteğinin süresi (A3c-3'ün gözcüsü `observedFetch.ts` ölçer, yeni bağlantı noktası yok) ve sayfanın açılışı (`sayfa/acilis`, tarayıcının standart Largest Contentful Paint ölçümü, ek paket yok).
2. **Nasıl saklanır: sayım çizelgesi.** Tarayıcı süreleri altı aralıkta sayar (<0,2 · <0,5 · <1 · <3 · <8 · 8+ sn) ve en çok 4–5 dakikada bir tek paket yollar. Sunucu saat ve işlem başına tek satırda toplar (`request_latency_hourly`). Tablo ve dosyada okuma ile yazma ayrı sayılır.
3. **Kişi ve kurum yok.** Yalnız işlem adı, saat ve sayılar. Sıklık sınırı için kişinin son gönderim saati ayrı bir tabloda bir gün tutulur.
4. **Sınırlar:** kişi başına 4 dakikada bir paket, pakette en çok 60 işlem, aralık başına en çok 10.000, saat başına en çok 200 işlem adı, 30 gün saklama. İşlem adı gözcünün biçimine uymazsa yazılmaz.
5. **Uyarı (kurum sahibinin seçimi):** tamamlanmış saatlerde en az 20 kez çağrılmış ve p95'i 3 saniyeyi geçmiş işlemler saatlik hata e-postasının "Yavaşlayanlar" bölümüne girer. Yeni zamanlayıcı ya da sır yok; yeni hata yoksa ama yavaşlayan varsa e-posta yine gider.
6. **Panel (kurum sahibinin seçimi):** platform panelinde "Hız" sekmesi. İşlem başına çağrı, tipik (p50) ve yavaş uç (p95). 24 saat / 7 gün / 30 gün, en yavaştan hızlıya.

**Gerekçe:**

- Satır sayısı kurum sayısıyla büyümez: kabaca 50 işlem × 24 saat × 30 gün = en çok 36.000 küçük satır.
- Ortalama yerine p95: 99 hızlı istek tek bir 30 saniyelik bekleyişi gizler.
- Aralık sınırlarına 3 sn bilerek kondu: e-posta eşiği aralık sınırına denk gelmeli, yoksa ölçülemez.
- Taşınabilirlik: düz Postgres tablosu ve fonksiyonlar, tarayıcının standart ölçüm arayüzü. Yeni bağımlılık yok.

**Alternatifler:**

- **Her isteği tek tek yazmak:** en ayrıntılı veri, ama tablo hızla büyür ve kişi kimliği gerekir; reddedildi.
- **Örnekleme (isteklerin %5'i):** satır az, ama nadir yavaşlıklar gözden kaçar; reddedildi.
- **Vercel Speed Insights / Sentry:** hazır panel, ama yeni bir yurt dışı aktarımı ve sağlayıcıya bağ; reddedildi (A3 kararı).
- **Kuruma göre ayrı sayım:** "hangi kurum yavaş" sorusunu cevaplar ama satır sayısını kurum sayısıyla çarpar. Şimdilik yapılmadı; tek bölge, tek veritabanı olduğu için yavaşlık kuruma göre pek değişmez.

**Bilinen sınırlar:**

- Süre, yanıtın başlıkları gelene kadardır; büyük bir dosyanın indirilmesi dahil değil.
- Sayfa kapatılırken bekleyen paket, son gönderimden 4 dakika geçmediyse kaybolur. İstatistik olduğu için kabul edildi.
- p50 ve p95 aralığın üst sınırıyla söylenir ("≤3 sn"); tam değer değildir.
- Sayfa açılışını Largest Contentful Paint'i desteklemeyen tarayıcılar ölçmez. Arka planda açılan sekmeler de ölçülmez.
- Eşikler (20 çağrı, 3 sn) öneriydi, ölçülmüş değil; pilotun ilk haftalarından sonra yeniden bakılacak.
- Taşıma rehberi: `ALTYAPI.md` §5.2.

> **Sonradan düzeltme (2026-12-15, T3a-6):** "saat ve işlem başına tek satır" eşzamanlı yazımda darboğaz çıktı. Her tarayıcı aynı ~30 satırı günceller; paket sırası kişiden kişiye farklı olduğu için çağrılar birbirini bekler ve kilitlenir. En kötü an, herkesin "Derse katıl"a basıp sekmeyi gizlediği an. k6 kataloğunda bu çağrı yoktu.
>
> - **Ölçüm** (yerel, 64 eşzamanlı paket, 30 işlem, karışık sıra): eskisinde 90 kilitlenme, 28 işlemin 27'si hata, bekleme dakikalarca. Yenisinde 22.415 paket, hata yok, ortalama 57 ms.
> - **Sunucu:** satır 16 paya bölünür (`shard`, kişinin kimliğinden; okuyanlar zaten işlem adına göre topluyor); paket tek deyimle, işlem adı sırasıyla yazılır (kilitlenme olmaz); eski satır temizliği `skip locked` ile.
> - **Tarayıcı:** ilk gönderim açılıştan 0–5 dk sonra rastgele, sonrakiler 5–6 dk arayla; sekme gizlenince 0–90 sn içinde (önceden hemen). O arada kapanan sekmenin son ölçümü kaybolur; istatistik olduğu için kabul edildi.
> - Satır üst sınırı kâğıt üstünde 16 katına çıkar; gerçekte bir saatte bir işlemi kaç ayrı payın yazdığına bağlıdır.
> - Göç 20270210000000.

---

### Karar: A3e yavaş sorgu özeti: pazartesi 09:07 e-posta, en çok süre harcayan 10 sorgu; pg_stat_statements sıfırlanmaz, haftalık fotoğrafla fark alınır; yalnız değerleri gizlenmiş sorgular

**Durum:** Kabul edildi · ROADMAP A3e
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** A3 kararının 5. maddesi: "haftalık yavaş sorgu özeti `pg_stat_statements`'ten". Canlıda ölçüldü (2026-12-05, salt okuma): eklenti açık, 2.143 sorgu kayıtlı, 36'sının ortalaması 100 ms'nin üstünde; sayaçlar **2026-09-27'den beri hiç sıfırlanmamış**. Yani ham sayaçlar iki buçuk ayın toplamını gösteriyor, bir haftanınkini değil.

**Karar** (kurum sahibinin seçimleri: en çok süre harcayan 10 sorgu; pazartesi 09:00, yalnız e-posta):

1. **Sayaçlar sıfırlanmaz.** Supabase panelinin "Query Performance" ekranı da onları okuyor. Haftalık rakam **fotoğrafla** çıkarılır: her pazartesi sayaçların kopyası (`query_stats_snapshot`) alınır, bir öncekiyle farkı o haftanınkidir. Sayaç fotoğraftan küçükse (dışarıdan sıfırlanmışsa) bugünkü değer fark sayılır.
2. **Liste:** hafta boyunca toplamda en çok süre harcayan 10 sorgu. Her biri için rol (okunur adla), çağrı sayısı, ortalama süre, toplam süre ve haftalık toplamın yüzdesi yazılır.
3. **Zaman ve yol:** `orbit-haftalik-sorgu` pazartesi 06:07 UTC (09:07 Türkiye) mevcut `hata-ozeti` fonksiyonunu `{"rapor":"haftalik-sorgu"}` gövdesiyle çağırır. Yeni sır, yeni fonksiyon ya da panel ayarı yok. E-posta gitmezse fotoğraf yenilenmez, ertesi hafta iki haftalık fark gelir.
4. **Kişisel veri:** yalnız değerleri veritabanınca `$1, $2` ile gizlenmiş sorgular listelenir (`select`, `insert`, `update`, `delete`, `with`, `merge`). Metin ayrıca hata kayıtlarının ayıklayıcısından geçer ve 300 karakterde kesilir. Sorgu metni hiçbir tabloya yazılmaz.
5. **Dışarıda bırakılanlar:** Supabase'in kendi bakım rolü (`supabase_admin`), bağlantı havuzu (`pgbouncer`), salt okunur panel kullanıcısı ve izlemenin kendi sorguları.

**Gerekçe:**

- "En çok süre harcayan" ölçütü, sık çağrılan orta hızlı sorguyu da yakalar; veritabanının asıl yükü genelde odur.
- Fotoğraf yalnız son haftayı tutar (canlıda ~2.000 satır); tablo büyümez.
- Taşınabilirlik: `pg_stat_statements` Postgres'in standart eklentisi, Hetzner'de de vardır.

**Yerel denemede görülen ve düzeltilen:** ilk sürüm `DO $$ … $$` bloklarını da listeliyordu. Veritabanı yönetim komutlarındaki değerleri gizlemez; blokta kimlikler açık metindi. Liste yalnız değerleri gizlenmiş sorgu türleriyle sınırlandı ve pgTAP testi eklendi.

**Alternatifler:**

- **Sayaçları her hafta sıfırlamak:** daha basit, ama Supabase panelinin sorgu ekranını da sıfırlar; reddedildi.
- **Ortalaması bir eşiği geçenler:** tek tek yavaş sorguyu gösterir ama toplamda yük oluşturanı kaçırır; reddedildi.
- **Panelde ayrı liste:** kurum sahibi istemedi; Supabase panelinin "Query Performance" ekranı ayrıntı için zaten var.

**Bilinen sınırlar:**

- `pg_stat_statements.track = top`: veritabanı fonksiyonlarının (rpc) içindeki sorgular ayrı görünmez; fonksiyon tek sorgu olarak toplam süresiyle görünür. Sorunlu fonksiyonu bulmaya yeter, içindeki satırı göstermez.
- Sayaç kapasitesi 5.000 sorgu. Aşılırsa en az kullanılanlar düşer ve o sorguların haftalık farkı eksik çıkabilir. Bugün 2.143.
- PostgREST'in kendi şema sorguları ("API katmanı") da listede görünebilir. Bunlar bizim kodumuz değil, ama API'nin yeniden başlamasının bedelini gösterir.
- İlk e-posta "ilk özet" olarak gelir: sayaçların başından (2026-09-27) beri toplamı.
- Taşıma rehberi: `ALTYAPI.md` §5.2.

---

### Karar: A4 robot doğrulaması: Cloudflare Turnstile, her istekte, görünmez kipte; sunucu doğrular, anahtar yoksa kapalı, Cloudflare'e ulaşılamazsa kilitli; iki PR (A4a kendi fonksiyonlarımız, A4b Supabase Auth)

**Durum:** Kabul edildi · ROADMAP A4
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** Oturumsuz çağrılabilen iki kapı var: "Şifremi unuttum" (`request-password-reset`, `verify_jwt = false`) ve kurtarma kodu gönderimi (`recovery-email`). İkisi de e-posta gönderir; hız sınırları SQL'de ve ortak çağrı kapısında. Hız sınırı kişi başına sayar, çok sayıda adresten gelen bir botu durdurmaz; e-posta Gmail SMTP'den gittiği için kötüye kullanım gönderim kotasını ve hesabın itibarını yakar. Giriş ekranı da şifre denemelerine açık.

**Karar** (kurum sahibinin seçimleri: her girişte, görünmez kip; iki PR):

1. **Sağlayıcı Cloudflare Turnstile.** Ücretsiz, görünmez kipte çoğu kişiye hiçbir şey göstermez, Supabase Auth doğrudan destekler. C1b ile barındırma da Cloudflare'e geçeceği için tek hesap.
2. **Her istekte, görünmez kipte** (`interaction-only`): Cloudflare kişiden emin olmazsa formda tek bir onay kutusu çıkar. "Yalnız şüpheli denemede" seçeneği reddedildi: şüpheyi bizim saymamız gerekirdi ve ilk deneme korumasız kalırdı.
3. **Karar sunucuda.** Tarayıcıdaki kutu yalnız jeton üretir; jeton `_shared/humanCheck.ts`'te Cloudflare'e sorulur. İşlem adı (`sifre-sifirlama`, `kurtarma-eposta`) da eşleşmeli: bir formun jetonu ötekinde geçmez. Doğrulama, hesap aranmadan ve hız sınırı sayılmadan önce yapılır.
4. **Gizli anahtar yoksa doğrulama kapalı** (yerel, demo, kurulumdan önceki canlı). Bu bilinçli: anahtarı insan girer ve girene kadar mevcut davranış sürer.
5. **Cloudflare'e ulaşılamazsa kilitli tarafta kalınır:** 503 `human_check_unavailable` (`AGENTS.md` — fail-open olunmaz). Bedeli: Cloudflare kesintisinde "Şifremi unuttum" çalışmaz; kurum yöneticisinin şifre sıfırlaması etkilenmez.
6. **İki PR.** A4a kendi fonksiyonlarımız ve iki ekran. A4b giriş ve şifre değiştirme: Supabase Auth'un "Bot Protection" ayarıyla; istemci `captchaToken` gönderir, ayar istemci yayına çıktıktan sonra açılır.

**KVKK:** kutu açıldığında IP adresi ve tarayıcı bilgisi Cloudflare'e (ABD) gider. Pilot öncesi aydınlatma metnine yazılır (C3). Hangi verinin ne kadar tutulduğu metin yazılırken Cloudflare'in güncel gizlilik belgesinden okunur; burada varsayılmaz.

**Alternatifler:**

- **hCaptcha:** aynı biçimde doğrular. Taşınabilirlik için yedek seçenek olarak kalır (`humanCheck.ts` yalnız adresi değiştirir).
- **Google reCAPTCHA:** Google'a daha fazla veri gider; reddedildi.
- **Yalnız hız sınırı:** bugünkü hâl; çok adresli botu durdurmuyor.

**Kurulum:** `PLATFORM_SETTINGS.md` §3.9 (sıra: önce site anahtarı ve yeniden yayın, sonra gizli anahtar).

**Sonradan ek (2026-12-05, A4b):** A4a canlıda kuruldu ve doğrulandı (§3.9). A4b'de ölçülen ve karara eklenenler:

- **Hangi uç noktalar jeton ister**, Supabase Auth kaynağından okundu (`internal/api/api.go`, `middleware.go`): `/token` şifreyle giriş ister; `refresh_token`, `pkce`, `id_token` muaf; `/verify` hiç denetlemez; yönetici rolüyle gelen çağrı muaf. Sonuç: açık oturumlar, hesap değiştirme (`switch-account`) ve servis anahtarlı fonksiyonlar etkilenmez. Yerelde ölçüldü: jetonsuz giriş 400 `captcha_failed`, jetonlu giriş geçer, jetonsuz oturum yenileme 200.
- **Hata dili:** `captcha_failed` önceden "giriş numarası ya da şifre hatalı" diye gösterilirdi (bilinmeyen 400). Artık kendi mesajı var: "Robot doğrulaması geçilemedi." Şifre değiştirmede de "mevcut şifre yanlış" denmez.
- **Kutu boyu:** Cloudflare'in esnek kutusu en az 300 px ister. Ayarlar'daki kartlar telefonda 260 px (390 ekran) ve 230 px (360 ekran); kutu formu genişletip alanları kartın dışına taşırıyordu (şifre kartında ölçüldü). Yer darsa küçük kutu (`compact`) çizilir; bu A4a'nın kurtarma e-postası kartını da kapsar.
- **Bedel, bilinerek:** giriş artık Cloudflare'e bağlı. Kutu yüklenemezse yeni giriş yapılamaz; geri alma tek ayar (§3.10). Bu, A4'ün "her girişte" seçiminin doğal sonucu; madde 5'teki kilitli taraf ilkesiyle aynı.

---

### Karar: C1b: Cloudflare Workers (Pages değil); önce workers.dev, alan adı sonra; önizlemeler kapalı; yan yana kur, geç, en son kapat; başlıklar tek kaynaktan

**Durum:** Kabul edildi · ROADMAP C1b
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent

**Bağlam:** 2026-12-04'te Vercel Hobby'nin ticari kullanıma kapalı olması yüzünden Cloudflare Pages'e geçiş kararlaştırılmıştı (bkz. yukarıdaki altyapı kararı ve `ALTYAPI.md` §4-a). A4'ten sonra, başlamadan önce kurum sahibi kapsamlı bir analiz istedi: geçiş mantıklı mı, sınırlar, ileride hangisi uygun, nasıl kontrollü yapılır.

**Ölçülenler ve okunanlar (2026-12-05):**

- Vercel koşulları Hobby'yi "kişisel ya da ticari olmayan" kullanıma açıyor; Pro aylık 20 $ (bir kullanıcı ve 20 $ kullanım hakkı).
- Cloudflare: yeni projeler için Workers static assets öneriliyor, Pages'e yenilik gelmiyor. Workers'ta statik dosya istekleri ücretsiz ve sınırsız; sürüm başına 20.000 dosya, dosya başına 25 MiB; derleme ayda 3.000 dakika, aynı anda bir; `_headers` (100 kural, satır başına 2.000 karakter) ve `_redirects` destekleniyor.
- Cloudflare'in ücretsiz planında ticari kullanımı yasaklayan madde bulunmadı; bu resmî bir açıklamadan değil, kullanıcıların sözleşmeyi (Self-Serve Subscription Agreement §2.2.1) okumasından. SLA ve doğrudan destek yok (Vercel Hobby'de de yok).
- Cloudflare'in derlemede verdiği değişkenler (dal, commit) belgelerinde tutarsız listeleniyor.
- Yerel deneme (`wrangler dev`): başlıklar, bilinen yollarda 200, olmayan yolda 404 bugünkü Vercel ile birebir. Bir tuzak bulundu: `_redirects` hedefi `/index.html` olunca Cloudflare onu `/`'a yönlendiriyor ve `/sifre-belirle` (şifre sıfırlama bağlantısı) ana sayfaya düşüyordu; hedef `/` yapıldı, testle sabitlendi.

**Karar** (kurum sahibinin seçimleri):

1. **Cloudflare Workers static assets**, Pages değil: ileride ikinci bir taşıma olmasın. Vercel Pro reddedildi.
2. **Önce `…workers.dev` adresine geçilir**, alan adı (C1) sonra. Workers'ta alan adının Cloudflare'de yönetilmesi gerekir; alan adı alındığında ikinci, küçük bir adres değişikliği olur (henüz kullanıcı yok).
3. **PR önizlemeleri kapalı başlar** (Vercel'de şifreliydi; Cloudflare'de varsayılan herkese açık). CI her PR'ı zaten sınıyor.
4. **Yan yana kur, geç, en son kapat.** Altı adım: 0 yerel deneme · 1 barındırmadan bağımsız hazırlık (PR) · 2 Worker `orbit` (kurum sahibi) · 3 yeni adres izin listelerine **eklenir**, tam tur deneme · 4 demo Worker `orbit-demo` · 5 Site URL geçişi, Vercel açık kalır · 6 bir–iki hafta sonra Vercel kapatılır. Her adımın geri alması tek ayar ya da tek PR.
5. **Başlıklar tek kaynaktan:** `client/src/lib/hostingConfig.ts`. Derleme Cloudflare'in `_headers`/`_redirects` dosyalarını hangi site derleniyorsa (canlı/demo, farklı CSP) ona göre üretir; Vercel derlemesinde üretmez. Geçiş boyunca `vercel.json` kalır, aynı olduğunu test zorlar. Kendi sunucuya geçişte (Hetzner) nginx ayarı da buradan üretilir (kısıt 6).
6. **Cloudflare'in derleme değişkenlerine güvenilmez:** yayın ortamı kendi değişkenimiz `ORBIT_YAYIN`'dan, sürüm damgası derleme sırasında git'ten okunur.

**1. PR'ın doğrulaması:** aynı değişkenlerle `main` ve dal Vercel gibi derlendi, 47 dosyanın 47'si bayt bayt aynı (Vercel değişmez). Cloudflare gibi derlenen paket, aynı sürüm damgasıyla Vercel paketiyle birebir aynı; fazlası yalnız `_headers` ve `_redirects`. `scripts/barindirma/karsilastir.mjs` canlı Vercel ile yerel Cloudflare'i 12 yol ve 6 başlıkta karşılaştırdı: fark yok; demo sitesine karşı çalıştırıldığında CSP farkını yakaladı.

**Sonradan ek (2026-12-05) — 2. ve 3. adım:** Worker panelde `orbit-v3` adıyla kuruldu (adı `wrangler.json`'la eşlemek için #580); Cloudflare paketi Vercel paketiyle birebir, `karsilastir.mjs` canlı iki adres arasında fark bulmadı. 3. adımda yeni adres dört izin listesine **eklendi** (Turnstile, Supabase yönlendirme, `ALLOWED_ORIGINS`, UptimeRobot); ayrıntı ve doğrulama `PLATFORM_SETTINGS.md` §3.11.

**Sonradan ek (2026-12-05) — 4. adım:** demo sitesi aynı depodan ikinci Worker `orbit-demo`; ayrı ayar dosyası `wrangler.demo.json` (yalnız ad farklı, test zorlar), deploy komutu `--config wrangler.demo.json`. Demo/canlı seçimi dosyada değil derleme değişkeni `ORBIT_DEMO_SITE=1`'de kalır (A2). Bulgu: Vercel `orbit-demo` projesi `main` derlemelerini yayına almıyordu, demo adresi eski kalmıştı; Cloudflare kopyası güncel. Ayrıntı `PLATFORM_SETTINGS.md` §3.11.

**Sonradan ek (2026-12-05) — 5. adım:** ana adres Cloudflare: Supabase Site URL, depo adresi, sağlık işi, demo sıfırlamanın kaynağı ve hata çözme betiği. Vercel ve izin listelerindeki Vercel adresleri 6. adıma kadar kalır. Şifre sıfırlama bağlantısı zaten isteğin geldiği siteye gidiyor. Yan bulgu: `hata-coz.mjs` A4'ten beri robot doğrulaması anahtarı olmadan derlediği için hiçbir sürümü çözemiyordu; düzeltildi.

**Alternatifler:** Vercel Pro (sıfır iş, yılda 240 $; ilk ücretli kurumdan önce zorunlu olurdu). Cloudflare Pages (iş aynı, geleceği zayıf; tek artısı alan adını Cloudflare dışında yönetebilmek). Alan adını bekleyip tek geçiş (birkaç gün gecikme; kurum sahibi önce workers.dev'i seçti).

**Kaynaklar:** Vercel Terms of Service · Vercel Pro Plan · Cloudflare Workers Best Practices · Migrate from Pages to Workers · Workers static assets Billing and Limitations · Workers Limits · Workers Builds limits · Workers SPA routing (developers.cloudflare.com, 2026-12-05'te okundu).

---

### Karar: U6 maskot: SSS'yi kurum yazar; birebir mesajlaşma kalkar, yerine günde 5 soruluk tek cevaplı soru formu

**Durum:** Kabul edildi · uygulandı: 1. PR (SSS ve maskot, #587), 2. PR (soru formu, #588), 3. PR (birebir mesajlaşma kapandı) · tabloların silinmesi ayrı iş · ROADMAP U6
**Tarih:** 2026-12-05
**Onaylayan:** Arda Bülent (tasarım bu oturumda adım adım soruldu ve cevaplandı)

**Bağlam:** U6 (eski 4.13) "maskot: SSS ve kuruma sor" maddesi. İlk tasarımda "Kuruma sor" mevcut birebir mesajlaşmaya bağlanacaktı. Kurum sahibi iki kaygı getirdi: mesajlaşma kullanıcılar arasında sohbete dönüşür, ve çok mesaj veritabanını şişirir. Ölçüm (2026-12-05, canlı, salt okunur): veritabanı 20 MB, mesaj tablosu 96 kB ve 1 mesaj — özellik fiilen kullanılmıyor. Mevcut sınırlar: mesaj 2000 karakter, dakikada 30 mesaj, 30 günde silme; **günlük sınır yoktu**.

**Karar:**

1. **SSS'yi kurum yazar.** Yalnız kurumun bütününün yöneticisi (şubesiz) yazar ve düzeltir; şube yöneticisi okur. Her kayıtta okurlar işaretlenir (öğrenci / veli / öğretmen); kategori sabit listeden (Kayıt · Ücret ve ödeme · Dersler ve telafi · Sınavlar · Diğer). Silme yok, arşivlenir. Cevapsız ya da okursuz kayıt yayına çıkamaz (veritabanı kısıtı). Yapay zekâ yok: cevabı kurum verir.
2. **"Hazır sorularla başla":** dershanelerde sık sorulan sorular cevapsız taslak olarak eklenir; hazır cevap yok, çünkü genel bir cevap kuruma uymayabilir ve veliye yanlış bilgi gider.
3. **Maskot** her sekmede sağ altta; telefonda alt menünün üstünde, panel tam ekran. Karakter özgündür (ORBIT'ten türetilmiş yüzlü gezegen ve uydu, SVG).
4. **Birebir mesajlaşma kaldırılır** (İletişim sekmesinde yalnız Duyurular kalır). Gerekçeler: sohbete dönüşme kaygısı; **çocuk güvenliği** — öğretmen ile öğrencinin kimsenin göremediği birebir yazışması dershane için risk; kullanılmıyor, pilottan önce kaldırmak kolay. Önce ekran ve fonksiyon yetkileri kapanır, tablolar ayrı bir PR'da silinir.
5. **Yerine soru formu, sohbet değil:** "Kime?" = **Kurum** (kurumun seçtiği tek yönetici; seçilmemişse kurucu yönetici) ya da **Öğretmenim** (sınıfını okutan öğretmen; eski "kim kime" kuralı). Günde toplam **5 soru**, **500 karakter**, **tek cevap**; kalan hak ekranda yazar; soru ve cevap **30 gün** sonra silinir. Soruyu yalnız soran ve alan görür; diğer yöneticiler görmez. Yönetici cevaplarken "SSS'ye de ekle" diyebilir: kayıt **taslak** olarak kopyalanır (kişisel bilgi temizlensin diye), soranın adı kopyalanmaz.
6. Üç PR: (1) SSS ve maskot, (2) soru formu, bildirimler, sınır ve 30 gün, (3) birebir mesajlaşmanın kaldırılması.

**Etki:** Şişme fiilen kapanır: bir kişi günde en fazla 5 × 500 karakter yazabilir. SSS tablosu kurum başına birkaç düzine satırdır. Gece yedeği iki tabloyu da kendiliğinden kapsar (90 gün, şifreli). Yedekte yüklenen dosyaların olmaması ayrı bir açık: #586.

**Uygulama ayrıntısı (2. PR, 2026-12-05):** Tablo `faq_questions`; yazma yalnız fonksiyonlardan (`ask_question`, `answer_question`, `set_question_recipient`), tabloya doğrudan yazma yetkisi yok. Günlük sınır kişi başınadır (aynı kişinin bütün üyelikleri, Türkiye günü) ve aynı anda gelen iki istek danışma kilidiyle sıraya girer. Sınırı yalnız öğrenci ve veli sorabilir; öğretmen ve yönetici soru sormaz. Soru alıcısı değişince **cevaplanmamış** kurum soruları yeni yöneticiye geçer, cevaplanmışlar cevaplayanda kalır. Bildirim türleri `question` ve `answer`; metin taşıdıkları için gece temizliği onları da 30 günde siler (mesaj bildirimleriyle aynı). Bildirime tıklanınca sekmeye değil maskota gidilir. Kurumun tek şubesiz yöneticisi varsa alıcı seçimi gösterilmez.

**Uygulama ayrıntısı (3. PR, 2026-12-05):** Birebir mesajlaşma **kapandı, silinmedi**: beş fonksiyonun (`start_conversation`, `send_message`, `list_conversations`, `list_message_contacts`, `mark_conversation_read`) çağrı yetkisi ve `conversations`/`messages` okuma yetkisi kalktı (`20261218000000`); İletişim sekmesinde yalnız Duyurular var. Göç hiçbir satır silmez: canlıdaki mesaj ve mesaj bildirimleri gece temizliğiyle en geç 30 günde kendiliğinden gider; tablolar ve fonksiyonlar ondan sonra ayrı bir PR'da kaldırılır (#589; o zaman tablo boş olduğu için silme veri kaybı değildir). `internal_can_message` kalır: soru formunun "Öğretmenim" listesi ve `ask_question` kuralı ondan gelir. Örnek veride mesaj yerine veli kuruma soru sorar.

**Alternatifler:** Ortak "kurum gelen kutusu" (bütün yöneticiler görür) — "iki kişilik konuşma" ve "yönetici başkasının yazışmasını görmez" ilkelerini değiştirir, iş iki katı. Mesajlaşmaya yalnız günlük sınır koymak (öğrenci ve veli 100, personel 500) — şişmeyi çözer ama sohbet ve çocuk güvenliği kaygısını çözmez. Öğrencilere mesajlaşmayı kapatan kurum ayarı — veli hesabında aynı açık kalır.

---

### Karar: U7 ödeme hatırlatması: yalnız veliye, uygulama içi; 3 gün önce, vade günü, gecikmede bir kez

**Durum:** Kabul edildi, uygulandı · ROADMAP U7
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (zamanlanmış iş açılmadan önce anlatıldı, dört soru soruldu; hepsinde önerilen seçildi — K-20)

**Bağlam:** Pilot planı (2026-12-03) ödeme bildirimini öne aldı (eski 4.1): yalnız uygulama içi, vadeden 3 gün önce, vade günü ve gecikme, günlük zamanlanmış iş.

**Karar:**

1. **Alıcı yalnız veli.** "Ödeme kurum ile aile arasındadır; öğretmen ve öğrenci görmez" kararıyla aynı sınır. Yönetici geciken taksitleri zaten Kayıt ve Ödemeler'de görüyor; ona günlük özet gönderilmez.
2. **Gecikmede bir kez** (vadeden sonraki ilk çalışma). Israr eden bildirim veliyi rahatsız eder; takip kurumun işidir.
3. **Kurum kapatabilir**, varsayılan açık (Ayarlar → Bildirimler, yalnız şubesiz yönetici). Bazı kurumlar ödemeyi yüz yüze konuşmayı tercih eder. Değişiklik denetim kaydı bırakır.
4. **Bildirimde tutar yazar:** "Efe Karaca · 3. taksit 2.500 ₺, vade 09.12.2026". Bildirimi yalnız veli görür; e-posta/SMS gitmez. Tıklanınca Kayıt ve Ödemeler açılır.

**Uygulama ayrıntısı:** `orbit-odeme-hatirlatmasi` her gün 06:00 UTC (09:00 TR) `internal_notify_payment_reminders()`'ı çağırır (göç `20261219000000`). Ödenmemiş, arşivlenmemiş taksit; arşivlenmemiş plan, öğrenci ve veli; etkin veli üyeliği; açık ve hatırlatması açık kurum. Her (taksit, aşama, veli) için tek bildirim: bildirim kimliği taksit ve aşamadan türetilir (`md5`), çünkü `notifications`'ın okunmamış tekillik dizini aynı kimlikle okunmamış "3 gün önce" bildirimi varken "vade günü"nü engellerdi; okunmuş bildirim de tekrar gönderilmez. Kaçan gün telafi edilir ama eski gecikmeler için yağmur olmaz: 3 gün önce → vadeye 1–3 gün kala, vade günü → yalnız o gün, gecikme → vadeden 1–7 gün sonra.

**Yanında düzeltilen:** zil ve Gelişmeler penceresi bildirimden açılacak sekmeleri iki ayrı listede tutuyordu ve "Haftalık Rapor" yoktu; pazartesi bildirimine tıklayınca hiçbir yere gidilmiyordu. Liste tek dosyaya alındı (`notificationSections.ts`), göçlerdeki bölüm adlarını bir test denetler. Ayarlar → Bildirimler'deki "bildirim gelen durumlar" listesi U6'dan beri "Yeni mesaj" diyordu; güncellendi.

**Alternatifler:** Yönetici günlük özeti — ekranda zaten var, ikinci kanal gürültü. Haftada bir gecikme hatırlatması (en çok 4) — veliyi rahatsız eder. Her kurum için zorunlu açık — istemeyen kurum kapatamazdı. Tutarsız bildirim — veli ne ödeyeceğini görmek için sekmeyi açmak zorunda kalırdı.

---

### Karar: U3 ders programı oluşturucu: tarayıcıda hesap, üç senaryo, yönetici seçer

**Durum:** Kabul edildi · U3a (#596), U3b (#597) ve U3c uygulandı · ROADMAP U3
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (tasarım sunuldu, dört soru soruldu; uygunlukta önerilen "kesin sınır" yerine **yumuşak tercih** seçildi, diğer üçünde önerilen)

**Bağlam:** ROADMAP U3 "birkaç senaryo, çakışana soru, yönetici seçer". Program elle ya da şablonla giriliyordu; sınıf, öğretmen ve derslik çakışmasını veritabanı reddediyor, öğretmenin uygunluğu U2'den beri tutuluyordu. Eksik olan iki girdi vardı: her sınıfın her dersten haftada kaç saat alacağı ve kurumun ders saatleri çizelgesi.

**Karar:**

1. **Girdiler.** Ders saatleri çizelgesi kurum için bir kez girilir (Ayarlar → Ders Saatleri: günler, ilk ders, ders süresi, teneffüs, günde kaç ders, isteğe bağlı öğle arası). Sınıfın haftalık ders saatleri ve varsayılan dersliği Ders Programı → Oluşturucu'da girilir. Dersi kimin verdiği sınıf–öğretmen atamasından gelir; bir derse birden çok öğretmen atanmışsa en eski atama alınır.
2. **Üç senaryo:** dengeli (aynı ders güne yayılır), öğretmen dostu (öğretmenin geldiği gün azalır), sabah ağırlıklı (çok saatli dersler sabaha). Her birinde önizleme ve yerleşemeyen ders sayısı.
3. **Öğretmen uygunluğu yumuşak tercih.** Oluşturucu kaçınır; sıkışırsa sormadan koyar ve sonuçta "uygunluk dışı" işaretler. Elle girişteki "uyarı ama izin" kuralıyla aynı yön.
4. **Çakışana soru** yalnız hiç yerleşemeyen ders için (sınıf, öğretmen ya da derslik dolu, boş saat yok): boş bırak / saati azalt.
5. **Uygula = değiştir.** Seçilen sınıfların mevcut dersleri arşivlenir, yeni program yazılır; son uygulama "Geri al" ile döner. Hiçbir şey kendiliğinden programa yazılmaz.
6. **Derslik:** sınıfın varsayılan dersliği; aynı saatte iki sınıf aynı dersliğe düşmez. Laboratuvar gibi özel derslik sonra.
7. **Hesap tarayıcıda yapılır,** güvenlik sınırı tek "uygula" RPC'sidir (yetki ve çakışmayı baştan denetler, bir satır tutmazsa hiçbir şey yazılmaz). Hesap yalnız yöneticinin zaten okuyabildiği veriyle çalışır; sunucuya yük ve ücret getirmez, düz Postgres + tarayıcı olduğu için taşınabilir.

**Uygulama ayrıntısı (U3a):** Göç `20261224000000`. `lesson_timetables` (kurum başına tek satır) ve `class_weekly_hours` kilitli tablolar (RLS açık, politika yok); `classes.default_room_id` aynı kurumun dersliğine bağlı. Okuma ve yazma yalnız RPC ile ve yalnız yönetici: `lesson_timetable`, `set_lesson_timetable`, `schedule_generator_lessons`, `set_class_weekly_hours`, `set_class_default_room`. Zamanlanmış iş ve yeni bağımlılık yok.

**Uygulama ayrıntısı (U3b):** `client/src/education/scheduleGenerator.ts`. Her ders saati tek tek, en çok yüklü öğretmenden başlanarak en ucuz boş saate konur; yer yoksa önüne çıkan en çok iki ders başka bir boş saate taşınarak yer açılır; sekiz farklı sırayla denenir, en az ders dışarıda bırakan seçilir. Aynı girdi aynı programı verir (sabit tohum). Oluşturulmayan sınıfların var olan dersleri öğretmeni ve dersliği meşgul eder. **Bir sınıf bir günde aynı dersten en çok iki saat alır** (blok ders); üçüncü saat ancak başka yer yoksa konur — kurum sahibine sorulmadı, öğretmen dostu senaryoda aynı dersin bir güne dörder saat yığılmasını önlemek için eklendi (30 sınıf × 40 saatlik denemede sınırdan sonra yalnız 2 sınıf-gün üç saate çıktı, o da başka yer kalmadığı için). Ölçüm: 30 sınıf, 1200 ders saati, her senaryo 0,1 sn altında. Göç `20261225000000`: `generator_unavailability` bütün öğretmenlerin aralıklarını notsuz döndürür (yalnız yönetici).

**Uygulama ayrıntısı (U3c):** göç `20261226000000`. `apply_generated_schedule` tek işlemdir: seçilen sınıfların etkin dersleri arşive alınır, önerinin dersleri yazılır; sınıf, öğretmen ve derslik çakışmasını var olan tetikleyiciler denetler, tek satır tutmazsa hiçbir şey yazılmaz. Aynı kurumda iki uygulama aynı anda çalışamaz (işlem kilidi). Her uygulama `schedule_generator_runs`'a yazılır (kilitli tablo, yalnız RPC). **Yalnız son uygulama geri alınır:** yazılan dersler arşive, arşivlenenler programa döner; arada elle eklenen bir ders geri gelen bir dersle çakışırsa geri alma durur ve çakışmayı söyler. Eski programın sınıfı arşivlendiyse, dersi ya da dersliği kapatıldıysa ya da öğretmeni kurumdan çıkarıldıysa (üyelik askıda, rol öğretmen kalır; program tetikleyicisi yalnız role baktığı için bu denetim ayrıca yazıldı) geri alma durur ve neyin kapandığını adıyla söyler; kapalı bir şeye bağlı ders programa geri getirilmez. Aynı sebeple uygulama da çıkarılmış öğretmenli bir öneriyi reddeder. **Yerleşemeyen saat için soru** (yol haritasındaki "çakışana soru"; uygunluk dışı dersler karara uygun olarak sorulmaz): yönetici "boş bırak" ya da "haftalık saati yerleşen kadar azalt" seçer; azaltılan saatlerin eski değeri uygulama kaydında saklanır, geri al onu geri yazar. **Çevrim içi bağlantılar (U1) yeni derslere taşınmaz:** bağlantı program satırına bağlıdır, eski satırla arşivde kalır ve geri alınca döner; onay penceresi bağlantılı ders sayısını söyler. Öneri hazırlandıktan sonra program başka bir yerden değişirse (canlı güncelleme) öneri geçersiz sayılır, pencere kapanır ve "yeniden hazırlayın" yazar; eski öneri ekrandan yazılamaz. "Son uygulama" kartı da canlı güncellemeyle yenilenir; başka bir sekme bu arada geri alırsa açık "Geri al" penceresi kapanmaz, basılınca "zaten geri alındı" der. Uygunluk dışı dersler, U2'deki gibi Program sekmesinde öğretmene göre süzünce işaretli görünür.

**Alternatifler:** Kesin sınır (uygunluk dışına hiç koymamak) — önerilen buydu; kurum sahibi eksik ya da eski uygunluk girişinin programı kilitlememesini seçti. Yalnız boşlukları doldurmak — kötü bir programı düzeltemez. Çizelgeyi şablondan almak — şablonu olmayan kurumda oluşturucu çalışmazdı. Hesabı Edge Function'da yapmak — aşağıdaki düzeltmeye bakın.

---

### Karar: U2 öğretmen uygunluğu: "uygun değilim" aralıkları, uygunluk dışı ders yalnız uyarı, ders formu kaydetmeden önce uyarır

**Durum:** Kabul edildi, uygulandı · ROADMAP U2
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (dört soru soruldu; dördünde de önerilen seçildi)

**Bağlam:** Ders programında görünüm, düzenleme, şablon, vekil ve derslik zaten vardı; sınıf, öğretmen ve derslik çakışmasını veritabanı reddediyordu (20261029000000, 20261030000000) ama yönetici bunu ancak "Kaydet"e basınca görüyordu. Öğretmenin hangi saatlerde ders veremeyeceği hiç tutulmuyordu; pilot planı (2026-12-03) "öğretmen kendisi girer, yönetici düzeltir" dedi. U3 program oluşturucu bu bilgiye dayanacak.

**Karar:**

1. **Biçim: "uygun değilim" aralıkları.** Gün + saat aralığı, isteğe bağlı kısa not ("okulda dersim var"). Aralık girmeyen öğretmen her saatte uygun sayılır (tersi — yalnız uygun saatleri girmek — girmeyen öğretmeni her saate kapatırdı).
2. **Kim girer:** öğretmen kendisininkini (Ders Programı → Uygunluğum), yönetici herkesinkini (Ders Programı → Uygunluk).
3. **Uygunluk dışı ders yalnız uyarı.** Ders formunda turuncu uyarı çıkar, yönetici yine kaydedebilir; tetikleyici eklenmedi. Kesin engel programı kilitleyebilirdi.
4. **Öğretmenin değişikliği dersine denk gelirse yöneticiye bildirim** (uygulama içi, tür `schedule`, tıklanınca Ders Programı). Program kendiliğinden değişmez. Yöneticinin kendi girdiği aralık bildirim üretmez; uyarıyı ekranda görür.
5. **Kaydetmeden önce uyarı.** `schedule_entry_warnings` sınıf/öğretmen çakışmasını, dersliği ve uygunluğu tetikleyicilerin kullandığı cümlelerle önceden söyler; kural yine tetikleyicidedir.
6. **Görünüm:** yönetici programı bir öğretmene süzdüğünde ya da öğretmen kendi programına baktığında uygun olmadığı saatler üstte yazılır, tabloda taralı görünür, denk gelen derste "Uygunluk dışı" yazar.

**Uygulama ayrıntısı:** Göç `20261223000000`. `teacher_unavailability` kilitli tablo (RLS açık, politika yok); okuma ve yazma yalnız RPC ile. Denetim izi gün ve saati yazar, notu yazmaz. Zamanlanmış iş ve yeni bağımlılık yok.

**Alternatifler:** Yalnız tam gün — yarım günü anlatamaz. Kesin engel — öğretmenin eksik ya da eski girişi yöneticiyi kilitlerdi. Değişikliği öğretmene yasaklamak — öğretmen her değişiklikte yöneticiye sormak zorunda kalırdı.

---

### Karar: U1b öğretmenin çevrim içi odası: Ayarlar'da bir kez girilir, bağlantısı olmayan ders oradan açılır

**Durum:** Kabul edildi, uygulandı · ROADMAP U1
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent ("Ayarlara bir sekme eklesek kurum kendi Zoom bilgilerini oraya girse oradan çeksek olmaz mı" sorusu üzerine üç seçenek sunuldu; önerilen "öğretmen başına oda" seçildi)

**Bağlam:** U1'de bağlantı her ders saatine ayrı giriliyordu; 30 dersi olan bir kurumda bu 30 kez yapıştırmak demek. Kurum sahibi bilgilerin Ayarlar'dan bir kez girilmesini istedi.

**Karar:**

1. **Ayarlar → Çevrim İçi Ders.** Her öğretmenin kalıcı Zoom/Meet/Teams odası bir kez girilir. Yönetici kurumun bütün öğretmenlerini (ve programda dersi olan yöneticileri), öğretmen yalnız kendisini görür ve girer. Liste adresi döndürmez; "Oda kayıtlı / girilmedi" yazar.
   > **Sonradan düzeltme (2026-12-26):** yöneticinin bütün odalar listesi **Öğretmenler → Çevrim içi odalar**'a taşındı; Ayarlar → Çevrim İçi Ders artık yalnız öğretmenin kendi odası.
2. **Hangi adres açılır:** dersin kendi bağlantısı (U1) → yoksa o gün dersi veren vekilin odası → yoksa dersin öğretmeninin odası. Vekilin odası yoksa izinli öğretmenin odasına düşer.
3. **Saklama ve denetim U1 ile aynı:** `online_teacher_rooms` kilitli tablo; adres yalnız `join_online_lesson` ile ders saatinde ve yetkiliye döner; denetim izi adresi yazmaz.

**Uygulama ayrıntısı:** Göç `20261222000000`. `internal_online_lesson_url` üç kaynağı sırayla dener; `online_lessons` dönüşüne `has_own_link` eklendi (ders kartındaki pencere "bu ders öğretmenin odasını kullanıyor" diyebilsin). Bağlantı penceresi (`OnlineLinkDialog`) ders ve oda için ortak.

**Alternatifler:** Zoom hesabını API ile bağlamak (ORBIT toplantıyı kendisi açar) — kurumun Zoom gizli anahtarlarını saklamak gerçek şifreleme ister, yalnız Zoom'da çalışır, bir Zoom kullanıcısı aynı anda tek toplantı yönetir; pilot kurumun Zoom planı belli olunca ayrıca değerlendirilir. Tek kurum bağlantısı — aynı saatteki iki ders aynı odaya düşer.

---

### Karar: U1 çevrim içi ders: "Derse katıl" sunucuda denetlenir, bağlantı kilitli tabloda, yoklamaya yalnız ipucu

**Durum:** Kabul edildi, uygulandı · ROADMAP U1
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (dört soru soruldu; dördünde de önerilen seçildi)

**Bağlam:** Pilot planı (2026-12-03): Zoom bağlantısı sayfada durmaz; "Derse katıl" sunucuda yetki ve ders saatini denetleyip yönlendirir; uygulama içine gömme (Meeting SDK) reddedildi. ROADMAP satırı "bağlantı şifreli saklanır" diyordu; bu karar onu değiştirir (aşağıda).

**Karar:**

1. **Bağlantı her ders saatine.** Ders programının her satırının kendi bağlantısı olur (ör. 12-A Pazartesi 09:00 Matematik). Yönetici ya da o dersin öğretmeni ders programı kartındaki "Bağlantı ekle"den girer. Kaydedilen adres bir daha hiçbir ekranda gösterilmez; değiştirmek için yenisi yapıştırılır. Sınıfa ya da öğretmene tek bağlantı seçenekleri seçilmedi.
2. **Saklama: kilitli tablo.** Adres `online_lesson_links`'te durur; RLS açık, politika yok, yetki geri alındı (QR imza anahtarıyla aynı kalıp). Kullanıcıların hiçbiri okuyamaz; veritabanının tam kopyasını ele geçireni korumaz — yedekler zaten şifreli. Anahtarı panel sırrında duran gerçek şifreleme seçilmedi: ek sunucu fonksiyonu, panelde bir sır ve ders başında 30 öğrencinin aynı anda geçtiği bir ağ adımı getiriyordu; korunan şey bir toplantı bağlantısı.
3. **"Derse katıl".** Bugünkü derslerim panelinde ve ders programı kartında (bugünün dersinde) görünür. Basınca sunucu bakar: o sınıfa kayıtlı etkin öğrenci, ya da dersin öğretmeni ya da bugün o öğretmenin vekili; ders saatinde mi (başlangıçtan 10 dk önce – bitiş; bitişi yazılmamış derste 1 saat, Türkiye saati — QR yoklamayla aynı pencere). Geçerse adres döner, kişinin o dersteki ilk girişi kaydedilir, yeni sekme Zoom/Meet/Teams'e gider. Veli göremez, giremez.
4. **Yoklamaya yalnız ipucu.** Öğretmen yoklama ekranında öğrencinin altında "Çevrim içi derse girdi 19:02" görür; işareti yine kendisi koyar. Girip hemen çıkanı ayırmak mümkün olmadığından otomatik "geldi" seçilmedi.
5. **Zoom + Meet + Teams.** Yalnız bu üç sitenin https bağlantısı kabul edilir (alt alan adları dahil: `us02web.zoom.us`). Başka adres, benzer alan adı (`zoom.us.kotu-site.com`), `@` ile gizlenmiş başka site ve port reddedilir — sahte bir giriş sayfası öğrencilere dağıtılamasın. Kural sunucuda (`internal_online_url_is_allowed`); istemcideki kopya yalnız formda erken uyarı.

**Uygulama ayrıntısı:** Göç `20261221000000`. Zoom'un kendi API'si kullanılmaz; yalnız düz bağlantı (taşınabilirlik ve ücretsiz-önce). Ekranlara giden `online_lessons(satırlar)` adres döndürmez, yalnız "bağlantı var / girebilir / düzenleyebilir" bilgisini; çağırana açık olmayan satır listede hiç çıkmaz. Giriş izi `online_lesson_joins`'te kişi başına derste tek satırdır (tekrar basmak yeni satır yazmaz); tabloyu kimse doğrudan okuyamaz, yoklama ipucu `online_lesson_joins_for_session` ile yalnız yoklamayı alabilene döner. Bağlantı değişikliği denetim izine adres yazılmadan düşer (`online_lesson_link.updated` / `.removed`). Olağan durumlar (ders saati dışı, bağlantı yok, adres kurala uymuyor) `P0001` döner ve ekran hata kaydına yazılmaz. Yeni sekme tıklama anında açılır, adres gelince yüklenir; sonradan açılan pencereyi tarayıcının engelleyicisi durdurur.

**Bilinen ve kabul edilen açık:** derse giren öğrenci Zoom'un içinde toplantı numarasını görür ve başkasına verebilir. Bunu ORBIT engelleyemez; kurumun Zoom hesabında bekleme odası ve toplantı şifresi açılır (bağlantı penceresi bunu hatırlatır; ROADMAP "Kurum sahibinden beklenen").

**Alternatifler:** Meeting SDK ile gömme — 2026-12-03'te reddedildi (yük, bağlantıyı yine tam gizlemiyor). Zoom API ile her ders için toplantı açmak — kurum hesabı, OAuth ve ücretli plan gerektirir; pilottan sonra. Gerçek şifreleme — yukarıda 2. madde.

---

### Karar: U8 QR yoklama: 10 sn'de değişen imzalı kod, okutan hep "geldi", okutmayanı öğretmen bitirince "Gelmedi"

**Durum:** Kabul edildi, uygulandı · ROADMAP U8
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (dört soru soruldu; geç sayma dışında hepsinde önerilen seçildi)

**Bağlam:** Pilot planı (2026-12-03): elle yoklamanın yanında QR; ders saati, sınıf ve tek okutma sunucuda denetlenir; konum kullanılmaz.

**Karar:**

1. **Akış.** Öğretmen dersin yoklama ekranında "QR ile yoklama"yı açar; tahtada 10 saniyede bir değişen bir QR görünür. Öğrenci telefonunun kendi kamerasıyla okutur; ORBIT `/?yoklama=<kod>` açılır. Uygulamaya ayrı bir tarayıcı (kamera izni) eklenmedi.
2. **Okutan hep "geldi".** Önerilen "10 dk sonra geç" seçilmedi: geç kalanı öğretmen elle işaretler. Öğretmenin daha önce işaretlediği satıra okutma dokunmaz.
3. **Okutmayanlar.** "Yoklamayı bitir" turu kapatır ve işaretlenmemişleri ekranda "Gelmedi" yapar; **kaydetmez** — öğretmen listeye bakar, düzeltir, kaydeder. Otomatik iş yok.
4. **Oturumu kapalı telefon.** Oturum sekmeye özgü olduğu için (#132) kameranın açtığı sekmede öğrenci çoğu zaman giriş yapar. Kod sekme belleğinde bekler; öğrenci girince gönderilir, yeniden okutmaz.
5. **Bağımlılık:** QR'ı çizmek için `qrcode-generator` (MIT, kendi bağımlılığı yok) — kurum sahibi onayladı; kendimiz yazmak ~400 satır hata düzeltme kodu demekti.

**Uygulama ayrıntısı:** Göç `20261220000000`. İmza düz Postgres'te (pgcrypto HMAC-SHA256, 22 karakter) — sağlayıcıya özgü bir şey yok. Kod `q.<oturum>.<10 sn penceresi>.<imza>`; en çok bir pencere eski kabul edilir (≤ ~20 sn). 20 sn ile 2 dk arası eski kod yalnız oturum kod tahtada göründükten **sonra** açıldıysa kabul edilir (giriş jetonunun standart `iat` alanı): "okuttu, sonra giriş yaptı". İlk taslakta bunun için girişten önce kodu 2 dakikalık bir fişe çeviren oturumsuz bir fonksiyon vardı; şemadaki "anon hiçbir fonksiyonu çalıştıramaz" kuralını (`function_grants.test.sql`) bozduğu için birleşmeden önce bu yola geçildi — güvenlik aynı, oturumsuz uç yok. İmza anahtarı her turda rastgele üretilir ve `attendance_qr_rounds`'ta durur; tabloyu kimse okuyamaz (RLS açık, politika yok, yetki geri alındı). Tur kapanınca eski kodlar ölür; öğretmen ekrandan çıkarsa da tur kapanır. Açma ve katılım yalnız ders sürerken (başlangıçtan 10 dk önce – bitiş; bitişi yazılmamış derste 1 saat, Türkiye saati). Katılım: o sınıfa kayıtlı, etkin öğrenci üyeliği olan, arşivlenmemiş öğrenci; derste bir kez. Öğretmen ekranı açıkken liste 4 saniyede bir sunucudan tazelenir; öğretmenin değiştirdiği satıra dokunulmaz. Olağan durumlar (kodun süresi doldu, ders saati dışı) `P0001` döner ve ekran hata kaydına yazılmaz; yoksa geç okutulan her kod saatlik hata e-postasına düşerdi. Okutma sonucu ekrandayken "Gelişmeler" penceresi bekler (iki pencere üst üste biniyordu).

**Bilinen ve kabul edilen açık:** sınıftaki öğrenci kodu 20 saniye içinde arkadaşına iletebilir; arkadaş, kodu gördükten sonra giriş yaparak 2 dakika içinde kendi hesabıyla katılabilir. Konum kullanılmadığı için (KVKK: ek kişisel veri; iç mekânda yanılgı) bu kapatılamaz; öğretmen canlı sayıyı ("12 / 20 öğrenci katıldı") sınıftaki kişi sayısıyla karşılaştırır ve son sözü söyler.

**Alternatifler:** Uygulama içi kamera tarayıcısı — ikinci bağımlılık ve kamera izni; telefonun kendi kamerası yeterli. Öğretmenin telefonunu öğrencinin okutması (tersi) — sırada bekleme. Konum — reddedildi (yukarıda). Ders bitince otomatik "Gelmedi" — zamanlanmış iş ve öğretmenin son sözünü elinden alır.

---

### Karar: K1a öğretmenin branşı: kurumun ders listesinden, birden çok, öneri olarak; yalnız öğretmen rolü

**Durum:** Kabul edildi, uygulandı · ROADMAP K1 (K1a)
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent (tasarım "uygun"; listede olmayan dersin oradan eklenmesi "evet ekle"; yöneticiye branş verilmemesi kurum sahibinin kendi önerisi)

**Bağlam:** 2026-12-06 analizinde kurum sahibi "kurum sıfırdan kurulurken öğretmen oluştururken ders seçilsin, toplu aktarmada da buna uygun düzen olsun" dedi. Öğretmen eklerken yalnız ad, rol ve şube soruluyordu; sınıfa ders atarken öğretmen listesi ile ders listesi birbirinden habersizdi (Fizik için bütün öğretmenler çıkıyordu). Toplu aktarma yalnız öğrenci ve veli içindi. İş üç PR'a bölündü (K1a branş, K1b toplu öğretmen aktarma, K1c atamada öneri); K1b ve K1c hesap açmaya dokunduğu için yeni giriş düzeninden (G1) sonra yapılacak.

**Karar:**

1. **Branş, kurumun ders kataloğundan seçilir; bir öğretmenin birden çok branşı olabilir** (Matematik + Geometri). Ayrı bir "branş listesi" tutulmaz: ders programı, sınavlar ve atamalar zaten `subjects`'e bakıyor.
2. **Branş öneridir, kural değil.** Öğretmen branşı dışındaki bir derse de atanabilir; `class_teachers` ve `schedule_entries` üzerinde tetikleyici yok. K1c'de branştaki öğretmen önce gösterilir, o kadar.
3. **Yalnız öğretmen rolü.** Ders veren yönetici hesaplar arası geçişle öğretmen hesabından girer (kurum sahibi); yönetici hesabına branş verilmez, sunucu reddeder.
4. **Branşı yalnız yönetici değiştirir.** Yönetici herkesinkini, öğretmen yalnız kendisininkini okur (profil kartında "Branşları"); öğrenci ve veli okumaz.
5. **Listede olmayan ders seçicinin içinden eklenir.** Yazılan ad etkin bir dersle Türkçe harf farkı gözetmeden aynıysa yenisi açılmaz, o seçilir; tekilliği asıl veritabanı korur (`subjects_organization_name_key_idx`).
6. **Kurulu kurumlar boş başlamaz:** göç, etkin `class_teachers` atamalarından branşları doldurur (yerelde 42/42, kurum dışı eşleşme 0).
7. **Telefon bu PR'da yok.** Profildeki telefon kişinin kendi kurtarma telefonu; yöneticinin gireceği "kayıtlı telefon" G1'in doğrulama bilgisi olacak. İkisi karışmasın diye G1'e bırakıldı (tasarımdaki "isteğe bağlı Telefon" alanı oraya taşındı).

**Uygulama ayrıntısı (K1b, 2026-12-07):** Ayarlar → Veri içe aktarma'da öğrenci aktarmanın altında "Öğretmenleri toplu ekle". Dosyada yalnız "Ad Soyad" (ya da ayrı Ad + Soyad) ve "Branşlar" (virgül ya da noktalı virgülle) okunur; **telefon sütunu yok** (kurum sahibi, 2026-12-07: telefonun iki işi — mükerrer kontrolü ve ilk giriş — G1 ile düştü; kullanılmayan kişisel veri toplanmaz, öğretmen telefonunu Profil'den kendisi ekler). Mükerrer kontrolü yerine **aynı ad uyarısı**: kurumda ya da dosyada aynı adlı öğretmen olan satır varsayılan olarak seçilmez, yönetici isterse işaretler. Ders eşlemesi ve ad denetimi SQL'de (`preview_teacher_import`, yazmaz); bilinmeyen branş için yönetici "Yeni ders olarak aç / var olan derse eşle / Atla" seçer, yakın yazımda öneri ("Fizk" → "Fizik (bunu mu demek istediniz?)") önceden seçilidir — öneri istemcide, karar yöneticide. Hesaplar `create-member`'ın yeni `mode: "prepare"` kipiyle açılır (şifresiz, süresiz ilk giriş kilidi; yanıtta şifre yok): `create-members-bulk` bilerek ad almaz, yalnız var olan kayıtların kimliğini alır (keyfi hesap üretimine karşı); öğretmenin önceden kaydı olmadığı için o yol açılmadı, `create-member`'ın yönetici başına 60/saat sınırı bu korumayı sürdürür (dosyada en çok 100 öğretmen; 60'ı aşan kalan bir saat sonra yeniden yüklenir). Branşlar `set_teacher_subjects` ile verilir (göç `20270104000000`).

**Uygulama ayrıntısı (K1c, 2026-12-07):** sınıfın öğretmen atama penceresinde önce ders, sonra öğretmen seçilir; öğretmen listesinde "Bu dersin branşındakiler" grubu en üstte, sonra "Diğer öğretmenler" ve "Yöneticiler" — hiçbir seçenek kalkmaz (branş öneri). Branşta tek öğretmen varsa ders seçilince o önceden seçilir. "Branştan ata": sınıfın ders programında geçen ama öğretmeni atanmamış her ders için branştaki tek öğretmen önizlemede önerilir, yönetici işaretlediklerini atar; birden çok aday ya da aday yoksa sebebiyle gösterilir, o ders elle atanır. Kaynak ders programı: sınıfta okutulan derslerin tek listesi orası. Yalnız istemci; atama kuralı sunucuda (`enforce_class_teacher_is_eligible`), SQL değişmedi.

**Uygulama ayrıntısı:** Göç `20261228000000`. `teacher_subjects` kilitli tablo (RLS açık, politika yok, anon ve authenticated'a yetki yok); yalnız `teacher_subjects_of_organization` ve `set_teacher_subjects` ile okunur ve yazılır. Bileşik yabancı anahtarlar üyeliği ve dersi aynı kuruma bağlar; üyelik silinirse branş satırları da gider (kurum silme yolu). Arşivlenen ders listeden düşer ama satırı durur; ders geri açılırsa branş geri gelir. Askıdaki (kurumdan çıkarılmış) öğretmenin branşı görünmez ve ona branş verilemez. En çok 20 branş. Her değişiklik `teacher_subjects.changed` diye denetim kaydına yazılır; değişmeyen kayıt iz bırakmaz. Öğretmen eklerken branş, hesap açıldıktan hemen sonra ayrı bir çağrıyla kaydedilir; başarısız olursa hesap geri alınmaz (giriş bilgisi bir kez gösterilir), uyarı çıkar ve branş Üyeler'den verilir.

**Alternatifler:** Branşı serbest metin olarak tutmak — ders programı ve atamayla bağı kopardı, "Matematik"/"matematik" ayrı branş olurdu. Branşı kural yapmak (yalnız branşındaki derse atanabilir) — küçük kurumda bir öğretmenin iki-üç ders vermesi olağan; kural kurulumda engel olurdu. Branşı üye açma isteğine gömmek (`create-member`'a alan eklemek) — tek işlem olurdu ama hesap açan sunucu fonksiyonunun sözleşmesini değiştirirdi; K1b'de toplu aktarma zaten aynı iki adımı kullanacak.

---

### Karar: Plan 2026-12-06: tam sıra korunur, kapsam dondurulur; yeni maddeler S0, K2, Y, YZ0, C6

**Durum:** Kabul edildi · ROADMAP §4.27 "Sıra kararı (2026-12-06)"
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent ("uygundur"; "mevcut tam sırayı koruyalım"; "kapsamı daha fazla genişletmeyelim, bundan sonra sadece yol haritamızı izleyelim")

**Bağlam:** U3 bitince kurum sahibi U4'ü durdurup kapsamlı analiz istedi; analizden sonra aynı gün sekiz yeni başlık geldi (kurum kurulum süreci, görevlendirme ve yetki, K12Net karşılaştırması, dağıtım modeli, yazı ve dosya sınırları, Drive erişimi, yapay zekâ, süreç değerlendirmesi). Süreç değerlendirmesinde ajan iki risk söyledi: kapsam gerçek kurum olmadan büyüyor (canlıda henüz ders ataması yok) ve birleştirme canlıyı anında değiştiriyor. "İnce pilot" (zorunlular bitince pilota başlamak) önerildi.

**Karar:**

1. **Tam sıra korunur:** Faz 2'nin tamamı, Faz 3 sağlamlık ("daha kapsamlı test yaparak olası sorunları önleriz"), Faz 4 canlıya hazırlık, sonra C5 pilot. İnce pilot önerisi reddedildi.
2. **Kapsam dondurulur.** Yeni istek fazın ortasında sıraya girmez; §4.27 "Pilot sonrası" satırına yazılır. Yalnız güvenlik açığı ve bozulma araya girer.
3. **Faz 2'ye eklenenler:** S0 yazı ve dosya sınırları (güvenlik, küçük) · K2 kurum kurulum süreci · Y görevlendirme ve yetki (Faz 2 sonu; dört rol aynı kalır, ilk paket: ödemeleri görür/yönetir, tüm sınıfları görür, kurum geneline duyuru, ders programını düzenler; serbest rol editörü yok) · YZ0 yapay zekâ özelliklerinin yalnız demo arayüzü.
4. **Faz 4'e eklenen:** C6 kademeli yayın (eski 2.9).
5. **G1'de veli girişi:** aile tek numarayla ilk girişi yapar (öğrenci no + "Veliyim" + kurum ilk giriş kodu + kayıtlı telefon), sonra **kendi telefon numarasıyla** girer. Gerekçe: aynı öğrencinin iki velisi aynı numarayı paylaşınca kimin girdiği ayrılamıyordu; telefon ayırır ve kardeşleri kendiliğinden tek hesapta toplar.
   > **Sonradan düzeltme (2026-12-06):** aynı gün değişti — telefonla doğrulama ve velinin telefonla girişi düştü; veli öğrenci numarası + "Veli" seçimiyle girer, öğrenci başına tek veli hesabı. Kayıt: "G1 giriş ve hesap açma — kesin".
6. **Yapay zekâ (pilot sonrası, 6.6):** öğrenci profil analizi, yanlış defterindeki soruya benzer soru üretme (en çok 3), kurum profil analizi; dış API ile, sınırları ve ücretlendirmeyi kurum sahibi belirler. 6.6'nın koşulları geçerli (modele ad, telefon, TC gitmez; kurum başına bütçe sınırı). Demoda yalnız arayüz, düğme "demoda kullanılamaz" der.
7. **Pilot sonrasına yazılanlar:** 4.22 süreç takibi (hiçbir faza bağlı değildi), K12Net boşlukları (`.ai/RAKIP_KARSILASTIRMA.md`), telefon kamerasıyla optik okuma, çok veritabanlı "hücre" yapısı.
8. **Drive (U4):** erişim yalnız kuruma özel kurgulanacak; U4'ün tasarımı bununla başlar.

**Yanında düzeltilen kayıtlar:** A3 ve 5.7 bitmiş ama satırları güncellenmemişti (A3'ün beş alt işi ✅; 5.7'yi A3c-2 #569 yapmıştı) — ikisi de ✅.

**Alternatifler:** İnce pilot — gerçek geri bildirim daha erken gelirdi; kurum sahibi sağlamlık testlerini pilottan önce istedi. Yeni istekleri hemen sıraya almak — her gün sıra değişiyordu, bağlam ve takvim bozuluyordu.

---

### Karar: Formlar: girişsiz başvuru — şablon, KVKK onayı, başvuru kodu, 1 yıl saklama

**Durum:** Kabul edildi · ROADMAP U5 (U5a hazırlama + doldurma + yanıtlar, U5b sorgulama + öğrenciye çevirme + anket özeti)
**Tarih:** 2026-12-07
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi 2026-12-03'te bursluluk başvurusu, ön kayıt ve anket formları istedi: şablon + düzenlenebilir alan, girişsiz doldurma, robot doğrulaması, KVKK onayı, kodla başvuruyu görme, Excel, tek tıkla öğrenciye çevirme.

**Karar:**

1. **Yer:** Kayıt ve Ödemeler → Formlar (yalnız yönetici). Hazır şablonlar: bursluluk sınavı başvurusu, ön kayıt, memnuniyet anketi (isimsiz), boş form; alanlar düzenlenebilir (kısa/uzun yazı, telefon, e-posta, tek seçim, 1–5 puan, tarih; zorunlu işareti).
2. **Girişsiz doldurma:** tahmin edilemez paylaşım bağlantısı (`/form?k=<24 haneli anahtar>`). KVKK aydınlatma metni ve onay kutusu; onaysız yanıt yazılmaz. Robot doğrulaması ve hız sınırı. Gönderince 8 karakterlik başvuru kodu.
3. **Saklama:** yanıtlar **1 yıl** sonra kendiliğinden silinir (mevcut gece saklama temizliği; yeni zamanlanmış iş yok). Öğrenciye çevrilen yanıt öğrenci kaydında yaşar.
4. **Durum sorgulama (U5b):** başvuru kodu + telefonun son 4 hanesi.
5. **Sınırlar:** kurum başına en çok 20 açık form (50 form toplam), form başına 30 alan, form başına günde 500 yanıt, kaynak başına saatte 20 gönderim.

**Alternatifler:** Ayarlar'da ayrı kategori — başvuru kayıt işinin parçası olduğu için seçilmedi. Süresiz saklama — KVKK gereği süre kondu. Yalnız kodla sorgulama — kodu ele geçiren telefon bilmeden göremesin diye ikinci bilgi istendi.

**Uygulama ayrıntısı (U5a, 2026-12-07):** göç `20270109000000`, sunucu fonksiyonu `form-public` (`verify_jwt = false`). Tablolar kilitli (`forms`, `form_responses`, `form_submit_attempts`); yönetici RPC'leri (`forms_of`, `save_form`, `set_form_status`, `form_responses_of`, `set_form_response_status`), açık form ve gönderim yalnız service_role (`internal_public_form`, `internal_submit_form`) — oturumsuz çağrılabilen veritabanı fonksiyonu yok kuralı korunur. Yanıt yalnız formun tanımlı alanlarını, temizlenmiş olarak saklar (telefon tek biçim; tanımsız anahtar atılır); telefonun son 4 hanesi sorgulama için ayrıca tutulur. Adres `/form/<anahtar>` yerine `/form?k=` seçildi: barındırma yönlendirmeleri tek parçalı yolları tanıyor, iç içe yol için iki sağlayıcıda kalıp gerekecekti.

**Uygulama ayrıntısı (U5b, 2026-12-07):** göç `20270110000000`. Durum sorgulama ayrı `/basvuru` sayfasında (başarı ekranından "Durumu sorgula" bağlantısıyla, yalnız telefon alanı olan formlarda); `form-public` `status` eylemi robot doğrulamasından geçer, `internal_lookup_form_response` yalnız durum, formun adı, kurum ve tarih döndürür (ad, telefon, yanıt dönmez). Son 4 hane tahmin edilemesin diye kod başına saatte 10, kaynak başına saatte 20 deneme (aynı `form_submit_attempts` tablosu, `lookup_code` sütunu). "Öğrenciye çevir" yalnız bursluluk ve ön kayıtta; değerler yanıttan önerilir (`ogrenci`, `veli`, `veli_tel`; yoksa ilk kısa yazı ve ilk telefon), yönetici onaylar; öğrenci varsayılan şubeye sınıfsız açılır, aynı telefonlu veli kurumda varsa ona bağlanır; yanıt "Kabul" olur ve `converted_student_id` ile öğrenciye bağlanır; bir yanıt bir kez çevrilir. Anket özeti puan sorusu olan her formda (`form_rating_summary`).

---

### Karar: Kaynaklar: kuruma özel erişim — bağlantılar kilitli kasada, hassas belgeler ORBIT'e yüklenir

**Durum:** Kabul edildi · ROADMAP U4 (U4a bağlantılar, U4b yükleme)
**Tarih:** 2026-12-07
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi 2026-12-06'da istedi: "drive dosyalarına erişimi sadece kuruma özel şekilde kurgulayacağız". Drive ve YouTube'u uygulamanın içinde oynatmak "bağlantıya sahip herkes" paylaşımı ister (ya da izleyenin dosyaya izni olan Google hesabıyla oturum açmış olması); dershane öğrencilerinin kurum Google hesabı genelde yok. Video yüklemek depolama ve aktarımla ücretli plana iter (ücretsiz önce kararı).

**Karar:**

1. **Bağlantılar (A):** YouTube ("liste dışı") ve Drive / Dokümanlar / Slaytlar / E-Tablolar bağlantıları kilitli tabloda (`class_resources`) durur; ham bağlantı saklanmaz, yalnız video ya da dosya kimliği. Listeler bağlantı taşımaz; yalnız yetkili kişi "Aç" deyince sunucu oynatma adresini o an kurar (YouTube'un gizlilik kipi `youtube-nocookie.com`, Drive/Google önizlemesi). Ekleyene açık uyarı: bağlantıyı alan dışarı verebilir, hassas içerik bağlantı olarak eklenmez.
2. **Yükleme (C, U4b):** hassas belgeler (PDF, görsel) ORBIT'in kapalı deposuna yüklenir, yetkiliye kısa süreli imzalı bağlantı verilir; dosya başına 10 MB, sınıf başına 100 dosya.
3. **Kim:** sınıfın öğrencileri, sınıfın öğretmenleri (atama, rehberlik, bugün geçerli vekillik) ve yöneticiler görür; öğretmenler ve yöneticiler ekler/kaldırır. **Veli görmez.**
4. **Yer:** sınıf detayında "Kaynaklar" (personel); öğrencinin Sınıflar bölümü olmadığı için menüsünde yeni "Kaynaklar" bölümü (bütün sınıflarının kaynakları).
   > **Sonradan düzeltme (2026-12-26):** kurum sahibi yerel denemede kaynak eklemenin sınıf sınıf gezmeyi gerektirdiğini gördü. Öğretmen ve yöneticinin menüsüne de "Kaynaklar" eklendi: öğretmen kendi sınıflarının, yönetici bütün sınıfların kaynaklarını tek sayfada görür (sınıf/ders süzgeci, arama), bir kaynağı aynı anda birden çok sınıfa ekler (her sınıf için mevcut ekleme yolu ayrı çağrılır; belge her sınıfın klasörüne ayrı yüklenir), adını ve dersini düzenler, kaldırır. Göç `20270308000000` (`staff_class_resources`, `update_class_resource`); yetki kuralı değişmedi, veli yine görmez. Sınıf detayındaki bölüm yerinde kaldı.

**Alternatifler:** Google Workspace alan adıyla kısıtlı paylaşım — gerçekten kuruma özel ama her öğrencinin kurum Google hesabıyla oturum açmasını ister. Her şeyi yükleme (videolar dahil) — tamamen kuruma özel ama ücretli plana iter.

**Uygulama ayrıntısı (U4a, 2026-12-07):** göç `20270107000000`. CSP `frame-src`'e yalnız üç adres eklendi (`www.youtube-nocookie.com`, `drive.google.com`, `docs.google.com`). Sınıf başına en çok 200 bağlantı. Ekleme ve kaldırma denetim kaydında.

**Uygulama ayrıntısı (U4b, 2026-12-07):** göç `20270108000000`. Belgeler `class-files` kapalı deposunda, `class_resources`'ta `kind = 'file'` satırıyla (yalnız depo yolu, ad, tür, boyut). Depo kuralları `authenticated` olarak çalıştığı için kilitli tabloyu doğrudan okuyamaz; okuma kararı `internal_class_file_is_readable` yardımcısında (ilk taslak tabloyu doğrudan okuyordu ve öğrenciye "izin yok" veriyordu — pgTAP yakaladı). Belge oynatıcı penceresinde değil, ödev eki kalıbıyla yeni sekmede beş dakikalık imzalı bağlantıyla açılır (CSP'ye depo adresi çerçeve olarak eklenmedi). Kaldırma kaydı arşivler ve depo yolunu döndürür; istemci dosyayı depodan da siler — silinemezse kimse okuyamaz (kural arşivli kaydı okumaz), yalnız yer tutar.

---

### Karar: Kurum kurulum erişimi: platform operatörü kurumun kurulumunu süreli, denetlenen ve kurumun gördüğü bir hesapla yapar

**Durum:** Kabul edildi (yön) · uygulama K2'de, önce ayrıntılı tasarım · ROADMAP K2
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi yeni kurumların ilk kurulumunu (dersler, kullanıcıları içeri aktarma, ders programı) kendisinin yapmasını istedi; kurum sonra isterse ekler ve siler. 2026-08-23 kararı platform operatörünü kurum içeriğinden ayırıyor ("Platform operatörü ayrı bir eksendir…"); aynı kararın 6. maddesi bu ihtiyacı öngörmüştü: "kurum yöneticisinin onayladığı, süreli ve her okuması denetlenen ayrı bir mekanizma".

**Karar:**

1. Operatör, platform panelinden bir kurum için **süreli kurulum erişimi** başlatır. Süre boyunca kurumda **"ORBIT Kurulum" etiketli geçici bir yönetici üyeliği** olur; kurum onu Üyeler'de görür.
2. Her işlem kurum denetim kaydına operatörün adıyla düşer. Erişim "Teslim et" ile ya da süre dolunca kendiliğinden kapanır; kapandıktan sonra operatörün kurum içeriğine erişimi yine yoktur (2026-08-23 kararının 5. maddesi geçerli).
3. **Onay:** kurumla yapılan sözleşmede yazılı olur (operatör KVKK'da "veri işleyen"). Kurumun yöneticisi varsa erişimi görebilir ve kapatabilir.
4. **Kurulum sihirbazı** yönetici ekranındadır; hem operatör hem kurum yöneticisi kullanır, her adım gerçek durumu okur.
5. Süre, onay kaydının biçimi ve sihirbazın adımları K2'nin tasarımında kurum sahibine sunulur.

**Tasarım (2026-12-07, kurum sahibi onayladı):**

- **Sıra:** önce K2a sihirbaz, sonra K2b erişim; ayrı PR'lar.
- **Sihirbaz (K2a):** Ayarlar → Kurulum, 10 adım: kurum ve şubeler · ders saatleri · dersler · öğretmenler ve branşları · sınıflar · öğrenciler ve veliler · ders atamaları · haftalık saatler ve ders programı · ödeme planları · hesaplar ve ilk giriş. Sayımlar tek SQL fonksiyonundan (`organization_setup_status`, yalnız yönetici, yalnız sayı döner); elle "tamamlandı" yok. Velisi ya da ödeme planı olmayan öğrenci kurumun tercihi olabileceği için o iki adım ilk kayıtla tamamlanır, eksikler ayrıntıda yazar; branş, sınıf ataması, ders programı ve hesaplar eksiksiz olunca tamamdır. Genel Bakış'ta "Kurulumu tamamla (n/10)" kartı on adım bitince kaybolur. Kurum kodu afişi pilot sonrasına.
- **Erişim (K2b):** ayrı sentetik "ORBIT Kurulum" yönetici hesabı (operatörün kendi hesabı değil: denetim kaydında ayrılır, kapanınca silinir), "Kuruma geç" tek kullanımlık bağlantıyla. Varsayılan süre **7 gün, uzatılabilir** (uzatma denetlenir). Kapanış: operatör "Teslim et", kurum yöneticisi "Erişimi kapat" (sayfa üstü şerit ve Üyeler) ya da süre dolunca saatlik zamanlanmış iş; kapanınca açık oturumlar da kapanır. Başlatırken sözleşme bilgisi zorunlu, platform ve kurum denetim kayıtlarına düşer. Kurulum hesabının **yalnız iki yasağı** var: kurumu silme/kapatma ve başka yöneticiyi değiştirme (sunucuda); gerisi normal yönetici.

**Uygulama ayrıntısı (K2b, 2026-12-07):** göç `20270106000000`, sunucu fonksiyonu `setup-access`. Kurulum hesabı kapanınca **silinmez**: üyeliği askıya alınır, açık oturumları kapanır ve girişi kalıcı engellenir (`banned_until`). Tasarımdaki "hesap silinir" ifadesinden bilinçli sapma: kayıt kalınca kurumun denetim kaydındaki "ORBIT Kurulum (operatör)" adı korunur; kapanmış hesabın yine hiçbir erişimi yoktur. Kurum yöneticisi kurulum hesabını Üyeler'den çıkarırsa erişim kapanır (aynı yol). Kurumu kapatma/silme zaten yalnız operatördedir; "başka yöneticiyi değiştirme" yasağı üye çıkarma ve rol değiştirmede sunucuda uygulanır (yönetici yapma da dahil). "Kuruma geç" bu tarayıcıdaki platform oturumunu kurulum hesabına çevirir; operatör işi bitince çıkış yapıp platforma yeniden girer. Herhangi bir etkin operatör açık erişime geçebilir; her giriş kurumun denetim kaydına operatörün kimliğiyle düşer.

**Alternatifler:** Operatöre kalıcı "her şeyi okur" yetkisi — 2026-08-23 kararının gerekçesini (KVKK, "yazılımcılar öğrenci verisini göremez" satış cümlesi) yıkardı. Kurum yöneticisinin hesabıyla giriş yapmak (kimliğe bürünme) — kimin ne yaptığı denetim kaydında ayrılamazdı.

---

### Karar: Dağıtım modeli: tek kod, tek veritabanı (SaaS) kalır; tek bozulma herkese gitmesin diye kademeli yayın

**Durum:** Kabul edildi · ROADMAP C6 (= 2.9), pilot sonrası "hücre"
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent

**Bağlam:** Kurum sahibi sordu: yeni sürümler kurumlara adım adım nasıl verilecek, tek bir bozulmada bütün sistem çökmesin; yeni kurumlar geldikçe ayrı veritabanına mı geçilecek, SaaS mı, yoksa kurum kurum kurulum mu?

**Karar:**

1. **SaaS kalır:** tek kod, tek veritabanı, kurumlar satır düzeyinde güvenlik (RLS) ve bileşik anahtarlarla ayrık — bugünkü yapı.
2. **Kademeli yayın (C6, Faz 4):** `main` önce demoya gider, canlıya ayrı ve onaylı bir yayın adımıyla geçer; yeni özellik kurum bazında açılır (önce pilot kurum); göçler geri alınabilir biçimde yazılır; geri dönüş tatbikatı T4'te.
3. **Büyüyünce "hücre":** aynı kod, birkaç ayrı veritabanı projesi, her birinde belli sayıda kurum; bir hücredeki sorun ötekileri etkilemez, büyük ya da veri yerleşimi şartı olan kurum kendi hücresine alınır. Tetikleyici: kurum sayısı ya da sözleşme şartı (pilot sonrası).

**Gerekçe:** Kurum başına ayrı veritabanı, 160'tan fazla göçü her kurumda ayrı uygulayıp izlemek demek; iki kişilik ekip için bakım yükü taşınmaz. Kurum başına kurulum, her güncellemeyi her kuruma ayrı götürmek demek. Bugünkü asıl risk veritabanı paylaşımı değil, birleştirmenin canlıyı anında değiştirmesi; kademeli yayın bunu çözer.

**Alternatifler:** Kurum başına Supabase projesi — en güçlü ayrım, en yüksek bakım ve maliyet. Kurum sunucusuna kurulum — güncelleme ve destek yükü.

---

### Karar: G1 giriş ve hesap açma — kesin: herkese numara, kurumun sabit ilk giriş kodu, tek veli hesabı

**Durum:** Kabul edildi · G1a-1 uygulandı (göç `20261230000000`); G1a-2 ve G1b sırada · ROADMAP G1
**Tarih:** 2026-12-06
**Onaylayan:** Arda Bülent ("olabildiğince basit bir hale getirmeye çalışıyorum, çok fazla güvenlik düşünmeye şimdilik gerek yok"; "uygun, G1a'ya başla")

**Bağlam:** SMS yok. Toplu kurulumda kişi başı şifre dağıtmak kuruma yük. Ajanın önce önerdiği tasarım (kayıtlı telefonla doğrulama, kayıt isteği ve yönetici onayı, 5 yanlışta kilit, velinin kendi telefonuyla girişi) kurum sahibine fazla karmaşık geldi. Aynı gün "Plan 2026-12-06" kaydının 5. maddesi (velinin telefonla girişi, B seçeneği) bu kararla değişti.

**Karar:**

1. **Herkese 8 haneli giriş numarası** (kurum kodu + kişi kodu). Yönetici "Hesapları hazırla" der; şifre üretilmez, fiş basılmaz (G1a-2).
2. **Kurumun sabit ilk giriş kodu:** kurum açılınca rastgele üretilir; 6 karakter, karışan harfler yok (O/0, I/1). Yönetici her zaman görür (Ayarlar → Kurum), sızarsa değiştirir; şifresini belirlemiş olanlar etkilenmez. Kod ayrı, kilitli bir tabloda: kurum satırını bütün üyeler okuyabildiği için orada dursaydı "değiştirilen" kod da okunurdu.
3. **İlk giriş:** her zamanki formda numara + şifre yerine kurum kodu. Kod 6, şifre en az 8 karakter (küçük + büyük harf + rakam) olduğu için ikisi karışmaz; form bunu ayırır, tek robot doğrulama jetonu yeter. Tutarsa kişiye tek kullanımlık oturum açılır ve var olan zorunlu şifre belirleme ekranına düşer; **şifre sunucu kodumuzdan hiç geçmez.** Kişi şifresini koyduğu an kod o hesabı bir daha açmaz. **Kurum yöneticisi bu yoldan açılmaz.**
4. **Telefonla doğrulama, kayıt isteği ve kilit yok.** Biri başkasının hesabına girerse yönetici "İlk girişe döndür" der: hesap yeniden ilk giriş durumuna geçer ve **açık oturumları kapanır** (yoksa hesaba girmiş biri açık oturumunda yeni şifre koyup hesabı geri alırdı; yerelde ölçüldü: eski oturumla şifre koyma `session_not_found`). Geçici şifre üretme yedek yol olarak kalır; o da artık açık oturumları kapatır.
5. **Hız sınırı:** kaynak (IP özeti) başına saatte 300 — okulda bir sınıf aynı IP'den girer —, numara başına saatte 10. Robot doğrulaması kapıdan önce. Her ilk giriş denetim kaydında.
6. **Veli (G1b):** öğrenci başına **tek veli hesabı** (iki veli vazgeçildi: "gereksiz şişirir DB'yi"). Öğrencinin Ayarlar'ından ya da yöneticinin öğrenci detayından "Veli hesabı oluştur": ad + telefon. Giriş: öğrenci numarası + "Veli" seçimi + ilk şifre olarak telefon, ardından şifre belirleme. Telefon, aktarmadaki veli kaydıyla eşleşirse o kayda bağlanır. "Hesapları hazırla"da isteğe bağlı "velileri de hazırla".
7. **G1a-2:** iki ayrı Excel (öğretmen; öğrenci), başlarında kurum kodu; "Hesapları hazırla" için hız sınırı genişletilir; aktarmada eksik sınıflar "oluşturulsun mu?"; "Öğrenci No" sütununda TC kimlik numarası biçimi görülürse kaydedilmez (dosya tarayıcıda okunur, yalnız beş alan sunucuya gider — TC zaten gitmez; bu, yanlış sütun eşlemesine karşı).
8. **Var olan hesaplar etkilenmez.** Şifresini henüz belirlememiş eski hesaplar (geçici şifresi süresi dolmuş olsa bile) de kurum koduyla ilk girişini yapabilir; o an süresi kalkar.

**Kabul edilen risk:** kurum kodunu ve bir numarayı bilen biri, o kişi şifresini koymadan hesabına girebilir. PLATFORM_SETTINGS §5'te kayıtlı.

**Uygulama ayrıntısı (G1a-2, 2026-12-06):** "Toplu hesap aç" → "Hesapları hazırla": `create-members-bulk` `prepare` kipinde şifre üretip göstermez, hesabı süresiz ilk giriş kilidiyle açar (göç `20261231000000`); fiş ve "not aldım" adımı kalktı. Saatlik sınır 30 → 100 çağrı (çağrı başına 10 öğrenci). Velilerin ilk girişi G1b'de geleceği için bu kipte velilere hesap açılmaz. Ayarlar → Hesaplar: kurumun kodu (Kurum bölümünden buraya taşındı, tek yer), öğretmen ve öğrenci sayıları, "henüz girmeyenler" listesi, iki liste. **Listeler `.xlsx` değil, Türkçe Excel'de doğrudan açılan CSV:** yeni bağımlılık eklenmedi (`turkishCsv.ts`: noktalı virgül, BOM, formül enjeksiyonu koruması); başlarında kurum, giriş adresi ve ilk giriş kodu yazar. Demo sitesinde "Şifre sıfırla", "Kodu değiştir" ve "Hesapları hazırla" kapalı görünür (sunucu demoda örnek hesapların şifresini zaten kilitliyor; önceden düğme açık görünüp hata veriyordu).

**Uygulama ayrıntısı (G1a-3, 2026-12-06):** eksik sınıf için ayrı bir soru penceresi yerine aktarmanın var olan sınıf eşleme listesine üçüncü seçenek kondu: "+ Yeni sınıf olarak aç" (var olan sınıf / sınıfsız / yeni). Seçilen sınıflar kayıtla aynı işlemde, kurumun varsayılan şubesinde açılır; "12-C" ve "12-c" tek sınıftır; önizleme açılacakları adıyla söyler; seçilmezse bugünkü gibi satır hatasıdır. Sınıfın dersi ve öğretmeni sonra Sınıflar'dan eklenir (K1c). TC denetimi `import_students`'ta (kural tek yerde, önizleme ve kayıt aynı): "Öğrenci No" 11 hane ve TC'nin 10./11. hane kuralına uyuyorsa satır reddedilir; kurala uymayan 11 haneli numara geçer. Fonksiyonun imzası değiştiği için eski tanım kaldırıldı (`drop function`); üç argümanlı çağrı varsayılanla aynı davranır (göç `20270101000000`).

**Uygulama ayrıntısı (G1b-1, 2026-12-06):** velinin hesabı kendi giriş numarasıyla açılır (bugünkü veli hesapları gibi, "Kendi hesabım"la da girebilir); öğrencinin numarasıyla giriş için giriş ekranında "Veli olarak" seçilir. Şifre alanında yalnız rakam varsa telefonla ilk giriş denenir (şifre kuralı harf istediği için ikisi karışmaz), yoksa tarayıcı velinin giriş adresini `first-login`'e sorar ve şifreyle Supabase'e kendisi girer — şifre bizim kodumuzdan geçmez. Adres sorgusu robot doğrulaması istemez: Turnstile jetonu tek kullanımlıktır ve ardından gelen şifreli girişte Supabase'in kendi doğrulaması onu harcar; sorgu yalnız sistem içi adresi döndürür ve ilk giriş denemeleriyle aynı hız sınırını paylaşır. Telefon kurumdaki bir veli kaydıyla eşleşirse o kayıt kullanılır (ad farklıysa ret); o velinin hesabı zaten varsa (kardeş) yeni hesap açılmaz, öğrenci ona bağlanır. "Velileri de hazırla" toplu hesap açma fonksiyonunu değiştirdiği için ayrı PR'a (G1b-2) bırakıldı (göç `20270102000000`).

**Uygulama ayrıntısı (G1b-2, 2026-12-07):** "Hesapları hazırla"da "Velileri de hazırla" kutusu; sunucu (`create-members-bulk`, hazırla kipi) öğrenci başına en çok bir veli hazırlar: telefonu kayıtlı ilk veli (ad sırasıyla). Öğrencinin hesaplı bir velisi varsa ya da aynı istekte bir veli seçildiyse diğerleri atlanır; kardeşlerin ortak velisine tek hesap açılır. Velinin girişi öğrencinin numarasıyla olduğu için öğrencinin hesabı yoksa veli atlanır; telefonsuz veli "telefonu kayıtlı değil" diye raporlanır. Kutu işaretliyken diyalog hesabı olan öğrencileri de listeler ("hesabı var"): G1a-2 ile öğrencilerini zaten hazırlamış kurum velileri sonradan hazırlayabilsin diye düğme, hesapsız öğrenci kalmasa da görünür. Sonuç tablosu veli satırında girişi "öğrenci no + telefon" diye gösterir.

**Alternatifler:** Telefonla doğrulama + kayıt isteği + kilit — daha güvenli, kurum sahibi karmaşık buldu. Kurum kodundan türetilen ortak şifre ("user1000") — tahmin edilebilir, kod değiştirilemez. Kurum kodunu kurum satırında tutmak — bütün üyeler okurdu.

---

### Karar: Görüşme haftası: arayüz ve demo önce

**Durum:** Kabul edildi · ROADMAP §4.27 "Sıra kararı (2026-12-07)"
**Tarih:** 2026-12-07
**Onaylayan:** Arda Bülent ("yeni yol haritası oluşturalım"; "yapabildiğimiz hepsini yapalım")

**Bağlam:** Faz 2'de U5'e kadar her şey bitti (#610–#620). Kurum sahibinin bu hafta kurumlarla görüşmeleri var; ilki 1–2 gün içinde. Kitle karışık: kurum sahibi/müdür, öğretmen, yatırımcı. Gösterim demo sitesinden yapılacak. Sıradaki iş Y (görevlendirme ve yetki) en geniş etki alanlı, altyapı ağırlıklı bir işti; görüşmede görünen değeri düşüktü.

**Karar:**

1. **Görüşme haftası her şeyin önüne alınır:** GH1 demo ortamı dolu ve güncel → GH6 görüşme senaryosu → GH2 ilk izlenim → GH4 yapay zekâ ekranları (eski YZ0) → GH3 görsel cila turu → GH5 görevlendirme ekranı → GH7 tanıtım sitesi (eski S1). Her biri ayrı PR; GH6 koda girmez.
2. **Ağırlık arayüzde:** ayrıntı ve teknik derinlik görüşmelerden sonraya. Ama güvenlik sınırı gevşetilmez: yetki sunucuda kalır, kilitli tablolar kilitli kalır, sahte veri canlıya girmez.
3. **GH5 yalnız görünen yüz:** yönetici görevi tanımlar ve kaydeder; görev, Y'nin yetki altyapısı gelene kadar ek yetki vermez ve ekran bunu açıkça söyler. Böylece yarım bir yetki sistemi canlıya çıkmaz.
4. **Görüşmelerden sonra:** Y, ardından Faz 3 ve Faz 4, sonra C5 pilot — 2026-12-06 kararının sırası geçerli.
5. **Aynı gün eklenenler:** GH1b demoda okundu yazılmaz (#574; seçenekler: yalnız tarayıcı sekmesinde tutmak / demo veritabanında saatlik sıfırlama / dokunmamak — ilki seçildi, zamanlanmış iş eklemez); GH8 "Sınavım" kartı (4.22 öne alındı; seçenekler: kart / kart + kilometre taşları / yalnız öğretmen girer — kart seçildi; öğretmenin hedef neti ile tek kayıt); GH3'e #570 ve #577 (giriş ekranında logo karesi **siyah**, bilgisayardaki gibi).

**Uygulama ayrıntısı (GH8, 2026-12-07):** göç `20270112000000`. `student_exam_goals` (öğrenci başına bir satır: sınav türü YKS/LGS/KPSS/ALES/DGS/YDS/diğer, ek ad, tarih, hedef okul ve bölüm) yalnız `save_my_exam_goal` ile ve **yalnız öğrencinin kendisi** tarafından yazılır; okuma `students` okuma kuralıyla (öğrenci, velisi, öğrenciyi gören personel). Hedef net ikinci kez tutulmaz: aynı RPC `student_targets`'ın toplam satırını günceller (öğretmenin Takip'te yazdığıyla tek satır; son yazan geçerli, iz `audit_row_change`'te). Hedef net boş bırakılırsa mevcut hedef silinmez. Kart (`exam_goal_of`, çağıranın yetkisiyle) öğrenci ve veli Genel Bakış'ında, personelde Takip → öğrenci profilinde; geri sayım, hedefe kalan net, son 6 deneme.

**Uygulama ayrıntısı (GH5, 2026-12-07):** göç `20270113000000`. `staff_duties` kilitli (RLS açık, yetki yok); yalnız `staff_duties_of`, `assign_staff_duty`, `remove_staff_duty` ile ve yalnız kurum yöneticisi. Görev: ödemeleri görür / yönetir, tüm sınıfları görür, kurum geneline duyuru, ders programını düzenler; kapsam kurum ya da şube; isteğe bağlı bitiş günü; yalnız etkin öğretmene; aynı görev ikinci kez verilemez; geri alma arşivler; ikisi de `audit_events`'e düşer. **Hiçbir RLS kuralı ve başka hiçbir fonksiyon tabloyu okumaz** — pgTAP bunu ölçer; Y yetkiye bağladığında o test bilinçli olarak güncellenir. Ekran (Ayarlar → Görevlendirme) bunu baştaki notla söyler. Kurum boşaltmada içerik tablosu olarak temizlenir.

> **Sonradan düzeltme (2026-12-26):** ekran **Öğretmenler → Görevlendirme**'ye taşındı. Tabloyu okuyan fonksiyonlara `teacher_directory` eklendi (yalnız yönetici, görev adlarını gösterir, yetki vermez); pgTAP izin listesi buna göre güncellendi.

> **Sonradan düzeltme (2026-12-11, Y1):** "hiçbir kural tabloyu okumaz" artık doğru değil. Tabloyu yalnız görev çekirdeği okur (`current_user_valid_duties`, `my_staff_duties`); ödeme kuralları çekirdeği çağırır, tabloyu değil. pgTAP testi (`staff_duties.test.sql` #12) buna göre güncellendi: izinli fonksiyon listesi dışında hiçbir kural ve fonksiyon tabloyu okumaz.

**Sonradan düzeltme (GH7, 2026-12-07):** tanıtım sitesindeki "demo isteği" formu (platform panelinde liste olarak seçilmişti) yapılmadı. Kurum sahibi yerine demo sitesinin bir **kapı** arkasına alınmasını istedi: _"demo isteği gelmesinden ziyade demo sitesine bir login paneli yapalım, login şifresi ve adı olan demo'ya erişebilsin, demonun login ekranı da dahil"_. Seçenekler: kişi başı ayrı hesap / herkese tek ortak → **tek ortak**. Tanıtım sayfası **kaldı** (formsuz; "Demoya giriş" kapılı demoya gider). Uygulama: `orbit-demo` Worker'ı her istekte önce `cloudflare/demo-kapisi.ts`'i çalıştırır; ad, şifre ve imza anahtarı Worker sırrı (kurum sahibi girer); biri eksikse kapı kapalı kalır; çerez imzası şifreye bağlı, şifre değişince herkes çıkar; yalnız `/surum.json` açık. Tanıtım: ayrı `orbit-tanitim` Worker'ı, düz HTML, betik/form/dış kaynak yok. Aynı gün Vercel'in Git bağlantısının kesilmesine karar verildi (PLATFORM_SETTINGS §3.13).

**Alternatifler:** Plana devam (Y'nin tasarımı) — görüşmeye yetişmez, gösterilecek bir şey üretmezdi. GH5'i tam yetkiyle yapmak — en geniş etki alanlı iş 1–2 güne sıkışır, güvenlik riski taşır.

---

### Karar: ORBIT e-postası: destek@orbitk12.com, gönderim Resend, gelen posta Cloudflare

**Durum:** Kabul edildi · uygulandı (#641, panel ayarları PLATFORM_SETTINGS §3.15)
**Tarih:** 2026-12-11
**Onaylayan:** Arda Bülent (_"destek maili aç, sitede iletişim kısmına maili ekle ve sistemde benim e postam yerine orbit postasını ekle"_; sağlayıcı sorusuna **Resend**, yönlendirme hedefi sorusuna _"Cloudflare hesabımın adresi"_)

**Bağlam:** 2026-10-13 kararı gönderimi kurum sahibinin kişisel Gmail'ine bağlamış, "ORBIT adresi alınınca değiştirilir" demişti. `orbitk12.com` 2026-12-07'de alındı. Kişisel adresten gelen şifre bağlantısı oltalamaya güvenmeyi öğretir (§7); postalar Spam'e de düşüyordu.

**Karar:**

1. **Tek adres: `destek@orbitk12.com`.** Hem sitedeki iletişim adresi hem sistem postalarının göndereni. Ayrı `noreply@` açılmadı: yanıtlanan sistem postası da desteğe düşsün.
2. **Gelen posta Cloudflare Email Routing** ile kurum sahibinin Gmail'ine yönlenir. Ücretsiz, alan adı zaten Cloudflare'de; posta kutusu barındırılmaz.
3. **Giden posta Resend** üzerinden, standart SMTP ile (`smtp.resend.com:465`). Kodda değişiklik yok; AGENTS.md kısıt 6'ya uygun — sağlayıcı değişirse yalnız `SMTP_*` ve panel ayarı değişir. Bölge AB (İrlanda); veri yerleşimi kararına (Frankfurt) yakın, AB içinde.
4. **SPF/DKIM/DMARC** kuruldu; DMARC şimdilik `p=none` (gözlem).
5. **Resend'e Cloudflare yetkisi (OAuth) verilmedi;** DNS kayıtları elle eklendi. Bir sağlayıcıya alan adının bütün DNS'ini yazma yetkisi vermek gerekmiyordu.

**Reddedilen:**

- _Gmail'de kalmak_ — gönderen kişisel adres kalır, Spam sorunu sürer.
- _Google Workspace / Zoho posta kutusu_ — kullanıcı başı ücret ya da ayrı hesap; şimdilik gelen postayı okuyan tek kişi var, yönlendirme yetiyor.
- _Brevo / Mailjet_ — ikisi de olurdu; kurum sahibi Resend'i seçti (kurulumu en kısa, ücretsiz katmanı pilota yeter: günde 100, ayda 3.000).

**Sonuç:** canlıda giriş/şifre postaları `ORBIT <destek@orbitk12.com>` adından gidiyor (denendi). Gmail uygulama şifresi artık kullanılmıyor; kurum sahibi Google hesabından iptal edebilir.

---

### Karar: Y görevlendirme yetkiye bağlanır: tek denetim fonksiyonu, rehber salt okur, ödemede günlük işler, duyuru kurum geneli, oluşturucu yalnız kurum kapsamında

**Durum:** Kabul edildi · tasarım (uygulama Y1–Y3 PR'larında) · **uygulandı** (Y1 #643, Y2 #644, Y3a #645, Y3b #646, Y3c #647; 2026-12-11)
**Tarih:** 2026-12-11
**Onaylayan:** Arda Bülent (dört soruda önerilen seçenekler; tasarıma _"uygun, devam et"_)

**Bağlam:** GH5 (#629) görev kaydını ve ekranını kurdu ama bilinçli olarak yetki vermedi: `staff_duties`'i hiçbir kural okumuyor. Beş görev var: `payments_view`, `payments_manage`, `all_classes`, `org_announcements`, `schedule_edit`; kapsam kurum ya da şube, isteğe bağlı bitiş günü. Yetki bugün SQL'de, kurallarda ve fonksiyonlarda; öğretmenin sınıf görme kuralı (`current_user_teaches_class` / `current_user_visible_class_ids`) 60'tan fazla yerde kullanılıyor.

**Karar:**

1. **Tek denetim fonksiyonu.** Görevin geçerli olduğu kurumları (şubesiz görev) ve şubeleri sorgu başına bir kez hesaplayan fonksiyon(lar) — mevcut `current_user_*_ids()` dizi kalıbıyla. Geçerli görev = arşivlenmemiş, `ends_on` bugünden önce değil (`orbit_today()`), üyelik etkin ve `teacher`, şifre kilidi kapalı. Kurallara "…ya da görevli öğretmen" dalı eklenir; geri alma ve süre bitimi aynı anda etkili olur. İstemci "görevlerim" listesini yalnız menüyü göstermek için okur.
2. **Ödemeler — günlük işler.** `payments_view`: kapsamdaki öğrencilerin ödeme planı ve taksitleri okunur. `payments_manage` (görmeyi de kapsar): plan açar/düzenler, taksit ekler, ödendi işaretler. **Plan arşivleme ve kurumun hatırlatma ayarı yöneticide kalır.** Öğretmen menüsüne yöneticinin Ödemeler ekranı, yetkisiz düğmeler gizli olarak eklenir. Şube kapsamı öğrencinin şubesine göre.
3. **Tüm sınıflar — yalnız görür.** Kapsamdaki bütün sınıfların öğrencileri, yoklaması, ödevleri, sınav sonuçları ve programı okunur; Takip ve Raporlar açılır. **Yazma kuralları değişmez**: yoklama, ödev, not yalnız okuttuğu ya da vekil olduğu sınıfta.
4. **Duyuru — kurum geneli, kendi duyurusu.** Duyurular şubeye ayrılmadığı için bu görev **yalnız bütün kurum kapsamıyla** verilir (`assign_staff_duty` şubeli isteği reddeder, ekranda şube seçimi kapanır). Öğretmen kurum geneli (`class_id is null`) duyuru yazar; yalnız kendi yazdığını düzenler/kaldırır.
5. **Ders programı — oluşturucu yalnız kurum kapsamında.** Kapsamdaki sınıfların programını düzenler ve şablon uygular. Program oluşturucu ve geri alma yalnız şubesiz görevde. Kurum çizelgesi (ders saatleri) ve derslik ayarları yöneticide.
6. **Kayıt ve gizlilik.** Görevle yapılan yazma mevcut denetim kaydına yapanın üyeliğiyle düşer. Ödeme bilgisinin öğretmene açılması kişisel veri açısından hassastır; yalnız yönetici, kişi kişi verir ve verilişi kayda geçer (GH5).
7. **PR sırası:** **Y1** çekirdek + ödemeler → **Y2** tüm sınıflar (en geniş, tek başına) → **Y3** duyuru + ders programı. Her PR'da pgTAP ile yedi durum: görevsiz red, görevli kabul, başka şube red, süresi geçmiş red, geri alınmış red, başka kurum red, salt okuma görevinde yazma red. GH5'in "tabloyu hiçbir kural okumaz" testi Y1'de bilinçli olarak güncellenir. Görev ekranının "henüz yetki vermez" notu modül bağlandıkça daralır. Arayüz değişen her PR'da telefon kontrolü.

**Reddedilen:**

- _Görevliye gizli ikinci bir yönetici üyeliği_ — kural yazmadan çalışırdı ama "ödemeleri görür" diyen göreve bütün yönetici yetkilerini verirdi.
- _Yetkiyi oturum anahtarına (JWT) yazmak_ — geri alınan görev, oturum yenilenene kadar (bir saate kadar) sürerdi.
- _Rehbere yazma yetkisi_ — "kim girdi" karışır; başkasının sınıfında yazma işini vekil öğretmen özelliği zaten yapıyor.
- _Duyurulara şube eklemek_ — bütün duyuru görme kuralları değişirdi; Y'yi büyütür, istenirse pilot sonrası.
- _Serbest rol editörü_ — Plan 2026-12-06'da reddedildi; dört rol aynı kalır.

**Uygulama ayrıntısı (Y1, 2026-12-11):** göç `20270114000000`.

- **Çekirdek:** `current_user_valid_duties(text[])` geçerli görevlerin (kurum, şube) çiftlerini verir — sahibi çağıran, üyelik etkin ve öğretmen, görev arşivlenmemiş, bitiş günü geçmemiş (`orbit_today()`), ilk giriş şifresi değiştirilmiş. `current_user_duty_student_ids(text[])` kapsamdaki öğrenci kimliklerini dizi olarak verir (şubesiz görev kurumun hepsini, şubeli görev o şubeyi ve şubesiz öğrencileri). `my_staff_duties(kurum)` arayüze kendi görevlerini söyler.
- **Ödemeler:** `payment_plans_select` ve `current_user_visible_payment_plan_ids()` görüntüleme/yönetme görevini de kabul eder; taksit okuma bu fonksiyon üzerinden kendiliğinden açılır. Yazma için dört ayrı izin kuralı (`*_duty`): plan ekleme ve güncelleme yalnız `archived_at is null` ile — görevli arşivleyemez; taksit ekleme ve güncelleme yönetilen planlarda. Dördü de ilk giriş kilidini kendisi denetler (`password_lock_boundary` kapısı). `save_payment_plan` çağıranın yetkisiyle çalıştığı için görevliye kendiliğinden açıldı. Özet sayılar (`payment_overview_counts`) ve hatırlatma ayarı yöneticide kaldı.
- **Öğrenci tablosu bilerek açılmadı:** ilk denemede `students_select` genişletildi; bu, görevli öğretmenin Öğrenciler, Yoklama ve Raporlar sekmelerine sınıfı dışındaki öğrencileri sokuyordu — bu Y2'nin ("tüm sınıfları görür") işi. Bunun yerine `payment_duty_students(kurum)` yalnız kimlik, ad ve şube döner; ödeme listesindeki ad ve plan formunun öğrenci seçimi buradan gelir.
- **Arayüz:** ödeme görevi öğretmenin menüsüne Kayıt ve Ödemeler'i ekler (`availableEducationSections(rol, görevler)`); yönetme görevinde Yeni plan, plan düzenleme ve ödendi işaretleme görünür, Planı Arşivle görünmez (`dutyAccess.ts`, `useMyDuties.ts`). Bunlar yalnız deneyim; karar SQL'de. Görevler okunamazsa liste boş kalır, sekme açılmaz.
- **Ölçüm:** pgTAP `staff_duty_payments.test.sql` (20 iddia: kendi görevleri, görüntüleyen, şube kapsamı, yöneten, süresi geçmiş / kaldırılmış / şifre kilitli görev reddi); tam pgTAP 2163 iddia geçti. Yerelde örnek kurumda görevli ve görevsiz öğretmen API'den karşılaştırıldı; görev kaldırılınca da görevli öğretmenin öğrenci tablosundan gördüğü sayı aynı kaldı (5).

**Uygulama ayrıntısı (Y2, 2026-12-11):** göç `20270115000000`.

- **Neden yardımcılar genişletilmedi:** öğretmen kapsamı yardımcıları (`current_user_taught_student_ids`, `current_user_teaches_class`…) yazma kurallarında da kullanılıyor (takip notu, hedef, yoklama, ödev, sınav). Onları genişletmek görevliye yazma da açardı. Bunun yerine yeni diziler: `current_user_duty_class_ids` (kapsamdaki arşivsiz sınıflar; şubeli görevde o şube + şubesiz sınıflar) ve `current_user_duty_class_student_ids` (bu sınıflarda etkin kaydı olan öğrenciler — sınıfsız öğrenci girmez).
- **Okuma kuralları (13):** öğrenci, sınıf, sınıf kaydı, yoklama oturumu ve kaydı, ödev ve teslim, sınav sonucu / bölüm sonucu / girmedi / optik cevap, ders programı, takip notu. Her birine yalnız görev dalı eklendi; metnin geri kalanı önceki göçün aynısı (göç bir betikle mevcut metinden üretildi). Tabloda tek okuma kuralı kalıbı korundu.
- **Okuma fonksiyonları (12):** raporlar, takip, devam/ödev/sınav özetleri, sınıf personeli adları ve `current_user_sees_exam` okuma kapsamına (`current_user_reads_class` / `_student`, `current_user_read_class_ids` / `_student_ids`) geçti. Takip notu listesinde görevli notları görür, `can_edit` okutmaya bağlı kaldı. Yazma fonksiyonları (`record_*`) ve öğretmenin kendi derslerini sayanlar (`my_lessons_today`, `teacher_overview_counts`) bilerek değişmedi. Ödev dosyaları ayrıca açılmadı: dosya okuma ek kaydının görünmesine bağlı.
- **Kapsam dışı (dar olan seçildi):** veli kayıtları ve bağları, sınıf akışı (Gelişmeler), yanlış soru defteri. Rehberin veli iletişimine ihtiyacı çıkarsa ayrı karar.
- **Arayüz:** görevli öğretmen okutmadığı sınıfları görür ama yazma düğmeleri yalnız okuttuğu kapsamda: `my_teaching_scope` → `teachingScope.ts` + `teachingScopeContext.ts`. Ödev oluşturma, sınav ve akış formlarının sınıf seçimi, ödev Düzenle/Arşivle, teslim işaretleme, sınav düzenleme / sonuç / girmedi, takip notu ekleme ve hedef düzenleme bu kapsama bağlı. Yoklama geçmişinin sınıf listesi de (açtığı form düzenlenebilir); görevli yoklamayı raporlardan ve öğrenci panelinden görür. Kapsam okunurken düğmeler kapalı.
- **Ölçüm:** pgTAP `staff_duty_classes.test.sql` (21 iddia: bütün kurum ve şube kapsamı, kayıtsız öğrenci ve arşivli sınıf görünmez, rapor fonksiyonu sayar, veli kapalı, yoklama / ödev / takip notu / sonuç yazılamaz, görevsiz / ödeme görevli / süresi geçmiş / geri alınmış / şifre kilitli reddedilir); tam pgTAP 149 dosya, 2183 iddia geçti.

**Uygulama ayrıntısı (Y3a, 2026-12-11):** göç `20270116000000`.

- **Ne açar:** kurum geneli duyuru görevi olan öğretmen sınıfsız (kurum geneli) duyuru yazar; yalnız **kendi** kurum geneli duyurusunu düzenler ve kaldırır. Başkasının duyurusu değişmez, sınıf duyurusu yetkisi değişmez (okuttuğu sınıfa bağlı kalır). Yazar kendisi olmak zorunda; başkası adına yazamaz.
- **Şube yok:** duyurular şubeye ayrılmıyor (akışın şube süzgeci yok), bu yüzden görev yalnız bütün kurum kapsamıyla verilir. `assign_staff_duty` şubeli isteği reddeder; kurallar `current_user_duty_org_ids` ile yalnız şubesiz görevi sayar; Ayarlar'da duyuru görevi seçilince kapsam "Bütün kurum"a kilitlenir.
- **Kurallar:** yeni iki izin kuralı (`daily_feed_posts_insert_duty`, `_update_duty`); mevcut yönetici/öğretmen kuralları dokunulmadı. Okuma tarafı zaten açık (kurum geneli duyuruyu herkes görür).
- **Arayüz:** `canPostToInstitution` İletişim → akış → duyuru formuna iner: "Kurum Geneli" seçeneği ve kendi kurum geneli duyurusunda Düzenle/Kaldır. Sınıfı olmayan görevli de yazabilir.
- **Ölçüm:** pgTAP `staff_duty_announcements.test.sql` (15 iddia: yazar, kendi duyurusunu düzenler/kaldırır, başkasınınkine dokunamaz, sınıfa taşıyamaz, okutmadığı sınıfa yazamaz, başka kurum kapalı; şubeli, görevsiz, süresi geçmiş ve şifre kilitli görev hiçbir şey açmaz; şubeli görev verilemez). Bütün paket: 150 dosya, 2199 iddia.

**Uygulama ayrıntısı (Y3b, 2026-12-11):** göç `20270117000000`.

- **Ne açar:** ders programı görevi olan öğretmen kapsamdaki sınıfların (bütün kurum ya da şube + şubesiz sınıflar, `current_user_duty_class_ids`) programını görür, ders ekler, düzenler, kaldırır, sınıfın programını temizler ve kurumun şablonunu bu sınıflara atar. Sınıfın öğrenci, yoklama, sınav verisi açılmaz: yalnız sınıf adı, program satırları ve dersi verenlerin adları görünür.
- **Yöneticide kalan:** şablon çizmek ve silmek, dersler, derslikler, vekiller, kurum çizelgesi, başkasının uygunluğu. **Program oluşturucu Y3c'de** (yalnız bütün kurum görevinde).
- **Şablon atama tam yetkiye geçti:** `apply_schedule_template` önceden çağıranın yetkisiyle çalışıyordu; görevli başka sınıflardaki dersleri göremediği için "öğretmen o saatte dolu" denetimi onun için kör kalırdı. Artık tam yetkiyle çalışıyor ve kapsamı kendisi denetliyor: seçilen bütün sınıflar görevin kapsamında olmalı. Şablonun varlığı yalnız onu görebilene söyleniyor; görmeyen eskisi gibi "bulunamadı" alıyor (`schedule_templates.test.sql` 9. iddia).
- **Çakışmalar:** derslik, öğretmen saati ve uygunluk tetikleyicileri zaten tam yetkiyle çalışıyor; öğretmen ve derslik bileşik yabancı anahtarla aynı kuruma bağlı. Görevli başka sınıfı görmese de çakışma yakalanır.
- **Öğretmen listesi:** öğretmen başka üyelikleri okuyamaz; program formu görevlide `schedule_teacher_options`'tan beslenir (kimlik, ad, rol; telefon ve giriş numarası yok).
- **Arayüz:** `my_schedule_scope` → `useMyScheduleScope` → `SchedulePage` (`scheduleScope`). Görevli Program sekmesinde "Ders ekle", öğretmen süzgeci ve yalnız kapsam sınıflarında düzenle/kaldır görür; Şablonlar sekmesinde yalnız "Sınıflara ata" görünür.
- **Ölçüm:** pgTAP `staff_duty_schedule.test.sql` (24 iddia: bütün kurum ve şube kapsamı, ders ekleme/taşıma/temizleme, öğrenci verisi kapalı, görülmeyen sınıftaki çakışma yakalanıyor, başka kurum kapalı, öğretmen listesi ve ad, şablon yazamaz ama atar, kapsam dışına atayamaz, uyarılar kapsamda; görevsiz, süresi geçmiş, şifre kilitli görev hiçbir şey açmaz). Bütün paket: 151 dosya, 2223 iddia.

**Uygulama ayrıntısı (Y3c, 2026-12-11):** göç `20270118000000`.

- **Ne açar:** program oluşturucu bütün kurumun programını birlikte hesapladığı için yalnız **şubesiz** (bütün kurum) ders programı görevinde açılır. Görevli ders saatlerini, sınıfların haftalık ders sayılarını ve öğretmen uygunluğunu okur; öneri hazırlar, uygular ve son uygulamayı geri alır. Uygulama kaydı görevlinin üyeliğiyle tutulur ve denetim kaydına düşer.
- **Yöneticide kalan:** ders saatleri (`set_lesson_timetable`), haftalık ders sayısı (`set_class_weekly_hours`) ve sınıfın dersliği (`set_class_default_room`). Ekranda bu seçimler görevliye kilitli. Tek ayrım: uygularken "haftalık saati yerleşen kadar azalt" seçeneği haftalık sayıyı düşürebilir — bu, oluşturucunun kendi adımı olduğu için açık bırakıldı.
- **Denetim:** altı fonksiyondaki (`lesson_timetable`, `schedule_generator_lessons`, `generator_unavailability`, `last_generated_schedule`, `apply_generated_schedule`, `undo_generated_schedule`) "yalnız yönetici" denetimi tek yardımcıya bağlandı: `internal_may_generate_schedule` = yönetici ya da `current_user_duty_org_ids(['schedule_edit'])` (Y3a'nın şubesiz görev fonksiyonu). Yardımcı istemciye kapalı.
- **Ölçüm:** pgTAP `staff_duty_generator.test.sql` (16 iddia: görevli okur, uygular, son uygulamayı görür ve geri alır; üç ayar yöneticide; şubeli görev, görevsiz ve şifre kilitli görev oluşturucuyu açmaz; şube görevlisi uygulayamaz, geri alamaz; yardımcı istemciye kapalı). Bütün paket: 152 dosya, 2239 iddia. Yerelde görevli öğretmenle tarayıcıdan öneri hazırlandı, uygulandı (4 ders yazıldı, 9 ders arşive) ve geri alındı.

---

### Karar: Uçtan uca testler Playwright ile, yerel Supabase üzerinde; her testin arkasında anormallik nöbetçisi

**Durum:** Kabul edildi · uygulandı (T1)
**Tarih:** 2026-12-11
**Onaylayan:** Arda Bülent (_"playwright kullanmak mantıklıymış kullanalım"_; 14 senaryoya _"uygun"_; anormallik sorusu üzerine nöbetçi)

**Bağlam:** pgTAP veritabanının izin verip vermediğini, Vitest bir bileşenin doğru çizilip çizilmediğini ölçüyor; ikisini birlikte, yani "düğmeye basınca veri kaydedilip karşı tarafın ekranına geliyor mu" sorusunu hiçbir test sormuyordu. Son haftalarda çok özellik eklendi ve pilot öncesi düzeltme turunda ekranlara yine dokunulacak. Yeni bağımlılık kural gereği onay istedi.

**Karar:**

1. **Araç: `@playwright/test`** (geliştirme bağımlılığı, yalnız Chromium). Kullanıcıya giden pakete girmez.
2. **Ortam: boş yerel Supabase + `scripts/yerel-tohum.mjs`.** Uygulama gerçek kipte yerel veritabanına bağlanır (port 5173, yerel Edge fonksiyonlarının izinli kökeni). Adres yerel değilse testler başlamaz (`e2e/ortam.ts`); açık bir geliştirme sunucusu yeniden kullanılmaz, çünkü `.env` canlı adresi taşıyor.
3. **Nöbetçi (`e2e/nobetci.ts`):** her testin arkasında kendiliğinden yerel olmayan isteği engeller, konsol hatası, yakalanmamış hata, 400+ cevap, 10 saniyede kaybolmayan yükleme iskeleti ve yatay taşmada testi düşürür. Beklenen hata (`izinVer`) açıkça yazılır. Üç bilinçli anormallikle sınandı: dış adres, olmayan tablo, yakalanmamış hata — üçü de yakalandı.
4. **Senaryolar: 14, dört rol** — çoğu iki rollü (biri yazar, öteki görür). Güvenlik sınırı menüden, sekme belleği kurcalanarak ve oturum jetonuyla doğrudan veritabanından sınanır.
5. **CI: ayrı iş akışı** `Uçtan Uca Testler`, her PR ve `main`; kırmızıda ekran görüntüsü ve adım kaydı yedi gün saklanır.
6. **Oturum:** uygulama oturumu sekmeye özel `sessionStorage`'da tuttuğu için (her sekme kendi oturumu) Playwright'ın `storageState`'i kullanılamadı; oturum `hesaplar.ts`'te elle kaydedilip sayfa açılmadan yüklenir.

**Gerekçe:** Kritik akışlar bozulduğunda bunu bir kullanıcı değil CI söylemeli. Nöbetçi, senaryonun konusu dışındaki sessiz hataları da (ör. ekran düzgün görünürken reddedilen bir istek) yakalar: ilk koşularda aynı saatte ikinci dersi reddeden veritabanı cevabını senaryodan önce o gördü.

**Ölçüm (2026-12-11):** temiz veritabanında 14 senaryo + 5 oturum kurulumu, 45 saniye.

**Bilinen ve kabul edilen:** yerel Supabase'te Kong, veritabanı servisinin kapattığı boştaki bir bağlantıyı yeniden kullanınca ara sıra **502** veriyor (`upstream prematurely closed connection`; 10 dakikada üç kez, farklı isteklerde). Uygulama isteği tekrarlayıp toparlıyor. Nöbetçi bunu testi düşürmeden **uyarı** olarak yazar; canlıda aynı şeyin olup olmadığı hata raporlarından izlenir.

**Alternatifler:** Cypress (tek tarayıcı sekmesi modeli iki rollü senaryoları zorlaştırır) · görsel karşılaştırma (tarih ve sayılar her gün değiştiği için ilk etapta çok yanlış alarm; ilk set oturunca seçili ekranlarda) · erişilebilirlik taraması (ek araç; 4.6 ile) · telefon genişliğinde koşu (ikinci PR).

---

### Karar: Pilot öncesi kapsam genişler: altı iş öne alınır, önce envanter ve yarım kalanlar

**Durum:** Kabul edildi
**Tarih:** 2026-12-11
**Onaylayan:** Arda Bülent

**Bağlam:** Y bittiğinde (#643–#647) sırada Faz 3 vardı. Kurum sahibi son haftalarda çok özellik eklendiğini, neyin gerçekten çalıştığının neyin demo için varmış gibi gösterildiğinin karıştığını söyledi ve önce eksiklerin tamamlanmasını istedi. Pilotta göstermek istediği altı iş "pilot sonrası" satırındaydı.

**Karar:**

1. **Altı iş pilot öncesine alınır:** 4.8 raporlama derinliği, 4.22 süreç takibi, 6.6 yapay zekâ özellikleri, konu bazlı başarı (K12Net boşluğu), 7.3 hesap silme ve anonimleştirme, 7.4 yazılı kurtarma tarifi.
2. **Önce envanter:** dört rol gerçek kipte gezilir; arkası olmayan ekran ya bitirilir ya kaldırılır ya da yalnız demoda bırakılır. Sonuç #649.
3. **Sonra T1:** ekranlara yeniden dokunulacağı için uçtan uca testler öne çekildi (#650).
4. **Sıra:** yarım kalanlar + C2 → C6 → hesap silme → süreç takibi, konu başarısı, rapor derinliği → YZ → kurtarma tarifi + T4 + C3 → Faz 3'ün kalanı → C5 pilot. Tablo: ROADMAP §4.27 "Sıra kararı (2026-12-11)".
5. **YZ başlamadan** kurum sahibi üç karar verir: hizmet sağlayıcı, aylık bütçe, öğrenci verisinin dış hizmete gitmesinin KVKK değerlendirmesi. O güne kadar YZ kartları yalnız demo sitesinde görünür.

**Gerekçe:** Pilot kurum "bu ekran neden kaydetmiyor" diye sorduğunda güven kaybedilir; gösterilen her şeyin arkasında gerçek iş olmalı. Altı iş, kurum sahibinin pilot görüşmelerinde öne çıkardığı başlıklardır.

**Bedel:** 8 haftalık hedef uzar; Faz 3'ün ölçüm işleri (yük testi, optimizasyon) sona kayar. Kapsam bir kez daha genişlemedikçe yeni istek pilot sonrasına yazılır (2026-12-06 dondurma kararı geçerli).

**Alternatifler:** altı işi pilot sonrasında bırakmak (pilot dar olurdu, kurum sahibi istemedi) · önce Faz 3 (sağlamlık ölçümleri değişecek ekranlar üzerinde yapılmış olurdu).

---

### Karar: İki adımlı giriş herkes için isteğe bağlı; açanın kodsuz oturumu ortak kilitten kilitli

**Durum:** Kabul edildi · C2a ve C2b uygulandı (C2c: yeni tip gizli anahtar)
**Tarih:** 2026-12-11
**Onaylayan:** Arda Bülent (iki soruya: "Herkes için isteğe bağlı", "ORBIT destek sıfırlar")

**Bağlam:** C2 "yöneticilerde iki adımlı giriş" diyordu. Önerim yalnız yönetici için zorunluydu; kurum sahibi pilotta kimseyi zorlamamayı seçti. SMS sağlayıcısı yok (ücret), giriş numarasıyla açılan hesapların çoğunda gerçek e-posta yok.

**Karar:**

1. **Yöntem: TOTP** (Authenticator uygulamasının 6 haneli kodu), Supabase Auth'un standart MFA'sı. Ücretsiz, yeni paket yok; standart olduğu için sunucu taşınırsa da çalışır (`AGENTS.md` kısıt 6).
2. **Herkes için isteğe bağlı.** Ayarlar → Güvenlik'te açılır (QR + elle anahtar + "bu telefondaki uygulamaya ekle" bağlantısı, ilk kodla onay). Kapatmak o anki kodu ister.
3. **Sınır sunucuda.** Doğrulanmış faktörü olan ve oturumu `aal2` olmayan kullanıcı `current_user_must_change_password()` üzerinden kilitlidir — politikaların ve RPC'lerin ortak kilit sorusu; kapalı kurumla aynı yol, kurallar tek tek değişmedi. Edge fonksiyonları service_role ile çalıştığı için istek kapısı (`beginFunctionCall`) çağıranın jetonunu okur ve `aal2` değilse `internal_user_has_second_factor`'a sorar; jeton parametresi zorunlu, yeni fonksiyon unutamaz.
4. **İstemci** kodsuz oturumda kimliği okumaz, kod ekranını gösterir; giriş "Hoş geldiniz" demez.
5. **Demo sitesinde kapalı:** ekranda düğme yok, demo projesinde panelden TOTP kapalı (ortak örnek hesaplar kilitlenmesin).
6. **Kurtarma:** telefon kaybında kişi destek@orbitk12.com'a yazar; platform operatörü kimliği teyit edip sıfırlar, işlem denetim kaydına düşer (C2b).

**Ölçüm (2026-12-11):** pgTAP `second_factor_lock.test.sql` 10 iddia; uçtan uca senaryo 15 (aç → yeniden giriş → kodsuz oturumla REST sıfır sınıf ve Edge 403 → yanlış kod reddi → doğru kodla panel → kapat).

**Bilinen:** canlı panel ayarı ajan tarafından doğrudan okunamadı (uyarı listesi iki projeyi ayırt etmiyor); kesin sınama birleşmeden sonra kurum sahibinin kendi hesabında. Açanların sayısı izlenmiyor; pilotta yöneticilere önerilir.

**Alternatifler:** yalnız yönetici zorunlu (önerilmişti; reddedildi) · SMS (ücret, sağlayıcı yok) · e-posta kodu (hesapların çoğunda gerçek e-posta yok) · yedek kodlar (iş büyür; destek sıfırlaması seçildi).

> **Sonradan ek (2026-12-12, C2b):** madde 6 uygulandı. Operatör panelinde "Destek" sekmesi: giriş numarasıyla hesap bulunur, önizleme yalnız kurum adı, rol ve "açık/kapalı" gösterir (kişinin adı değil: operatör kurum içeriğine erişmez), sıfırlama zorunlu notla yapılır ve `platform.second_factor_reset` olarak denetim kaydına düşer. Fonksiyonlar `platform_second_factor_lookup` / `platform_reset_second_factor`; yalnız kilitsiz operatör (kendi ikinci adımını açmış operatör önce kodunu girmeli). Kimlik teyidi **kurum yöneticisinin kayıtlı telefonundan** yapılır, e-postayı yazanın sözü yetmez (`ops/destek/iki-adimli-giris.md`). Ölçüm: pgTAP `second_factor_support_reset.test.sql` 10 iddia; uçtan uca senaryo 16. Anahtar yenileme tarifi `ops/anahtar-yenileme.md`: yedi gizli değer bugün kesintisiz yenilenebilir; eski tip `service_role`/JWT anahtarı önce kod değişikliği ister (C2c).

---

### Karar: Sunucu fonksiyonları yeni tip anahtarı okur ve platformun jeton denetimine yaslanmaz

**Durum:** Kabul edildi · C2c
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (C2 kapsamı — "anahtar yenileme"; bu PR'ın birleştirilmesi)

**Bağlam:** C2'nin "anahtar yenileme" maddesi tarif yazılırken (#653, `ops/anahtar-yenileme.md`) bir engele çıktı. Eski tip `service_role` ve `anon` anahtarları projenin JWT gizli anahtarından türüyor; onları yenilemek bütün oturumları düşürür. 17 sunucu fonksiyonu da `SUPABASE_SERVICE_ROLE_KEY` okuyordu. Ayrıca 12 fonksiyonda platformun jeton denetimi (`verify_jwt`) açıktı. Supabase belgesine göre bu denetim yalnız eski gizli anahtarı tanıyor; imza anahtarı yenilenince fonksiyonları kırar.

**Karar:**

1. **Anahtar seçimi tek yerde:** `supabase/functions/_shared/apiKeys.ts` → `pickApiKey`. Yeni tip anahtar (`SUPABASE_SECRET_KEYS` / `SUPABASE_PUBLISHABLE_KEYS` içindeki `default`) varsa o kullanılır; yoksa, bozuksa ya da adı yoksa eski anahtar. Bozuk değer yetkiyi genişletmez, çünkü yedek de geçerli bir sunucu anahtarıdır.
2. **`verify_jwt = false`, 17 fonksiyonun hepsinde.** Güvenlik sınırı fonksiyonun içindedir ve öyleydi: önce jeton (`Authorization` yoksa 401), sonra `auth.getUser` (geçersizse 403), yönetici istemcisi ancak ondan sonra kurulur. Platform denetimi bunun önünde ikinci bir duvardı; kaldırılan o duvardır.
3. **Zorlama:** `functionAuth.test.ts` her fonksiyon için üç şeyi denetler:
   - anahtarı `pickApiKey`'den okuyor;
   - `config.toml`'da `verify_jwt = false`;
   - oturumlu olanlarda sıra 401 → `auth.getUser` → yönetici istemcisi.

   Oturumsuz beşi (`form-public`, `request-password-reset`, `first-login`, `saglik`, `hata-ozeti`) gerekçeleriyle listelidir. Uçtan uca senaryo 17, on iki oturumlu fonksiyonun hepsini jetonsuz ve sahte jetonla çağırır.

**Ölçüm (2026-12-12, yerel):**

- supabase-js 2.119.2 yeni tip anahtarla REST'te `service_role`'e açık RPC'yi, Auth yönetim çağrısını ve `getUser`'ı doğru yürüttü. Kütüphane `sb_` anahtarlarını tanıyor; yalnız `apikey` başlığında gönderiyor.
- Sahte jeton önce ağ geçidinde 401 alıyordu, şimdi fonksiyonun kendisinden 403 alıyor.

> **Sonradan düzeltme (2026-12-26):** sahte ya da süresi dolmuş jeton artık fonksiyonun kendisinden **401 `unauthorized`** alıyor; kimlik servisi yanıt vermezse 503. Ortak yardımcı `_shared/tokenCheck.ts`, 19 fonksiyonun hepsinde; `functionAuth.test.ts` ve uçtan uca senaryo 17 zorlar. Sebep: 403 ekranda "yalnız yönetici yapabilir" gibi yanıltıcı mesajlara düşüyordu (yapay zekâ prova testi bulgusu).

- Uçtan uca testler 23/23 geçti; gerçek jetonla fonksiyon çağıran senaryolar da çalıştı.

**Bilinen:**

- Yerel Supabase CLI (3.6.0) fonksiyonlara `SUPABASE_SECRET_KEYS`'i vermiyor; yerelde ve CI'da yedek (eski) yol koşuyor. Yeni yol, birleşmeden sonra canlıda kullanılmaya başlar. Kanıt: yerelde supabase-js ile aynı anahtar denemesi + birim test.
- Canlıda ilk doğrulama: Platform → Kurumlar, yöneticinin üye eklemesi, "Şifremi unuttum".

**Bedel:** jetonsuz istek artık fonksiyonun içine kadar girer: CORS, yöntem ve ortam kontrolü, ardından 401. İş yapılmaz, veritabanına dokunulmaz.

**Alternatifler:**

- `@supabase/server` paketine geçmek: yeni bağımlılık ve 17 dosyada yeniden yazım; fayda aynı.
- `verify_jwt`'yi açık bırakıp imza anahtarını hiç yenilememek: C2'nin anahtar yenileme maddesi kapanmazdı.
- Eski anahtarı hemen panelden kapatmak: önce canlıda yeni yolun çalıştığı görülmeli; tarif 4. adımı bir hafta sonraya koyar.

---

### Karar: Kademeli yayın: `main` demoya, `canli` canlıya; her yeni göç geri alma notu taşır

**Durum:** Kabul edildi · C6a (panel ayarları kurum sahibinde) · kurum bazında özellik açma C6b
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (iki soruya: "Ayrı 'canli' dalı", "Şimdi kur")

**Bağlam:** "Dağıtım modeli" kararı (2026-12-06) kademeli yayını C6'ya yazdı: birleştirme canlıyı anında değiştiriyordu, tek bozulma bütün kurumlara gidiyordu. Bugün aynı `main` beş yere yayın alıyordu: canlı veritabanı ve fonksiyonlar, canlı site, demo veritabanı, demo site, tanıtım sayfası.

**Karar:**

1. **İki dal.**
   - `main` → demo veritabanı, demo sitesi, tanıtım sayfası.
   - `canli` → canlı veritabanı (Supabase GitHub entegrasyonunun production dalı) ve canlı site (Cloudflare `orbit-v3`'ün production dalı).
   - Yeni gizli anahtar, yeni hizmet ve Actions'tan dağıtım yok: iki sağlayıcının kendi entegrasyonu yalnız başka dalı izler.
2. **Yayın = `main` → `canli` PR'ı.** Ajan açar; açıklamayı `scripts/yayin-notu.mjs` yazar (PR'lar, göçler, fonksiyonlar). Kurum sahibi demoya bakıp **merge commit** ile birleştirir. `canli`'ya yalnız `main`'den girilir; acil düzeltme de aynı yoldan gider.
3. **Koruma ve ölçüm.**
   - `canli`, `main` ile aynı kural setinde: PR zorunlu, üç denetim, silme ve zorla yazma yasak.
   - CI, uçtan uca ve Supabase CI `canli`'ya push'ta da koşar.
   - Yayın Denetimi dala göre bekler: `main` → demo (ve tanıtım), `canli` → canlı.
4. **Geri alınabilir göç.** `20270120000000` sonrası her göç başta `-- GERİ ALMA:` bölümü taşır (`migrationRollback.test.ts`). Göçler önce ekler, sonraki yayında siler. Geri alma yolları `ops/yayin.md`'de:
   - ekran → Cloudflare'de bir önceki sürüm;
   - fonksiyon → `main`'de revert, ardından yayın;
   - göç → geri alma SQL'i yeni göç olarak.

**Bilinen:**

- **Geçiş anı:** kurum sahibi üç panel ayarını yapana kadar canlı `main`'i izler. Bu arada Yayın Denetimi `main`'de yalnız demoya bakar; canlıyı sabah sağlık kontrolü görür.
- **Ayrışma:** `canli` doğrudan değiştirilirse `main` ile ayrışır. Kural seti doğrudan push'u engeller; başka daldan PR'ı engellemez, bu kural tarifte yazılı.
- **Ders saati:** yayın saati önerisi ders dışıdır, zorlanmaz.

**Alternatifler:**

- GitHub Actions'tan onaylı "Yayınla" işi: Supabase ve Cloudflare için güçlü yeni jetonlar GitHub'a girer, sağlayıcı entegrasyonları kapanır, her yayın dakika harcar. Reddedildi.
- Etiketle yayın: sağlayıcılar etiketi izlemiyor.
- Göçler için geri alma dosyası (`down.sql`): Supabase uygulamıyor; not + yeni göç daha dürüst.

---

### Karar: Kurum bazında özellik anahtarı: katalog yalnız göçle dolar, açan platform operatörü, kapı SQL'de

**Durum:** Kabul edildi · C6b
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent ("Şimdi kur", aynı günün kademeli yayın kararıyla)

**Bağlam:** Kademeli yayın kodu canlıya kontrollü götürür ama canlıya giden kod bütün kurumlarda aynı anda çalışır. Yeni bir özelliğin (4.22, konu bazlı başarı, yapay zekâ) önce pilot kurumda denenmesi için kodun canlıda olup özelliğin yalnız seçilen kurumda açık olması gerekiyor.

**Karar:**

1. **Katalog göçle dolar.** `features` tablosunu yalnız göçler yazar; her yeni özellik kendi göçünde kendi satırını ekler. Panel özellik uyduramaz, yalnız var olanı açıp kapatır. Örnek satır (`yerel_ornek`) yalnız yerel tohumda vardır; canlı ve demo katalogları bugün boştur.
2. **Varsayılan kapalı.** `organization_features` özelliğin kurumdaki son durumunu (`enabled`) ve kimin ne zaman değiştirdiğini tutar. Satır yoksa ya da `enabled = false` ise kapalıdır; bilinmeyen durumda kilitli tarafta kalınır. Kapatma satırı silmez, `enabled = false` yapar: göçte silme ifadesi yoktur, son değiştiren kayıtta kalır.
3. **Kapı SQL'de.** Özelliğin sunucu fonksiyonları `organization_feature_enabled(kurum, anahtar)` sorar. Çağıran o kurumun etkin üyesi değilse cevap her zaman `false`: başka kurumun hangi özelliği kullandığı sızmaz. İstemcide gizleme yalnız deneyimdir.
4. **Açan platform operatörü.** Aç/kapa yalnız kilitsiz platform operatörünün işidir: platform paneli → kurum profili → "Özellikler". Her değişiklik platform denetim kaydına yazılır (`platform.feature_enabled` / `platform.feature_disabled`); zaten istenen durumdaysa kayıt yazılmaz. Kurum kendi özelliğini açamaz.
5. **Yapısal kayıt.** Özellik kaydı kurum içeriği sayılmaz: kurum boşaltılırken engel olmaz, kurum silinince birlikte gider.
6. **İstemci kancası ilk özellikle gelir.** Bugün kullanan bir ekran yok; ekranın özelliği sorduğu kanca, ilk özellikle aynı PR'da yazılır (kopuk kod yazılmaz).

**Bilinen:**

- Bir özellik herkese açılınca katalog satırı ve kapı kalkar. Bu, ayrı bir göçle ve ayrı bir yayında yapılır.
- Demo veritabanının katalogu da göçle dolar. Demoda bir özelliği göstermek için demo operatörü onu orada açar.

**Alternatifler:**

- Hazır özellik anahtarı hizmeti (LaunchDarkly, Vercel Flags vb.): yeni sağlayıcı ve dış istek; yetki SQL'de kalmaz. Reddedildi (kısıt 6).
- Kurum ayarları JSON'unda bayrak: kimin ne zaman açtığı kaydı tutulmaz, katalog denetlenmez.
- Ortam değişkeniyle açma: kurum bazında değil, bütün canlı için.

---

### Karar: Kişinin verisi silinir, kaydı adsız kalır

**Durum:** Kabul edildi · 7.3a #662 (veritabanı + `erase-person`), 7.3b (ekran: Ayarlar → Arşiv ve Üyeler)
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (dört soruda önerilen seçenekler)

**Bağlam:** "Kurumdan çıkar" üyeliği askıya alıp hesabı kayıttan koparıyordu; ad, telefon, giriş hesabı, fotoğraflar, serbest notlar ve denetim kaydındaki ad olduğu gibi kalıyordu. KVKK silme talebine verilecek bir cevap yoktu (v2.0-01). KVKK'da veri sorumlusu kurumdur, ORBIT veri işleyendir; talep kuruma gelir.

**Karar (kurum sahibi):**

1. **Kimlik silinir, kayıt kalır.** Ad, telefon, giriş hesabı, yanlış defteri (fotoğraflarıyla), hakkında yazılmış serbest takip notları, başvuru formu, sorduğu sorular, gönderdiği mesajlar ve adı geçen bildirimler silinir. Yoklama, sınav, ödev ve ödeme satırları "Silinmiş öğrenci" / "Silinmiş veli" / "Silinmiş kişi" adıyla kalır; ortalamalar ve toplamlar bozulmaz.
2. **Kurum yöneticisi, kişi kurumdan çıkarıldıktan sonra** yapar: öğrenci ve veli arşivde, personel üyeliği askıda. Onay için kişinin adı yazılır. Bekleme süresi yok, geri alınamaz; silme denetim kaydına adsız yazılır.
3. **Ödeme planı ve tutarlar kalır,** plan adındaki öğrenci adı gider. Ekran silmeden önce ödeme dökümünü indirmeyi önerir; yasal saklama kurumun sorumluluğudur.
4. **Veli:** kurumda başka çocuğu yoksa öğrenciyle birlikte silinir; varsa yalnız bu çocukla bağı kopar. Onay penceresi bunu adıyla söyler.

**Teknik karar (ajan):**

- **Giriş hesabı silinmez, boşaltılır.** Hesaba bakan yabancı anahtarlar (yoklamayı kim aldı, ödevi kim verdi) RESTRICT'tir ve doğru olarak öyledir. E-posta, telefon, şifre, kimlikler, oturumlar ve ikinci adım silinir; hesap süresiz yasaklanır. Kişinin başka kurumda etkin üyeliği varsa hesaba ve profile dokunulmaz.
- **Denetim kaydı satırları kalır,** içlerinden ad, öğrenci numarası, giriş numarası ve telefon çıkarılır; adın başka bir metnin içinde geçtiği yerde ad "[silindi]" olur.
- **Fotoğraflar önce silinir.** Depo dosyaları SQL'den silinemez; `erase-person` önce bütün kuralları denetler, fotoğrafları siler, biri bile silinemezse veritabanına dokunmaz.
- Silinen kayıt arşivden geri alınamaz (`erased_at` + arşiv kısıtı).

**Bilinen sınır:** kurumun kendi yazdığı serbest metinlerde (duyuru, takvim başlığı, günlük akış) geçen ad aranmaz. GoTrue'nun kendi giriş günlüğünde yalnız giriş numarası durur, ad durmaz. Yedekler kendi saklama süresiyle (ops/yedek) silinir.

**Alternatifler:**

- Her şeyi tamamen silmek: geçmiş sınav ortalamaları ve devam oranları değişir; reddedildi.
- 30 gün bekleme: kurum kapatmadaki gibi; kurum sahibi hemen uygulanmasını seçti, ad yazarak onay yeterli.
- Giriş hesabını gerçekten silmek: personelin yazdığı kayıtlar RESTRICT ile engeller; boşaltmak aynı korumayı sağlıyor.

---

### Karar: Bir soru bir konuya aittir: dağılım bölüm ve kitapçık başına, konu adı serbest

**Durum:** Kabul edildi · KB1 #665 konu dağılımı girişi; KB2 #666 öğrencinin konu başarısı (öğrenci/veli sınav ekranı, Takip profili); KB3 denemenin konu tablosu (sonuç tablosunun altında, en çok hata yapılan konu üstte, sınıf süzgecine uyar)
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (beş soruda önerilen seçenekler)

**Bağlam:** Konu bazlı başarı (K12Net boşluğu) pilot öncesine alınmıştı (2026-12-11). Cevap anahtarı ve öğrenci cevapları soru soru saklanıyordu (4.20 C), ama "hangi soru hangi konudan" bilgisi hiçbir yerde yoktu. Aynı gün 4.22 süreç takibinin GH8 "Sınavım" kartıyla zaten karşılandığı görüldü.

**Karar (kurum sahibi):**

1. **4.22 GH8 ile kapanır;** ek kapsam yok.
2. **Dağılım aralıklarla girilir** ("1–4 Sayılar"); yayınevinin tablosu Excel'den yapıştırılabilir, başka denemeden kopyalanabilir.
3. **Konu adları serbesttir,** kurumda daha önce yazılmış konular öneri olarak çıkar (yanlış soru defterindeki gibi). Hazır MEB listesi yok.
4. **Konu başarısını sınav sonucunu görenler görür:** öğretmen, yönetici, öğrencinin kendisi ve velisi.
5. **Dağılım kitapçık başına tutulur:** A ve B kitapçığında sorular farklı sıradadır. Dağılımı girilmemiş kitapçığın öğrencisi konu hesabına katılmaz; ekran bunu söyler.

**Teknik karar (ajan):**

- **Bölüm ve kitapçık başına tek satır** (`exam_topic_maps.ranges`, aralık listesi). Kaydetmek satırı değiştirir, boşaltmak boş liste yazar; göçte veri silen komut yoktur. Aralıklar artan sırada, örtüşmeden ve soru sayısı içinde olmalı (`save_exam_topic_map` denetler); her soruya konu yazmak şart değildir.
- **Yetki sonuç girişiyle aynı** (yönetici ya da sınavın sınıfını okutan öğretmen). Okuma: yönetici, sınıfın öğretmeni ve sınavda görebildiği bir cevap kâğıdı olan herkes (kâğıdın kendi kuralıyla).
- **Hesap çağıranın yetkisiyle çalışır** (`student_topic_success`, invoker): kâğıt, anahtar ve dağılım kendi okuma kurallarıyla süzülür; ayrı yetki kuralı yok, kimse görmediği öğrencinin sonucunu bu yoldan okuyamaz.
- **Tek kitapçıklı bölümde "tek kitapçık" dağılımı kullanılır** (anahtar en çok bir kitapçıklıysa): dağılım optik aktarımdan önce girilmiş olabilir, tek kitapçıkta sıra belirsiz değildir. Birden çok kitapçıkta her kâğıt yalnız kendi kitapçığının dağılımıyla sayılır.
- **Konu başarısı yalnız optikten soru soru cevaplı denemelerde çıkar;** netleri elle girilmiş denemede soru bilgisi yoktur, ekran bunu açıkça söyler.

**Alternatifler:**

- Her soruya tek tek konu kutusu: 120 soruluk denemede yorucu; aralık satırları aynı bilgiyi taşır.
- Hazır MEB konu listesi: kurumlar arası tutarlı, ama listeyi hazırlamak ve güncel tutmak ayrı bir iş; serbest yazı ve öneri şimdilik yeterli.
- Tek dağılım, bütün kitapçıklara: B kitapçığı farklı sıradaysa B'li öğrencilerin konu sonuçları yanlış çıkar; reddedildi.

---

### Karar: Gelişim özeti kural cümleleriyle yazılır; kurum ortalaması öğretmene en az 5 sonuçla

**Durum:** Kabul edildi · R1 #668 gelişim özeti (öğrenci/veli "Akademik gelişim" ekranı, Takip profili); R2 öğretmene kurum ortalaması (Raporlar, "Kurum ortalamasıyla karşılaştırma")
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (üç soruda önerilen seçenekler)

**Bağlam:** 4.8 raporlama derinliği pilot öncesine alınmıştı (2026-12-11). Filtre, grafik ve CSV Raporlar ile Takip'te zaten vardı (4.10). Kalan iki parça şunlardı: öğrencinin gelişimini anlatan cümleler ve öğretmenin kurum ortalamasını isimsiz görmesi (2026-08-29 kararı).

**Karar (kurum sahibi):**

1. **Gelişim özetini öğrenci, veli, öğretmen ve yönetici görür,** sınav sonucunu görebilen herkes. Cümleler aynı veriden aynı kuralla yazılır.
2. **Dört cümle türü:**
   - deneme eğilimi (üç denemedir düşüş/yükseliş, son denemede ±5 net, ortalamaya göre fark);
   - son 4 haftanın devamı ve ödevi;
   - en zayıf konu (konu başarısından);
   - olumlu cümleler (son denemelerin en iyisi, hedef nete yakınlık, devamsızlık yok, bütün ödevler teslim).

   Eşikler dikkat listesiyle aynıdır: devam %80 (en az 5 ders), ödev %60 (en az 3 ödev), −5 net, ortalamanın 10 net altı.

3. **Kurum ortalaması yalnız öğretmene,** Raporlar'da kendi sınıflarının yanında, isimsiz. 5'ten az sonuç varsa gösterilmez. Öğrenci ve veli görmez; sınavdaki ortalama kuralı (en az 3 sonuç) değişmez.

**Teknik karar (ajan):**

- **Sayıları sunucu verir, cümleleri istemci yazar.** `student_progress_facts` (`security definer`, şifre kilidi içeride) son 6 net denemeyi ve her birinin ortalamasını (en az 3 sonuç), son 4 takvim haftasının devamını ve teslimi işlenmiş ödevlerini, toplam hedef neti döndürür. Pencere ve sayım Takip'le aynıdır.
  - Kim çağırabilir: yönetici, öğrencinin kendisi, velisi ve okuma kapsamındaki öğretmen ("tüm sınıflar" görevi dahil). Başkasına `null` döner.
  - Cümle kuralları `progressSummary.ts`'te durur ve birim testiyle kilitlidir. Yöntem `attentionReasons.ts`'teki gibidir.
- **Ortalama sınavın bütün sonuçlarından hesaplanır;** sınıf, şube ya da kurum geneli deneme olduğu cümlede yazar.
- **Renk tek başına anlam taşımaz:** her cümlenin bir simgesi ve ekran okuyucu için yazılı türü (Dikkat/Bilgi/Olumlu) vardır.

**Alternatifler:**

- Yapay zekâyla yazılmış özet: maliyet, KVKK (çocuk verisi) ve veliye açıklanabilirlik kurallı yoldan yana (analiz 2026-11-30); 6.6 ayrıca konuşulacak.
- **Kurum ortalaması yalnız kurum ya da şube geneli denemede** (`report_institution_exam_averages`, `security definer`). Sınıfa özel denemenin bütün sonuçları zaten o sınıfındır; ikinci sayı yeni bilgi taşımaz ve "kurum" diye etiketlenmesi yanıltır, bu yüzden listelenmez. Denemeyi görebilen öğretmen ve yönetici çağırır, öğrenci ve veli satır almaz. Ekranda yalnız öğretmene gösterilir (yönetici zaten kurumun tamamını görüyor).
- Cümleleri SQL'de üretmek: metin ve sıra değişikliği her seferinde göç ister; sayılar sunucuda, metin istemcide daha ucuz.

---

### Karar: İlk müşterinin sistemi ayrı depoda ve ayrı kurulumda yaşar

**Durum:** Kabul edildi · uygulama ROADMAP §4.27 "Sıra kararı (2026-12-12) — ilk müşteri" (M0–M5)
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (_"Mülkiyette C mantıklı"_; ayrı sunucu: _"bu tamamen onların sistemi olacağı için benim ileride abonelik vereceğim sistemden farklı olmalı"_)

**Bağlam:** İlk müşteriyle doğrudan satış anlaşması yapıldı: tek seferlik bedel ve aylık bakım; sistem müşterinin olacak, kurum sahibi bakımını yapacak. Müşteri ~300 öğrencili (sınavda 500) çevrim içi bir kurum; teslimde telefon uygulaması ve yapay zekâ istiyor. Müşterinin adı, bedeller ve sözleşme maddeleri depoya yazılmaz (`AGENTS.md` kısıt 1). Kurum sahibinin ilk önerisi geliştirmenin müşteriye özel bir dalda yapılmasıydı; ayrıca Kubernetes, Gitea ve Türkiye'de sunucu soruldu.

**Karar (kurum sahibi):**

1. **Mülkiyet "C modeli":** ORBIT kurum sahibinindir ve abonelik ürünü olarak gelişmeye devam eder. Belirli bir tarihte ("ayrılma") ORBIT'in o günkü sürümü müşteriye süresiz kullanım ve değiştirme lisansıyla geçer; ayrılmadan sonra müşteri için müşterinin deposunda yazılanlar müşterinindir. Hata ve güvenlik düzeltmeleri iki yönde taşınabilir. Müşterinin ürünü kendi adıyla çıkar; "ORBIT" adı kullanılmaz.
2. **Ayrı depo, ayrı kurulum:** müşterinin kodu müşterinin GitHub hesabındaki gizli bir depoda, sistemi Türkiye'de müşterinin sunucusunda çalışır. Masrafları müşteri öder.
3. **Ortak sunucu (kurum sahibi ve ailesinden biri):** CI çalıştırıcısı, Coolify, prova ve otomasyonlar için. **Hiçbir kurumun verisi ve yedeği bu sunucuda tutulmaz.**

**Teknik karar (ajan):**

- **Kişisel veri Türkiye'de.** Müşterinin veritabanı ve dosyaları Türkiye'de, Supabase'in kendi kurulan sürümüyle çalışır; yetki SQL'de olduğu için kod değişmez (kısıt 6). Yurt dışındaki yardımcı hizmetlere (e-posta, robot doğrulama, anlık bildirim) en az veri gider. Yapay zekâya kimlik bilgisi gitmez, yalnız adsızlaştırılmış sonuçlar gider. API alan adı Cloudflare vekilinden geçmez; statik arayüz geçebilir.
- **Ortak sunucunun sınırı:** ağır test işleri orada koşar, gizli anahtar kullanan dağıtım işleri GitHub'ın kendi sunucularında kalır (sunucuda root yetkisi iki kişide). Kendi çalıştırıcı herkese açık bir depoya bağlanmaz: dışarıdan açılan bir PR sunucuda kod çalıştırabilir; depo çalıştırıcıyla aynı gün gizliye alınır. Ortak sunucudaki Coolify müşterinin canlı sunucusunu yönetmez (root anahtarı taşımaz).
- **Telefon uygulaması** web uygulamasının sarmalanmasıyla yapılır (Capacitor; yeni bağımlılık olduğu için zamanı gelince ayrıca onay). Apple'ın şartı olarak uygulama içinden hesap silme talebi ve anlık bildirim eklenir.

**Alternatifler:**

- **Müşteriye özel dal, kod tek depoda:** dal zamanla ikinci bir ürüne dönüşür; her düzeltme iki yere taşınır. Asıl engel hukuki: müşteriye ait kodla ORBIT aynı depoda karışır. Reddedildi; ayrı depo bu bedeli bilinçli ve sözleşmeli hale getirir.
- **Müşteriyi bugünkü canlıya bir kurum olarak eklemek:** en ucuzu, ama "sistem onların" ve KVKK ayrımıyla çelişiyor; veri Frankfurt'ta kalır. Reddedildi.
- **Kubernetes:** 500 kullanıcı tek sunucuya sığar; tek kişilik ekibe bakım yükü getirir. Reddedildi; onlarca ayrı kurulum olursa yeniden konuşulur.
- **Gitea:** CI dakika sorunu kendi çalıştırıcıyla çözülüyor; Gitea'yı işletmek ayrı bir bakım yükü. Reddedildi.
- **Yalnız aydınlatma metninde yurt dışını yazmak:** KVKK md. 9'un aktarım şartının yerine geçmez. Veri Türkiye'de tutulur.

---

### Karar: Yapay zekâ: Claude, kurum başına aylık tavan, dışarıya adsız veri

**Durum:** Kabul edildi · YZ1 öğrenci profil analizi (bu PR; anahtar bağlanana kadar yer tutucu). Sırada YZ2 kurum analizi, YZ3 benzer soru.
**Tarih:** 2026-12-12
**Onaylayan:** Arda Bülent (beş soruda; dördünde önerilen seçenek)

**Bağlam:** 6.6 pilot öncesine alınmıştı (2026-12-11). GH4 ile üç yapay zekâ kartı yalnız demoda arayüz olarak duruyordu. Başlamadan kurum sahibinin üç kararı gerekiyordu: sağlayıcı, aylık bütçe, KVKK (öğrenci verisinin dış hizmete gitmesi).

**Karar (kurum sahibi):**

1. **Sağlayıcı Anthropic Claude.** Resmî kütüphane `@anthropic-ai/sdk` eklendi (yalnız sunucu fonksiyonu kullanır).
2. **Kurum başına aylık tavan 10 $** (ayrılma öncesi). Tavan dolunca Claude çağrılmaz, ay başında yeniden açılır.
3. **Benzer soruyu yapay zekâ yazar,** en çok 3 (YZ3).
4. **Soru fotoğrafı uyarıyla gönderilir:** kullanıcı onaylar; uyarı fotoğrafta ad olmaması gerektiğini söyler (YZ3). Aydınlatma metnine ayrıca satır eklenir (kurum sahibinin işi).
5. **Öğrenci profil analizini öğrenci ve veli de görür,** yalnız öğretmen değil. Öğretmen (okuma kapsamı) ve yönetici analizi öğrenci ve veliden gizleyebilir.
6. **API anahtarı en son bağlanır.** O güne kadar fonksiyon kuralla yazılmış bir yer tutucu analiz üretir ve ekranda "yer tutucu" yazar.

**Teknik karar (ajan):**

- **Dışarıya yalnız sayılar gider.** Fonksiyon veriyi çağıranın kendi yetkisiyle `student_progress_facts` ve `student_topic_success` üzerinden toplar; `buildInsightPayload` (`_shared/aiInsight.ts`) izin listesiyle kopyalar: deneme adı, tarih, net, ortalama, son 4 haftanın devam ve ödev sayıları, hedef net, en az 5 sorulu konuların doğru yüzdesi. Ad, numara, telefon, e-posta ve kimlik (uuid) yükte yoktur; birim testi bunu kilitler.
- **Cevap gösterilmeden denetlenir** (`checkInsight`): biçim ve uzunluk (özet ≤400, en çok 3 güçlü yan, 3 konu, 5 plan maddesi), yargı ve teşhis sözcükleri yok (tembel, başarısız, dikkat eksikliği…), özet ve konu metinlerindeki her sayı yükte var (planda yalnız ≤100 tam sayı serbest). Geçmeyen analiz kaydedilmez; maliyeti yine yazılır.
- **Model Haiku 5.5, düşük çaba, JSON şeması** (`output_config.format`). Gönderilen ve gelen metin loga ve veritabanına (harcama kaydına) yazılmaz; `ai_usage` yalnız token ve maliyet tutar.
- **Önbellek 7 gün; yenileme yalnız personel, günde bir.** Gizlenmiş analiz varken yenisi yazılmaz (öğrenci yeniden üreterek gizlemeyi aşamasın).
- **Kapı iki yerde:** özellik anahtarı `ai_insights` (C6b; kapalıyken kimse görmez, fonksiyon çalışmaz) ve RLS (görme kapsamı + gizleme + şifre kilidi). Saatlik sınır 30 (`internal_begin_function_call`).
- **Tavan yapısaldır:** `organization_ai_budgets` kurum içeriği sayılmaz; satır yoksa 10 $.

**Alternatifler:**

- Analizi yalnız öğretmene göstermek (önerilendi): kurum sahibi öğrenci ve velinin de görmesini seçti; karşılığında gizleme düğmesi ve sıkı çıktı denetimi eklendi.
- Fotoğrafı hiç göndermemek: "dışarıya yalnız adsız veri" ilkesine daha uygundu; kurum sahibi uyarı ve onayla göndermeyi seçti (YZ3).
- Her istekte yeni analiz: maliyet ve tutarsızlık; 7 günlük önbellek seçildi.
- Analizi Batch API ile gece toplu üretmek (yarı fiyat): kullanıcı düğmeye basınca beklemesin diye şimdilik anlık; hacim büyürse yeniden bakılır.

**Sonradan düzeltme (2026-12-13, YZ2 kurum analizi):** YZ1 #672 ile birleşti. YZ2 için kurum sahibinin üç kararı (üçünde de önerilen): (1) dışarıya **akademik ve devam** toplamları gider — sınıf bazında devam ve ödev yüzdesi, son denemelerin ortalama neti, kurum geneli en zayıf konular, dikkat listesindeki öğrenci **sayısı**; **ödeme verisi gitmez**; (2) **yalnız yönetici** hazırlar ve görür (öğretmen görmez); (3) **sınıf adları gider** (kişisel veri değil). Teknik: rapor fonksiyonları (`report_*`) çağıranın üye olduğu bütün kurumları birlikte topladığı için veri yeni `ai_institution_facts(kurum)` ile toplanır — tek kurum, yalnız yönetici, şifre kilidi; öğrenci adı, numarası ve kimliği dönmez. Analiz `ai_institution_insights`'a yazılır (RLS: yönetici + özellik açık), harcama `ai_usage`'a `institution_insight` olarak; tavan, önbellek (7 gün, günde bir yenileme), yer tutucu ve çıktı denetimi YZ1 ile aynı (`_shared/aiInstitutionInsight.ts`). Saatlik sınır 10.

**Sonradan düzeltme (2026-12-13, YZ3 benzer soru):** YZ2 #673 ile birleşti. YZ3 kurum sahibinin 2026-12-12 kararlarıyla yapıldı (3. ve 4. madde): yanlış defterindeki bir kayda yapay zekâ en çok 3 yeni çoktan seçmeli soru yazar (A–E beş seçenek, tek doğru, kısa çözüm). Ajanın uygulama kararları:

- **Üretmek yalnız kaydın sahibi öğrenciye;** soruları defteri gören herkes görür (öğrenci, velisi, öğretmeni, yönetici; `mistake_entries` okuma kapsamı), özellik açıkken.
- **"Günde 5" üretim (istek) sayısıdır,** soru sayısı değil: her üretim en çok 3 soru getirir. Sayaç öğrenci başına, İstanbul günü; denetimden geçmeyen üretim sayılmaz (maliyeti yine `ai_usage`'a ve tavana yazılır).
- **Giden bilgi:** ders, konu, öğrencinin notu, deneme ve bölüm adı, soru numarası, işaretlenen ve doğru şık (`ai_similar_question_source`; yalnız sahibi çağırır, ad ve numara dönmez). **Fotoğraf** yalnız öğrenci onay kutusunu işaretlerse gider; uyarı "fotoğrafta adın, numaran, okulunun adı ya da yüzün olmamalı" der ve notun da gideceğini söyler. Sunucu fotoğrafı gizli depodan kendisi okur.
- **Model Claude Sonnet 5.5,** orta çaba, JSON şeması; reddederse sunucu tarafı yedek model (`fallbacks: "default"`); maliyet cevabı yazan modelin fiyatıyla yazılır. Sayılar serbesttir (matematik sorusu yeni sayı içerir); denetim biçim, beş farklı seçenek, tek doğru harf, uzunluk ve yasak sözcüklere bakar.
- **Cevap gizli başlar:** öğrenci önce çözsün diye doğru şık ve çözüm "Cevabı göster" ile açılır.
- Defter kaydı silinince (öğrenci ya da 7.3 hesap silme) üretilen sorular da silinir.

---

### Karar: Kötü gün ve açılış: dosyalar yedeğe, tatbikat prova sunucusunda, hukuk metni hukukçuda

**Durum:** Kabul edildi · dosya yedeği #675; tarifler bu PR
**Tarih:** 2026-12-13
**Onaylayan:** Arda Bülent (dört soruda; üçünde önerilen seçenek)

**Bağlam:** Sıra tablosunun 8. adımı: 7.4 yazılı kurtarma tarifi, T4 kötü gün tatbikatı, C3 açılış tarifi. Başlarken üç açık vardı: dosyalar (ödev eki, defter fotoğrafı, sınıf belgesi) gece yedeğinde yoktu (ALTYAPI §c); gerçek yedeği açan anahtar yalnız kurum sahibinde olduğu için tatbikatın yeri belirsizdi; C3'ün KVKK ve sözleşme metinleri hukukçu onayı istiyordu.

**Karar (kurum sahibi):**

1. **Dosyalar gece yedeğine eklenir.** Aynı şifreli arşivin `files/` klasörü; liste veritabanından, dosyalar ayrı bir `sb_secret_…` anahtarıyla (`SUPABASE_SECRET_KEY`) iner. Depoda dosya varken sır yoksa görev düşer.
2. **Yedekten geri dönüş tatbikatı H1 prova sunucusu kurulunca** yapılır, yerelde değil. O güne kadar 7.4 ve T4 🟡 kalır; tarif "prova edilmedi" diye yazar.
3. **C3 bugünkü sistem için** yazılır. İlk müşterinin ayrı kurulumunun tarifi o kurulumla, kendi deposunda.
4. **Hukuk metinleri için ajan eksik listesi ve taslak hazırlar,** onayı hukukçu verir. Taslaklar `ops/hukuk/` altında, kurum adı olmadan; onaydan önce uygulamaya ya da siteye konmaz.

**Ajanın uygulama kararları:**

- Kurtarma tarifi belirtiden başlar (9 senaryo) ve her olay GitHub'da bir issue olarak kaydedilir; son satırı "bu tarifte eksik olan"dır, tarif olaydan sonra düzeltilir.
- Yedekten veri kurtarma **canlının üzerine geri yükleme değildir:** yedek ayrı bir veritabanına açılır, kaybolan satırlar oradan seçilip eklenir (o geceden sonra girilen veri silinmesin).
- Açılıştan önce kapanması gereken sekiz iş `ops/acilis.md` §1'de tek tabloda; ilk gerçek kurum bunlar kapanmadan alınmaz.
- Kayda geçen açık: toplu içe aktarmanın "son aktarımı geri al" yolu yok; T4 tatbikatında denenecek.

**Alternatifler:**

- **Tatbikatı şimdi yerelde, ajanın kendi deneme anahtarıyla yapmak:** önerilen buydu; kurum sahibi gerçek makinede yapılmasını seçti.
- **Dosyaları bilinen sınır olarak bırakmak:** canlıda 0 dosya varken ucuz görünüyor, ama ilk ödev ekiyle sessizce gerçek bir açığa dönüşürdü.
- **Hukuk metnini ajanın son hâliyle yazması:** reddedildi; KVKK md. 9 aktarım dayanağı, çocukların verisi ve saklama süreleri hukuki görüş ister.

---

### Karar: Kesintide son veri tarayıcıda gösterilir (kişiye bağlı, 12 saat); çift kayıt engeli ayrı adımda

**Durum:** Kabul edildi · R1b-1 bu PR; R1b-2 (çift kayıt engeli) sırada
**Tarih:** 2026-12-13
**Onaylayan:** Arda Bülent (iki soruda önerilen seçenek, tasarıma "uygun")

**Bağlam:** R1'in ilk yarısı (#554–#556) sunucu yanıt vermediğinde kullanıcıya bunu söylüyordu, ama ekranlar boş kalıyordu: hata veren sorgu elindeki veriyi değil hata kutusunu çizer (117 yer). Kesintide sayfayı yenileyen kişi "hizmet yok" ekranına düşüyordu.

**Karar (kurum sahibi):**

1. **Tarayıcıda sınırlı bir kopya tutulur.** Kişiye bağlıdır (anahtarda kullanıcı kimliği), en çok 12 saat geçerlidir, çıkışta, hareketsizlik yüzünden kapanan oturumda ve hesap değiştirince silinir. Şifre kilidindeki hesaba ve platform operatörüne kopya tutulmaz.
2. **Araç TanStack'in resmî eklentisidir** (`@tanstack/react-query-persist-client`). Depolama için kütüphane eklenmez; IndexedDB için yaklaşık 90 satırlık kendi bağdaştırıcımız yazıldı.

**Ajanın uygulama kararları:**

- Kopyaya yalnız **izin listesindeki** ekranlar girer (`offlineCopy/policy.ts`). Yeni bir ekran kendiliğinden girmez. Dışarıda kalanlar: süreli dosya bağlantıları (defter fotoğrafı, ödev eki, kaynaklar), yapay zekâ sonuçları, personel notları, mesajlar, ayarlar ve platform paneli.
- **Kesintide son veri tek yerde gösterilir** (`lib/staleFallback.ts`). Sorgu sunucuya ulaşamazsa (ağ, 5xx, süre sınırı) ve elde veri varsa hata yerine o veri döner. Bant bunu "Gösterilen bilgiler HH:MM itibarıyla; şu an güncellenemiyor" diye yazar. Yetki reddi ve veritabanı süre sınırı eskisi gibi hata kalır, çünkü bunlar kesinti değil sunucunun verdiği cevaptır. 117 ekrana tek tek dokunulmadı.
- **Kesintide sayfa yenilenirse kimlik kopyası açılır:** aynı kişi, 12 saat içinde, iki adımlı girişi açıksa ikinci kod girilmiş oturum. Bu yalnız görüntüdür; her istek yine sunucuda (RLS) yetkilendirilir. Sunucu dönünce gerçek kimlik yerine geçer. Kopyadan açılan oturum 12 saatlik süreyi uzatamaz.
- 5 MB'ı geçen kopya yazılmaz; eskisi de silinir. Yeni sürüm yayınlanınca eski kopya atılır. Kopyanın okunması ya da yazılması başarısız olursa giriş ve ekranlar durmaz.
- Demo derlemesinde kopya yoktur.

**Tarayıcıda ölçüldü (yerel, gerçek kip):** yönetici Öğrenciler'deyken API kapatıldı, sayfa yenilendi. 9 öğrenci göründü ve bantta saat notu çıktı. API açılınca bant 6 saniyede kalktı. Çıkışta kopya silindi. Bant 390 ve 360 px genişlikte taşmadı. Denerken iki hata bulundu ve düzeltildi:

- React Query seçenekleri ikinci kez birleştirince sarmalayıcı iki kat sarılıyordu ve dıştaki içtekinin işaretini siliyordu.
- Kopyadan gelen veri, sorgu çoktan hata aldıktan sonra yerleşince işaretsiz kalıyordu.

**Alternatifler:**

- **Her ekranın hata durumunu tek tek "eski veriyi göster"e çevirmek:** 117 yer; reddedildi, aynı kural tek yerde.
- **Kopyasız kalmak (yalnız açık sekmedeki bellek):** sayfa yenilenince her şey gidiyordu; kesintinin en sık görüldüğü an tam o.
- **`localStorage`:** eşzamanlı ve 5 MB sınırlı, ana iş parçacığını bloklar; IndexedDB seçildi.

> **Sonradan ek (2026-12-13, R1b-2):** çift kayıt engeli kuruldu. Yeni kaydın kimliğini istemci üretir (`lib/submissionKey.ts`). Aynı içerik yeniden gönderilirse aynı kimlik kullanılır. İlk deneme yazılmışsa ikincisi birincil anahtara çarpar (`<tablo>_pkey`, 23505) ve "zaten kaydedildi" sayılır. Başka bir benzersizlik kuralına çarpmak, örneğin öğrenci numarası, yine hatadır.
>
> - **Kapsam:** öğrenci (yeni öğrenci akışı), deneme, ödev, duyuru ve yanlış defteri. Göç `20270131000000`, beş tablonun `id` sütununa `authenticated` için yalnız ekleme izni verir; güncelleme izni yoktur, RLS değişmez.
> - **K-00 kuralı:** "yüke id konmaz" kuralı bir sütun yetkisinin sonucuydu. Bu beş tablo için bilerek değişti. İstemci id göndermezse davranış eskisi gibidir.
> - **İçerik değişirse yeni kimlik üretilir.** İlk deneme aslında yazılmışsa iki kayıt olur; aynı kimliği korumak düzeltmeyi sessizce kaybettirirdi.
> - **Kapsam dışı (sırada ayrı iş):** RPC ile yazılanlar. Ödeme planı (`save_payment_plan`) ve soru (`ask_question`) sunucu fonksiyonunda değişiklik ister. Taksit "ödendi" işareti ve yoklama zaten tekrarlanabilir (güncelleme/upsert).

> **Sonradan ek (2026-12-13, R1b-2b):** RPC ile yazılan iki kayıt da kapsandı (göç `20270201000000`). `save_payment_plan` son parametre olarak `p_new_plan_id` alır, `ask_question` da `question_id`; ikisinin de varsayılanı `null`, eski çağrılar aynen çalışır. Aynı kimlikle ikinci çağrı yeni kayıt açmaz, ilkini döndürür:
>
> - Plan ve taksitleri yeniden yazılmaz.
> - Soru günlük 5 hakkından düşmez ve alıcıya ikinci bildirim gitmez.
> - Kimlik başkasının kaydına aitse çağrı reddedilir.
>
> `save_payment_plan` çağıranın yetkisiyle çalıştığı için `payment_plans.id` sütununa ekleme izni verildi. Var olan planı düzenlemek zaten tekrarlanabilir: ödenmemiş taksitleri yeni listeyle değiştirir.

---

### Karar: Veri büyümesi ölçülür; eski bildirim, denetim kaydı ve yoklama ayrıntısı süreyle sınırlanır

**Durum:** Kabul edildi · tamamlandı. D1a (bildirim, denetim, indeks, tek kural tablosu, uyarı, sağlık alarmı, dosya kullanımı) #681; D1b (yoklama aylık özeti) aşağıdaki "D1b uygulaması"nda
**Tarih:** 2026-12-13
**Onaylayan:** Arda Bülent. Dört soruda üçünde önerilen seçildi; denetim kaydında önerilen 2 yıl yerine **1 yıl** seçildi.

**Bağlam:** Ana plan adım 9'daki D1: bir yıllık büyüme benzetimi, ücretsiz sınırda kaç kurum sığar. Benzetim `scripts/olcum/bir-yil-buyume.sql`. Betik yerel veritabanında bir işlem içinde tipik bir dershanenin bir yılını yazar, tablo tablo ölçer ve geri alır. Varsayımlar:

- 300 öğrenci, 12 sınıf, 25 öğretmen, 400 veli, 36 hafta;
- sınıf başına haftada 24 yoklamalı ders saati ve 8 ödev, ödevlerin %70'i teslim;
- iki haftada bir 4 bölümlü deneme ve her sınıfa bir kurum içi sınav;
- haftada 3 duyuru, öğrenci başına 9 taksit ve yılda 30 defter kaydı.

Bildirim alıcıları tetikleyicilerin seçtiği kişilerle aynı hesaplandı.

**Ölçüm:** yılda **~272 MB**; iki koşu 272,2 ve 272,7 MB verdi.

| Kalem                                             | MB/yıl | Bugünkü saklama                  |
| ------------------------------------------------- | ------ | -------------------------------- |
| Bildirim (~430 bin satır, kişi başı günde ~3)     | 119    | mesaj/soru/cevap dışında süresiz |
| Yoklama ayrıntısı (~260 bin satır)                | 62     | süresiz                          |
| Denetim kaydı (satır başına iz)                   | 51     | süresiz                          |
| Ödev teslimi, sınav, cevap kâğıdı, defter, taksit | ~40    | süresiz (asıl kayıt)             |

- **Ücretsiz sınır:** canlı veritabanının sabit yükü ~20 MB, kullanılabilir alan ~478 MB. Bu, böyle bir dershanenin ~1,7 yılı demek. 100 öğrencili bir pilot kurum yılda ~90 MB üretir.
- **Dosya deposu:** ücretsiz depo (1 GB) veritabanından önce dolar; defter fotoğrafı tek başına yılda yüzlerce MB tutabilir. Canlıda henüz dosya yok; bu kısım ölçüm değil, tahmin.
- **İndeksler:** şemada önek tekrarı olan tek indeks `attendance_records_session_idx`; `(session_id, student_id)` benzersiz indeksinin önekidir. Kalan büyük indeksler yabancı anahtar kapısının istediği indekslerdir.

**Karar:**

1. **Bildirim:** okunmuş 90 gün, okunmamış 1 yıl sonra gece temizliğinde silinir. Bildirimin konusu olan kayıt (ödev, sınav, yoklama) etkilenmez. Tekrarı bildirime bakarak engelleyen işler daha kısa pencereye bakar: ödeme hatırlatması son 10 gün, haftalık rapor bu hafta. Bu yüzden silmek tekrar gönderime yol açmaz. Yer: ~119 → ~47 MB.
2. **Denetim kaydı 1 yıl.** Tek istisna `membership.removed`: kurumdan çıkarılan kişinin eski üyeliğine giden tek iz odur ve hesap silme (`internal_record_memberships`) onu arar. Silinseydi, bir yıldan önce çıkarılmış birinin kimliği eksik silinirdi. Denetim Kaydı ekranı "son bir yıl" der. Hukukçu başka bir süre isterse tek satırlık göç yeter (`ops/hukuk/eksikler.md` §5-5).
3. **Yoklama (D1b):** biten eğitim yılının ayrıntısı öğrenci × ay × ders sayılarına (geldi/gelmedi/geç) toplanır. Geçmiş devam oranı kalır, "şu gün şu saatte gelmedi" bilgisi kalmaz. Geçmiş yıl ~62 → ~3 MB.
4. **Dosyalar (D1c):** ölç ve uyar. Kurumun kullandığı alan Ayarlar'da görünür; toplam depo %80'e gelince ORBIT ekibine uyarı gider. Kota ve silme yok.
5. `attendance_records_session_idx` kaldırılır.

Silinen satır sayıları her gece `platform.retention_purged` iz kaydına yazılır (`old_notifications`, `audit_events`).

**Gerekçe:** ölçülen büyümenin üçte ikisi, yaşlandıkça değeri düşen üç kalemden geliyor. Asıl kayıtlar (sonuç, teslim, ödeme) süresiz kalır; yalnız onların gölgesi kısalır. Ücretli plana geçiş zaten ilk gerçek müşteriyle gelir. Ama sınırsız büyüyen bir tablo orada da para ve yedekleme süresi demektir.

**Alternatifler:**

- _Okunmuş bildirim 180 gün:_ ~70 MB; reddedildi.
- _Denetim kaydı 2 yıl:_ önerilendi; kurum sahibi 1 yılı seçti.
- _Yoklama 2 yıl sonra özet:_ reddedildi.
- _Kurum başına dosya kotası:_ şimdilik yok; ölçüm geldikçe yeniden bakılır.

**Ek karar (2026-12-13, aynı gün, aynı PR #681):** kurum sahibi ilk taslağa üç itiraz etti: "süreler dağınık", "silinmeden önce uyarı gelmeli", "bu sistem zamanla bozulmasın; Ayarlar'da tek yerden görülsün". Üç soruda da önerilen seçildi. PR, uyarı olmadan hiçbir silme canlıya çıkmasın diye bu ek bitene kadar bekletildi.

1. **Süreler tek tabloda:** `retention_rules` (göç `20270203000000`). Gece temizliği süreyi her gece buradan okur (`internal_retention_interval`). Kural yoksa temizlik hata verip durur; sessizce atlamaz. Ayarlar da aynı tablodan gösterir. pgTAP iki yönde zorlar: süreli her kural temizlikte kullanılır, temizliğin kullandığı her süre tabloda vardır. Böylece iki yer birbirinden kopamaz.
2. **Kurum yalnız görür.** Süreler bütün kurumlarda aynıdır, KVKK aydınlatma metni de tektir. Değiştirmek ORBIT'in göç işidir.
3. **Uyarı:** iki tür `warns` işaretlidir: denetim kaydı ve form yanıtları. Kurumun saklamak isteyebileceği bu kayıtlar için:
   - Ayarlar → **Veri ve Saklama** sekmesi önümüzdeki 35 günde silinecekleri sayar.
   - Ayın 1'inde 09:00'da (`orbit-saklama-uyarisi`) kurum geneli yöneticiye bildirim gider: tür `retention`, ayda bir kez, tıklayınca sekme açılır.
   - Denetim kaydı dışa aktarma kümesine eklendi.
   - Bildirim, mesaj ve hız sınırı defterleri uyarısız gider; içerikleri başka yerde durur.
4. **Bozulursa haber:** `internal_system_health()` şunlara bakar:
   - son koşusu başarısız `orbit-*` gece işi;
   - 26 saattir başarıyla koşmamış temizlik;
   - 26 saattir başarılı makbuz yazmamış gece yedeği;
   - %80'i geçen dosya deposu ya da veritabanı.

   Bulduğu sorun saatlik hata özeti e-postasının en üstüne girer ve aynı sorun günde en çok bir kez yazılır. Gece yedeği artık bitince `backup_runs` makbuzu yazar (`record_backup_run`, yalnız yedeğin veritabanı rolü). Healthchecks.io alarmı ayrıca sürer.

5. **Sekme:** eski "Veri Yönetimi" artık "Veri ve Saklama"dır (kimlik `veri-yonetimi`, eski bağlantılar bozulmaz). İçinde süreler, yaklaşan silmeler, son temizlik ve son yedek, kurumun dosya alanı ve dışa aktarma bulunur. Yalnız kurum geneli yönetici görür (`organization_data_overview`); şube yöneticisine panel gösterilmez.

_Reddedilen:_ kurumun süreyi kendisinin uzatması. Kurum başına farklı süre KVKK metnini kurum başına ayırır, temizliği de karmaşıklaştırır.

**D1b uygulaması (2026-12-13, göç `20270204000000`):** karar 3 ("yıl bitince aylık özet") şöyle uygulandı:

- **Ne zaman:** eğitim yılı 1 Eylül'de başlar. Bir yoklama satırı geçen eğitim yılına aitse **ve** 26 haftadan eskiyse gece temizliğinde özete döner. İkinci şart kararın kendisinde yoktu ve uygulama sırasında eklendi. Sebebi: raporlar, dikkat listesi ve takip geriye en çok 26 hafta bakar. Özet 1 Eylül'de hemen yapılsaydı eylüldeki "son 4 hafta" raporu ağustostaki yaz kursunu göremezdi. Sonuç olarak haziran ayrıntısı aralıkta, ağustos ayrıntısı şubatta özete döner. Ekranlar en çok 30 gün geriye bakar.
- **Özet:** `attendance_monthly_summaries`, öğrenci × sınıf × ders × ay başına dört sayı tutar: katıldı, geç, gelmedi, izinli. Arşivlenmiş oturum özete girmez ama silinir. Aynı ay daha önce yazılmışsa sayılar üstüne eklenir (geçmiş tarihli oturum sonradan açılabilir). Sayılar önce yazılır, ayrıntı aynı işlemde sonra silinir.
- **Okuyanlar:** bütün zamanı okuyan iki yer özeti de okur:
  - devam yüzdesi (`student_attendance_counts`); pgTAP özetlemeden önce ve sonra aynı sayıyı verdiğini zorlar;
  - dışa aktarma (yeni küme "Yoklama aylık özeti").
- **Uyarı:** kural tablosunda `attendance_details` (26 hafta, uyarılı). Süresi yaklaşınca Ayarlar → Veri ve Saklama gösterir, ayın 1'i bildirimine de girer.

Bununla D1'in üç parçası tamam; D1c (dosya kullanımı) #681'e katılmıştı.

---

### Karar: Ortak sunucu netcup'ta; Coolify paneli alan adıyla ve iki adımlı girişle açık

**Durum:** Kabul edildi · ROADMAP M1 (sunucu, panel ve bildirim bitti; kendi çalıştırıcı ve depo gizliliği sırada) · ayarlar `PLATFORM_SETTINGS.md` §3.18
**Tarih:** 2026-12-13
**Onaylayan:** Arda Bülent (sunucuyu kendisi seçip aldı; panel ayarları için _"tüm panel işlerini sen yap"_; ikinci kullanıcı için _"benim projelerimi görüntülemesinde problem yok, işlerimiz karışmasın yeter"_)

**Bağlam:** M1 (ortak sunucu) ve H1 (verisiz prova) planda Hetzner üzerine yazılıydı. Kurum sahibi sunucuyu netcup'tan aldı. Sunucuyu kurum sahibi ve ailesinden biri kullanacak (karar "İlk müşterinin sistemi ayrı depoda ve ayrı kurulumda yaşar", 3. madde).

**Karar (kurum sahibi):**

1. **Sağlayıcı netcup**, VPS 2000 G12.5 (8 çekirdek, 16 GB bellek, 256 GB disk), aylık faturalı. İşletim sistemi Debian 13. Hetzner yerine; M1 ve H1 bu sunucudadır.
2. **Coolify paneli `panel.orbitk12.com` adresinde, internete açık.** Koruması şifre ve iki adımlı giriştir. Panele IP kilidi önerildi; ikinci kullanıcı başka yerden bağlanacağı için şimdilik kurulmadı.
3. **İkinci kullanıcı aynı Coolify ekibinde, kendi projesiyle, "Member" rolüyle çalışır.** Ayrı ekip ve ayrı makine önerildi; kurum sahibi gerekmediğini söyledi.

**Teknik karar (ajan):**

- **SSH yalnız anahtarla;** şifreyle giriş kapalı. Root anahtarı bugün yalnız kurum sahibindedir.
- **Coolify'ın kendi kapıları** (8000, 6001, 6002, 8080) yalnız kurum sahibinin IP'sine açıktır. Docker'ın yayınladığı kapılar işletim sisteminin giriş kuralını atladığı için kilit `DOCKER-USER` zincirindedir; açılışta bir systemd servisi yeniden kurar. Ev IP'si değişirse betikteki tek satır değişir.
- **Bildirimler yalnız hata durumunda** gelir (yayın, yedek, zamanlanmış iş, sunucuya ulaşılamaması, disk), e-posta Resend üzerinden `coolify@orbitk12.com` adresinden gider. Başarı bildirimleri kapalı.
- **İşletim sisteminin güvenlik güncellemeleri** kendiliğinden kurulur; Coolify kendini günceller.

**Bilinen sınır:** Coolify'da yalnız okuma rolü yoktur. Aynı ekipteki her üye bütün projeleri değiştirebilir. Uygulama kurabilen ya da panelin Terminal'ini açabilen üye, pratikte sunucuda root yetkisine sahiptir. Bu yüzden "bu sunucuda kurum verisi ve yedeği tutulmaz" kuralı burada da tek güvenlik sınırıdır. Ayrıca gizli anahtar kullanan dağıtım işleri GitHub'ın sunucularında kalır (önceki karar). Uygulamalara bellek ve işlemci sınırı konur; biri makineyi doldurup ötekini durdurmasın.

**Veri yerleşimi:** netcup'ın veri merkezleri Almanya ve Avusturya'dadır, Türkiye yoktur. Bu sunucuda kişisel veri olmadığı için KVKK açısından bir şey değişmez. İlk müşterinin canlısı (M3) Türkiye'de ayrı sunucuda kalır.

**Alternatifler:**

- **Hetzner (plandaki):** kurum sahibi netcup'ı seçti. Coolify ve Supabase sağlayıcıdan bağımsız kurulduğu için plan değişmiyor (kısıt 6).
- **Paneli IP'ye kilitlemek:** ikinci kullanıcı farklı yerden bağlandığı için şimdilik reddedildi. İkisinin de sabit IP'si olursa yeniden konuşulur.
- **İkinci kullanıcıya ayrı ekip ya da ayrı makine:** tam ayrım sağlar, ama kurum sahibi görünürlüğü sorun görmedi. "İşler karışmasın" kuralı proje adı ve kaynak sınırıyla sağlanır.

---

### Karar: Gece yedekleri kurum sahibinin bilgisayarına iner; GitHub'da yalnız son günler kalır

**Durum:** Kabul edildi · ROADMAP M1 · tarif `ops/yedek/README.md` — "Bilgisayara indirme"
**Tarih:** 2026-12-13
**Onaylayan:** Arda Bülent (_"yedekleri benim bilgisayarıma kaydetsek, belli bir sürede silsek, böylece github bağımlılığı tamamen silinir"_; _"tam otomatik bir sistem kuralım"_; gizli anahtarla yedeklerin aynı bilgisayarda durması için _"şimdilik problem yok"_)

**Bağlam:** Depo gizliye alınınca GitHub eklerinin (artifact) payı sınırlandı ve şifreli yedekler 90 gün GitHub'da duruyordu. Kurum sahibi yedeklerin GitHub'a bağlı olmamasını istedi. Ortak sunucuya konamaz: orada kurum verisi ve yedeği tutulmaz (önceki karar).

**Karar:**

1. Her gece alınan şifreli yedek GitHub'da **7 gün** durur (önceden 90).
2. Kurum sahibinin bilgisayarındaki Windows görevi her gün ve oturum açılınca yedekleri `Belgeler\ORBIT-yedek`'e indirir, doğrular ve **90 gün** tutar.
3. GitHub kopyası, bilgisayarda doğrulandıktan **3 gün** sonra silinir. Son üç günün yedeği iki yerde birden durur; bilgisayar bir gece bozulursa en yeni yedek GitHub'dadır.
4. Bilgisayar indirmeyi bırakırsa günlük sağlık kontrolü GitHub'da **5 günden eski** yedek görür ve kırmızı biter (GitHub e-posta atar).

**Teknik karar (ajan):** onaylanan taslak "indirince sil" diyordu. Ajan 3 gün beklemeyi ekledi: yedeğin tek bir makineye bağlı kaldığı an kısalsın. Alarm eşiği buna göre 5 gün (3 + kullanıcının istediği 2 gün).

**Bilinen sınır:** 3 günden eski yedekler tek bir bilgisayarda ve aynı bilgisayarda gizli anahtar da duruyor. Bilgisayar kaybolursa yedekler de anahtar da gider; çalınırsa yedekler açılabilir. Kurum sahibi pilot öncesi dönem için kabul etti. **İlk gerçek kurum verisinden önce** ikinci bir yer (harici disk ya da şifreli bulut kopyası) ve gizli anahtarın ayrı yeri yeniden değerlendirilir.

**Alternatifler:**

- **Yedeği ortak sunucuda tutmak:** reddedildi; ortak sunucuda kurum verisi yok kuralı.
- **Üçüncü bir depolama (S3, R2):** yeni sağlayıcı ve yeni sır demek; ilk gerçek kurumdan önceki değerlendirmede yeniden konuşulur.
- **GitHub'da 90 gün bırakmak:** gizli depoda ek payını yer ve kurum sahibinin istediği bağımsızlığı sağlamaz.

---

### Karar: Depo yeniden herkese açık; işler GitHub'ın makinelerinde (kendi çalıştırıcılar beklemede)

**Durum:** Kabul edildi · uygulandı
**Tarih:** 2026-12-13 (akşam)
**Onaylayan:** Arda Bülent (_"repoyu şimdilik canlıya alayım, kontrollerin hepsi yine github'da koşsun, çünkü şuan çok sık pr atmam gerekiyor. İşler azaldığında tekrar sunucuya geçeriz, hatta test için gerek yoksa hiç geçmeyebiliriz de"_; panel işleri için _"panel işlerini sen hallet"_)

**Bağlam:** Aynı gün sabah depo kendi çalıştırıcılar için gizliye alınmıştı (M1, "Ortak sunucu netcup'ta"). İlk yoğun akşamda (bir saatte 4 PR, 2 birleştirme) Supabase'li işler tek `orbit-supabase` çalıştırıcısında sıraya girdi. Son iş ~40 dakika bekledi. İkinci Supabase çalıştırıcısı kapı çakışması yüzünden ek iş istiyordu; karne de sunucu yükünü 7,96 / 8 çekirdek ölçtü. Yani darboğaz yalnız tek çalıştırıcı değil, işlemciydi.

**Karar:**

- Depo herkese açık. Açık depoda GitHub'ın makineleri sınırsız ve ücretsiz; her iş ayrı makinede koşar, sıra oluşmaz.
- Değişken `ORBIT_CALISTIRICI=github` ile bütün işler GitHub'a döndü.
- Kendi çalıştırıcılar depoya bağlı kalmaz: herkese açık depoda dışarıdan açılan bir PR, ortak sunucuda (Coolify ve ikinci kullanıcının projeleri de orada) kod çalıştırmayı deneyebilir. Servisler durduruldu, çalıştırıcılar depodan çıkarıldı; kurulumlar sunucuda bekliyor.
- Karne ve nöbet değişken `github` iken kendiliğinden atlanır.
- Ortak sunucu Coolify, H1 provası ve ikinci kullanıcı için kullanılmaya devam eder.

**Reddedilen:**

- _İkinci Supabase çalıştırıcısı._ İşlemci zaten doluydu, kazanç küçük kalırdı.
- _Daha büyük sunucu paketi._ Masraf; sık PR dönemi geçici.

**Açık kalan:** depo görünürlüğü ilk gerçek kurum verisinden önce yeniden değerlendirilir (issue #694). Kendi çalıştırıcıya dönüş tarifi: `ops/runner.md` başı.

---

### Karar: T2: yük testi tek makinede, boyut turlarıyla

**Durum:** Kabul edildi · takım yazıldı (T2a), koşum ve rapor sırada (T2b, T2c)
**Tarih:** 2026-12-13 (gece)
**Onaylayan:** Arda Bülent (_"[ilk müşteri] için hem DB için hem uygulamayı çalıştırmak için sunucu tutacağız 1 yada 2 tane o yüzden ikisinin de en kötü senaryo testinin yapılması lazım, yükleri ağır tut aynı anda 700 kişi girmiş gibi yapalım"_; yöntem için _"B ile devam edelim … sunucumuz boş istediğimiz kadar yorabiliriz"_; tasarıma _"uygun"_)

**Bağlam:** İlk müşterinin kendi sunucusu tutulacak (M3) ve "kaç çekirdek, kaç GB, tek mi iki mi" sorusunun cevabı ölçülmeden verilemez. Eylül ölçümleri yerel yığında yapılmıştı. Yerel PostgREST havuzu 10 bağlantıydı ve dirsek o havuzun dirseğiydi; o sayılar "N kişiyi kaldırır" demeye yetmez. Canlıya yük basılmaz, demo da M3'ü temsil etmez.

**Karar:**

- Test ortak sunucuda (netcup, 8 çekirdek) Supabase'in resmî kendi-kurulum paketiyle yapılır. M3'te de aynı paket kullanılacağı için kurulum H1 provasının ilk yarısı sayılır. İçinde yalnız sahte veri vardır, hiçbir kapı dışarı açılmaz (127.0.0.1).
- Sunucu boyutları tek makinede taklit edilir. Supabase'in bütün parçaları bir systemd grubunda (`orbit-yuk.slice`) koşar. Tur, grubun toplam çekirdek ve belleğini sınırlar: S 2/4, M 4/8, L 6/12. İki sunucu turu (I) veritabanını 3 çekirdek / 6 GB'lık, öteki parçaları 3 / 6'lık ayrı gruba koyar. Yük üreteci kalan iki çekirdekte koşar.
- Yük tahmin değil, uygulamanın kendi isteklerinin kaydıdır. Playwright her rolle her sekmeyi gezer, attığı istekleri yazar. k6 bu kaydı her sanal kullanıcının kimlikleriyle tekrarlar. Kaydın kimliksiz hâli depoda belgedir (`supabase/perf/yuk/katalog.json`).
- Veri: 1000 öğrenci, ~1500 veli, 60 öğretmen ve bir ders yılı geçmiş. Bunlara ek olarak dört küçük kurum (RLS gerçekten ayırsın). Mevcut örnek veri üreticisinin `ORBIT_TOHUM_PROFIL=yuk` profiliyle, arayüzün yolundan yazılır.
- Senaryolar: merdiven (100→1000), giriş fırtınası, sonuç fırtınası, yazma yoğunluğu, canlı bildirim (700 × 2 kanal + toplu duyuru), fotoğraf, ve hepsinin üstüne gece yedeği.
- 700 kişide başarı ölçütü:
  - okuma p95 < 800 ms
  - yazma p95 < 1,5 s
  - giriş p95 < 3 s
  - hata < %0,5
  - yayın ulaşma p95 < 3 s
  - işlemci < %70

**Reddedilen:**

- _Ayrı kiralık makineler (S/M/L için üç sunucu)._ Sağlayıcı farkı ve ağ gecikmesi gerçekçi olurdu. Ama masraf ve kurulum yükü vardı, ortak sunucu ise zaten boştu. Ağ gecikmesi rapora hesapla eklenir.
- _Jetonları sırla basmak (eylül yöntemi)._ Giriş fırtınası gerçek şifre doğrulamasını ölçmeli. Giriş sınırı, her sanal kullanıcının kendi başlığıyla kişi başına işletilir (`docker-compose.yuk.yml`).
- _Elle yazılmış istek listesi._ Uygulama değiştikçe eskir. Kayıt her koşudan önce yeniden alınır.

**Bilinen sınırlar:** ağ gecikmesi yok (iyimser; +20–40 ms eklenir); iki sunucu turunda parçalar arası ağ yok; disk paylaşımlı; zamanlanmış işler test boyunca kapalı. Tarif: `ops/yuk/README.md`.

---

### Karar: T3: önce sorgu, sonra donanım; hedef kurum başına ~1.500 öğrenci

**Durum:** Kabul edildi · uygulanıyor (13 PR birleşti; kalan sıra `ops/yuk/sonuc-2026-12-16.md` §9) **Sonradan düzeltme (2026-12-17):** 19 PR birleşti (#720–#725 eklendi); güncel sıra `ops/yuk/sonuc-2026-12-17.md` §8, dersler `ops/yuk/TECRUBELER.md`.
**Tarih:** 2026-12-14 – 2026-12-16
**Onaylayan:** Arda Bülent (tasarıma _"uygun, devam et"_; donanım için _"önce düzelt, ölçüm ne derse onu al"_; 2026-12-16: hedef ~2.000 eşzamanlı, yük aracı _"Sunucuda hafif k6"_, kurulum günü için _"öğretmen toplu hesap açmayı sıraya ekle"_)

**Bağlam:** T2 (`ops/yuk/sonuc-2026-12-14.md`) bugünkü kodla 700 eşzamanlı kişiyi hiçbir makul sunucunun karşılamadığını gösterdi. Sebep donanım değil, satır başına yetki soran birkaç sorguydu. 2026-12-16'da hedef büyüdü: [ilk müşteri] sonrası ~1.500 öğrencili kurum olasılığı; en kötü an (öğrencilerin hepsi + velilerin bir kısmı) ~2.000 eşzamanlı kişi; her kurum kendi sunucusunda.

**Karar:**

- Önce sorgular düzeltilir, donanım en son ölçümle seçilir. Kalıp: yetki kümeleri (`current_user_*_ids()`) istek başına bir kez hesaplanır (`materialized` CTE), satır başına yardımcı çağrılmaz.
- Yetkiye dokunan her düzeltme, eski gövdeyi `pg_temp`'te kurup her kullanıcının gözüyle karşılaştıran bir pgTAP eşdeğerlik testiyle gelir. Testin hatayı yakaladığı, kasıtlı bozulmuş sürümlerle (mutasyon) gösterilir. Sunucuda büyük veride yüzlerce hesapla fark 0 aranır; PR'a önce/sonra ölçüm yazılır.
- Büyük kurum (1.620 öğrenci, 3.091 üyelik) test verisinin parçasıdır. 1.000 satır tavanında kesilen ya da uzun adres üreten her ön yüz okuması sayfalı/parçalı yapılır (`pagedRead.ts`).
- Ara katman (API) kararı ertelendi: sorgu düzeltmeleri bitince tam merdiven ölçülür, katman o ölçümle tartılır (2026-12-15 deneyinde katman doğruydu ama bakım yükü getiriyor).
- Tek sunucu / veritabanı ayrı: aynı sunucuda taklit edilir, sonuç "yaklaşık" diye işaretlenir. Bugünkü ölçüm: işlemcinin büyük kısmı veritabanında; iki sunucuda veritabanı makinesi büyük olmalı, aynı toplam çekirdekle tek sunucu daha iyi.
- Yük aracı sunucuda, ayrı çekirdeklerde ve hafif ayarla koşar.
- Kurulum günü (hesap açma sınırları yüzünden 1.500 öğrencili kurum ≥2 saat): öğretmen toplu hesap açma eklenir; sınır gevşetilmez.

**Reddedilen:**

- _Önce büyük sunucu almak._ T2'de 12–16 çekirdek gerektiği hesaplandı; aynı donanımda sorgu düzeltmesi tek başına kapasiteyi iki katına çıkardı. Donanım sorunu örtüyordu.
- _PostgREST havuzunu büyütmek._ Patlama anındaki havuz hatası belirtidir; işlemci doymuşken havuz büyürse daha çok iş aynı çekirdeklere girer.
- _Yük aracını bilgisayarda koşmak (SSH tüneliyle)._ Denendi (2026-12-16); hatalar tünelin çıktı, ölçüm geçersiz.
- _Kurulum gününde hesap açma sınırını kalıcı gevşetmek._ Sınır keyfi hesap üretimine karşı; kayda bağlı toplu yol aynı işi güvenle yapar.

---

### Karar: Öğretmen toplu hesap: önce bekleyen öğretmen kaydı, sonra 10'arlı partiler

**Durum:** Kabul edildi · uygulanıyor (1. parça: veritabanı, `20270220000000`; 2. parça: `create-teachers-bulk` + aktarma ekranı)
**Tarih:** 2026-12-17
**Onaylayan:** Arda Bülent (üç seçenekten _"Bekleyen öğretmen kaydı"_; açılmamış kayıtlar için _"Ekranda kalsın"_)

**Bağlam:** Excel'den öğretmen aktarma her öğretmen için ayrı `create-member` çağrısı yapıyor; yönetici başına saatte 60 sınırı yüzünden 80–100 öğretmenli kurumun kurulumu bir saati aşıyor (T3 kurulum günü bulgusu). Öğrencideki toplu yol yalnız VAR OLAN kayda, kayıttaki adla açtığı için keyfi hesap üretemez ve sınırı parti başınadır; öğretmenin ise hesaptan önce hiçbir kaydı yoktu (üyelik bir kimlik ister).

**Karar:**

- Excel önce öğretmenleri `pending_teachers`'a yazar (`stage_teacher_import`: ad + branş, en çok 100; bir satır hatalıysa hiçbiri). Yalnız yönetici görür ve siler; yazma yalnız fonksiyonlarla.
- `create-teachers-bulk` çağrı başına en çok 10 bekleyen öğretmene, kayıttaki adla hesap açar; sınır saatte 100 çağrı (öğrenci yoluyla aynı ölçü).
- Üyelik, branşlar ve bekleyen kaydın silinmesi tek işlemdedir (`internal_create_membership_for_pending_teacher`, yalnız service_role). Aynı kayda iki eşzamanlı çağrıdan ikincisi kaydı bulamaz; işlev açtığı kimliği geri siler, ikinci hesap açılmaz.
- Hesabı açılmamış bekleyen kayıtlar aktarma ekranında kalır; yönetici devam eder ya da siler. Kendiliğinden çalışan temizlik işi yok. İz defterine ad yazılmaz.

**Reddedilen:**

- _Kurulum haftasında tekil sınırı gevşetmek (60 → 300)._ Hesaplar yine tek tek açılır; gevşek pencere ele geçmiş bir yönetici hesabına da açıktır.
- _Öğretmen sınırını kalıcı yükseltmek._ En az kod, ama sınırın koruduğu şeyi (keyfi hesap üretimi) kalıcı zayıflatır.
- _Kendiliğinden silinen bekleyen kayıt (7 gün)._ Kurum sahibi istemedi; yarım kalan aktarma ekranda görünür kalmalı.

---

### Karar: Kayıt disiplini: iş, ölçüm, araştırma ve ders aynı gün repoya; git dışı not geçicidir

**Durum:** Kabul edildi · uygulandı (`AGENTS.md` — "Kayıt disiplini", `docsRecordKeeping.test.ts`)
**Tarih:** 2026-12-17
**Onaylayan:** Arda Bülent (_"Bilgi kaybı bizim için büyük sorun. Tecrübelerimiz kayıtlı kalsın. Ayrıca bu süreç dışında da belgelerde yanlış veya eksik varsa güncelle. Her işimiz detaylı tutulacak repoda."_; _"internet aramalarının özetini vs de yaz"_; _"normalde not işlerinin daha sıkı denetimli olması gerekiyordu, bunu ilerleyen zamanda pekiştirmek için gerekirse repoya not al"_)

**Bağlam:** T2–T3 boyunca kayıt işi gevşek kaldı:

- T2/T3 tasarımı, planlar ve derin araştırma raporu haftalarca yalnız `.ai/tasks/` (git dışı) altında durdu.
- 30'dan fazla ölçüm betiği yalnız test sunucusundaydı.
- Test araçlarının 31 dosyası yalnız test dalındaydı.
- 60 internet aramasının sonuçları yalnız konuşmalardaydı.
- 16 Aralık'ın bazı ölçümleri ancak geriye dönük "kayıp bulgu taraması" ile bulundu.
- Yol haritasının durum bölümü üç ayrı yerde eskimişti: canlı adres hâlâ `workers.dev`, sıradaki iş görüşme haftası, T3 satırı 13 PR.

**Karar:**

- Bir iş, ölçüm, araştırma ya da karar bittiği gün kaydı repoya girer.
- **Ne nereye:**
  - ölçüm → `ops/yuk/sonuc-<tarih>.md`
  - betik → `ops/yuk/olcum/`
  - araştırma → `.ai/arastirma/README.md` (uzun rapor alt klasöre)
  - ders ve tuzak → `ops/yuk/TECRUBELER.md`
  - karar → burası
- `.ai/tasks/` geçicidir. Kalıcı değeri olan not, en geç gün sonunda temizlenip repoya taşınır.
- PR açıklaması yetmez: başarısız denemeler ve "neden olmadı" belgeye de yazılır.
- Gün sonu denetimi ajanın işidir: konuşmada kalıp repoya girmeyen bir şey varsa aynı gece belge PR'ı açılır.
- Dizinlerin eksiksizliğini ve sunucu adresinin kayda girmemesini `docsRecordKeeping.test.ts` zorlar. Testin bozmaları yakaladığı denendi: eksik araştırma klasörü, eksik sonuç satırı ve dış adres, üçü de yakalandı.
- Bu kararla yapılan ilk tur (2026-12-17):
  - T2–T3 planları `ops/yuk/plan/` altına, ölçüm betikleri `ops/yuk/olcum/` altına alındı.
  - Derin araştırma ve 60 aramanın dizini `.ai/arastirma/` altına yazıldı.
  - Test araçları ana dala alındı.
  - `sonuc-2026-12-17.md` ve `TECRUBELER.md` yazıldı.
  - Yol haritasındaki üç eski bilgi düzeltildi.

**Reddedilen:**

- _Kaydı yalnız PR açıklamasında tutmak._ PR açıklaması aranabilir ama dağınıktır. Dersler ve başarısız denemeler orada kaybolur.
- _Ayrı bir günlük dosyası._ Daha önce denendi ve 28 commit boyunca güncellenmediği için emekliye ayrıldı ("Belge sayısı değil bakım borcu"). Bu karar yeni bir günlük açmıyor: kayıtlar konusuna göre var olan belgelere gidiyor, dizinleri test zorluyor.

---

### Karar: Yetki yardımcıları plpgsql yazılır (plan bağlantı boyunca saklanır)

**Durum:** Kabul edildi · PR'da (göç `20270222000000_permission_helpers_keep_their_plans.sql`, test `permission_helpers_keep_plans.test.sql`)
**Tarih:** 2026-12-17
**Onaylayan:** Arda Bülent (sorgu turunun sırasına _"merge edildiler, devam edebilirsin … sırada sistemi daha iyi hale getirmek var"_; öğretmen adlarının tarayıcıda 5 dk saklanmasına _"uygun"_)

**Bağlam:** 17 Aralık gecesi ölçümünde veritabanı zamanının birincisi `class_staff_names` idi (`ops/yuk/sonuc-2026-12-17.md` §7.4). Teşhis (§9): tek sınıflı bir öğrencide bile çağrı ~18 ms sürüyordu, bunun ~15 ms'si yetki yardımcılarıydı. Sebep, yardımcıların işi değil planlanmasıydı. Postgres 17, `security definer` ya da `set search_path` taşıyan SQL fonksiyonunu çağırana açamaz ve her çağrıda yeniden planlar. ORBIT'in bütün `current_user_*` yardımcıları böyle yazılmıştı ve bir istekte onlarca kez, iç içe çağrılıyorlar.

**Karar:**

- `current_user_*` yardımcıları (51), kilit zincirinin üç iç fonksiyonu ve iki gün fonksiyonu (`orbit_today`, `orbit_local_date`) plpgsql'e çevrildi: gövde aynen, oynaklık, `security definer` ve `search_path = ''` aynı. Küme döndüren `return query`, tek değer döndüren `return (select q.* from (…) as q limit 1)` (SQL'in "ilk satır" davranışı); `#variable_conflict use_column`.
- Yeni ya da yeniden yazılan her `current_user_*` yardımcısı plpgsql yazılır. pgTAP testi düz SQL yardımcıyı ve boş `search_path`'i olmayanı kırmızıya boyar.
- `class_staff_names` iki görev kümesini tek çağrıda sorar ve "görülen sınıflar"ın zaten içerdiği okutma kümesini ayrıca hesaplamaz.
- Ön yüzde öğretmen adları sınıf başına 5 dk saklanır, yazmada ve oturum değişiminde silinir (#728).
- Aynı yöntem (düz SQL → plpgsql) yetki yardımcısı olmayan pahalı RPC'lerde **ölçerek, tek tek** denenir; toplu çevrilmez.
  **Sonradan ek (2026-12-17, öğleden sonra):** denendi, kazanç yok (`ops/yuk/sonuc-2026-12-17.md` §10.1). Bu fonksiyonlarda maliyet satır başına tekrarlanan küçük çağrılardaydı; kural T3 kararındaki kalıbın aynısı: yetki kümesi ve "bugün" istek başına bir kez, satırda yalnız karşılaştırma (göç `20270223000000`, test `counts_ask_once_equivalence.test.sql`).

**Ölçüm (aynı makine, aynı veri, arka arkaya):** merdivende okuma p95 100 kişide 142 → 79 ms, 300'de 4.873 → 2.514 ms, 500'de 10.855 → 5.536 ms; hata 500 kişide %5,80 → %0,05. Eşdeğerlik: 55 gövde depodaki son tanımlarla karakteri karakterine aynı; 46 hesapta 26 yardımcının sonucu aynı; pgTAP 2.546 test; çevrilmiş hâlde güvenlik taramasında yeni bulgu yok.

**Reddedilen:**

- _Kilit sonucunu istek başına bir ayarda (`set_config`) saklamak._ Daha az fonksiyona dokunurdu, ama yetki kararını istemcinin de yazabileceği bir değere bağlamak güvenlik sınırını gevşetir; plpgsql aynı kazancı gövdeye dokunmadan veriyor.
- _Yalnız kilit zincirini çevirmek._ Ölçüldü: öğretmen/öğrenci/veli çağrısı 18 → 8 ms; bütün yardımcılarla 4 ms. Kural tek ve basit kalsın diye hepsi.
- _Yardımcıları kaldırıp yetkiyi her sorguda açık yazmak._ Yetki tek yerde yaşamalı (`AGENTS.md` — yetki SQL'de); kopyalar ayrışır.

---

### Karar: Yoklama sayıları haftalık sayaçtan okunur (anında güncellenen türetilmiş tablo)

**Durum:** Kabul edildi · PR'da (göç `20270225000000_attendance_is_counted_once_a_week.sql`, test `attendance_weekly_counts.test.sql`)
**Tarih:** 2026-12-18
**Onaylayan:** Arda Bülent (iki seçenek, anında sayaç ve gece özeti, sunulduktan sonra _"kontrol et en uygunuyla devam edelim"_; seçim ajana bırakıldı)

**Bağlam:** Sorgu turu 3'ten sonra (`ops/yuk/sonuc-2026-12-17.md` §11.6) en pahalı okumalar yoklama sayımıydı: haftalık rapor, öğrenci listesindeki devam sayıları, dikkat listesi. Kural süzgeçleri ucuzdu; maliyet okunan kayıt sayısındaydı (1.620 öğrencide 8 haftada 210.500 kayıt, dönemde 1,1 milyon).

**Karar:**

- `attendance_weekly_counts`: öğrenci × sınıf × hafta başına geldi / geç / gelmedi / izinli. **Türetilmiş veridir**, kaynak `attendance_records` olarak kalır; elle yazılmaz.
- Aynı işlemde, deyim başına tetikleyiciyle güncellenir: kayıt ekleme, düzeltme, silme; oturum arşivleme, geri alma, tarih ya da sınıf değişimi. Artı/eksi farkla yazılır (`on conflict do update`); kayıt yazan deyim oturumu `for share` kilitler, böylece "kayıt eklenirken oturum arşivlendi" yarışı sayacı kaydırmaz.
- Okuma kuralı, kayıtların kuralı ile oturumların kuralının birleşimidir; çağıranın yetkisiyle çalışan `report_attendance_weeks` aynı satırları görür. Kısıtlayıcı kiracı süzgeci var (13. tablo).
- Onarım: `internal_rebuild_attendance_weekly_counts(kurum)`. Zamanlanmış iş yok; kayma şüphesinde elle çağrılır.
- Okuyucular: `report_attendance_weeks`, `student_attendance_counts`, `report_attention_students` (onun asıl yükü olan sınıf ortalaması da öğrenci başına alt sorgudan tek birleştirmeye çevrildi). Öbür yoklama okuyucuları ölçülerek, tek tek taşınır.

**Gerekçe:** Gün içinde alınan yoklama rapora hemen yansımalı (öğretmen yoklamayı alıp raporu açıyor). Yazma maliyeti küçük: sınıf yoklaması bir deyim, sayaçta en fazla sınıf mevcudu kadar satır. Okuma 18 kat az satır.

**Ölçüm:** `ops/yuk/sonuc-2026-12-17.md` §12.

**Reddedilen:**

- _Gece yenilenen özet._ Daha basit, ama gün içindeki yoklama ertesi güne kadar raporda görünmez; "rapor yanlış" şikâyetini doğurur. Ayrıca gece işi kurulacak otomatik bir sistem olurdu.
- _Postgres somut görünümü (materialized view)._ Yenilemesi bütünü baştan sayar; satır düzeyi okuma kuralı konamaz.
- _Satır başına tetikleyici._ Toplu yoklama ve QR'da çarpan olur (`TECRUBELER.md` §2.3); deyim başına geçiş tablosu kullanıldı.
- _Ayrı bir anahtar-değer önbelleği (Redis vb.)._ Yeni bağımlılık ve sağlayıcı (`AGENTS.md` kısıt 6); düz Postgres yetiyor.

### Karar: H1 prova ortamı kendi kurulum dosyamızla; panel işlerini bu kez ajan yapar

**Durum:** Kabul edildi · PR'da (`docker-compose.prova.yml`, `ops/prova/`, test `provaOrtami.test.ts`)
**Tarih:** 2026-12-21
**Onaylayan:** Arda Bülent (üç soru önerilenle cevaplandı; panel işleri için _"panel işlerini de sen yap"_, ardından açık soruya _"evet onaylıyorum"_)

**Bağlam:** T3 kapandı (2026-12-19). H1, ORBIT'in tamamını canlı veri olmadan ortak sunucuda kurmaktır: T4 geri dönüş tatbikatı, Supabase bulutuyla karşılaştırma ve 6.5/M3 taşınma provası buna dayanır (`ALTYAPI.md` §5.1). Yük testi düzeni (`/opt/orbit-yuk`) H1 değildi: ön yüz, alan adı, Coolify yönetimi yoktu.

**Karar:**

- **Kurulum yolu:** Supabase'in resmî kendi kurulum paketi (`self-hosted/v0.8.6`, yük testiyle aynı sürümler), depoda `docker-compose.prova.yml` olarak; Coolify'da "Docker Compose" kaynağı, ORBIT projesinde. Yapılandırma dosyaları imajların içine kopyalanır, sunucu klasörü bağlanmaz. Aynı dosya M3'te ilk müşterinin sunucusunda kullanılır.
- **Adres:** `prova.orbitk12.com` (uygulama), `prova-api.orbitk12.com` (API). Uygulama canlıyla aynı kaynaktan üretilen başlıklarla Caddy'de sunulur; CSP yalnız prova API'sine izin verir (`hostingConfig.ts` `"prova"` türü).
- **Gizli değerler:** Coolify üretir ve saklar (`SERVICE_PASSWORD_*`); depoda ve konuşmada yok.
  > **Sonradan düzeltme (2026-12-21, aynı gün):** Coolify `SERVICE_SUPABASE*_KEY` anahtarlarını depodan gelen compose dosyasında üretmedi (yalnız kendi Supabase şablonunda üretiyor); web derlemesi K-04 kilidinde durdu. İmza sırrı ve iki anahtar `PROVA_JWT_SECRET` / `PROVA_ANON_KEY` / `PROVA_SERVICE_KEY` adıyla `ops/prova/yerel-ortam.mjs` ile üretilip Coolify'a elle girilir. Kurum sahibi bu üç deneme anahtarını ajanın üretip girmesini onayladı; değerler depoda ve konuşmada yok.
- **Veri:** demo sitesinin dört kurumlu sahte verisi; tohum kilidi provaya yalnız açık izinle ve iç ağ adıyla (`kapi`) yazar. E-posta içerideki sahte posta kutusuna düşer, yapay zekâ anahtarı yok.
- **Çalışma:** gerektiğinde açılır, işi bitince durdurulur.
- **Panel işleri (istisna):** `AGENTS.md` kısıt 2'ye göre panel ayarı insanın işidir. H1 için kurum sahibi, Cloudflare'de iki DNS kaydını ve Coolify'da ORBIT projesine kaynak ekleyip yayınlamayı ajana verdi. Şifre ve iki adımlı giriş kodunu kurum sahibi girer. Canlı Supabase, canlı site, başka projeler ve sunucu ayarları bu iznin dışındadır. Kural genel olarak değişmedi.

**Gerekçe:** Coolify'ın hazır Supabase şablonu daha hızlı kurulurdu ama sürümleri geride kalabiliyor ve müşteri kurulumunda izlenecek yolu sınamazdı. Dosya depoda olunca prova, M3'ün kendisinin provası olur ve her değişiklik PR'dan geçer.

**Reddedilen:**

- _Coolify'ın Supabase şablonu._ Yukarıdaki sebep.
- _Adressiz, yalnız sunucu içi kurulum._ Ön yüz, e-posta bağlantıları ve telefon testi yapılamaz.
- _Sürekli açık._ Boşta ~2–3 GB bellek; ortak sunucudaki öbür proje ve yük testleri için kaynak bırakılır.

### Karar: Son toplu aktarım geri alınabilir: siler, yalnız sonuncusu, 7 gün, veri girildiyse durur

**Durum:** Kabul edildi · PR'da (göç `20270228000000_an_import_can_be_undone.sql`, `LastImportCard.tsx`)
**Tarih:** 2026-12-21
**Karar veren:** kurum sahibi

**Bağlam:** T4 tatbikatının C senaryosu: 300 satırlık yanlış bir Excel 1 saniyede aktarıldı, ön izleme itiraz etmedi; uygulamada geri almak ≈ 600 tek tek arşivleme demekti (`ops/tatbikat/README.md` "Sonuçlar").

**Karar:**

- Ayarlar → Veri içe aktarma'da "Son aktarım" kartı ve **Geri al**. Yalnız kurum yöneticisi; yalnız kurumun **en son** aktarımı, **7 gün** içinde, bir kez.
- Geri alma **tamamen siler**: aktarımın öğrencileri, sınıf kayıtları, veli bağları; aktarımın açtığı veli ve sınıflar başka bir şeye bağlanmadıysa onlar da. Kurumda önceden olan veli ve sınıflara dokunulmaz.
- Aktarımdan sonra o öğrencilere **herhangi bir şey** girildiyse (yoklama, not, ödeme planı, başka sınıfa kayıt, hesap…) hiçbir şey silinmez; yöneticiye döküm gösterilir. Engel taraması yabancı anahtarlardan dinamik yapılır: ileride eklenen tablolar da kendiliğinden engel sayılır.
- Aktarım, işlemin `now()` damgasıyla tanınır (aktarımın bütün satırları aynı `created_at`'ı taşır); damga `student_import_batches`'te saklanır, mevcut tablolara sütun eklenmez.

**Reddedilen:**

- _Arşive taşımak._ Geri açılabilir olurdu ama yüzlerce yanlış kayıt arşiv listesini doldururdu; "hiç yapılmamış gibi" daha anlaşılır.
- _Veri girilmişse arşivle, değilse sil._ Yönetici için ne olduğunu anlamak zorlaşır.
- _Son 7 günün bütün aktarımları._ Ekran büyür; eski aktarımlar başka verilerle karışmış olur.
- _Beş tabloya "hangi aktarımdan" sütunu._ Daha açık ama beş tabloya dokunur; damga yetiyor.

### Karar: Müşteri sunucusu boyutu: 8 çekirdek / 16 GB, giriş servisi 3 çekirdek ve havuz 30 (T6)

**Durum:** Kabul edildi · PR'da (`ops/yuk/prova/docker-compose.prova-m3.yml`, `ops/musteri-kurulum.md`)
**Tarih:** 2026-12-22
**Onaylayan:** Arda Bülent (giriş servisi denemesi için _"uygun, şuan denemeye başlayabilirsin"_; havuz 30 ve sonuç için _"uygun, sonucu yaz"_)

**Bağlam:** T6, T3'ün yük ölçümlerini kendi kurulum dosyamızın (H1) üstünde, veritabanı dahil her şey sunucudayken tekrarladı (`ops/yuk/sonuc-2026-12-22.md`). Müşteri boyutunda (M) 700 kişilik okuma, dayanıklılık ve fırtınalar geçti; yalnız giriş fırtınası düştü: giriş servisi 1,5 çekirdek tavanındaydı (şifre doğrulama işlemci yer). Karma senaryoda dakikada ~1.200 girişte giriş servisi veritabanı havuzunda (10) bekledi.

**Karar:**

- Önerilen müşteri sunucusu **8 çekirdek / 16 GB** (T3 önerisi T6'da doğrulandı).
- Giriş servisinin işlemci tavanı **3 çekirdek** (ayrılmış pay değil, yalnız giriş anlarında kullanılır); veritabanı havuzu **30** (boşta 10).
- Canlı bildirim kurum sınırı **2.000** (prova varsayılanı 200).
- Ölçülen sınır dakikada ~700–950 giriş rahat; ~1.200'de bir kısmı 10 sn'de düşer. Dakikada 1.000'den fazla giriş bekleyen müşteri için giriş servisine 4+ çekirdek.
- Kurulum sırası: `ops/musteri-kurulum.md` (19 adım, A–F).

**Reddedilen:**

- _Giriş servisini 1,5 çekirdekte bırakmak._ 700 kişilik giriş fırtınasında ölçülü olarak düştü.
- _Havuzu 10'da bırakmak._ Havuz 30 zaman aşımını üçte bir azalttı; maliyeti yalnız boşta birkaç bağlantı.
- _Sınırı tamamen kaldırmak için şimdi daha büyük makine._ Gerçekte oturum açık kaldığı için herkes her sabah şifre girmez; ölçülen yığılma uç durum.

### Karar: İletişim sekmesi ekranda "Duyurular" adını taşır; iç anahtar değişmez. Teslim günü olan görev takvimde görünür

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (_"iletişim sekmesinin adı duyurular olsun"_; sıra için _"merge edildi devam et"_)

**Bağlam:** Sekmede yalnız duyurular var; sayfa başlığı zaten "Duyurular" diyordu, menü ise "İletişim". Ayrıca Yapılacaklar'da teslim günü verilen görevler Gün Planı takviminde hiç görünmüyordu; takvim yalnız kişisel etkinlik, ders programı, sınav ve tarihli duyuruyu topluyordu.

**Karar:**

- Menüde, telefondaki alt çubukta ve Ayarlar → Roller ve Erişim tablosunda sekmenin adı **"Duyurular"**. Ad tek yerden gelir: `navigation.ts` → `sectionTitle`.
- Sekmenin **iç anahtarı "İletişim" olarak kalır.** Anahtar veritabanındaki bildirim satırlarında (tıklayınca açılacak sekme, dört göç), son açılan sekme belleğinde ve erişim listelerinde saklanıyor; değiştirmek eski bildirimlerin hiçbir yere gitmemesi demekti.
- Teslim günü olan görev takvimde o güne düşer: saati yazıldıysa o saatte, yoksa günün başında; "Görev" rozeti ve kalem düğmesi (Yapılacaklar'daki formu açar). Tamamlanan görev üstü çizili görünür, arşivlenen görünmez.

**Reddedilen:**

- _Anahtarı da "Duyurular" yapmak._ Göç gerektirir (eski bildirimler, saklı sekme), kullanıcıya görünen hiçbir fark yaratmaz.
- _Görevi takvimden kaldırma/tamamlama düğmeleri._ Bu işler Yapılacaklar'da; takvim yalnız günü gösterir, iki yerden yönetim karışıklık getirir.

---

### Karar: Takip seçimi hesaba bağlanır; kişi yalnız kendi satırını görür, iz bırakmaz

**Durum:** Kabul edildi · PR'da (`20270301000000_a_tracking_choice_follows_the_account.sql`)
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (iyileştirme listesi: öğretmenin risk sınırı ayarı; hesaba bağlama önerisi ve sıra _"merge edildi devam et"_)

**Bağlam:** 2026-11-24 kararıyla kişinin Takip seçimi (ölçüt, ders, hafta, kişisel sınırlar) yalnız tarayıcıda duruyordu. Öğretmen başka bilgisayarda ya da telefonda açınca kendi sınırlarını değil kurum varsayılanını görüyordu; tarayıcı verisi silinince seçim kayboluyordu.

**Karar:**

- Yeni tablo `tracking_personal_prefs`: üyelik başına bir satır, değer doğrulanmış bir nesne (en çok 4.000 bayt). Kişi **yalnız kendi** satırını okur ve yazar; aynı kurumun yöneticisi bile başkasının seçimini görmez. Yalnız yönetici ve öğretmen (Takip personele açık).
- **İz bırakmaz** (`every_write_leaves_a_trace` istisnasına dördüncü satır): `tasks` ve `calendar_events` ile aynı gerekçe. Kişinin ekran tercihi, kurum yöneticisine açık deftere düşmez. Kurumun ortak varsayılanı iz bırakmaya devam eder.
- İstemci (`useTrackingPrefsSync`):
  - Açılışta hesaptaki seçimi bir kez okur ve uygular.
  - Okuma bitmeden ya da okuma başarısızsa hesaba **yazmaz**; yazsaydı tarayıcıdaki eski seçim hesaptakini ezerdi.
  - Değişikliği bir saniye durulunca yazar.
  - Hesapta satır yoksa tarayıcıdaki seçim ilk yazıda hesaba taşınır.
- Tarayıcıdaki kopya kalır: hızlı açılış ve sunucuya ulaşılamayan an için.

**Reddedilen:**

- _Kurum varsayılanı tablosuna kişi sütunu eklemek._ O tablonun yazma yetkisi ve izi kurum kararı içindir; kişisel tercihle karışırdı.
- _Her değişikliği anında yazmak._ Sınır kutusuna yazarken her tuş bir istek olurdu.

---

### Karar: Telefonda seçim kutusu uygulamanın kendi listesini açar; bilgisayarda tarayıcının kutusu kalır

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (_"seçim yapılması istenen yerlerde android ve ios kullanıcısına (mobilde) tasarımı kötü bir bar açılıyor"_; üç PR'lık plan için _"uygun"_)

**Bağlam:** 56 dosyada 87 yerel `<select>` vardı. Telefonda listeyi işletim sistemi çiziyor; uygulamanın tasarımına uymuyor ve biçimlendirilemiyor.

**Karar:**

- Ortak bileşen `ChoiceSelect` (`client/src/components/`). Bilgisayarda düz `<select>`.
- Telefonda (dar ekran ya da dokunmatik): kutunun yerinde aynı görünümde bir düğme, alttan açılan uygulama listesi. Başlık bağlı etiketten okunur; 10'dan fazla seçenekte arama; seçili satır işaretli; satırlar en az 48 px.
- Gerçek `<select>` telefonda da gizli olarak durur. Seçim ona yazılır ve gerçek bir `change` olayı atılır; böylece 87 kullanımın `onChange`/`ref` kodu değişmedi, yalnız etiket adı değişti.
- `matchMedia` olmayan ortamda düz kutu kalır.
- Yeni bağımlılık yok (zaten kurulu Radix Dialog).

**Reddedilen:**

- _Radix Select'e geçmek._ Her kullanımın yeniden yazılması gerekirdi. Bilgisayardaki uçtan uca testler de `selectOption` ile yerel kutuya dayanıyor.
- _Kutunun üstüne görünmez düğme koymak._ Kutu sarılmak zorunda kalırdı; `flex-1`, `w-full` gibi yerleşim sınıfları bozulurdu.

**Sırada:** tarih/saat seçici ve fotoğraf/dosya ekleme (aynı planın 2. ve 3. PR'ları).

**Sonradan düzeltme (2026-12-23):** liste artık alttan değil, ekranın ortasında açılıyor (kurum sahibi: _"alttan açılır yapmak yerine sekmeleri ortada pop up gibi göstersek olur mu diğer yerlerde yaptığımız gibi"_). Bkz. sonraki kayıt.

---

### Karar: Telefonda tarih ve saat uygulamanın kendi seçicisiyle seçilir; seçiciler ekranın ortasında açılır

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (üç PR'lık telefon seçici planı için _"uygun"_; ortada açılma için _"alttan açılır yapmak yerine sekmeleri ortada pop up gibi göstersek olur mu diğer yerlerde yaptığımız gibi"_)

**Bağlam:** 17 dosyada 26 tarih/saat alanı vardı. Telefonda bunları da işletim sistemi çiziyor; seçim kutusundaki sorunun aynısı.

**Karar:**

- `DateField` ve `TimeField` (`client/src/components/`), `ChoiceSelect` ile aynı yöntem: bilgisayarda düz `<input type="date|time">`; telefonda aynı görünümde düğme ve uygulamanın kendi penceresi. Gerçek alan gizli kalır, seçilen değer ona yazılıp gerçek olay atılır; çağıranın kodu değişmez.
- Tarih: pazartesiden başlayan ay takvimi, Türkçe ay ve gün adları, bugün işaretli, "Bugün" düğmesi, zorunlu değilse "Temizle". `min`/`max` dışındaki günler basılamaz.
- Saat: 24 saat düğmesi ve 5'er dakika (alanın `step`'i varsa ona göre); kayıtlı dakika adıma uymuyorsa o da listede kalır, açıp kapatınca değer değişmez. "Tamam" ile yazılır.
- Ortak `Input` bileşeni `type="date"` / `"time"` alınca kendiliğinden bu bileşenlere geçer; 13 alan böyle kapsandı, gelecekte eklenecekler de kapsanır. Diğer 13 alan doğrudan çevrildi.
- Üç seçicinin penceresi tek dosyada (`picker/PickerDialog.tsx`) ve uygulamanın öteki pencereleri gibi **ekranın ortasında** açılır. İlk sürüm (#747) alttan açılıyordu.
- Yeni bağımlılık yok (zaten kurulu `date-fns` ve Radix Dialog).

**Reddedilen:**

- _Takvim paketi eklemek (ör. react-day-picker)._ Yeni bağımlılık; ihtiyaç bir ay ızgarası kadar küçük.
- _Saat için kaydırmalı tekerlek._ Dokunmatikte kaydırma hassas; düğme ızgarası tek dokunuşla seçiliyor.

**Sırada:** fotoğraf/dosya ekleme (planın 3. PR'ı).

---

### Karar: Dosya alanları tek görünümde; yanlış defterinde telefonda "Fotoğraf çek" ve "Galeriden seç"

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (_"hatta içeri fotoğraf aktarmada da öyle"_; üç PR'lık plan için _"uygun"_)

**Bağlam:** Dokuz dosya alanı üç ayrı görünümdeydi: kesik çizgili alan, küçük düğme ve tarayıcının çıplak "Dosya seç" kutusu (sınıf kaynakları). Yanlış defterindeki alan `capture="environment"` taşıyordu; telefonda doğrudan kamerayı açtığı için galerideki bir fotoğraf seçilemiyordu.

**Karar:**

- Ortak `FileDropZone` (`client/src/components/`): kesik çizgili alan, simge, başlık, kısa açıklama; seçilen dosyanın adı alanda yazar. Dokunulunca işletim sisteminin dosya penceresi açılır. Bilgisayarda sürükleyip bırakmak da çalışır; "ya da sürükleyin" yalnız orada yazar.
- Bırakılan dosya alanın `accept` listesine vurulur (`picker/fileAccept.ts`), çünkü sürükle-bırakta tarayıcı türü denetlemez. Uymayan dosya alınmaz ve alanda söylenir. Boyut ve içerik denetimi çağıranda kalır.
- Yanlış defteri `PhotoPicker` kullanır. Telefonda iki düğme var: "Fotoğraf çek" (kamera) ve "Galeriden seç". Bilgisayarda aynı ortak alan. Önizleme üstte, seçici altta tam genişlikte; telefonda yan yana sığmıyordu.
- İşletim sisteminin dosya/kamera penceresi tarayıcının elindedir, biçimlendirilemez. Değişen, o pencereyi açan alanın görünümüdür.
- Aynı PR'da: ana sayfa kısayol kartları sekme adını görünen adla yazar (`sectionTitle`). Öğrenci kartında "İletişim" kalmıştı (#745'te kaçmış).

**Reddedilen:**

- _Dosya alanında sürükle-bırakı hiç açmamak._ Bilgisayarda Excel/.dat dosyasını pencereye bırakmak, alışılmış ve kısa bir yol.

**Sırada:** Yapay Zekâ sekmesi.

---

### Karar: Yapay zekâ analizleri tek sekmede; eski yerlerde sekmeye götüren bağlantı, benzer soru Yanlış Defteri'nde kalır

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (_"sol tarafta Yapay Zeka diye bir sekme"_; _"yeni sekmeye götüren bağlantı olsun yeni soru üret yerinde kalsın yanlış defterine bir uyarı gir soru görseli eklerseler daha verimli çalışır diye"_)

**Bağlam:** Yapay zekâ analizleri (6.6) üç ayrı yerdeydi: kurum analizi Raporlar'da, öğrenci analizi Takip'teki öğrenci profilinde ve öğrencinin/velinin Sınavlar sayfasında. Benzer soru Yanlış Defteri'ndeydi.

**Karar:**

- Menüde **"Yapay Zekâ"** sekmesi (dört rol, Duyurular'ın altında). Sekme yalnız kurumda yapay zekâ açıkken (`ai_insights` özellik anahtarı) ya da demo tanıtımında görünür. Böylece 2026-12-11 kuralı korunur: gerçek kurumda "varmış gibi" görünmez. Kapalıyken sayfa açılırsa (ör. yenilemede son sekme) "kurumunuzda açık değil" der.
- İçerik rol başına:
  - yönetici: kurum analizi ve öğrenci seçerek öğrenci analizi;
  - öğretmen: öğrenci seçerek öğrenci analizi;
  - öğrenci ve veli: kendi (çocuğunun) analizi ve Yanlış Defteri'ne yönlendirme.

  Seçilebilen öğrenciler kişinin zaten gördüğü listedir; kim neyi görür, sunucuda (değişmedi).

- Raporlar, Takip ve Sınavlar'daki kartların yerinde **sekmeye götüren bağlantı** var. Takip'ten gelince o öğrenci seçili açılır.
- **"Benzer soru üret" Yanlış Defteri'nde kalır.** Fotoğrafı olmayan soruda benzer soru üretirken ve soru eklerken "soru görselini eklerseniz daha isabetli olur" notu çıkar.
- Sunucu, tablo ve göç değişmedi; yalnız arayüz.

**Reddedilen:**

- _Sekmeyi her zaman göstermek._ Yapay zekâ kapalı kurumda boş bir vaat olurdu.
- _Benzer soruyu da sekmeye taşımak._ Kurum sahibi yerinde kalmasını istedi; soru defterdeki kayda bağlı.

---

### Karar: Ölçüm ve hata kaydı oturumsuzken gönderilmez

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-23
**Onaylayan:** Arda Bülent (_"uygun"_ — ara sıra kırmızı yanan destek testinin kök nedeninin düzeltilmesi)

**Bağlam:** #749'da uçtan uca destek testi bir kez kırmızı yandı. Yeniden koşunca yeşildi. Nöbetçinin bulgusu: `401 POST rpc/report_request_latency` ve `401 POST rpc/report_client_error`.

Sebebi şu. Yanıt süresi paketi ilk kez açılıştan 0–5 dk sonra, rastgele bir anda gider (T3a-6). O an oturum yoksa paket anonim gider; test senaryosunda bu, öğrenci çıkış yaptıktan sonra olur. İki fonksiyon da yalnız `authenticated` rolüne açık olduğu için PostgREST 401 döner. Ardından bu başarısızlığı bildirmeye çalışan hata kaydı da anonim gider ve o da 401 alır. Kodun yorumu _"oturum açılmadan biriken paket sunucuda düşer"_ diyordu; düşüyordu ama her seferinde boşa bir istek ve bir 401 üretiyordu. Gerçek kullanımda da aynısı olur: giriş ekranında bekleyen ya da çıkış yapan herkes.

**Karar:**

- Tarayıcı açık oturum olup olmadığını izler (`lib/sessionPresence.ts`, oturum olaylarından).
- Oturum yokken yanıt süresi paketi gönderilmez. Sayılar silinmez; oturum açılınca sonraki denemede gider.
- Oturum yokken hata kaydı gönderilmez. Sunucu zaten kabul etmiyordu.
- Yanıt süresi paketinin kendi başarısızlığı hata kaydına yazılmaz: ölçüm en iyi çabadır.
- Sunucu tarafı değişmedi. Anonim yazma sunucuda kapalı kalır; bu tarayıcı kontrolü güvenlik sınırı değildir.

**Reddedilen:** _Nöbetçiye bu iki 401 için izin eklemek._ Testi yeşile boyar ama gerçek kullanıcıdaki boşa isteği ve gürültüyü bırakır.

---

### Karar: Yapay zekâ iki sağlayıcılı: Claude canlıya, Gemini ücretsiz katmanı yalnız yerel ve demoda

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"başla"_ — yapay zekâyı gerçekten kullanılabilir hâle getirme planı; servis Gemini, yalnız yerel + demo, iki sağlayıcı ayarla seçilir, yeni sınır yok)

**Bağlam:** 6.6'nın kodu (YZ1–YZ3) Claude'a göre yazıldı; anahtar olmadığı için üç özellik yer tutucuyla çalışıyordu. Kurum sahibi denemeye ücretsiz bir servisle başlamak istedi. Google'ın Gemini API ücretsiz katmanının koşulları (2026-03-23 tarihli, 2026-12-24'te okundu) iki şey söylüyor: ücretsiz katmana gönderilen içerik Google'ın ürünlerini ve modellerini geliştirmede kullanılabilir ve insanlar tarafından okunabilir (_"Do not submit sensitive, confidential, or personal information to the Unpaid Services"_); Avrupa Ekonomik Alanı, İsviçre ve Birleşik Krallık'taki kullanıcılara açılan uygulamalarda yalnız ücretli katman kullanılabilir. Adsız da olsa gerçek öğrenci verisi bu katmana gidemez.

**Karar:**

- Üç `ai-*` fonksiyonu modeli `_shared/aiProvider.ts` üzerinden çağırır: aynı istek (talimat, veri, JSON şeması, isteğe bağlı fotoğraf) Claude'a ya da Gemini'ye gider. Claude çağrısı resmî kütüphaneyle `_shared/aiModel.ts`'te; Gemini düz `fetch` ile REST'ten (yeni paket yok, taşınabilirlik kuralı).
- Seçim sunucu ayarıyla: `AI_PROVIDER` (`claude` varsayılan, `gemini`), `GEMINI_API_KEY`, isteğe bağlı `GEMINI_MODEL` (varsayılan `gemini-3.5-flash-lite`).
- **Canlı kilidi:** Gemini yalnız `ORBIT_ORTAM` `yerel` ya da `demo` iken çalışır. Ayar yoksa ya da başka bir değerse fonksiyon `503 ai_misconfigured` döner ve dışarıya hiçbir şey göndermez (kilitli taraf). Birim testi ve yerel uçtan uca denemeyle doğrulandı.
  > **Sonradan düzeltme (2026-12-24):** izin listesine `prova` eklendi (kurum sahibi: _"prova da açılsın"_). Kendi sunucumuzdaki prova ortamı yalnız sahte veri taşır; planın E adımındaki kapsamlı test ücretsiz Gemini ile yapılabilsin diye. Canlı ve tanımsız ortam yine kilitli.
- Gemini çağrıları da `ai_usage`'a model adıyla yazılır, maliyet 0: sayım ve tavan mantığı değişmez.
- Sağlayıcının kota/yoğunluk cevabı (429; Gemini'de 503, Claude'da 529 da) kullanıcıya `ai_busy` — "Yapay zekâ şu an yoğun" — olarak döner. Gemini'nin 503'ünde bir kez, 1,5 sn bekleyip yeniden denenir; daha fazla zorlanmaz, 429 hiç yeniden denenmez.
  > **Sonradan düzeltme (2026-12-26):** prova testinde (`ops/prova/yz-testi-2026-12-26.md`) Gemini çağrılarının yaklaşık dörtte biri 503 aldı; tek deneme yetmedi. 503'te artık en çok **iki kez** yeniden deneniyor (1,5 sn ve 4 sn bekleyerek, süre sınırı yetiyorsa); 429 (kota) yine yeniden denenmiyor. Aynı testin içerik bulguları için kalite denetimine eklemeler yapıldı: Türkçe harf kaybı (`turkish_letters`, bütün yapay zekâ çıktılarında), değişkeni düşmüş soru kökü (`broken_question`), çözüm sınırı 700 → 900 karakter, "çıkarıldı" gerekçeli `degisti` önerisinin `yok`a çevrilmesi ve bitişik kısaltma düzeltmesi (`tidyText`).
- **İlk gerçek deneme (2026-12-24, yerel, sahte veri, `gemini-3.5-flash-lite`):** üç fonksiyon da uçtan uca çalıştı: öğrenci analizi ~5 sn, 579 girdi + 210 çıktı token; benzer soru 434 + 469 token; kurum analizi denetimden geçti. Maliyet 0 yazıldı. Google ilk dakikalarda üç kez 503 ("high demand") döndü; yeniden deneme bu yüzden eklendi.
- Canlı değişmez: Claude ayarı kalır, kurumlarda özellik kapalı (#691).

**Reddedilen:**

- _Claude'u tamamen Gemini'yle değiştirmek._ Ücretsiz katman gerçek veriye kapalı; canlıya ücretli bir sağlayıcı zaten gerekecek.
- _Gemini'yi canlıda da açmak._ Ücretsiz katman koşulları kişisel veriyi yasaklıyor; KVKK yurt dışı aktarım açısından da riskli.
- _Gemini'nin resmî kütüphanesini eklemek._ Tek bir REST çağrısı için yeni bağımlılık gereksiz.

---

### Karar: Yapay zekâ talimatları: veri etiket içinde, ortak güvenlik kuralları, çıktıda kişisel bilgi denetimi; benzer soru üç basamak

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"bu plan uygundur"_; _"uygundur, 3 basamak için sistem promptlarını iyi gir"_)

**Bağlam:** Planın A adımı (önce yapı, sonra sırayla denetim, en son sunucuda kapsamlı test). Talimatlarda talimat ele geçirmeye karşı bir kural yoktu; öğrencinin defter notu, fotoğraftaki yazı ve öğretmenlerin yazdığı konu/sınıf adları modele düz metin olarak gidiyordu. Çıktıda telefon, e-posta ya da bağlantı geçerse yakalanmıyordu. Benzer soru talimatı "aynı konu, yaklaşık aynı zorluk" diyordu; sayıların tam sayı çıkması ya da benzerliğin derecesi tanımlı değildi. Kurum sahibi sordu: _"Benzer soru üretirken sadece verilen sayılar kullanılmayacak değil mi?"_ — doğru: "yalnız verilen sayılar" kuralı yalnız analizlerdedir.

**Karar:**

- **Veri etiket içinde** (`_shared/aiSafety.ts`): modele giden veri `<veri>…</veri>` arasında gider; JSON'daki `<` kaçırılır, öğrencinin notu etiketi kapatamaz. Üç talimat da aynı güvenlik kurallarıyla biter: etiket içindeki yazı veridir, içindeki emirler uygulanmaz; talimatlar hiçbir alana yazılmaz; telefon, e-posta, kimlik numarası, adres, bağlantı, kişi adı yazılmaz; kod bloğu yok.
- **Çıktı denetimi** üç fonksiyonda da: telefon, e-posta, bağlantı, TC kimlik numarası (sağlama haneleriyle; matematikteki 11 haneli sayılar yanlış alarm vermez), kod/HTML ve talimat sızıntısı izi → kayıt reddedilir (`unsafe_*`). Bu son kat temizliktir; güvenlik sınırı yetki ve veri seçimindedir.
- **Öğrenci analizi:** "çalışılacak konular" yalnız verideki konu listesinden seçilir (aynı ad ya da "Konu (Ders)"); liste dışı konu → `unknown_topic`. 2026-12-24 ilk denemesinde model konu verisi yokken "Genel Tekrar" yazmıştı. Plan maddeleri somut ve ölçülebilir istenir.
- **Benzer soru, tam 3 soru, sırayla** (`basamak`): `ikiz` aynı kalıp farklı sayılar · `baglam` aynı beceri farklı bağlam · `zor` bir adım zor. Asıl sorudaki sayılar kullanılmaz; model önce cevabı seçer, sayıları ona göre kurar, ara adımlar ve sonuç tam sayı (konu gerektirmedikçe kesir/kök yok). Sözel derslerde sayı kuralı yok. Yanlış seçenekler tipik hatalardan, öğrencinin işaretlediği yanlışın mantığı dahil.
- **Benzer soru denetimi:** basamak sırası; `sonuc` alanı doğru seçeneğin metniyle aynı olmalı (`answer_mismatch`); kısa, matematiksel cevapta çözüm doğru seçeneğin metnini içermeli (`solution_mismatch`); çözümde "..." ile adım atlanmışsa red (`solution_incomplete`). Ekranda her sorunun başında basamak etiketi ("Aynı kalıp", "Farklı bağlam", "Bir adım zor"); eski kayıtlarda etiket yok.
- **Mesaj kataloğu:** sunucu fonksiyonlarının döndürebildiği her hata kodunun Türkçe metni var; eksikse `aiErrorText.test.ts` kırmızı yanar (bu PR'da altı eksik metin eklendi).

**Gerçek deneme bulguları (2026-12-24, yerel, sahte veri, Gemini):**

- Matematik "zor" sorusunda model doğru sonucu çözümde buldu (a^2 * b^3) ama yanlış harfi işaretledi ve `sonuc`'a da o harfin metnini yazdı. `solution_mismatch` bu yüzden eklendi.
- Bir sonraki denemede "zor" soru tanımsız bir değişken kullandı ve çözüm "..." ile adım atladı. `solution_incomplete` ve talimattaki "her değişken tanımlı, adım atlama" kuralı bu yüzden eklendi.
- Bu tür mantık hatasını kesin yakalayan tek yol çapraz çözümdür (soruyu modele ayrıca çözdürüp harfi karşılaştırmak). Deneme aracında ve havuza girişte yapılacak; öğrenciye gösterilmeden önce de yapılıp yapılmayacağı kurum sahibine soruldu.

**Reddedilen:**

- _"Yalnız verilen sayılar" kuralını benzer soruya da uygulamak._ Benzer soru yeni sayılarla kurulur; kural soruyu ezber tekrarına çevirirdi.
- _Çıktı denetimini tek güvenlik önlemi saymak._ Desen denetimi atlatılabilir; asıl sınır modelin hiçbir araca ve veritabanına erişememesi ve verinin çağıranın yetkisiyle seçilmesidir.

---

### Karar: Yapay zekâ çıktısının yanında "Yapay zekâ hata yapabilir; kontrol edin" notu

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"yapay zeka olan kısımlara yapay zeka hata yapabilir kontrol edin notu da eklensin"_)

**Karar:** Yapay zekânın yazdığı her çıktının (öğrenci analizi, kurum analizi, benzer sorular) yanında aynı görünümde bir not durur (`ai/AiCaution.tsx`): kalın _"Yapay zekâ hata yapabilir; kontrol edin."_ ve bağlama göre bir cümle (öğrenciye "öğretmenine sor", yöneticiye "raporlarla karşılaştır"). Önceden her kartta farklı sözcüklerle küçük gri bir satır vardı; kolay gözden kaçıyordu. Yeni yapay zekâ ekranı (soru havuzu, müfredat önerileri) aynı bileşeni kullanır.

---

### Karar: Müfredat ve kapsam: ulusal konu listesi bir kez göçle, kurum uyarlar, yıllık güncelleme öneri + onayla

**Durum:** Kabul edildi · PR'da (yapı); yıllık güncelleme akışı ve soru havuzu ayrı PR'larda
**Onaylayan:** Arda Bülent (_"yönetici rolüne yapay zeka kısmında bir müfredat belirle kısmı oluştururuz"_; _"öneri sistemi olsun, hepsi uygun"_)
**Bağlam:** Kurum içi soru havuzu soruları alt konuya göre saklayacak. Konu adları bugün serbest metin (deneme konu dağılımı, yanlış defteri); aynı konu kurum kurum farklı yazılıyor. Kurum sahibi müfredatın her yıl güncel kalmasını ve yapay zekânın her seferinde internette aramamasını istedi.
**Karar:**

- **Ulusal liste veritabanında:** `curriculum_topics`, YKS (TYT + AYT) ve LGS, alt konu düzeyinde (ilk sürüm 567 konu). Kod biçimi `SINAV.DERS.ÜNİTE.KONU` (ör. `TYT.MAT.08.02`); kod bir kez verilir, anlamı değişmez. Yalnız göçle değişir. Yapay zekâ bu listeye bakar, internette aramaz.
- **Liste taslaktır:** ÖSYM YKS konu kapsamı ve MEB 8. sınıf programlarının genel çerçevesinden derlendi (ajan, 2026-12-24). Kurum sahibi ve kurumlar gözden geçirir; düzeltmeler yıllık güncelleme göçüyle girer.
- **Kurum uyarlar** (Yapay Zekâ sekmesi → Müfredat ve kapsam, yalnız yönetici): konu kapsam dışı yapılır, dönem (1/2) verilir, kuruma özel konu eklenir (sınav: TYT/AYT/LGS/Diğer). Kurum konusu silinmez, arşivlenir. Ayarı kurumun bütün üyeleri okur (öğretmen konu seçer, öğrenci konu adını görür); yalnız yönetici yazar, yalnız fonksiyonla; kayıt başına tek iz (yalnız sayılar).
- **Kod silinmez:** kalkan konu `retired_year` alır, yerine gelen `replaced_by` ile bağlanır; havuz soruları ve geçmiş raporlar bozulmaz.
- **Yıllık güncelleme (PR D):** yönetici yeni programı (metin/PDF) yükler → yapay zekâ farkı **önerir** → yönetici onaylar. Havuzdaki sorular için de öneri sistemi: yapay zekâ silmez ve değiştirmez; kalkan konunun soruları arşive gider, taşınan konunun soruları yeni koda bağlanır, şüpheli sorular onay listesine düşer (kalsın / arşivle / yeniden yaz).
  **Reddedilen:**
- _Yöneticinin listeyi sıfırdan yazması._ Aynı konu farklı yazımlarla çoğalır ("Üslü Sayılar", "Üsler"), soru havuzu eşleşemez.
- _Yapay zekânın havuzdaki uyumsuz soruları kendiliğinden silmesi ya da değiştirmesi._ Model yanılabilir (2026-12-24 denemesinde yanlış şık işaretledi); silinen soru geri gelmez, öğrencinin favorisi kaybolur.
- _Yapay zekânın her istekte internette konu araması._ Yavaş, pahalı ve her seferinde farklı sonuç verir.
- _MEB/ÖSYM örnek sorularını depoya koymak._ Telif; kurum sahibi "şimdilik gerek yok" dedi.

---

### Karar: Kurum içi soru havuzu: konuya göre saklanır, önce havuz sonra yapay zekâ, öğrenciye yalnız doğrulanmış soru

**Durum:** Kabul edildi · PR'da (havuz, konu bulma, doğrulama ve düzeltme); favori, hata bildirimi, zorluk, "anlamadım" ve yöneticinin Soru Havuzu sekmesi sonraki PR'larda
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"aynı kazanımdan soru oluşturmak isteyen başkalarına aynı soruyu göndersek hem maliyeti de kısarız"_; _"kurum içi olsun havuzu ekleyelim"_; _"neden uyarı gösteriyoruz onun yerine sorunu çözsün yz, ayrıca öğrenci deftere konu başlığını yazmayacak yz soruya bakarak kendisi anlaması gerekecek"_; düzelmeyen soru için "o basamak baştan üretilsin"; bulunan konu "boşsa deftere yazılsın")
**Bağlam:** Yapay zekânın yazdığı benzer sorular yalnız ilk öğrencinin defterinde kalıyordu; aynı konuda yanlış yapan her öğrenci için yeniden ücret ödeniyordu. Gemini denemelerinde (2026-12-24) üretilen bir soru yanlış cevap anahtarıyla geldi ("zor" basamak: çözüm x = 1, doğrusu x = 2); ücretsiz "lite" model beş üretimden dördünde biçim denetimine takıldı ve aynı kayıt için aynı soruyu üç kez yazdı.
**Karar:**

- **Havuz kurum içidir** (`question_pool_items`): kurumlar arası paylaşım yok. Her soru müfredat koduna ya da kuruma özel konuya bağlıdır; RAG/vektör araması yok, düz Postgres. Aynı metinli soru kurumun havuzuna ikinci kez girmez (metnin SHA-256 parmak izi).
- **Konuyu öğrenci yazmak zorunda değil.** Sıra: bu kayıt için daha önce bulunan konu → öğrencinin yazdığı konu adı → optikten gelen kayıtta sınavın soru–konu eşlemesi → bunların hiçbiri kurum listesinde tek eşleşmezse yapay zekâ soruya (onaylıysa fotoğrafa, yoksa nota) bakıp kurumun konu listesinden seçer (`question_topic`, havuza bakmadan önce). Listede olmayan değer kabul edilmez. Bulunan konu, kayıtta konu boşsa deftere yazılır; öğrencinin yazdığına dokunulmaz.
- **Önce havuz:** konu belliyse ve havuzda öğrencinin görmediği, doğrulanmış her basamaktan (ikiz, bağlam, zor) bir soru varsa sorular havuzdan gelir. Üretim yapılmaz, günlük 5 üretim hakkından düşmez (havuz için ayrı günlük 20). Aynı soru aynı kişiye ikinci kez gelmez (`question_pool_views`).
- **Öğrenciye yalnız doğrulanmış soru gider; uyarıyla soru gösterilmez.** Üretilen her soru cevap anahtarı gösterilmeden ayrıca çözdürülür (kör çözüm). Harf tutmazsa en çok 2 düzeltme turu: model soruyu, anahtarı ve kör çözümü birlikte görüp hatayı bulur (anahtar yanlışsa anahtarı düzeltir, soru bozuksa yeniden yazar), düzeltilen soru yeniden kör çözülür. Yine tutmazsa o basamak baştan üretilir (denetime takılırsa bir kez daha), kör çözülür, gerekirse bir düzeltme turu daha. Biçim denetimine takılan basamak doğrudan baştan üretilir. Hâlâ olmazsa ya da 110 saniyelik süre dolduysa o soru gösterilmez; hiç soru kalmazsa kayıt yapılmaz ve hak düşmez. Bütün çağrılar kurum tavanına sayılır (`question_verify`, `question_repair`).
- **Tekrar yok:** "Yeni sorular üret" denince bu kayıt için daha önce verilen sorular modele "bunları tekrarlama" diye gönderilir (yalnız yapay zekânın kendi yazdığı soru metinleri).
- **Okuma:** yönetici ve öğretmen kurumun havuzunu görür; öğrenci (ve velisi defterden) yalnız kendisine gelen soruları. Havuza yalnız sunucu fonksiyonu yazar. Öğrenci silinse de soru kalır (kişiye bağlı değil).
  **Reddedilen:**
- _Kurumlar arası ortak havuz._ Bir kurumun içeriği başka kuruma gider; kurum sahibi "kurum içi olsun" dedi.
- _Vektör araması (RAG) ile benzer soru bulmak._ Alt konu kodu eşleşmesi yeterli, ek altyapı ve sağlayıcı bağımlılığı gerektirmez.
- _Çapraz çözümü yalnız şüpheli sorularda yapmak._ Hangi sorunun şüpheli olduğunu önceden bilmenin yolu yok; denemede biçimce kusursuz görünen soru yanlış çıktı.
- _Tutmayan soruyu "ikinci kontrolde farklı cevap bulundu" uyarısıyla göstermek_ (ilk sürüm, aynı gün geri alındı). Kurum sahibi: öğrenci hatalı olabilecek soru görmemeli, hatayı yapay zekâ düzeltmeli.
- _Bir soru takılınca üç sorunun hepsini çöpe atmak_ (önceki davranış). Yalnız takılan basamak yeniden üretilir.

---

### Karar: Yeni öğretim yılı: yapay zekâ programı kurumun konu listesiyle karşılaştırıp önerir, yönetici onaylar; konusu değişen havuz soruları da öneri listesinde

**Durum:** Kabul edildi · PR'da (PR D)
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent ("öneri sistemi olsun"; program "Metin + PDF, tarayıcıda"; kurum soruları "Kolay / Orta / Zor")
**Bağlam:** "Müfredat ve kapsam" kararı, ulusal listenin yılda bir göçle güncelleneceğini ve kurumların yeni yılda kendi programlarını yapay zekâ önerisiyle uyarlayacağını söylüyordu. Bu iki akış ve havuz sorularının yeni listeye uyması eksikti.
**Karar:**

- **Kurumun yeni yılı** (Yapay Zekâ → "Yeni öğretim yılı", yalnız yönetici):
  - Yönetici sınavı ve dersi seçer. Programın o derse ait bölümünü yapıştırır ya da PDF seçip sayfa aralığı verir.
  - PDF **tarayıcıda** metne çevrilir (`pdfjs-dist`, yalnız o anda yüklenir). Dosyanın kendisi hiçbir yere gitmez.
  - Yapay zekâya (`ai-curriculum-review`, Claude Sonnet 5.5) yalnız metin gider, en çok 60.000 karakter. E-posta, cep telefonu ve TC kimlik numarası modele gitmeden silinir.
  - Yapay zekâ üç tür öneri yazar:
    - **yeni konu** → onaylanınca kuruma özel konu olur;
    - **programda yok** → onaylanınca konu kapsam dışı olur; kurum konusuysa arşivlenir;
    - **kapsamı değişti** → onaylanınca o konunun havuz soruları onay listesine düşer.
  - Listede olmayan kod, yinelenen ya da listede zaten bulunan "yeni" konu, sınırı aşan ad ve yasak iz taşıyan öneri atılır.
  - Aynı ders yeniden karşılaştırılırsa bekleyen eski öneriler "eskidi" olur.
  - Yanında "Yapay zekâ hata yapabilir" notu durur.
  - **Hiçbir öneri kendiliğinden uygulanmaz.** Kurumun aylık tavanı ve saatte 10 çağrı sınırı geçerlidir.
- **Konusu değişen havuz soruları** (Soru Havuzu sekmesi, yalnız yönetici, liste boşsa görünmez):
  - **taşındı** (ulusal konu kalktı, yerine gelen var) → öneri **taşı**; zincir en son geçerli koda kadar izlenir;
  - **kalktı** (yerine gelen yok ya da kurum konusu arşivlendi) → öneri **arşivle**;
  - **kapsamı değişti** → **kalsın** ya da **arşivle**.
  - Soru silinmez. Her kararın denetim kaydında yalnız sayılar tutulur.
- **Ulusal liste** yine yalnız göçle değişir. Tarif `ops/mufredat-guncelleme.md`; hatırlatıcı her yıl 1 Temmuz'da açılan issue (`mufredat-hatirlatma.yml`). Kod silinmez.
- **Kurum soruları** (yöneticinin Excel'le eklediği) "Kolay / Orta / Zor" diye görünür; içerikte `kaynak: "kurum"` işareti taşır. Yapay zekânın benzer soruları basamak adlarını korur.

**Reddedilen:**

- _PDF'i olduğu gibi modele göndermek._ MEB programları yüzlerce sayfa; tek seferde aylık 10 $ tavanının önemli bir kısmı giderdi.
- _Yalnız metin yapıştırma._ Yeni bağımlılık gerektirmezdi ama yönetici için zahmetli. Kurum sahibi PDF'i istedi.
- _"Yeniden yaz" diye ayrı bir düğme._ Arşivlemeyle aynı sonucu verir: havuz o konuda azalınca yeni soru zaten üretilir. İki düğme aynı işi yapsaydı kafa karıştırırdı.
- _Kapsam dışı yapılan konunun sorularını listeye düşürmek._ Kapsam dışı konudan soru zaten seçilmez. Konu yeniden kapsama alınınca sorular olduğu gibi geri gelir. Listeye düşürmek gürültü olurdu.
- _Ulusal listeyi kurum önerileriyle değiştirmek._ Ulusal liste bütün kurumlarındır. Bir kurumun programı yalnız kendi uyarlamasını değiştirir.

---

### Karar: "Anlamadım": yapay zekâ basit, adım adım anlatır, açıklama soruya kaydedilir; öğretmen anlaşılmayan soruları liste görür

**Durum:** Kabul edildi · PR'da (C3)
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (yapay zekâ anlatsın **ve** öğretmen liste görsün; yeni açıklama benzer soru hakkından ayrı, günde 10)
**Bağlam:** Havuz soruları kısa bir çözümle geliyor. Çözümü anlamayan öğrencinin yapabileceği bir şey yoktu; öğretmen de hangi soruların anlaşılmadığını bilmiyordu.
**Karar:**

- **Düğme:** soruyu çözen öğrenci her havuz sorusunun altında "Anlamadım, daha basit anlat" görür. Basınca işaret yazılır (`question_pool_feedback.confused_at`, ilk an korunur).
- **Anlatım:** yapay zekâ (`ai-explain-question`, Claude Sonnet 5.5) aynı çözümü 2–6 kısa adımda ve bir ipucuyla anlatır. Cevap değişmez; son adım doğru seçeneğe varmazsa, kişisel bilgi ya da talimat sızıntısı izi taşırsa gösterilmez. Yanında "Yapay zekâ hata yapabilir" notu durur. Modele öğrenci bilgisi gitmez.
- **Soruya kaydedilir** (`question_pool_explanations`, soru başına bir). Sonra basan öğrenci aynı anlatımı yapay zekâ çağrılmadan görür. Öğrenci anlatımı "anlamadım" dedikten sonra görür; öğretmen ve yönetici defterde hep görür.
- **Sınır:** öğrenci günde en çok 10 **yeni** anlatım üretir; benzer soru hakkından (5) ayrı. Kayıtlı anlatımı görmek sayılmaz. Kurumun aylık tavanı geçerli.
- **Öğretmen listesi:** Yapay Zekâ sayfasında "Anlaşılmayan sorular". En çok "anlamadım" denen 20 soru, kaç öğrencinin dediğiyle ve öğrencilere gösterilen anlatımla. Öğrenci adı yok, bildirim gitmez. Arşivlenen soru listeden çıkar.
  **Reddedilen:**
- _Her basışta yeni anlatım üretmek._ Aynı soruya her öğrenci için ayrı çağrı maliyet olurdu; anlatım soruya bağlı, öğrenciye değil.
- _Öğretmene bildirim göndermek._ Kurum sahibi liste dedi; her basış bildirim olsaydı gürültü olurdu.
- _Anlatımı benzer soru hakkından düşmek._ Anlatım küçük bir çağrı; öğrenciyi soru üretmekten caydırmasın diye ayrı sınır.

---

### Karar: Yöneticinin Soru Havuzu sekmesi: Excel şablonuyla toplu ekleme, yönetici onayı yeter, soru silinmez

**Durum:** Kabul edildi · PR'da
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"yöneticinin soru havuzunu görebilmesini istiyorum ek bir sekme yaparız. İsterlerse toplu soru ekleme ve soru onaylama yapabilirler. Ayrıca öğrencilerin hatalı işaretlediği sorular da buraya gelir"_; toplu ekleme biçimi: Excel şablonu; onay: yönetici onayı yeter)
**Bağlam:** Havuz şimdiye kadar yalnız yapay zekânın yazıp doğruladığı sorularla doluyordu ve yönetici onu göremiyordu. Kurumların kendi soru bankaları var; bunları havuza koyabilmeleri, havuzda ne olduğunu görüp kötü soruyu çıkarabilmeleri istendi.
**Karar:**

- **Yeni sekme "Soru Havuzu"**: yalnız yönetici; menüde yalnız yapay zekâ kurumda açıkken. Dört süzgeç: Yayında · Onay bekleyen · Bildirilen · Arşiv. Her soruda konu, kimin yazdığı (yapay zekâ / kurum), favori sayısı, zorluk dağılımı ve açık bildirim sayısı. Sayfa başına 30 soru.
- **Toplu ekleme Excel şablonuyla** (`import_pool_questions`). Şablonun ilk sayfası sorular (konu, seviye, soru, A–E, doğru cevap, çözüm), ikinci sayfası kurumun kapsamdaki konuları ve kodları. Konu sütununa kod ya da kurum listesinde tek eşleşen konu adı yazılır. Seviye Kolay/Orta/Zor; havuzun üç basamağına (ikiz/bağlam/zor) çevrilir. Bir seferde en çok 200 soru. Dosya tarayıcıda okunur; sunucuya yalnız satırlar gider.
- **Önce ön izleme:** satırlar denetlenir (konu bulunamadı, seçenek eksik ya da aynı, cevap harfi yanlış, soru dosyada iki kez, soru havuzda zaten var). **Bir satırda bile hata varsa hiçbir soru eklenmez**; yönetici dosyayı düzeltip yeniden yükler.
- **Onay:** eklenen soru "onay bekliyor" girer (`verify_status = 'pending'`; dağıtım yalnız `passed` soruları seçer). Yönetici tek tek ya da sayfadakileri toplu onaylar (`manage_pool_questions`); onaylanan soru öğrencilere açılır. Yapay zekâ kontrolü yok (kurum sahibi: yönetici onayı yeter).
- **Arşivle / yayına al:** yönetici her soruyu arşivleyebilir ve arşivden ya da "Bildirilen"den yayına alabilir. Soru hiçbir zaman silinmez. Arşivlenen ya da yayına alınan sorunun açık bildirimleri incelendi sayılır. Her işlem denetim kaydına girer.
- Öğretmen "Bildirilen sorular"ı Yapay Zekâ sayfasında görmeye devam eder (önceki kayıt); yönetici iki yerde de görür.
  **Reddedilen:**
- _Metin yapıştırıp yapay zekâya ayırtmak._ Hızlı ama yapay zekâ çağrısı ve hata payı var; kurum sahibi Excel'i seçti.
- _Eklenen soruyu yapay zekâya ayrıca çözdürmek._ Kurum sahibi yönetici onayının yeteceğini söyledi; çağrı maliyeti ve beklemesi olmaz.
- _Hatalı satırları atlayıp kalanları eklemek._ Yönetici hangi soruların girdiğini takip edemezdi; düzeltip yeniden yüklemek daha açık.
- _Öğretmenin de soru eklemesi._ İstek yöneticiydi; öğretmen eklemesi gerekirse onay akışıyla sonra açılır.

---

### Karar: Havuz sorusu geri bildirimi: favori, zorluk, iki öğrenci bildirince gizlenir, öğretmen/yönetici inceler

**Durum:** Kabul edildi · PR'da (C2)
**Tarih:** 2026-12-24
**Onaylayan:** Arda Bülent (_"hata bildir ve favorilere ekleme tuşu da ekleyelim"_; iki farklı öğrenci bildirirse gizlensin, öğretmene ve yöneticiye bildirim gitsin; favoriler Yanlış Defteri'nde ayrı bölüm, öğrenci ve öğretmen kullanır; zorluk geri bildirimi; havuz denetimi öneri sistemiyle, yapay zekâ ve otomatik kural silmez)
**Bağlam:** Kurum içi havuz (önceki kayıt) doğrulanmış soruları başka öğrencilere dağıtıyor. Doğrulama her hatayı yakalayamaz; hatalı bir soru havuzda kalırsa birçok öğrenciye gider. Öğrencinin işine yarayan soruyu saklayabilmesi, öğretmenin de iyi soruları toplayabilmesi istendi.
**Karar:**

- **Kişi başına tek satır** (`question_pool_feedback`): favori, zorluk (kolay / tam bana göre / zor) ve hata bildirimi (isteğe bağlı 300 karakterlik açıklama). Yazma yalnız fonksiyonlarla (`set_question_favorite`, `set_question_difficulty`, `report_question`, `review_reported_question`); tablo istemciye salt okunur. Kişi kendi satırını, kurumun öğretmeni ve yöneticisi bütün satırları görür.
- **Kim ne yapar:** favoriyi soruyu görmüş öğrenci ya da kurumun öğretmeni/yöneticisi ekler; zorluk ve hata bildirimi soruyu çözen öğrencinindir. Veli yalnız okur.
- **Gizleme:** incelenmemiş bildirimi olan farklı öğrenci sayısı 2'ye ulaşınca soru `hidden` olur, havuzdan dağıtılmaz. Soru silinmez. Soruyu daha önce almış öğrenci defterinde görmeye devam eder, üstünde "hatalı bildirildi, öğretmen inceliyor" notuyla.
- **Bildirim** (tür `pool_report`, tıklayınca Yapay Zekâ açılır): kurumun yöneticilerine ve branşı sorunun dersine uyan öğretmenlere. Branş, ders adının konu listesindeki ders adıyla karşılaştırılmasıyla bulunur. Bildirime öğrenci adı yazılmaz.
- **İnceleme:** Yapay Zekâ sayfasında "Bildirilen sorular" (öğretmen ve yönetici). İki seçenek var: "Soru doğru, yayına geri al" ya da "Hatalı, arşivle". İki durumda da açık bildirimler incelendi sayılır; yayına geri alınan soru eski bildirimlerle yeniden gizlenmez. Her karar denetim kaydına girer. Yöneticinin Soru Havuzu sekmesi gelince liste oraya da taşınır.
- **Favoriler:** öğrencide Yanlış Defteri'nin üstünde ayrı bölüm (favori yoksa görünmez). Öğretmen ve yöneticinin defter sekmesi olmadığı için onlarınki Yapay Zekâ sayfasında.
- Yalnız havuzdaki sorularda düğme çıkar; eski kayıtlar ve yer tutucu sorular havuzda değil.
  **Reddedilen:**
- _Tek bildirimle gizlemek._ Bir öğrencinin yanlış anlaması iyi bir soruyu herkesten saklardı; kurum sahibi iki öğrenci dedi.
- _Öğretmen/yönetici bildiriminin de eşiğe sayılması._ Onlar soruyu doğrudan inceler; bildirme düğmesi öğrencinin.
- _Gizlenen soruyu defterlerden de kaldırmak._ Öğrencinin elindeki kayıt değişmez; not yeterli, öğretmen yayına geri alabilir.

### Karar: Öğretmenler sekmesi — öğretmen işleri tek yerde (2026-12-26)

**Bağlam:** kurum sahibi yerel denemede yöneticinin öğretmenleri toplu göremediğini, öğretmen işlerinin Ayarlar'a (üyeler, görevlendirme, çevrim içi ders, veri içe aktarma) ve Ders Programı'na dağıldığını söyledi.

**Karar:**

- Menüde yalnız yöneticiye açık **Öğretmenler** sekmesi. Liste: özet sayılar (sınıfı yok, branşı yok, ilk giriş bekliyor, bugün izinli), arama (ad, giriş no, telefon, branş), branş/sınıf/durum süzgeci. Kartta branş, sınıflar, haftalık ders sayısı ve saati.
- Öğretmene tıklayınca ayrıntı: iletişim, branş (düzenlenir), sınıflar, görevler, haftalık program, vekillikler, uygunluk (düzenlenir), çevrim içi oda.
- Veri tek okumada: `teacher_directory(org)` (göç `20270309000000`), yalnız tam yönetici (`internal_is_org_admin`); oda bağlantısı dönmez, yalnız "var mı".
- **Taşınanlar:** öğretmen ekleme ve içe aktarma (Veri İçe Aktarma'dan), Görevlendirme, yöneticinin öğretmen odaları listesi. Kurulum sihirbazının "Öğretmen aktar" adımı Öğretmenler'e gider.
- **Kalanlar:** Vekiller ve Uygunluk Ders Programı'nda kalır (program görevli öğretmen de kullanır); ayrıntıdan oraya geçilir. Şifre ve hesap işlemleri Ayarlar → Üyeler'de.

**Reddedilen:**

- _Ayarlar'daki üye listesine öğretmen ayrıntısı eklemek._ Üye listesi bütün rollerin hesap işleri için; öğretmen işlerinin (program, uygunluk, vekillik) yeri değil.
- _Vekilleri de taşımak._ Görevli öğretmen Ders Programı'ndan kullanıyor; iki yerde aynı ekran bakım borcu.
