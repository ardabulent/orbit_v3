import { supabase } from "@/lib/supabaseClient";
import {
  EXAM_ROW_TOTAL_CAP,
  PagedReadError,
  readAllPages,
} from "@/lib/pagedRead";
import type { AnswerSheetPayload } from "./opticalImport";
import { translateExamError } from "./examService";

/**
 * Optik okumadan soru soru cevap kâğıdı (ana plan 4.20 C, 2026-12-02;
 * göç 20261206000000).
 *
 * Kâğıdı öğretmen, yönetici, öğrenci ve velisi görür (sınav sonucuyla aynı
 * kural, RLS). Anahtar yalnız görülebilen bir kâğıt varsa okunur; öğrenciye
 * sonuçtan önce açılmaz. Buradaki hiçbir kontrol güvenlik sınırı değildir.
 */

export type QuestionStatus =
  "correct" | "wrong" | "blank" | "invalid" | "cancelled";

export type SheetQuestion = {
  number: number;
  given: string;
  /** Anahtar okunamadıysa null. */
  right: string | null;
  status: QuestionStatus | null;
};

export type SheetSection = {
  sectionId: string;
  name: string;
  booklet: string;
  questions: SheetQuestion[];
};

/**
 * Kâğıdı anahtarla soru soru karşılaştırır. Kurallar değerlendirmeyle aynı:
 * iptal herkese doğru, çift işaret yanlış (`opticalDat.scoreSection`).
 */
export function compareSheet(
  answers: string,
  key: string | null
): SheetQuestion[] {
  return Array.from(answers).map((given, index) => {
    const right = key ? (key[index] ?? null) : null;
    let status: QuestionStatus | null = null;
    if (right !== null) {
      if (right === "?") status = "cancelled";
      else if (given === " ") status = "blank";
      else if (given === "?") status = "invalid";
      else status = given === right ? "correct" : "wrong";
    }
    return { number: index + 1, given, right, status };
  });
}

export async function recordAnswerSheets(
  examId: string,
  payload: AnswerSheetPayload
): Promise<number> {
  const { data, error } = await supabase.rpc("record_exam_answer_sheets", {
    target_exam_id: examId,
    answer_keys: payload.keys.map(k => ({
      section_id: k.sectionId,
      booklet: k.booklet,
      answers: k.answers,
    })),
    sheets: payload.sheets.map(s => ({
      section_id: s.sectionId,
      student_id: s.studentId,
      booklet: s.booklet,
      answers: s.answers,
    })),
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return typeof data === "number" ? data : Number(data) || 0;
}

/** Sınavda cevap kâğıdı görülebilen öğrenciler (düğmeyi göstermek için). */
export async function loadSheetStudentIds(
  examId: string
): Promise<Set<string>> {
  // Sayfalı (F1, U10): kurum sınavında bölüm başına bir kâğıt, 5.460 satır.
  let data: unknown[];
  try {
    const okunan = await readAllPages<unknown>(
      (from, to) =>
        supabase
          .from("exam_answer_sheets")
          .select("student_id")
          .eq("exam_id", examId)
          .order("id", { ascending: true })
          .range(from, to),
      EXAM_ROW_TOTAL_CAP
    );
    if (okunan.truncated)
      throw new Error("Cevap kâğıdı sayısı liste tavanını aştı.");
    data = okunan.rows;
  } catch (err) {
    const neden = err instanceof PagedReadError ? err.cause : err;
    throw new Error(translateExamError(neden), { cause: err });
  }
  return new Set(
    ((data ?? []) as { student_id: string }[]).map(r => r.student_id)
  );
}

/** Öğrencinin cevap kâğıdı olan sınavları (öğrenci/veli görünümü). */
export async function loadExamsWithSheet(
  studentId: string
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("exam_answer_sheets")
    .select("exam_id")
    .eq("student_id", studentId);
  if (error) throw new Error(translateExamError(error), { cause: error });
  return new Set(((data ?? []) as { exam_id: string }[]).map(r => r.exam_id));
}

/** Bir öğrencinin bir sınavdaki kâğıdı, anahtarla karşılaştırılmış. */
export async function loadAnswerSheet(
  examId: string,
  studentId: string
): Promise<SheetSection[]> {
  const [sheets, keys, sections] = await Promise.all([
    supabase
      .from("exam_answer_sheets")
      .select("section_id, booklet, answers")
      .eq("exam_id", examId)
      .eq("student_id", studentId),
    supabase
      .from("exam_answer_keys")
      .select("section_id, booklet, answers")
      .eq("exam_id", examId),
    supabase
      .from("exam_sections")
      .select("id, name, position")
      .eq("exam_id", examId)
      .is("archived_at", null),
  ]);
  if (sheets.error) throw new Error(translateExamError(sheets.error));
  if (keys.error) throw new Error(translateExamError(keys.error));
  if (sections.error) throw new Error(translateExamError(sections.error));
  const sectionRows = (sections.data ?? []) as {
    id: string;
    name: string;
    position: number;
  }[];
  type Row = { section_id: string; booklet: string; answers: string };
  const keyRows = (keys.data ?? []) as Row[];
  const rows = ((sheets.data ?? []) as Row[])
    // Arşivlenen bölümün kâğıdı gösterilmez; sıra sınavdaki gibi.
    .filter(row => sectionRows.some(s => s.id === row.section_id))
    .sort(
      (a, b) =>
        (sectionRows.find(s => s.id === a.section_id)?.position ?? 0) -
        (sectionRows.find(s => s.id === b.section_id)?.position ?? 0)
    );
  return rows.map(row => {
    const sectionKeys = keyRows.filter(k => k.section_id === row.section_id);
    // Öğrencinin kitapçığı; yoksa tek anahtar varsa o (değerlendirmeyle aynı).
    const key =
      sectionKeys.find(k => k.booklet === row.booklet) ??
      (sectionKeys.length === 1 ? sectionKeys[0] : undefined);
    return {
      sectionId: row.section_id,
      name: sectionRows.find(s => s.id === row.section_id)?.name ?? "",
      booklet: row.booklet,
      questions: compareSheet(row.answers, key?.answers ?? null),
    };
  });
}
