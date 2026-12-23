# T2–T3 tecrübeleri: yöntem, dersler, tuzaklar

> Amaç: aynı hatayı ikinci kez yapmamak. T2 (2026-12-13/14) ve T3 (2026-12-14 → sürüyor) boyunca yük
> testi, sorgu düzeltmesi ve kayıt işinde öğrendiklerimiz. Her madde gerçekten yaşandı; tarihi ve
> kaynağı yazılı. Yeni bir ders çıkınca **aynı gün** buraya eklenir (`AGENTS.md` — "Kayıt disiplini").
> Sonuçların kendisi: `sonuc-2026-12-14.md` … `sonuc-2026-12-17.md`. Planlar: `plan/`. Betikler: `olcum/`.

## 1. Ölçüm yöntemi — işe yarayanlar

1. **Önce sorgu, sonra donanım.** T2'de 700 kişiye 12–16 çekirdek gerektiği hesaplandı. Aynı donanımda sorgu
   düzeltmeleri kapasiteyi iki katına çıkardı; donanım sorunu örtüyordu (`DECISION_LOG` — T3).
2. **Fonksiyon sayaçları kök nedeni gösterir.** `set track_functions = 'all'` + işlem içinde
   `pg_stat_xact_user_functions`: hangi fonksiyon kaç kez çağrıldı, ne kadar sürdü. T3b-7'de 753.740
   `phone_key`, T3b-8'de 5.000 bildirim çağrısı böyle görüldü. Tahmin yerine sayaç.
3. **Ölçüm geri alınan işlemde.** Büyük veride önce/sonra ölçümü `begin; … rollback;` içinde: veri bozulmaz,
   aynı ölçüm tekrar koşulabilir. Yeni gövde göç metniyle aynı işlemde kurulur.
4. **Eşdeğerlik testi + mutasyon.** Yetkiye ya da hesaba dokunan her değişiklik eski gövdeyi `pg_temp`'te
   kurup sonucu karşılaştırır. Test gerçekten yakalıyor mu diye **kasıtlı bozulmuş sürümler** denenir.
   Yakalanmayan mutasyon ya test eksiği ya da gözlemlenemez değişikliktir; hangisi olduğu yazılır
   (`sonuc-2026-12-17.md` §6).
5. **İki özdeş kurum yöntemi.** Satır tetikleyicisi ya da yazma yolu değişince: aynı fikstür iki kurumda
   kurulur, biri eski biri yeni yolla aynı senaryoyu koşar, sonunda yazılan her şey (satırlar, bildirimler,
   iz defteri) karşılaştırılır (T3b-7, T3b-8).
6. **Tek ölçümle karar yok.** T3b-8'de ilk ölçüm 11 sn (soğuk önbellek), tekrarlar 0,75 sn. Sekme ölçümleri
   ±%30 oynuyor; kıyas aynı turda, aynı veride yapılır.
7. **Tam takım PR'dan önce yerelde.** Yalnız ilgili testleri koşmak CI'da üç kez kural ihlali yakalattı
   (2026-12-02). Döngü: `for f in supabase/tests/database/*.sql; do docker exec -i … psql -f; done`
   (yaklaşık 180 dosya, örnek veriyi bozmaz).
8. **Sunucuda gerçek HTTP ile doğrula.** #723'te veritabanı testi geçiyordu; yanıtın gerçekten 404 ve
   gövdenin aynı olduğu sunucuda istekle görüldü.
