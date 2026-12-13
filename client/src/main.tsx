import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./auth/AuthProvider";
import { purgeDemoStorageIfProduction } from "./lib/demoStorage";
import { queryRetryDelayMs, shouldRetryQuery } from "./lib/queryRetry";
import { installStaleFallback } from "./lib/staleFallback";
import { installErrorReporting } from "./errorReporting/installErrorReporting";
import { installLatencyMeasurement } from "./performance/installLatencyMeasurement";
import { isDemoMode } from "./auth/runtime";
import { captureQrCheckIn } from "./education/qrCheckIn";
import "./index.css";

// Üretim ortamında geçmişten kalan ölü demo anahtarlarını uygulama başlangıcında temizle
purgeDemoStorageIfProduction();

// Ekrandaki yakalanmamış hatalar kendi veritabanımıza yazılır (v1.5-06).
installErrorReporting();
// Yanıt süreleri saatlik sayım çizelgesine (A3d, 2026-12-05).
installLatencyMeasurement();
// QR yoklama (U8): okutulan kod girişten önce 2 dakikalık fişe çevrilir.
if (!isDemoMode) captureQrCheckIn();

/**
 * React Query istemci varsayılanları (v1.3-00, mimari kararlar).
 *
 * 1. Yeniden deneme (retry): İzin ve yetki hatalarında (401, 403, 42501) kesinlikle
 *    yeniden deneme yapılmaz. RLS'in reddettiği bir sorgu tekrar denense de reddedilir;
 *    tek sonucu kullanıcının hatayı üç kat geç görmesi ve sunucuya gereksiz yük
 *    binmesidir. Geçici ağ hatalarında 1 kez denemek yeterlidir.
 *    **Sonradan düzeltme (2026-12-04, R1):** kural `lib/queryRetry.ts`'e taşındı.
 *    Ağ hatası ve 5xx 2 kez, rastgele aralıkla (1–2 sn,
 *    3–6 sn); zaman aşımı 1 kez; yetki ve sorgu süre sınırı hiç; bilinmeyen 1 kez.
 *
 * 2. Pencere odağında yeniden çekme (refetchOnWindowFocus): Kapalıdır.
 *    Dershanedeki ortak bilgisayarlarda sekmeler arası geçiş yoğundur; her odaklanmada
 *    sorgu üretmek ücretsiz katman kotalarını tüketebilir. Veri tazeliği v1.3-05'te
 *    Realtime invalidation ile kontrollü olarak sağlanacaktır.
 *
 * 3. Bayatlama süresi (staleTime): 1 dakika (60_000 ms).
 *    Ders programı, öğrenci listesi ve denetim kayıtları saniyeler içinde değişmez.
 *    Sıfır bayatlama süresi diyalog ve sayfa geçişlerinde aşırı ağ trafiği yaratır;
 *    1 dakikalık kısa bellek paylaşılan istemcide akıcı bir deneyim sunar.
 *
 * 4. Ağ kipi "always": ayrıntı aşağıda, `networkMode` satırında.
 *
 * 5. Hata yönetimi: Genel bildirim (toast) kurulmaz. Hata sorgunun kendisinde
 *    bırakılır ve doğrudan ilgili ekrana yansır; global toast hangi ekranın çöktüğünü
 *    gizler ve ekran düzeyindeki hata durumlarını (EmptyState) anlamsızlaştırır.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelayMs,
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000,
      // Bağlantı yokken ya da sekme arka plandayken BEKLEME, dene ve hatayı
      // ver (2026-10-07). Varsayılan "online" kipinde sorgu duraklatılıyor;
      // duraklatılmış sorgu ne yükleniyor ne hata sayılıyor ve ekranlar onu
      // "veri yok" diye çiziyordu: internet kesilen yönetici Raporlar'da
      // "dikkat gerektiren öğrenci yok" görüyordu (tarayıcıda ölçüldü).
      // Bağlantı gelince hatalı sorgular `refetchOnReconnect` ile yenilenir.
      networkMode: "always",
    },
    mutations: {
      // Aynı sebeple: çevrimdışı bir kayıt "Kaydediliyor…" durumunda asılı
      // kalmasın, hemen Türkçe bağlantı hatasıyla dönsün.
      networkMode: "always",
    },
  },
});

// Sunucuya ulaşılamayınca eldeki veri hata yerine gösterilir (R1b-1,
// 2026-12-13); bant verinin saatini yazar. Ayrıntı: `lib/staleFallback.ts`.
installStaleFallback(queryClient);

/**
 * `<StrictMode>` — yalnızca geliştirmede etkin, üretim derlemesinde hiçbir şey
 * yapmaz (v1.3-02).
 *
 * Açtığı şey şu: React her efekti bir kez kurup söküp yeniden kuruyor ve her
 * render'ı iki kez çalıştırıyor. Bu, temizliği eksik bir efekti ve saf olmayan
 * bir render'ı **geliştirmede** görünür kılar; kapalıyken ikisi de yalnızca
 * üretimde, kullanıcıda ortaya çıkar.
 *
 * Bugüne kadar kapalıydı ve bunun bir bedeli ölçüldü: #213 (kimlik çözümü
 * sürerken yapılan çıkışın geri alınması) ve #221 (her girişte kimliğin iki
 * kez okunması) ikisi de efekt zamanlaması hatalarıydı ve ikisi de aylarca
 * fark edilmedi.
 *
 * **Neden şimdi açılabiliyor:** v1.3-01 ve v1.3-02 bu efektlerin neredeyse
 * hepsini yeniden yazdı. `eslint-plugin-react-hooks` v7 aynı turda açıldı ve
 * depoda gösterdiği 10 hatanın onu da kapandı (#196). Daha önce açmak,
 * yeniden yazılacak kodu düzeltmek olurdu.
 */
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>
);
