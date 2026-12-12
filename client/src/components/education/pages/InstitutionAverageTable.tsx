import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import {
  INSTITUTION_MIN_RESULTS,
  institutionComparison,
  loadInstitutionAverages,
} from "@/education/institutionAverageService";
import { formatTrWeekLabel } from "@/education/trDate";
import { educationKeys } from "@/education/queries/educationKeys";
import type { ExamAverage } from "@/education/reportService";

/**
 * Öğretmenin Raporlar'da kurum ortalamasıyla karşılaştırması (4.8 R2,
 * 2026-12-12). Yalnız kurum ya da şube geneli denemeler; kurum ortalaması
 * isimsiz bir sayıdır ve 5'ten az sonuçta gösterilmez. Sınıfa özel deneme
 * listelenmez (bütün sonuçları zaten o sınıfın). Öğrenci/veli bu ekranı
 * görmez; sunucu da onlara satır vermez.
 */

const value = (exam: ExamAverage, n: number | null | undefined) =>
  n === null || n === undefined
    ? null
    : exam.isNet
      ? n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })
      : `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;

const signed = (exam: ExamAverage, n: number) => {
  const abs = Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
  const text = exam.isNet ? `${abs} net` : `${abs} puan`;
  if (Math.abs(n) < 0.05) return "aynı";
  return n > 0 ? `${text} üstünde` : `${text} altında`;
};

export function InstitutionAverageTable({
  exams,
  ownLabel,
}: {
  exams: readonly ExamAverage[];
  /** "Sınıflarınız" ya da seçili sınıfın adı. */
  ownLabel: string;
}) {
  const examIds = exams.map(e => e.examId);
  const query = useQuery({
    queryKey: educationKeys.reportInstitutionAverages(examIds),
    queryFn: () => loadInstitutionAverages(examIds),
    enabled: examIds.length > 0,
  });

  if (examIds.length === 0 || query.isPending) return null;
  if (query.isError) {
    return (
      <p role="alert" className="mt-4 text-[12px] text-rose-600">
        Kurum ortalaması alınamadı: {query.error.message}
      </p>
    );
  }
  const rows = institutionComparison(exams, query.data);
  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="kurum-ortalamasi-baslik"
      className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_16px_rgba(15,23,42,.025)]"
    >
      <div className="border-b border-slate-100 p-4">
        <h2
          id="kurum-ortalamasi-baslik"
          className="flex items-center gap-1.5 font-display text-[16px] font-extrabold text-slate-900"
        >
          <Building2 className="h-4 w-4 text-blue-600" aria-hidden />
          Kurum ortalamasıyla karşılaştırma
        </h2>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Kurum ve şube geneli denemeler · kurum ortalaması bütün öğrencilerin
          sonucundan, isimsiz · {INSTITUTION_MIN_RESULTS}'ten az sonuçta
          gösterilmez
        </p>
      </div>
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-extrabold uppercase tracking-[.08em] text-slate-400">
            <th className="px-4 py-3">Deneme</th>
            <th className="px-2 py-3">{ownLabel}</th>
            <th className="px-2 py-3">Kurum</th>
            <th className="hidden px-4 py-3 sm:table-cell">Fark</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ exam, institution, difference }) => {
            const own = value(
              exam,
              exam.isNet ? exam.averageNet : exam.averagePercent
            );
            const theirs = value(
              exam,
              exam.isNet ? institution.averageNet : institution.averagePercent
            );
            const diffText =
              difference === null ? null : signed(exam, difference);
            return (
              <tr
                key={exam.examId}
                className="border-b border-slate-100 align-top text-[12px] last:border-0"
              >
                <td className="px-4 py-3">
                  <span className="font-extrabold text-slate-800">
                    {exam.examName}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {formatTrWeekLabel(exam.examDate)}
                    {institution.scope === "branch" ? " · şube geneli" : ""}
                  </span>
                  {diffText ? (
                    <span className="block text-[11px] text-slate-600 sm:hidden">
                      {diffText}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-3 font-bold text-slate-800">
                  {own ?? "—"}
                </td>
                <td className="px-2 py-3 text-slate-700">
                  {theirs ?? (
                    <span className="text-[11px] text-slate-400">
                      yeterli sonuç yok
                    </span>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                  {diffText ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
