/**
 * Yanıt süresi sayım çizelgesi, tarayıcı tarafı (A3d, 2026-12-05).
 *
 * Her isteği tek tek göndermek yerine süreler altı aralıkta sayılır ve en
 * çok 4–5 dakikada bir tek paket gider. Sunucu aynı aralıkları saat ve işlem
 * başına toplar (`report_request_latency`). Kişi, kurum, adres ya da içerik
 * yok: yalnız işlem adı ve sayılar.
 *
 * Saf mantık; saat ve gönderim dışarıdan verilir (`latencyCollector.test.ts`).
 */

/** Aralık üst sınırları (ms). Sunucudaki `internal_latency_bucket_limits` ile aynı. */
export const LATENCY_LIMITS_MS = [200, 500, 1000, 3000, 8000] as const;
export const BUCKET_COUNT = LATENCY_LIMITS_MS.length + 1;

/** Sunucu kişi başına 4 dakikada bir paket kabul eder; daha sık gönderilmez. */
export const MIN_SEND_GAP_MS = 4 * 60_000;
/** Tarayıcı bu sıklıkla göndermeyi dener. */
export const FLUSH_INTERVAL_MS = 5 * 60_000;
/** Bir pakette en çok bu kadar işlem (sunucu 60'tan fazlasını okumaz). */
export const MAX_OPERATIONS = 60;

/**
 * Gönderimi yaymak için (T3a-6, 2026-12-15). Aynı anda giren yüzlerce kişi
 * aynı saniyede paket yollamasın: ilk gönderim açılıştan sonra 0–5 dk içinde
 * rastgele, sonrakiler 5–6 dk arayla; sekme gizlenince 0–90 sn içinde. "Derse
 * katıl"a basıp Zoom'a geçen 700 kişi aynı anda yazmasın diye.
 */
export const FLUSH_JITTER_MS = 60_000;
export const HIDDEN_FLUSH_SPREAD_MS = 90_000;

/** `base` + [0, `spread`) arasında rastgele bekleme (ms). */
export function spreadDelay(
  base: number,
  spread: number,
  random: () => number = Math.random
): number {
  return base + Math.floor(Math.min(Math.max(random(), 0), 0.999999) * spread);
}

/** Sunucunun kabul ettiği işlem adı biçimi. Uymayan sayılmaz. */
const OPERATION_PATTERN =
  /^(rpc|tablo|fonksiyon|depo|oturum|sayfa)\/[A-Za-z0-9_.-]{1,60}( \((GET|POST|PATCH|PUT|DELETE|HEAD)\))?$/;

export type LatencySample = { operation: string; buckets: number[] };

export function bucketOf(ms: number): number {
  const index = LATENCY_LIMITS_MS.findIndex(limit => ms < limit);
  return index === -1 ? LATENCY_LIMITS_MS.length : index;
}

export function createLatencyCollector(deps: {
  send: (samples: LatencySample[]) => Promise<void>;
  now: () => number;
  /**
   * Şu an gönderilebilir mi (oturum açık mı). Hayırsa sayılar bekler ve
   * sonraki denemede gider; oturumsuz paket sunucuda 401 döner (2026-12-23).
   */
  canSend?: () => boolean;
}) {
  let counts = new Map<string, number[]>();
  let lastSent = -Infinity;

  function record(operation: string, ms: number): void {
    if (!Number.isFinite(ms) || ms < 0 || !OPERATION_PATTERN.test(operation)) {
      return;
    }
    let row = counts.get(operation);
    if (!row) {
      if (counts.size >= MAX_OPERATIONS) return;
      row = new Array<number>(BUCKET_COUNT).fill(0);
      counts.set(operation, row);
    }
    row[bucketOf(ms)] += 1;
  }

  /**
   * Biriken sayıları gönderir. Son gönderimden 4 dakika geçmediyse bekletir
   * (sunucu zaten düşürürdü). Gönderim başarısızsa sayılar bırakılır: ölçüm,
   * kullanıcıyı ve sunucuyu yeniden denemeyle yormaz.
   */
  function flush(): void {
    if (counts.size === 0) return;
    if (deps.canSend && !deps.canSend()) return;
    const at = deps.now();
    if (at - lastSent < MIN_SEND_GAP_MS) return;
    const samples = [...counts].map(([operation, buckets]) => ({
      operation,
      buckets,
    }));
    counts = new Map();
    lastSent = at;
    void deps.send(samples).catch((error: unknown) => {
      console.warn(
        "[yanıt-süresi] Paket gönderilemedi:",
        error instanceof Error ? error.name : "bilinmeyen"
      );
    });
  }

  return { record, flush, size: () => counts.size };
}
