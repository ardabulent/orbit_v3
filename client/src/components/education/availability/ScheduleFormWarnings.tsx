import { AlertTriangle, CircleAlert } from "lucide-react";
import type { ScheduleWarning } from "@/education/availabilityService";

/** Ders formundaki uyarıların ayrıntısı (U2); hesap `useScheduleFormWarnings`'te. */
export function ScheduleFormWarnings({
  warnings,
  failed,
}: {
  warnings: ScheduleWarning[];
  failed: boolean;
}) {
  if (warnings.length === 0) {
    return failed ? (
      <p className="text-[11px] font-semibold text-slate-500">
        Çakışma şimdi denetlenemedi; kaydederken yine denetlenir.
      </p>
    ) : null;
  }

  return (
    <div className="space-y-1.5" aria-live="polite">
      {warnings.map(warning =>
        warning.kind === "unavailable" ? (
          <p
            key={warning.message}
            className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{warning.message} Yine de kaydedebilirsiniz.</span>
          </p>
        ) : (
          <p
            key={warning.message}
            className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-700"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              {warning.message} Bu haliyle kaydedilemez:{" "}
              {warning.kind === "room"
                ? "saati, günü ya da dersliği değiştirin."
                : "saati ya da günü değiştirin; çakışan öğretmense başka bir öğretmen seçin."}
            </span>
          </p>
        )
      )}
    </div>
  );
}
