/**
 * Rastgele aralıklı bekleme (R1, 2026-12-04).
 *
 * Bir kesinti bittiğinde yüzlerce ekran aynı anda yeniden dener. Herkes aynı
 * sabit aralıkla (1 sn, 2 sn, 4 sn…) denerse, toparlanan sunucu aynı
 * saniyelerde dalga dalga gelen istekle yeniden boğulur. Beklemeye rastgele
 * bir pay eklemek istekleri zamana yayar.
 *
 * `random` parametresi yalnız testler içindir; çalışma anında `Math.random`.
 */

/** Sorgu tekrarlarının taban aralıkları: 1. tekrar 1–2 sn, 2. tekrar 3–6 sn. */
const RETRY_WINDOWS_MS: readonly (readonly [number, number])[] = [
  [1000, 2000],
  [3000, 6000],
];

/**
 * `attemptIndex`. tekrardan önce beklenecek süre (0'dan başlar). Tanımlı
 * pencerelerin ötesinde sonuncusu kullanılır.
 */
export function jitteredRetryDelayMs(
  attemptIndex: number,
  random: () => number = Math.random
): number {
  const index = Math.min(
    Math.max(0, Math.floor(attemptIndex)),
    RETRY_WINDOWS_MS.length - 1
  );
  const [min, max] = RETRY_WINDOWS_MS[index];
  return Math.round(min + random() * (max - min));
}

/** Kesinti sonrası toptan tazelemenin en uzun gecikmesi. */
export const RECONNECT_STAGGER_MAX_MS = 10_000;

/**
 * Canlı bağlantı geri geldiğinde toptan tazelemeden önceki gecikme: 0–10 sn.
 * Sunucu dönünce bütün ekranlar aynı anda yeniden bağlanır; tazelemeyi
 * yaymazsak hepsi aynı saniyede bütün sorgularını yeniden çeker.
 */
export function reconnectStaggerMs(random: () => number = Math.random): number {
  return Math.round(random() * RECONNECT_STAGGER_MAX_MS);
}
