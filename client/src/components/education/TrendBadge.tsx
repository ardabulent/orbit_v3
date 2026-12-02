import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { formatTrendValue, trendOf } from "./trend";

/**
 * Önceki döneme göre yön satırı: ok + "Önceki hafta %91" (ana plan 4.18'de
 * Haftalık Rapor için yazıldı; 2026-12-02'de kurum sahibinin isteğiyle
 * Raporlar'ın kartlarında da birebir aynısı kullanılıyor).
 *
 * İyiye giden yön yeşil, kötüye giden kırmızı, değişmeyen gri.
 * `higherIsBetter=false` gecikme, getirilmedi gibi ölçüler içindir.
 */

export function TrendBadge({
  value,
  previous,
  unit = "",
  previousLabel = "Önceki hafta",
  higherIsBetter = true,
  className = "",
}: {
  value: number | undefined;
  previous: number | undefined;
  unit?: string;
  previousLabel?: string;
  higherIsBetter?: boolean;
  className?: string;
}) {
  const trend = trendOf(value, previous);
  if (!trend || previous === undefined) return null;
  const good = trend === "same" ? null : (trend === "up") === higherIsBetter;
  const Icon =
    trend === "up"
      ? ArrowUpRight
      : trend === "down"
        ? ArrowDownRight
        : ArrowRight;
  return (
    <p
      className={`flex items-center gap-1 text-[11px] font-bold ${
        good === null
          ? "text-slate-500"
          : good
            ? "text-emerald-700"
            : "text-rose-600"
      } ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {previousLabel} {formatTrendValue(previous, unit)}
    </p>
  );
}
