import type { ExamListItem, SectionDraft } from "@/education/examNetService";

/**
 * Formdaki puanlama seçimi: tek puan ya da netin kuralı (YKS 4, LGS 3,
 * kurum içi 0 = yanlış götürmez — 2026-12-02).
 */
export type ScoringChoice = "score" | "4" | "3" | "0";

export const SCORING_OPTIONS: { value: ScoringChoice; label: string }[] = [
  { value: "score", label: "Tek puan" },
  { value: "4", label: "Ders ders net — YKS (4 yanlış 1 doğruyu götürür)" },
  { value: "3", label: "Ders ders net — LGS (3 yanlış 1 doğruyu götürür)" },
  { value: "0", label: "Ders ders net — kurum içi (yanlış doğruyu götürmez)" },
];

export function penaltyOf(choice: ScoringChoice): number | null {
  return choice === "score" ? null : Number(choice);
}

export function choiceOf(penalty: number | null | undefined): ScoringChoice {
  if (penalty === null || penalty === undefined) return "score";
  if (penalty === 0) return "0";
  return penalty === 3 ? "3" : "4";
}

/** Bölüm listesi kaydedilebilir mi; değilse kullanıcıya söylenecek cümle. */
export function validateSections(drafts: SectionDraft[]): string | null {
  if (drafts.length === 0) return "Ders ders net için en az bir ders ekleyin.";
  const seen = new Set<string>();
  for (const draft of drafts) {
    const name = draft.name.trim();
    if (!name) return "Her dersin bir adı olmalı.";
    if (name.length > 80) return "Ders adı en fazla 80 karakter olabilir.";
    const key = name.toLocaleLowerCase("tr");
    if (seen.has(key)) return `"${name}" iki kez yazılmış.`;
    seen.add(key);
    if (
      !Number.isInteger(draft.questionCount) ||
      draft.questionCount < 1 ||
      draft.questionCount > 200
    ) {
      return `"${name}" için soru sayısı 1 ile 200 arasında olmalı.`;
    }
  }
  return null;
}

export function totalQuestions(drafts: SectionDraft[]): number {
  return drafts.reduce((sum, d) => sum + (d.questionCount || 0), 0);
}

/**
 * Sınavlar sayfasının iki sekmesi (ana plan 4.12, karar 2026-11-30):
 * ders ders netli sınav deneme (YKS / LGS), tek puanlı sınav okul sınavıdır
 * (yazılı, quiz). Ayrım puanlama türünden çıkar; ayrı bir alan tutulmaz.
 */
export type ExamKind = "trial" | "school";

export const EXAM_KIND_LABELS: Record<ExamKind, string> = {
  trial: "Deneme sınavları",
  school: "Okul sınavları",
};

export function examKindOf(exam: { netPenalty?: number | null }): ExamKind {
  // Deneme: yanlışın götürdüğü net (YKS, LGS). Yanlış götürmeyen kurum içi
  // sınav ve tek puanlı sınav "Okul sınavları"nda durur (2026-12-02).
  return (exam.netPenalty ?? 0) > 0 ? "trial" : "school";
}

/** Açılışta seçili sekme: deneme varsa deneme, yoksa okul sınavları. */
export function defaultExamKind(rows: { netPenalty?: number | null }[]) {
  return rows.some(r => examKindOf(r) === "school") &&
    !rows.some(r => examKindOf(r) === "trial")
    ? "school"
    : "trial";
}

/**
 * Yeni denemenin varsayılan puanlaması: kurumun son denemesinin kuralı
 * (LGS kurumunda LGS, YKS kurumunda YKS); hiç deneme yoksa YKS.
 */
export function defaultTrialScoring(
  rows: { netPenalty?: number | null; examDate: string }[]
): ScoringChoice {
  const latest = rows
    .filter(r => (r.netPenalty ?? 0) > 0)
    .sort((a, b) => b.examDate.localeCompare(a.examDate))[0];
  return latest?.netPenalty === 3 ? "3" : "4";
}

