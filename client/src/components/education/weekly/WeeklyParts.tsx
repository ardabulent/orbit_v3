import type { ReactNode } from "react";
import { formatTrDate } from "@/education/trDate";
import { TrendBadge } from "../TrendBadge";
import { formatTrendValue } from "../trend";
import type { PlanItem } from "./weeklyReport";

/** Haftalık raporun ortak görsel parçaları (ana plan 4.18). */

export function ReportSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-6 break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-display text-[16px] font-extrabold text-slate-900">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-[11px] text-slate-500">{description}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const format = formatTrendValue;

/**
 * Tek ölçü: değer, birim ve bir önceki haftaya göre yön. Ölçülmediyse
 * "ölçüm yok" yazar — sıfır uydurulmaz (K-03).
 */
export function MetricCard({
  label,
  value,
  previous,
  unit = "",
  hint,
  higherIsBetter = true,
}: {
  label: string;
  value: number | undefined;
  previous?: number | undefined;
  unit?: string;
  hint?: string;
  higherIsBetter?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-[11px] font-bold text-slate-500">{label}</p>
      <p className="mt-1 font-display text-[24px] font-extrabold tracking-[-.03em] text-slate-900">
        {value === undefined ? (
          <span className="text-[14px] font-bold text-slate-400">
            ölçüm yok
          </span>
        ) : (
          format(value, unit)
        )}
      </p>
      <TrendBadge
        value={value}
        previous={previous}
        unit={unit}
        higherIsBetter={higherIsBetter}
        className="mt-1"
      />
      {hint ? <p className="mt-1 text-[10px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

const PLAN_LABEL: Record<PlanItem["kind"], string> = {
  exam: "Sınav",
  homework: "Ödev teslimi",
  notice: "Duyuru / etkinlik",
};

export function PlanList({
  items,
  extra,
}: {
  items: PlanItem[];
  /** Listeye eklenecek satırlar (ör. yöneticide vadesi gelecek taksitler). */
  extra?: ReactNode;
}) {
  if (items.length === 0 && !extra)
    return (
      <p className="text-[12px] text-slate-500">
        Bu hafta için planlı sınav, ödev teslimi ya da etkinlik yok.
      </p>
    );
  return (
    <ul className="divide-y divide-slate-100">
      {extra}
      {items.map(item => (
        <li key={item.id} className="flex items-center gap-3 py-2">
          <span className="w-24 shrink-0 text-[11px] font-bold text-slate-500">
            {formatTrDate(item.date)}
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-800">
            {item.title}
          </span>
          <span className="shrink-0 text-[11px] text-slate-500">
            {[PLAN_LABEL[item.kind], item.detail].filter(Boolean).join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function QueryNote({ children }: { children: ReactNode }) {
  return <p className="text-[12px] text-rose-600">{children}</p>;
}
