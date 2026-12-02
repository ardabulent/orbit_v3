import { CalendarRange, ChevronRight } from "lucide-react";
import { formatTrDate, getOrbitToday } from "@/education/trDate";
import type { Section } from "../types";
import { weekRange } from "./weeklyReport";

const isMonday = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1;
};

/**
 * Genel Bakış'taki kısa "Geçen haftanın raporu hazır" kartı (ana plan 4.18).
 * Pazartesi günleri öne çıkar (dolu renk); diğer günler sade.
 */
export function WeeklyReportTeaser({
  onNavigate,
}: {
  onNavigate: (section: Section) => void;
}) {
  const today = getOrbitToday();
  const week = weekRange(today, -1);
  const highlight = isMonday(today);
  return (
    <button
      type="button"
      onClick={() => onNavigate("Haftalık Rapor")}
      className={`mt-5 flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
        highlight
          ? "border-blue-200 bg-blue-50 hover:bg-blue-100/70"
          : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
          highlight ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
        }`}
      >
        <CalendarRange className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-slate-900">
          Geçen haftanın raporu hazır
        </span>
        <span className="block text-[11px] text-slate-500">
          {formatTrDate(week.start)} – {formatTrDate(week.end)} · özet ve bu
          haftanın planı
        </span>
      </span>
      <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
    </button>
  );
}