/** Yaklaşan (en yakın önce) ve geçmiş (en yeni önce) sınavlar. */
export function splitExams(rows: ExamListItem[], today: string) {
  return {
    upcoming: rows
      .filter(r => r.examDate >= today)
      .sort((a, b) => a.examDate.localeCompare(b.examDate)),
    past: rows.filter(r => r.examDate < today),
  };
}

export type ExamResultStatus =
  | { kind: "planned" }
  | { kind: "missing"; entered: number; expected: number | null }
  | { kind: "complete"; entered: number; expected: number };

/**
 * Listede her sınavın sonuç durumu (2026-09-30). Liste önceden yalnız sınavın
 * adını ve tarihini gösteriyordu; sonuç girişinin sınavın içinde olduğu
 * anlaşılmıyordu. Beklenen sayı sınıf sınavında sınıfın öğrenci sayısıdır;
 * kurum geneli sınavda bilinmez (`null`) ve uydurulmaz (K-03).
 */
export function examResultStatus(
  exam: ExamListItem,
  today: string,
  expected: number | null
): ExamResultStatus {
  if (exam.examDate > today) return { kind: "planned" };
  const entered = exam.resultCount ?? 0;
  if (expected !== null && expected > 0 && entered >= expected)
    return { kind: "complete", entered, expected };
  return { kind: "missing", entered, expected };
}

/** Net tablosunun bir hücresi: doğru ve yanlış, ekrandaki metin hâliyle. */
export type ResultCell = { correct: string; wrong: string };

const isBlank = (cell: ResultCell | undefined) =>
  !cell || (cell.correct.trim() === "" && cell.wrong.trim() === "");

/**
 * Kaydedilmiş bir sonucu olup şimdi boşaltılmış hücreler (2026-10-03,
 * v1.5-23). Ders sonucu veritabanından silinmez; eskiden boş hücre kayıtta
 * atlanıyor, ekran "kaydedildi" diyor, eski sonuç ve net yerinde kalıyordu.
 * Böyle bir hücre varken kayıt yapılmaz ve hücre işaretlenir.
 */
export function clearedSavedCells(
  initial: Record<string, ResultCell>,
  cells: Record<string, ResultCell>
): string[] {
  return Object.keys(initial).filter(
    k => !isBlank(initial[k]) && isBlank(cells[k])
  );
}

/**
 * Puanlı sınavda kayıtlı puanı silinmiş öğrenciler (2026-10-05). Puan da
 * boş gönderilmez; eskiden ekran "kaydedildi" diyor, eski puan kalıyordu
 * (v1.5-23'ün puanlı sınavdaki kardeşi). Sonucu kaldırmanın yolu artık
 * "Sınava girmedi".
 */
export function clearedSavedScores(
  initial: Record<string, string>,
  scores: Record<string, string>
): string[] {
  return Object.keys(initial).filter(
    id => initial[id].trim() !== "" && (scores[id] ?? "").trim() === ""
  );
}

/**
 * İki kayıt kümesi aynı değerleri mi taşıyor (2026-10-12)? Canlı güncellemeyle
 * gelen veri, kaydedilmiş değerlerle aynıysa düzenleyene uyarı gösterilmez —
 * kendi kaydının yankısıdır. Boş dize, alanları boş hücre ve hiç olmayan
 * anahtar aynı sayılır (ekranda üçü de "girilmedi").
 */
export function sameValues<T>(
  a: Record<string, T>,
  b: Record<string, T>
): boolean {
  const flat = (value: T | undefined): string => {
    if (value === undefined || value === null) return "";
    if (typeof value === "object") {
      const fields = Object.values(value as Record<string, unknown>);
      return fields.every(field => field === "" || field === undefined)
        ? ""
        : JSON.stringify(value);
    }
    return String(value);
  };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (flat(a[k]) !== flat(b[k])) return false;
  }
  return true;
}
