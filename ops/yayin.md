# Yayın tarifi — kademeli yayın (C6a, 2026-12-12)

Karar: DECISION_LOG "Kademeli yayın: `main` demoya, `canli` canlıya".

## Nasıl işler

| Dal     | Nereye gider                                                                                  | Ne zaman                         |
| ------- | --------------------------------------------------------------------------------------------- | -------------------------------- |
| `main`  | **Demo:** demo veritabanı (göçler, sunucu fonksiyonları), demo sitesi; bir de tanıtım sayfası | Her PR birleşince, kendiliğinden |
| `canli` | **Canlı:** canlı veritabanı (göçler, sunucu fonksiyonları), canlı site (`app.orbitk12.com`)   | Yalnız "Yayın" PR'ı birleşince   |

- Her iş önce `main`'e girer ve demoda çalışır. Canlıya geçmesi ayrı bir
  karardır: ajan bir **"Yayın" PR'ı** açar (`main` → `canli`), kurum sahibi
  demoya bakıp birleştirir.
- `canli`'ya **yalnız `main`'den** yayın girer. Doğrudan commit, başka daldan
  PR, acil düzeltme dahil yok: aksi hâlde iki dal ayrışır ve bir sonraki yayın
  düzeltmeyi geri alabilir.
- Tanıtım sayfası (`orbitk12.com`) veri taşımadığı için `main`'de kalır.

## Tek seferlik kurulum (kurum sahibi)

Sırası önemli. 1. adımdan önce canlı hâlâ `main`'i izler; hiçbir şey bozulmaz.

0. **C6a PR'ını birleştirin.** `canli` dalı ajan tarafından açıldı; şu an
   canlıdaki sürümle aynı (`c9d828a`).
1. **GitHub → depo → Settings → Rules → Rulesets → `main-koruma` → Target
   branches → Add target → Include by pattern → `canli`** → Save. Böylece
   `canli` da `main` gibi korunur: silinemez, üzerine zorla yazılamaz,
   yalnız PR'la ve üç denetim yeşilken değişir.
2. **Supabase → canlı proje → Project Settings → Integrations → GitHub →
   Production branch:** `main` → **`canli`**. Demo projesine dokunmayın;
   o `main`'de kalır.
3. **Cloudflare → Workers & Pages → `orbit-v3` → Settings → Builds → Branch
   control → Production branch:** `main` → **`canli`**. `orbit-demo` ve
   `orbit-tanitim`'e dokunmayın.
4. Ajana "kurdum" deyin. Ajan ilk Yayın PR'ını açar. Siz birleştirince
   **Yayın Denetimi** (`canli` koşusu) canlının yeni sürüme geçtiğini
   ölçer. Yeşil biterse zincir uçtan uca çalışıyor demektir.

Geri dönmek gerekirse 2. ve 3. adımda dalı yeniden `main` yapmak yeter.

## Her yayında

**Ajan:**

```bash
git fetch origin
node scripts/yayin-notu.mjs > ../yayin-notu.md   # giden PR'lar, göçler, fonksiyonlar
gh pr create --base canli --head main \
  --title "Yayın: <tarih>" --body-file ../yayin-notu.md
```

**Kurum sahibi:**

