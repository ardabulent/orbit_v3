import { CalendarClock, FileText, Megaphone, Trophy } from "lucide-react";
import type { TodayItem, TodayItemKind } from "../todayEvents";

const KIND: Record<
  TodayItemKind,
  { label: string; icon: typeof Trophy; tone: string }
> = {
  event: {
    label: "Etkinlik",
    icon: CalendarClock,
    tone: "bg-blue-50 text-blue-700",
  },
  exam: { label: "Sınav", icon: Trophy, tone: "bg-violet-50 text-violet-700" },
  homework: {
    label: "Ödev teslimi",
    icon: FileText,
    tone: "bg-amber-50 text-amber-700",
  },
  notice: {
    label: "Duyuru",
    icon: Megaphone,
    tone: "bg-emerald-50 text-emerald-700",
  },
};

/**
 * Gün Planı'nın üstündeki salt okunur "Bugün" şeridi (ana plan 4.17).
 * Yapılacaklar panosuna karışmaz; görev değil, günün olayıdır.
 */
export function DayPlanTodayStrip({ items }: { items: TodayItem[] }) {
  return (
    <section
      aria-label="Bugün"
      className="mt-5 rounded-2xl border border-slate-200 bg-white p-4"
    >
      <h2 className="text-[13px] font-extrabold text-slate-900">
        Bugün{" "}
        <span className="font-semibold text-slate-400">
          {items.length > 0 ? `· ${items.length} olay` : ""}
        </span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-1.5 text-[12px] text-slate-500">
          Bugün için sınav, ödev teslimi, duyuru ya da etkinlik yok.
        </p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => {
            const meta = KIND[item.kind];
            const Icon = meta.icon;
            return (
              <li
                key={item.id}
                className="flex items-start gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5"
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${meta.tone}`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-bold text-slate-800">
                    {item.time ? `${item.time} · ` : ""}
                    {item.title}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {[meta.label, item.detail].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
