import { supabase } from "@/lib/supabaseClient";

/**
 * "Son aktarımı geri al" (2026-12-21, T4 tatbikatının C bulgusu).
 *
 * Kurallar veritabanında (`undo_last_student_import`): yalnız yönetici, yalnız
 * kurumun en son aktarımı, 7 gün içinde, bir kez; aktarımdan sonra öğrencilere
 * bir şey girildiyse hiçbir şey silinmez. Bu modül yalnız çağırır ve sonucu
 * ekranın diline çevirir; buradaki hiçbir kontrol güvenlik sınırı değildir.
 */

/** "Son aktarım" kartının sorgu anahtarı; aktarım kaydedilince de geçersizlenir. */
export const lastImportKey = (organizationId: string) =>
  ["student-import", "last", organizationId] as const;

export type LastImport = {
  id: number;
  createdAt: string;
  createdByName: string | null;
  students: number;
  guardiansCreated: number;
  classesCreated: number;
  undoneAt: string | null;
  canUndo: boolean;
};

export type UndoBlocker = { table: string; students: number };

export type UndoResult =
  | { undone: true; students: number; guardians: number; classes: number }
  | { undone: false; blockers: UndoBlocker[] };

/** Veritabanı tablosu → "N öğrencinin ___ var" cümlesindeki ad. */
const BLOCKER_LABELS: Record<string, string> = {
  attendance_records: "yoklama kaydı",
  attendance_weekly_counts: "yoklama kaydı",
  attendance_monthly_summaries: "yoklama özeti",
  exam_results: "sınav sonucu",
  exam_section_results: "sınav sonucu",
  exam_answer_sheets: "optik formu",
  exam_absences: "sınav devamsızlığı",
  student_exam_goals: "sınav hedefi",
  student_targets: "hedefi",
  homework_submissions: "ödev kaydı",
  payment_plans: "ödeme planı",
  class_enrollments: "başka bir sınıfa kaydı",
  student_guardians: "başka bir veli bağı",
  student_followup_notes: "takip notu",
  mistake_entries: "yanlış soru defteri kaydı",
  form_responses: "form başvurusu",
  ai_student_insights: "gelişim analizi",
  ai_similar_questions: "benzer soru kaydı",
};

export function describeBlocker(blocker: UndoBlocker): string {
  if (blocker.table === "accounts") {
    return `${blocker.students} öğrencinin hesabı açılmış`;
  }
  const label = BLOCKER_LABELS[blocker.table];
  return label
    ? `${blocker.students} öğrencinin ${label} var`
    : `${blocker.students} öğrencinin başka kayıtları var`;
}

export function parseLastImport(raw: unknown): LastImport | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return {
    id: Number(r.id),
    createdAt: String(r.created_at),
    createdByName:
      typeof r.created_by_name === "string" ? r.created_by_name : null,
    students: Number(r.students ?? 0),
    guardiansCreated: Number(r.guardians_created ?? 0),
    classesCreated: Number(r.classes_created ?? 0),
    undoneAt: typeof r.undone_at === "string" ? r.undone_at : null,
    canUndo: r.can_undo === true,
  };
}

export function parseUndoResult(raw: unknown): UndoResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.undone === true) {
    return {
      undone: true,
      students: Number(r.students ?? 0),
      guardians: Number(r.guardians ?? 0),
      classes: Number(r.classes ?? 0),
    };
  }
  const blockers = Array.isArray(r.blockers) ? r.blockers : [];
  return {
    undone: false,
    blockers: blockers.map(b => {
      const x = b as Record<string, unknown>;
      return { table: String(x.table), students: Number(x.students ?? 0) };
    }),
  };
}

export async function getLastStudentImport(
  organizationId: string
): Promise<LastImport | null> {
  const { data, error } = await supabase.rpc("get_last_student_import", {
    p_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Son aktarım bilgisi okunamadı.", { cause: error });
  }
  return parseLastImport(data);
}

export async function undoLastStudentImport(
  organizationId: string
): Promise<UndoResult> {
  const { data, error } = await supabase.rpc("undo_last_student_import", {
    p_organization_id: organizationId,
  });
  if (error) {
    // Veritabanının iletileri Türkçe ve kişisel veri taşımıyor
    // ("Son aktarım zaten geri alındı", "… 7 günden fazla geçti …").
    throw new Error(
      error.code === "42501"
        ? "Aktarımı yalnız kurum yöneticisi geri alabilir."
        : error.message || "Geri alma tamamlanamadı; hiçbir şey silinmedi.",
      { cause: error }
    );
  }
  return parseUndoResult(data);
}