9. **`EXPLAIN ANALYZE`'ın zaman ölçümü küçük adımı çok olan planı şişirir.** 18 Aralık'ta öğrencinin
   yoklama listesi planda 20 ms görünüyordu; sürenin çoğu 708 kez tekrarlanan oturum aramasındaydı. Bunu
   kısaltan yeni fonksiyon yazıldı, sonra plpgsql döngüsünde ısındırılıp 20 tekrarla ölçüldü: eski okuma
   aslında 5–8 ms, yeni fonksiyon 9–14 ms. Fonksiyon bırakıldı (`sonuc-2026-12-17.md` §13.4). Kural: aday
   ile bugünkü, **aynı oturumda, ısınmadan sonra, tekrarla** ölçülür (`karsilastir.sh` ya da döngü);
   `EXPLAIN ANALYZE` yalnız "zaman nerede" sorusu içindir, "kaç ms" sorusu için değil.
   **Sonradan ek (2026-12-19):** `auto_explain` (`log_analyze`) de aynı şişirmeyi yapar: dikkat listesi
   iç planda 210 ms, döngüde ısınmış 39–46 ms. İlk çağrı soğuk önbellekle 698 ms'ydi; ilk ölçüm atılır.
10. **Senaryo kaydı uygulamayla birlikte eskir.** Yük testi uygulamanın kaydedilen isteklerini tekrarlar;
    öğretmen adı önbelleğinden (#728) sonra kayıt yenilenmediği için merdiven, uygulamanın artık atmadığı
    istekleri ölçüyordu (tur başına 13 → gerçekte 4 `class_staff_names`). Ön yüzün istek düzenini
    değiştiren her PR'dan sonra `kaydet.sh` yeniden koşulur; ön yüz değişikliğinin etkisi ancak böyle
    ölçülür (`sira17.sh`).
11. **Kapsayıcı başına işlemci, sunucunun doluluğunu düşük gösterir.** 19 Aralık'ta 700 kişide kapsayıcıların
    toplamı ~%400 (6 çekirdekte), ama `/proc/stat` çekirdeklerin %94–96 dolu olduğunu gösterdi: işletim
    sisteminin ağ işi (%16 sistem, %3 kesme) ve `docker-proxy` hiçbir kapsayıcıya yazılmıyor. Merdiven
    özetindeki "işlemci ortalaması %44" de bütün basamakların ortalaması; dirsekteki basamağa bakılır.
    Doluluk sorusu çekirdek başına `/proc/stat` ile cevaplanır.
12. **Merdiveni yüksek basamaktan başlatmak giriş fırtınasını ölçer; aynı turda arka arkaya koşu kayar.**
    `sira19` doğrudan 500 kişiyle başladı: p95 sorgulardan değil, aynı anda 500 girişin şifre
    doğrulamasından geldi. Aynı turda dört koşu art arda 917 → 2.477 ms kaydı; yeniden başlatılmış koşuda
    sorgu süresi ilk koşununkiyle aynı (28 ↔ 29 ms) ama p95 yine yüksekti. Ayar karşılaştırmasında
    güvenilir sinyal **sorgu başına ortalama süre** oldu (pahalı sorgu listesi). Kural: karşılaştırma
    merdiveni alttan başlar, taban araya serpiştirilir, p95 tek başına hüküm değildir.
13. **Kapasite sorusu, uygulamanın önbelleğini taklit eden kipte sorulur.** Sorgu turlarının merdivenleri
    her sekme açılışını soğuk saydı; uygulama ise 60 sn önbellek tutuyor. 15 Aralık'ta bulunmuş, sonraki
    merdivenlere taşınmamıştı. Aynı gece iki kip: 700 kişide gerçekçi 80 ms / 2,9 çekirdek, kötümser
    2.448 ms / 5,3 çekirdek. Önce/sonra karşılaştırması her iki kipte de geçerli; "kaç kişi taşır"
    sorusu gerçekçi kiple, güvenlik payı kötümserle cevaplanır (`sonuc-2026-12-17.md` §16).
14. **Yük üreticisinin de sınırı var.** k6 1.000 sanal kişide 9 GB belleği aştı ve öldürüldü; kesik
    `k6.csv.gz` okunurken `EOFError` verir (`scripts/yuk/kapasite.py` tolere ediyor). 1.000'in
    üstü ayrı yük makinesiyle ölçülür.

## 2. Ürün/sorgu dersleri

1. **Yetki satır başına sorulmaz.** Kalıp: `materialized` bir `yetki` CTE'si kümeleri bir kez hesaplar; RLS
   okuma kuralında `organization_id = any ((select current_user_*_ids())::uuid[])`. `reads_authorized_once`
   testi satır değeriyle çağrıyı yasaklar.
2. **`set search_path` taşıyan fonksiyon sorguya katılamaz** (inline edilemez). Böyle bir fonksiyonu dizinle
   hızlandırmak işe yaramaz (T3b-7 tur 1); hesabı küme hâlinde bir kez yapmak gerekir.
3. **Satır tetikleyicisi toplu yazmada çarpan olur.** 4 ders × 1.000 öğrenci = 4.000 net hesabı + 5.000
   bildirim. İfade (statement) tetikleyicisi + geçiş tablosu (`REFERENCING NEW TABLE`) ile yazım başına bir
   kez (T3b-8). Geçiş tablosu tek olaylı tetikleyicide tanımlanır; ekleme ve güncelleme ayrı tetikleyici.
4. **Kural tetikleyicileri satır başına kalır:** denetim kaydı, soru tavanı, sınıf uygunluğu, tek yazar.
   Toplu yola çevrilen yalnız hesap ve bildirim.
5. **PostgREST tanımadığı SQLSTATE'i 500 yapar.** `P0002` "bulunamadı" demek, ama istemci 500 görüyordu.
   Çözüm `raise sqlstate 'PGRST'` özel hatası (kod ve mesaj aynı, HTTP durumu seçilir). Bu yardımcı API'ye
   açıksa girdisi doğrulanmalı (guvenlik-3).
6. **Sütun izinleri kodu sınırlar.** `authenticated` `guardians.id`'ye yazamaz, `students.id`'ye yazabilir.
   Toplu yazmada kimliği önceden üretmeden önce `information_schema.column_privileges`'a bak.
7. **Tekil dizin bazı hata yollarını ulaşılamaz yapar.** "Bu sınıf adı birden çok sınıfla eşleşiyor" hatası
   etkin sınıflarda tekil dizin olduğu için oluşamıyor; test yazarken önce kısıtlara bak.
8. **Patlama anında havuz hatası (PGRST003) belirtidir;** sebep doymuş işlemci. Havuzu büyütmek daha çok işi
   aynı çekirdeklere sokar (T3, `sonuc-2026-12-16.md` §6).
9. **Büyük kurumda 1.000 satır tavanı sessizce keser.** Liste okumaları sayfalı (`pagedRead.ts`); uzun
   `in.(…)` adresleri parçalanır (#713).
10. **Fonksiyon tanımını büyük/küçük harf duyarsız ara.** Son tanım `CREATE OR REPLACE` büyük harfle
    olabilir; en güvenlisi `pg_get_functiondef` (T3a-5'te kaçtı).
11. **Göç üretirken güncel gövde veritabanından alınır** (`pg_get_functiondef`), değişen satır betikle
    değiştirilir ve `assert` ile tam bir kez eşleştiği doğrulanır. Elle kopyalanan gövde eski bir sürümden
    gelebilir.
12. **Yetki yardımcısı plpgsql yazılır.** Postgres 17, `security definer` / `set search_path` taşıyan SQL
    fonksiyonunu çağırana açamaz ve her çağrıda yeniden planlar; plpgsql'in planı bağlantı boyunca saklanır.
    55 yardımcının dili değişti, gövdesi aynı kaldı: aynı donanımda merdiven yarı süreye indi
    (`sonuc-2026-12-17.md` §9). İpucu: `auto_explain` (`log_nested_statements`) ile iç sorgunun süresi
    içindeki işten çok büyükse plan maliyetidir. Tek değer döndüren gövde `return (select q.* from (…) as q
limit 1)` ile sarılır (SQL'in "ilk satır" davranışı); `#variable_conflict use_column`.
13. **Dil tek başına yetmez; satır başına çağrıyı ara.** Yetki yardımcısı olmayan pahalı RPC'lerde plpgsql
    kazancı 0'dı (`sonuc-2026-12-17.md` §10.1). Asıl maliyet satır başına tekrarlanan küçük çağrılardı:
    taksit başına `orbit_today()`, plan başına `current_user_guards_student()`, kayıt başına
    `current_user_teaches_class()`. Kural: "bugün" ve yetki kümesi bir kez (`materialized` CTE ya da
    `(select …)`), satırda yalnız karşılaştırma. Aday listesi `pg_get_functiondef` üzerinde düzenli ifadeyle
    çıkar: `public\.current_user_\w+\(\s*[a-z_]+\.[a-z_]+\s*\)`.
14. **Fonksiyonun genel planı "çok satır" varsayar.** `student_attendance_counts` kaç öğrenci soracağını
    bilmeden 49.334 oturumu taradı; tek öğrencide 35 ms, tek tek okusa 4,5 ms. İki yol aynı SQL'de, satıra
    bakmayan bir koşulla ayrılır (bir kez değerlendirilir, seçilmeyen dal çalışmaz); `lateral … offset 0`
    birleştirmeye açılmayı engeller. Eşik iki yolun ölçülüp kesiştiği yerden seçilir.
15. **Union'ın ilk dalı sütun adlarını belirler;** sonradan eklenen dalın adları yok sayılır.
16. **Kural "kümede mi" diye soruyorsa, küme büyük olabilir.** Yönetici için görünür planlar dizisi kurumun
    bütün planlarıydı; her taksit 1.600 öğelik dizide aranıyordu (`student_payment_summaries` 350 ms).
    Önce ucuz ve geniş koşul (yöneticinin kurumu), sonra dizi: 56 ms. Eşdeğerliği yabancı anahtar sağlıyor
    (`sonuc-2026-12-17.md` §11).
17. **Pahalılık veri miktarından geliyorsa sorgu yazımı çare değildir.** Yoklama raporları kural ve plan
    olarak temizdi; 210.500 kaydı okumak pahalıydı. Çare türetilmiş sayaç (`attendance_weekly_counts`,
    deyim başına tetikleyici, artı/eksi fark). Kural: türetilmiş tablonun eşdeğerlik testi, her yazma
    yolundan (ekle, düzelt, sil, oturumu arşivle / taşı) sonra "kayıtlardan baştan sayılan = sayaç" der.
18. **Ölçmeden "sebep bu" deme.** Dikkat listesinin yükünü yoklama sandık; sayaçla 1.165 → 1.057 ms oldu.
    İç plan (`ic-plan.sql`, eşik 40 ms) asıl yükün öğrenci başına çalışan sınıf ortalaması alt sorgusu
    olduğunu gösterdi (1,4 sn); tek birleştirmeyle 580 ms.

## 3. Test ortamı tuzakları

1. **CI ile yerel arasında `service_role` izni farklı.** Yerelde yeni tablolara varsayılan izni var, CI'da
   yok. Test ve kod `service_role`'ün tabloya doğrudan izni olduğunu varsaymaz (#724, #725). Yerelde
   taklit: işlemde `revoke all on … from service_role` yapıp testi koş.
2. **Yerel veritabanında başka PR'ların göçleri olabilir.** Yerelde uygulanmış ama dalda olmayan bir göç,
   ilgisiz testleri düşürür (#721, #724). Düşen testin dalla ilgisi PR'da açıkça yazılır.
3. **Yerel Supabase işlevleri ana çalışma klasöründen sunar,** çalışma kopyasından (worktree) değil. Yeni
   Edge Function'ın uçtan ucu CI zincir testinde koşar; yerelde ekran kontrolünde işlev 503 döner.
4. **Test sunucusundaki Edge Function kopyası kurulumda kopyalanır** (`kur.sh`) ve kendiliğinden yenilenmez.
   İşlev değişen bir PR'dan sonra tarama yapılacaksa kopya yenilenir (guvenlik-3).
5. **Elle kurulan fonksiyon göçle çakışır.** Ölçüm için `supabase_admin` ile kurulan fonksiyonun sahibi farklı
   olur ("must be owner"), `create function` "already exists" verir. Ölçümden sonra ya düşür ya sahibini
   `postgres` yap.
6. **`goc-yukle.sh` `bash` ile çağrılır** (çalıştırma izni yok). Uygulanan göçleri adıyla izler; elle
   kopyalanan bir göç dosyası depo birleştirmesinden önce silinmeli, yoksa birleştirme durur.
7. **Yük aracı belleği:** k6 sanal kullanıcı başına ~9 MB; 9 GB sınırla 1.000 kişide doluyor. 2.000 ölçmek
   için iki süreç ya da ayrı yük makinesi gerekir.
8. **Yük bilgisayardan SSH tüneliyle basılmaz:** hatalar ürünün değil tünelin (test 4, 2026-12-16).
9. **Gece yarısı ve saat dilimi:** gün sınırına bağlı testler fikstür saatini sabitlemeli (U8, #712).
10. **Test hesaplarının giriş sınırı:** çok kısa sürede tekrar giriş 429 verir; yük testinde hatanın bir kısmı
    budur, ürün hatası sanılmamalı (T3b-1/2 ölçümü).
11. **Test ortamı ayarı tek seferlik betikte yaşamaz.** Canlı bildirim (realtime) sınırı 200 → 2.000 yalnız
    eski gece kuyruğunun betiğindeydi; kendi kurulum her yeniden başlatmada 200'ü geri yazar
    (`SEED_SELF_HOST=true`). 17 Aralık gecesi tur yeniden kurulunca 700 kişilik canlı testin 500'ü
    "Too many connected users" ile reddedildi; sonuç ürünü değil ortamı ölçtü. Artık `tur.sh` her turda yazıyor
    ve doğruluyor. Kural: ölçümün dayandığı her ortam ayarı, ortamı kuran betikte ve `tur.json`'da.
12. **Ölçüm aracının varsaydığı süreyi doğrula.** `olc.sh` işlemci yüzdesini sabit 5 sn aralıkla hesaplıyordu;
    yükte döngü 7–10 sn sürdüğünden değer ~1,7 kat şişti (%161 gibi, %100'ü aşan sayılar ipucuydu). Artık gerçek
    süre ölçülüyor. 17 Aralık'tan önceki `sunucu-ozet.json` işlemci değerleri bu yüzden yüksektir; "doymuş"
    sonucunu değiştirmez (kapsayıcı başına `docker stats` doğruydu).
13. **Hata oranı tek başına okunmaz; reddeden katmanı bul.** Canlı testte `http_req_failed` %0 iken
    `hata_orani` %31'di; cevap realtime günlüğündeydi (`ConnectionRateLimitReached` × 500, tam fark).
14. **Ortam ayarını yazmadan önce yazan servisin hazır olmasını bekle.** Realtime API'den geç açılınca
    tohumlaması `tur.sh`'nin yazdığı sınırın üstüne 200 yazdı (17 Aralık, sıra 12'nin ilk denemesi). Artık
    önce sağlık durumu beklenir, yazılır, 2 dk sonra okunur; tutmazsa yeniden denenir.
15. **Sunucudaki depo kopyası ana dalın gerisinde kalabilir.** 17 Aralık gündüzü ölçümünde sunucudaki
    `olc.sh` sabahki düzeltmeyi almamıştı; işlemci yüzdesi yine şişik çıktı. Ölçümden önce sunucuda kullanılan
    betiklerin ana daldakiyle aynı olduğu kontrol edilir (ya da ana dal sunucuya alınır).
16. **Deney geri koyma betiğinin geri koyduğunu say.** Saklanan tanım sayısı beklenene eşit değilse deneye
    başlanmaz; sonda "kalan" sayısı yazdırılır (`sira12.sh`). `sira13.sh` ayrıca tanım özetini (md5) önce ve
    sonra karşılaştırır.
17. **Mutasyon dosyalarını kalıpla toplama; adlarıyla say.** `mut-*.sql` kalıbı önceki bir işten kalan ve
    kendi işlemini kapatan bir dosyayı da aldı; ardından gelen test komutları kalıcı yazıldı, sonraki bütün
    mutasyonlar baştan hata verip "yakalanmadı" göründü. Mutasyon sonucu "hepsi yakalanmadı" ya da "hepsi
    yakalandı" ise tek birinin tam çıktısına bakılır.
18. **Döngü içindeki `docker exec -i` döngünün girdisini yutar.** `komut | while read x; do docker exec -i …; done`
    ilk satırdan sonra durur; döngü içindeki çağrıya `</dev/null`. Dünkü `for`→`while` düzeltmesi hiç
    koşmadan "düzeltildi" sayılmıştı; deneyin kendi sayım kontrolü (4'te 1) yakaladı (`sonuc-2026-12-17.md`
    §10.6). Kural: deney betiğindeki düzeltme, deneyden önce küçük bir kuru koşuyla sınanır.
19. **Ölçüm sarmalayıcısı ölçüleni hiç çalıştırmayabilir.** `select count(*) from (select f(x)) t` tek
    değerli `f`'yi çağırmaz (kullanılmayan sütun). Süre şüpheli küçükse (0,05 ms) önce ölçümün kendisi
    sınanır; sonuç `md5(string_agg(...))` ile okunursa çağrı garanti (`karsilastir.sh`, §11.5).
20. **Kasıtlı bozma yakalanmıyorsa koşul başka yerde de olabilir.** Taksit kuralından şifre koşulunu
    silmek hiçbir testi düşürmedi: aynı koşul kısıtlayıcı kiracı süzgecinde. Bozma etkisizse not edilir,
    test zorlanmaz.
21. **Göç dosyası tek işlemde çalışmaz; işlem gerektiren adım `do` bloğuna girer.** `lock table` işlem
    dışında hata verir. Önce elle `psql` ile denerken görüldü (önceki nesneler kurulmuş, sonrakiler
    kurulmamış: yarım göç); `psql -1` ile geçti, ama bu sorunu gizledi: **Supabase CLI da göç dosyasını
    tek işlemde çalıştırmıyor**, PR'da CI aynı hatayla düştü. Düzeltme: kilit + tetikleyiciler + ilk
    doldurma tek `do $$ … $$` bloğunda (tek deyim = tek işlem). Kural: göç yerelde `psql -1` ile değil,
    `supabase db reset` ile sınanır, CI'ın yolu odur.
22. **Örnek veri, sınanan kuralı tetiklemiyorsa test boş geçer.** Dikkat listesi eşdeğerliği "yeni = eski"
    diyordu ama örnekte listeye düşen öğrenci yoktu; pencereyi bir hafta kaydıran bozma yakalanmadı.
    Örneğe devamsız öğrenci, pencerenin hemen dışında kayıt ve sınav eklendi; "örnek dolu" maddesi
    (8b, 8c) bunu sabitler.
    **Sonradan ek (2026-12-19):** aynı tuzak satır düzeyinde de var. Dikkat listesi yalnız işaretli
    öğrencileri döndürür; iki sınıflı öğrencinin ortalamasını bozan değişiklik, o öğrenci listede
    görünmediği için "yeni = eski" testinden geçti. Sınanan değerin çıktıda görünür olduğundan emin ol
    (sorgu 6: S4'e net düşüşü verildi, 8d).
23. **Sunucuda tırnaklı SQL, SSH'ye satır içi verilmez; dosya yazılıp `scp` ile gönderilir.** 18 Aralık'ta
    üç deneme `'"'"'` iç içe tırnağında düştü (bir kez `\x27` de denendi). `olarak.sh` dosyayı kapsayıcıya
    stdin'den verir; dosyadaki `\i` kapsayıcının içinde aranır, bulunmaz: göç metni dosyaya gömülür.

24. **Yük aracı doyarsa ölçtüğü süre kendi sırasıdır.** 19 Aralık giriş fırtınasında k6 giriş p95'i 7,5 sn
    gösterdi; yığın ilk 200 sn %13–21 meşguldü, k6'nın iki çekirdeği %100'dü. Yığının çekirdeklerinden
    `curl` ile yapılan bağımsız sonda (`giris-sondasi.sh`) aynı anda 110 ms ortanca, 254 ms p95 ölçtü
    (`sonuc-2026-12-17.md` §17.3). Kural: k6'nın işlemcisi %90'ın üstündeyse sonuç "k6 sınırlı" diye
    işaretlenir ve bağımsız bir sondayla doğrulanır.
25. **k6 gerçekçi kipte sanal kişi sayısıyla bellek tüketir.** Kötü gün senaryosu (~1.660 sanal kişi:
    700 gezinti + 700 canlı + yazarlar) 9 GB sınırını aşıp öldürüldü (çıkış 137, `dmesg`'de
    `oom-kill`); yığın %6 meşguldü, `k6.csv.gz` boş kaldı. Çıkış kodu 137 görülürse sonuç geçersizdir;
    `dmesg -T | grep -i oom` ile doğrulanır. Kötümser kipte yeniden koşu (`sira23.sh`) da aynı
    şekilde öldü: sebep önbellek taklidi değil, sanal kişi sayısı (700'ü açık WebSocket). Bu boyut tek
    makinede iki çekirdek / 9 GB'lık k6'ya sığmaz; ayrı yük makinesi gerekir.
26. **Herkes aynı saniyede girerse 1 saat sonra herkes aynı saniyede oturum yeniler.** Dayanıklılık
    testinin 50–60. dakikasındaki sıçrama buydu; gerçek bir sorun değil, senaryonun eşzamanlı başlangıcı.
    Kararlı dilim (10–50 dk) ayrı okunur.
27. **Telefon testi betiğinde açılır pencereler ve menü engel olur.** "Gelişmeler" penceresi Escape ile
    kapanmıyor; "Kapat" düğmesine basılır ("Gördüm" basılmaz, öğeleri okunmuş sayar). Yan menünün
    "Menüyü kapat" düğmesi menü kapalıyken de ekran dışında DOM'da durur: görünürlük değil sayı (>1 ise
    açık) denetlenir (`scripts/yuk/telefon-hiz.mjs`).
28. **Sıkıştırmasız test sunucusu ilk açılışı büyük gösterir.** `python -m http.server` ile ilk ziyaret
    4,1 sn / 1.433 KB ölçüldü; gzip'li sunucuyla 1,59 sn / 460 KB. İlk ziyaret ölçümü sıkıştıran bir
    sunucuyla yapılır (`scripts/yuk/gzip-sunucu.mjs`); canlı Cloudflare zaten sıkıştırıyor.

## 4. Araç ve kabuk tuzakları (Windows makinesi)

1. **Bash heredoc'unda `\\` teke iner;** kaçış dizisi gerekirse Write ile yazılmış `.py` dosyası.
2. **Python'u stdin'den beslemek UTF-8 hatası verebilir;** betiği dosyaya yazıp `python -I dosya.py`.
3. **Git Bash `curl -d` Türkçe karakteri bozar;** gövde dosyaya yazılıp `--data-binary @dosya`.
4. **`docker cp/exec` yol dönüştürmesi:** `MSYS_NO_PATHCONV=1`.
5. **Çalışma kopyalarına `node_modules` bağlantısı (junction) verilir;** kaldırırken önce bağlantı sökülür,
   yoksa asıl klasör silinebilir.
6. **Ana çalışma klasöründe dal değiştirilmez** (kullanıcının açık işi orada); her iş ayrı çalışma kopyasında.
7. **Bir dosyadan parça kopyalarken kesim noktası benzersiz olmalı.** İlk `try {` başka yerde geçtiği için
   yardımcı fonksiyon boş kopyalandı (#725 CI).
8. **PR açıklaması ve uzun Türkçe metin dosyadan yazılır** (`gh pr create --body-file`).
9. **Chrome eklentisi hesap değişince bağlantısını kaybeder;** telefon kontrolü için depodaki Playwright
   kullanılabilir (`@playwright/test`, `createRequire` ile çalışma kopyasından).
10. **Yerel giriş yönlendirmesi yalnız 5173'e izinli** (`config.toml` `additional_redirect_urls`); yerel
    uygulama bu kapıda açılır.
11. **Kabukta `for x in $(...)` boşlukta böler.** Fonksiyon imzası `timestamp with time zone` içerdiği için
    `orbit_local_date` saklanmadı ve deneyden sonra geri konmadı. Satır listesi `while IFS= read -r x` ile
    okunur.
12. **SSH'ye tek tırnakla verilen komutun içinde `''` yazılmaz** (tırnağı kapatır; `$$` de uzak kabukta
    süreç numarasına dönüşür). SQL dosyaya yazılıp `scp` ile gönderilir.
13. **Python Windows'ta metin kipinde `\n`'i `\r\n` yazar;** depo dosyası yazarken `newline='\n'` ya da
    ikili kip.
14. **`"${x//kalip/'$y'}"` tek tırnakları düşürür** (bash, çift tırnak içindeki yer değiştirme). SQL'e değer
    gömerken `sed "s/kalip/'$y'/g"`.
15. **`pkill -f kelime` kendi SSH komutunu da öldürür,** komut satırında aynı kelime geçiyorsa. Süreç adıyla
    ya da numarasıyla durdurulur; veritabanı sorgusu `pg_cancel_backend` ile.
16. **`auto_explain` `postgres` kullanıcısıyla yüklenmez** (kendi kurulumda süper kullanıcı değil);
    `supabase_admin` ile. İç içe dökümü binlerce satır olabilir; önce `explain analyze` ve sayım.

17. **Yerel Supabase kapıları 543xx'tir** (API 54321, veritabanı 54322); eski notlardaki 553xx'e göre
    derlenen uygulama `ERR_CONNECTION_REFUSED` verir. Anahtar `supabase status -o env`'den okunur.
18. **Örnek veri yüklemeden önce Edge çalışma ortamı açık olmalı.** `supabase_edge_runtime_*` kapsayıcısı
    durmuşsa tohumlama 503 "name resolution failed" verir: `docker start` ve sonra `db reset` + tohum.
19. **Çalışma kopyasında `vite preview` yapılandırma hatasıyla düşer;** derlenmiş klasör düz bir statik
    sunucuyla açılır (ilk ziyaret ölçümü için gzip'li olanı, madde 3.28).

## 5. Kayıt (not tutma) dersleri

1. **Git dışı not kaybolur.** T3 tasarımı, T2/T3 planları ve derin araştırma raporu haftalarca yalnız
   `.ai/tasks/` altında (git dışı) durdu; sunucuda 30'dan fazla ölçüm betiği ve test araçlarının bir kısmı
   yalnız test dalındaydı. 2026-12-17'de hepsi repoya alındı (`ops/yuk/plan/`, `ops/yuk/olcum/`,
   `.ai/arastirma/`). Kural: kalıcı değeri olan not aynı gün repoya.
2. **Sonuç belgesi gecikirse bilgi konuşmada kalır.** 16 Aralık'ın bazı ölçümleri ancak "kayıp bulgu
   taraması" ile bulundu. Kural: her ölçüm turu bittiği gün `sonuc-<tarih>.md`'ye.
3. **Herkese açık repoda müşteri adı, sunucu adresi ve kişi verisi yazılmaz;** kopyalanan notlar commit'ten
   önce taranır. Tarama komutu da bu adları içermemeli (yer tutucu `<yasakli-desen>`).
