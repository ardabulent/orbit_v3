import { isDemoMode } from "@/auth/runtime";
import { setRequestTimingListener } from "@/lib/observedFetch";
import { supabaseConfigured } from "@/lib/supabaseClient";
import { createLatencyCollector, FLUSH_INTERVAL_MS } from "./latencyCollector";
import { sendLatencySamples } from "./latencyService";

/**
 * Yanıt süresi ölçümünü başlatır (A3d, 2026-12-05). Uygulama açılışında bir
 * kez çağrılır; demo modunda ve Supabase yapılandırılmamışken hiçbir şey
 * yapmaz. Oturum açılmadan biriken paket sunucuda düşer.
 *
 * Ölçülenler:
 *   - her sunucu isteği (sunucu kapısındaki gözcüden, `observedFetch.ts`)
 *   - sayfanın açılışı: "sayfa/acilis" = ekrandaki en büyük öğenin çizildiği
 *     an (tarayıcının standart Largest Contentful Paint ölçümü; ek paket yok).
 *     Desteklemeyen tarayıcıda ölçülmez. Sekme arka planda açıldıysa
 *     ölçülmez: o süre kullanıcının beklediği süre değil.
 */
export function installLatencyMeasurement(): void {
  if (isDemoMode || !supabaseConfigured) return;

  const collector = createLatencyCollector({
    send: sendLatencySamples,
    now: () => Date.now(),
  });
  setRequestTimingListener(collector.record);

  window.setInterval(collector.flush, FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      finishPageOpen();
      collector.flush();
    }
  });

  let pageOpenMs: number | null = null;
  let pageOpenDone = document.visibilityState === "hidden";
  let observer: PerformanceObserver | null = null;
  const takeEntries = (entries: PerformanceEntryList) => {
    const last = entries[entries.length - 1];
    if (last) pageOpenMs = last.startTime;
  };
  const finishPageOpen = () => {
    if (pageOpenDone) return;
    pageOpenDone = true;
    if (observer) {
      // Tarayıcının henüz iletmediği ölçümler de alınır: kullanıcı çok erken
      // dokunursa açılış kaybolmasın (yerel denemede görüldü, 2026-12-05).
      takeEntries(observer.takeRecords());
      observer.disconnect();
    }
    if (pageOpenMs !== null) collector.record("sayfa/acilis", pageOpenMs);
  };

  if (
    !pageOpenDone &&
    typeof PerformanceObserver !== "undefined" &&
    PerformanceObserver.supportedEntryTypes?.includes(
      "largest-contentful-paint"
    )
  ) {
    observer = new PerformanceObserver(list => takeEntries(list.getEntries()));
    observer.observe({ type: "largest-contentful-paint", buffered: true });
    // Ölçüm kullanıcının ilk dokunuşunda kesinleşir (standardın kuralı).
    window.addEventListener("pointerdown", finishPageOpen, {
      once: true,
      capture: true,
    });
    window.addEventListener("keydown", finishPageOpen, {
      once: true,
      capture: true,
    });
  } else {
    pageOpenDone = true;
  }
}
