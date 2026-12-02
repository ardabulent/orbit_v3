/** Önceki döneme göre yön: `TrendBadge`, Haftalık Rapor ve Raporlar ortak kullanır (K-06). */

export type Trend = "up" | "down" | "same";

export function trendOf(
  value: number | undefined,
  previous: number | undefined
): Trend | null {
  if (value === undefined || previous === undefined) return null;
  if (Math.abs(value - previous) < 0.05) return "same";
  return value > previous ? "up" : "down";
}

export function formatTrendValue(value: number, unit: string): string {
  const text = value.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
  return unit === "%" ? `%${text}` : unit ? `${text} ${unit}` : text;
}