1. Demoda giden işlere bakın (https://demo.orbitk12.com).
2. PR'daki "yıkıcı işaretli" göç varsa gerekçesini okuyun.
3. **"Create a merge commit"** ile birleştirin. Squash ya da rebase değil:
   ikisi de `canli`'yı `main`'den koparır.
4. Birkaç dakika sonra Actions → Yayın Denetimi (`canli`) yeşil olmalı.
   Canlıda kısa bir tur atın: giriş, bir kayıt, Platform paneli.

**Ne zaman:** derslerin olmadığı saatler önerilir (hafta içi akşam 21:00'den
sonra ya da sabah 08:00'den önce). Göç içeren yayında bir öğretmen o sırada
kayıt yapıyor olabilir.

> **Sonradan ek (2026-12-12, ilk yayın):** `canli`'ya push'tan sonra GitHub "canli had recent pushes — Compare & pull request" önerir. **Bu PR açılmaz** (açıldıysa kapatılır): `canli` → `main` yönü yoktur. `canli`'daki yayın birleştirme commit'i `main`'de olmasa da içerik aynıdır ve bir sonraki yayın sorunsuz birleşir. İlk yayında böyle bir PR (#658) açıldı.

## Acil düzeltme

Yol aynıdır, yalnız hızlıdır: düzeltme `main`'e PR → birleşir → demoda
denenir → hemen Yayın PR'ı. `canli`'ya doğrudan düzeltme yapılmaz.

## Geri alma

| Sorun                                     | Ne yapılır                                                                                                                                                                                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Yalnız ekran bozuk (veritabanı değişmedi) | **Cloudflare → `orbit-v3` → Deployments → bir önceki sürüm → Rollback.** Anında; veritabanına dokunmaz. Sonra hatanın düzeltmesi normal yoldan gelir                                                                                                                                  |
| Sunucu fonksiyonu bozuk                   | Bozan PR `main`'de geri alınır (GitHub'daki "Revert" düğmesi PR açar), birleşir, Yayın PR'ı. Fonksiyonlar `canli`'yla birlikte eski koduna döner                                                                                                                                      |
| Göç sorun çıkardı                         | **Veritabanı kendiliğinden geri dönmez:** Supabase göçleri yalnız ileri uygular. Göçün başındaki `-- GERİ ALMA:` bölümündeki SQL yeni bir göç olarak `main`'e girer, demoda denenir, Yayın PR'ıyla canlıya gider. Veri kaybı varsa yedekten dönüş insan işidir: `ops/yedek/README.md` |

Ekran geri alınıp veritabanı yeni kalırsa ikisi uyuşmayabilir. Göç içeren bir
yayında Cloudflare geri alması yerine yukarıdaki üçüncü satır izlenir.

## Yeni özelliği önce bir kurumda açmak (C6b)

Kod canlıya gider ama özellik kapalı kalır; platform operatörü seçilen kurumda açar.

1. Özelliğin göçü katalog satırını ekler:
   `insert into public.features (key, label, description) values ('konu_basarisi', 'Konu bazlı başarı', '...');`
2. Özelliğin sunucu fonksiyonları kapıyı sorar:
   `if not public.organization_feature_enabled(kurum, 'konu_basarisi') then raise exception ... using errcode = '42501'; end if;`
3. Ekran aynı soruyu sorup özelliği gizler (yalnız deneyim; sınır sunucudadır).
4. Yayından sonra: platform paneli → kurum profili → **Özellikler** → pilot kurumda aç. Denetim kaydına düşer.
5. Herkese açılınca katalog satırı ve kapı ayrı bir göçle ve ayrı bir yayında kalkar.

## Göç yazma kuralı

Her yeni göç (`20270120000000` sonrası) başında bir **`-- GERİ ALMA:`**
bölümü taşır: kendisini geri alan SQL ya da neden geri alınamadığı. Test:
`supabase/tests/deployment/migrationRollback.test.ts`.

```sql
-- GERİ ALMA: drop function public.yeni_fonksiyon(uuid);
--   drop table public.yeni_tablo;   -- tablo yalnız bu göçte eklendi, veri yok
```

Kolay geri alınsın diye göçler **önce ekler, sonra siler:**

- Yeni sütun ya da tablo bir yayında eklenir; eski alan kullanılmayınca
  sonraki bir yayında silinir.
- Aynı göçte hem yeni alanı ekleyip hem eskisini silmek, geri dönüşü
  imkânsız kılar.
- Silme her zaman `ALLOW-DESTRUCTIVE` gerekçesiyle ve ayrı bir yayında yapılır.
