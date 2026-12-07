import { useQuery } from "@tanstack/react-query";
import { loadRatingSummary } from "@/education/formService";

/**
 * Anket özeti (U5b): 1–5 puanlı her soru için yanıt sayısı, ortalama ve
 * dağılım. Yalnız puan sorusu olan formlarda görünür.
 */
export function RatingSummaryPanel({ formId }: { formId: string }) {
  const query = useQuery({
    queryKey: ["form-rating-summary", formId],
    queryFn: () => loadRatingSummary(formId),
  });
  const rows = query.data ?? [];
  if (query.isLoading) {
    return <p className="text-[12px] text-slate-500">Özet hazırlanıyor…</p>;
  }
  if (query.isError) {
    return (
      <p role="alert" className="text-[12px] text-rose-700">
        Özet okunamadı.
      </p>
    );
  }
  if (rows.length === 0) return null;

  return (
    <section className="rounded-xl border border-slate-200 p-3">
      <h3 className="text-[12px] font-extrabold text-slate-800">Puan özeti</h3>
      <ul className="mt-2 space-y-3">
        {rows.map(row => {
          const most = Math.max(1, ...row.distribution);
          return (
            <li key={row.fieldId}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="min-w-0 text-[12px] font-semibold text-slate-800">
                  {row.label}
                </p>
                <p className="text-[12px] text-slate-600">
                  <strong className="text-[14px] text-slate-900">
                    {row.average === null
                      ? "—"
                      : row.average.toLocaleString("tr-TR", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2,
                        })}
                  </strong>{" "}
                  / 5 · {row.answered} yanıt
                </p>
              </div>
              <div
                className="mt-1 grid grid-cols-5 items-end gap-1"
                aria-label={`${row.label} dağılımı`}
              >
                {row.distribution.map((count, index) => (
                  <div key={index} className="text-center">
                    <div className="flex h-10 items-end">
                      <div
                        className="w-full rounded-t bg-blue-500"
                        style={{ height: `${(count / most) * 100}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {index + 1} · {count}
                    </p>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
