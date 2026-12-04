/**
 * Canlı hat tutumu (R1, kurum sahibi onayı 2026-12-04).
 *
 * Supabase'in eş zamanlı canlı bağlantı sınırı ücretsiz planda 200, Pro'da
 * 500'dür. Her açık sekme bir bağlantı tutar; masada unutulan sekmeler
 * sınırı boşuna doldurur. Bu dosya iki kuralı taşır:
 *
 * 1. **Gizli sekme 5 dk sonra hattı bırakır.** Sekme görünür olunca hat
 *    yeniden açılır ve aradaki kaçan değişiklikler için ekran bir kez
 *    tazelenir. Kısa sekme geçişlerinde (≤ 5 dk) hat kapanmaz.
 * 2. **Hat açılamazsa yedek kontrol.** Kurum kanalı 30 sn'den uzun koparsa,
 *    sekme görünürken ekrandaki sorgular ~2 dk'da bir tazelenir. Aralık
 *    rastgele uzatılır ki kesintide bütün ekranlar aynı anda sormasın.
 *
 * Mantık React'ten ayrı tutuldu: sahte saatle test edilebilsin diye.
 */

export const HIDDEN_RELEASE_MS = 5 * 60_000;
export const FALLBACK_GRACE_MS = 30_000;
export const FALLBACK_INTERVAL_MS = 2 * 60_000;
export const FALLBACK_JITTER_MS = 30_000;

type VisibilitySource = {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
};

/**
 * Sekme `delayMs` boyunca gizli kalırsa `onRelease`, sonra görünür olursa
 * `onResume` çağrılır. Dönen fonksiyon dinlemeyi bırakır.
 */
export function watchHiddenRelease(input: {
  source: VisibilitySource;
  onRelease: () => void;
  onResume: () => void;
  delayMs?: number;
}): () => void {
  const delayMs = input.delayMs ?? HIDDEN_RELEASE_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let released = false;

  const clear = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const onChange = () => {
    if (input.source.visibilityState === "hidden") {
      if (released || timer) return;
      timer = setTimeout(() => {
        timer = null;
        released = true;
        input.onRelease();
      }, delayMs);
      return;
    }
    clear();
    if (released) {
      released = false;
      input.onResume();
    }
  };

  input.source.addEventListener("visibilitychange", onChange);
  // Sekme gizliyken açıldıysa sayaç hemen başlar.
  onChange();

  return () => {
    clear();
    input.source.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Hat koptuğunda başlatılır: `graceMs` sonra ilk kontrol, ardından
 * `intervalMs + 0..jitterMs` aralıkla. Sekme gizliyken kontrol atlanır.
 * Dönen fonksiyon durdurur.
 */
export function startFallbackPolling(input: {
  poll: () => void;
  isVisible: () => boolean;
  graceMs?: number;
  intervalMs?: number;
  jitterMs?: number;
  random?: () => number;
}): () => void {
  const graceMs = input.graceMs ?? FALLBACK_GRACE_MS;
  const intervalMs = input.intervalMs ?? FALLBACK_INTERVAL_MS;
  const jitterMs = input.jitterMs ?? FALLBACK_JITTER_MS;
  const random = input.random ?? Math.random;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const schedule = (delay: number) => {
    timer = setTimeout(() => {
      timer = null;
      if (stopped) return;
      if (input.isVisible()) input.poll();
      schedule(intervalMs + Math.round(random() * jitterMs));
    }, delay);
  };

  // İlk kontrol de aralık kadar bekler: kopuşun ilk anında sunucu zaten
  // zorlanıyor olabilir; 30 sn'lik süre yalnız "kısa kopuş mu" ayrımıdır.
  schedule(graceMs + intervalMs + Math.round(random() * jitterMs));

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    timer = null;
  };
}
