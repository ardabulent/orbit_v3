import type { ReactNode } from "react";

/**
 * Form pencerelerinin ortak düzeni (ana plan 4.15, 2026-12-01).
 *
 * Kurum sahibi kayıt, ödeme ve ders ekleme pencerelerini "çok karışık"
 * buldu: alanlar küçük ve sıkışık, adımlar belli değil, özet ve düğme
 * formun içinde kayboluyor. Düzen:
 *
 * - Form numaralı adımlara bölünür (`FormStep`): her adımın başlığı ve tek
 *   cümlelik açıklaması var.
 * - Alanlar (`FormField`) büyük, etiketi üstte, ipucu altta.
 * - Alt şerit (`FormFooter`) sabittir: solda durum özeti, sağda Vazgeç ve
 *   ana düğme. Pencere uzayınca gövde kayar, düğmeler hep görünür.
 */

export const FORM_INPUT =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

export const FORM_TEXTAREA =
  "min-h-24 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

export function FormStep({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-[12px] font-extrabold text-blue-700"
        >
          {step}
        </span>
        <div className="min-w-0">
          <h3 className="text-[14px] font-extrabold text-slate-900">{title}</h3>
          {description ? (
            <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-4 space-y-4 sm:pl-10">{children}</div>
    </section>
  );
}

export function FormField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-[12px] font-bold text-slate-700">{label}</span>
      {children}
      {hint ? (
        <span className="text-[11px] leading-snug text-slate-400">{hint}</span>
      ) : null}
    </label>
  );
}

export type FooterTone = "neutral" | "ok" | "warn";

const SUMMARY_TONE: Record<FooterTone, string> = {
  neutral: "text-slate-500",
  ok: "text-emerald-700",
  warn: "text-amber-700",
};

export function FormFooter({
  summary,
  summaryTone = "neutral",
  onCancel,
  cancelDisabled = false,
  children,
}: {
  summary?: ReactNode;
  summaryTone?: FooterTone;
  onCancel?: () => void;
  cancelDisabled?: boolean;
  /** Ana düğme. */
  children: ReactNode;
}) {
  return (
    <div className="sticky -bottom-6 -mx-6 -mb-6 mt-2 flex flex-col gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <div
        aria-live="polite"
        className={`text-[12px] font-bold ${SUMMARY_TONE[summaryTone]}`}
      >
        {summary}
      </div>
      <div className="flex justify-end gap-2 sm:shrink-0 sm:whitespace-nowrap">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelDisabled}
            className="h-10 rounded-xl border border-slate-200 px-4 text-[13px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
          >
            Vazgeç
          </button>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export const PRIMARY_BUTTON =
  "h-10 rounded-xl bg-blue-600 px-5 text-[13px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40";

export const SECONDARY_BUTTON =
  "h-10 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
