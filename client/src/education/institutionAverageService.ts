import { supabase } from "@/lib/supabaseClient";
import { translateReportError, type ExamAverage } from "./reportService";

/**
 * Öğretmenin kurum ortalamasıyla karşılaştırması (4.8 R2, 2026-12-12).
 * `report_institution_exam_averages` yalnız kurum ya da şube geneli
 * denemelerin bütün sonuçlarının ortalamasını verir; 5'ten az sonuçta boş,
 * sınıfa özel deneme hiç dönmez. Öğrenci ve veli satır almaz (sunucuda).
 */

export type InstitutionAverage = {
  examId: string;
  scope: "organization" | "branch";
  resultCount: number;
  /** Net denemede ortalama net; 5'ten az sonuçta yok. */
  averageNet: number | null;
  /** Puanlı sınavda yüzde; 5'ten az sonuçta yok. */
  averagePercent: number | null;
};

export const INSTITUTION_MIN_RESULTS = 5;

const numberOrNull = (value: unknown) =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? null
    : Number(value);

export function readInstitutionAverages(value: unknown): InstitutionAverage[] {
  const rows = Array.isArray(value) ? value : [];
  return rows.flatMap(item => {
    const row = (item ?? {}) as Record<string, unknown>;
    if (typeof row.exam_id !== "string") return [];
    return [
      {
        examId: row.exam_id,
        scope: row.scope === "branch" ? "branch" : "organization",
        resultCount: Number(row.result_count ?? 0),
        averageNet: numberOrNull(row.average_net),
        averagePercent: numberOrNull(row.average_percent),
      },
    ];
  });
}

export async function loadInstitutionAverages(
  examIds: readonly string[]
): Promise<InstitutionAverage[]> {
  if (examIds.length === 0) return [];
  const { data, error } = await supabase.rpc(
    "report_institution_exam_averages",
    { p_exam_ids: [...examIds] }
  );
  if (error) throw new Error(translateReportError(error), { cause: error });
  return readInstitutionAverages(data);
}

export type InstitutionComparisonRow = {
  exam: ExamAverage;
  institution: InstitutionAverage;
  /** Kendi ortalaması − kurum ortalaması; kurumunki yoksa null. */
  difference: number | null;
};

/** Raporun denemeleriyle kurum ortalamalarını eşler (sırayı rapor belirler). */
export function institutionComparison(
  exams: readonly ExamAverage[],
  averages: readonly InstitutionAverage[]
): InstitutionComparisonRow[] {
  const byExam = new Map(averages.map(a => [a.examId, a]));
  return exams.flatMap(exam => {
    const institution = byExam.get(exam.examId);
    if (!institution) return [];
    const own = exam.isNet ? exam.averageNet : exam.averagePercent;
    const theirs = exam.isNet
      ? institution.averageNet
      : institution.averagePercent;
    return [
      {
        exam,
        institution,
        difference:
          own === undefined || theirs === null
            ? null
            : Math.round((own - theirs) * 100) / 100,
      },
    ];
  });
}
