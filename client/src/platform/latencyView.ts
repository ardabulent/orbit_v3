/**
 * "Hız" sekmesinin saf yardımcıları (A3d, 2026-12-05).
 */

export const LATENCY_WINDOWS = [
  { hours: 24, label: "Son 24 saat" },
  { hours: 168, label: "Son 7 gün" },
  { hours: 720, label: "Son 30 gün" },
] as const;

export const DEFAULT_LATENCY_WINDOW_HOURS = 24;

/** E-postadaki "yavaşlayan" eşiğiyle aynı: p95 > 3 sn. */
export const SLOW_P95_MS = 3000;

export type LatencyTone = "iyi" | "orta" | "yavas";

/**
 * p95'e göre renk: 1 sn'ye kadar iyi, 3 sn'ye kadar orta, üstü yavaş.
 * null = 8 sn'nin üstü.
 */
export function latencyTone(p95Ms: number | null): LatencyTone {
  if (p95Ms === null || p95Ms > SLOW_P95_MS) return "yavas";
  if (p95Ms > 1000) return "orta";
  return "iyi";
}

/** "≤0,5 sn", "≤3 sn"; null = "8 sn+"; hiç sayı yoksa "—". */
export function formatLatency(ms: number | null, calls = 1): string {
  if (calls === 0) return "—";
  if (ms === null) return "8 sn+";
  return `≤${String(ms / 1000).replace(".", ",")} sn`;
}

/** "1.234" — binlik ayırıcıyla. */
export function formatCalls(calls: number): string {
  return calls.toLocaleString("tr-TR");
}

/**
 * İşlem adının okunur açıklaması. Ad aynen de gösterilir; bu yalnız tür.
 */
export function operationKindLabel(operation: string): string {
  const [kind] = operation.split("/");
  const method = /\((GET|HEAD)\)$/.test(operation)
    ? " · okuma"
    : /\((POST|PATCH|PUT|DELETE)\)$/.test(operation)
      ? " · yazma"
      : "";
  switch (kind) {
    case "rpc":
      return "Veritabanı işlemi";
    case "tablo":
      return `Tablo${method}`;
    case "fonksiyon":
      return "Sunucu fonksiyonu";
    case "depo":
      return `Dosya${method}`;
    case "oturum":
      return "Oturum";
    case "sayfa":
      return "Sayfanın açılışı";
    default:
      return "Diğer";
  }
}
