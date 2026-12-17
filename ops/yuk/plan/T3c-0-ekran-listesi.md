# P2 envanteri — ekran başına istekler ve tekrarlar (2026-12-15)

> Tek seferlik çalışma notu (git dışı). Kaynak: `supabase/perf/yuk/katalog.json` (T2 kaydı, her rolde
> her sekme bir kez açılarak alındı). Çözümleme betiği şimdilik oturumun geçici klasöründe; P2 PR'ında
> `scripts/yuk/` altına alınacak.

## 1. Asıl bulgu: gece "istemci" taklidi, uygulamanın BUGÜNKÜ davranışına yakın

- Uygulama TanStack Query ile 60 sn önbellek tutuyor (`client/src/main.tsx`, `staleTime: 60_000`,
  pencere odağında yeniden çekme kapalı). Bir sekmeye 60 sn içinde dönülünce istekler **tekrar gitmez**.
- k6 ise (T2 ve gece A/B/d2) her sekme açılışında o sekmenin **bütün** isteklerini yeniden atıyor.
  Kullanıcı 2–5 sn'de bir sekme değiştirdiği için aynı sekmeye genelde 60 sn dolmadan dönüyor.
- Gecenin "istemci" ayarı (`ISTEMCI_ONBELLEK=1`: aynı okuma 60 sn içinde tekrar edilmez) bu yüzden bir
  "düzeltme taklidi" değil, **uygulamanın bugünkü önbelleğinin taklidi**.

**Sonuç:** gerçek uygulamaya en yakın ölçümler d1 (B, katmansız) ve C (B + katman). A/B/d2 yükü
olduğundan ağır gösteriyordu. Yani B göçe girince bugünkü uygulama 6 çekirdekte ~200 kişiyi taşır;
katman 300'e çıkarır. Bu, sonuç belgesindeki "en büyük kazanç ön yüz düzeltmesi" cümlesini düzeltir.

Taklit iki yönde kusurlu:

- **İyimser:** `staleTime: 0` sorgular her açılışta yeniden çekilir (Genel Bakış sayıları
  `overviewQueries.ts`, yoklama `attendanceQueries.ts:67`, takip `trackingQueries.ts:92`,
  kurulum durumu `useSetupStatus.ts` her bağlanışta). Canlı yayın da ilgili sorguları geçersiz kılıp
  yeniden çektirir (`useOrganizationChannel.ts`); k6 bunu hiç yapmıyor.
- **Kötümser:** yok denecek kadar az; k6 sorgu anahtarı yerine URL'ye bakıyor.

## 2. Katalogdaki tekrarlar (aynı sekmede birebir aynı istek)

259 istekte 17 birebir tekrar (%6,6).

| Rol      | Sekme                     | İstek | Tekrar | Ne                                                                              |
| -------- | ------------------------- | ----- | ------ | ------------------------------------------------------------------------------- |
| hepsi    | Ders Programı / Gün Planı | 5–7   | 1      | `rpc/class_staff_names` ×2                                                      |
| veli     | giriş ve panel            | 33    | 2      | `rpc/student_payment_summaries` ×2, `class_enrollments` ×2                      |
| yönetici | Öğrenciler                | 14    | 5      | `organization_memberships`, `profiles`, `branches` ×2 (+ aynı tabloya 8 ek GET) |
| yönetici | Ders Programı             | 12    | 5      | aynı üçlü ×2                                                                    |
| yönetici | Haftalık Rapor            | 20    | 1      | `installments` ×2 (+ 5 aynı tablo)                                              |

Bunlar küçük ve ucuz düzeltmeler (ortak sorgu anahtarı). Yükteki payları küçük: yönetici yükün %2'si.

## 3. Asıl yük: giriş anı

| Rol      | Girişte istek |
| -------- | ------------- |
| Öğrenci  | 29            |
| Veli     | 33            |
| Öğretmen | 16            |
| Yönetici | 19            |

Kurum sahibinin en kötü senaryosu (2026-12-15): **herkes aynı anda girer, programdaki "Derse katıl"a
basar, dersi dinler, arada Ödevler'e bakar** ya da **sınav sonucu açıklanır, herkes Sınavlar'a girer**.
Bu anda önbellek boş, herkesin ilk 29–33 isteği aynı dakikaya yığılır. T2 giriş fırtınasında ilk
sayfa yüklerinde hata %74–79 idi (o zaman T3a-1 ve B yoktu).

## 4. P2 için öneri (eski "ön yüz tekrar kesme" yerine)

1. **Ölçümü düzelt (önce):** k6 varsayılanı uygulamanın önbelleğini taklit etsin. Sorgu başına
   `staleTime` (60 sn; `staleTime: 0` olanlar her seferinde) ve canlı yayın sonrası yeniden çekme.
   A/B karşılaştırmaları bundan sonra bu tabanla yapılır.
2. **Giriş paketini küçült:** öğrenci ve veli girişindeki 29–33 isteği ölçüp birleştirmek (panel için
   tek RPC ya da gömülü seçim). En çok kazandıracak yer burası; T3c-2'nin ilk ekranı "giriş ve panel".
3. **İki yeni senaryo (Kol 2):** "canlı ders başlangıcı" (giriş + `join_online_lesson` yazma + Ödevler)
   ve "sınav sonucu" (giriş + Sınavlar). Katalog yalnız sekme açmayı kaydettiği için "Derse katıl"
   düğmesi bugün hiç ölçülmüyor.
4. **Küçük tekrarlar (§2):** tek PR, düşük öncelik.
5. `staleTime: 0` sorgular: Genel Bakış'ın her dönüşte yeniden çekilmesi bilinçli (gerekçe
   `overviewQueries.ts:34`); dokunulmaz, yalnız ölçüme girer.
