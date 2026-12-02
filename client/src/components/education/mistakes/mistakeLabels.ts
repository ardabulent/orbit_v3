import type {
  MistakeEntry,
  MistakeSuggestion,
} from "@/education/mistakeNotebookService";

/**
 * Yanlış defterindeki kaynak satırları (4.21). Optikten gelen kayıtta hangi
 * deneme, hangi ders, kaçıncı soru ve ne işaretlendiği okunur yazılır.
 * Öğrenci, veli ve öğretmen aynı satırı okur: üçüncü kişiyle yazılır.
 */

const markText = (mark: string | null) =>
  mark === " " || mark === null
    ? "boş bırakılmış"
    : mark === "?"
      ? "çift işaretlenmiş"
      : `${mark} işaretlenmiş`;

export function suggestionLabel(s: MistakeSuggestion): string {
  return `${s.examName} · ${s.sectionName} ${s.questionNumber}. soru — ${markText(s.givenAnswer)}, doğrusu ${s.correctAnswer}`;
}

export function entrySourceLabel(entry: MistakeEntry): string | null {
  if (!entry.questionNumber) return null;
  const where = [entry.examName, entry.sectionName].filter(Boolean).join(" · ");
  const right =
    entry.correctAnswer && entry.correctAnswer !== "?"
      ? `, doğrusu ${entry.correctAnswer}`
      : "";
  return `${where ? `${where} ` : ""}${entry.questionNumber}. soru — ${markText(entry.givenAnswer)}${right}`;
}
