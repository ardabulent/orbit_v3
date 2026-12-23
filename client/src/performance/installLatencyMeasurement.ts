import { isDemoMode } from "@/auth/runtime";
import { setRequestTimingListener } from "@/lib/observedFetch";
import { hasSession, watchSessionPresence } from "@/lib/sessionPresence";
import { supabaseConfigured } from "@/lib/supabaseClient";
import {
  createLatencyCollector,
  FLUSH_INTERVAL_MS,
  FLUSH_JITTER_MS,
  HIDDEN_FLUSH_SPREAD_MS,
  spreadDelay,
} from "./latencyCollector";
import { sendLatencySamples } from "./latencyService";

/**
 * Yanıt süresi ölçümünü başlatır (A3d, 2026-12-05). Uygulama açılışında bir
 * kez çağrılır; demo modunda ve Supabase yapılandırılmamışken hiçbir şey
 * yapmaz. Oturum yokken paket gönderilmez; sayılar oturum açılınca gider
 * (2026-12-23; önceden gönderilip sunucuda 401 alıyordu).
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

  watchSessionPresence();
  const collector = createLatencyCollector({
    send: sendLatencySamples,
    now: () => Date.now(),
    canSend: hasSession,
  });
  setRequestTimingListener(collector.record);

  // Gönderim yayılır (T3a-6): aynı dakikada giren herkes aynı anda yazmasın.
  const periodicFlush = () => {
    collector.flush();
    window.setTimeout(
      periodicFlush,
      spreadDelay(FLUSH_INTERVAL_MS, FLUSH_JITTER_MS)
    );
  };
  window.setTimeout(periodicFlush, spreadDelay(0, FLUSH_INTERVAL_MS));

  // Sekme gizlenince (ör. "Derse katıl" → Zoom) hemen değil, 0–90 sn içinde.
  // Sekme o arada kapanırsa son birkaç dakikanın ölçümü kaybolur; ölçüm
  // kullanıcının işinden önemli değil.
  let hiddenFlushPending = false;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      finishPageOpen();
      if (hiddenFlushPending) return;
      hiddenFlushPending = true;
      window.setTimeout(
        () => {
          hiddenFlushPending = false;
          collector.flush();
        },
        spreadDelay(0, HIDDEN_FLUSH_SPREAD_MS)
      );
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
