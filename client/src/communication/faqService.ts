import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";
import { matchesSearch } from "@/education/turkishSearch";
import type { EducationRole } from "@/components/educationAccess";

/**
 * Sık sorulan sorular (U6, karar 2026-12-05).
 *
 * Kurumun bütününün yöneticisi yazar; öğrenci, veli ve öğretmen yalnız
 * yayındaki ve rolü işaretli kayıtları okur. Yetki RLS'te
 * (`faq_entries_select`, `…_insert_admin`, `…_update_admin`); buradaki
 * `canEditFaq` yalnız kullanıcı deneyimidir, güvenlik sınırı değildir.
 */

export const FAQ_CATEGORIES = [
  "registration",
  "payment",
  "lessons",
  "exams",
  "other",
] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export const FAQ_CATEGORY_LABELS: Record<FaqCategory, string> = {
  registration: "Kayıt",
  payment: "Ücret ve ödeme",
  lessons: "Dersler ve telafi",
  exams: "Sınavlar",
  other: "Diğer",
};

export const FAQ_QUESTION_MAX = 200;
export const FAQ_ANSWER_MAX = 2000;

export type FaqAudience = {
  students: boolean;
  guardians: boolean;
  teachers: boolean;
};

export type FaqEntry = {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  audience: FaqAudience;
  isPublished: boolean;
  sortOrder: number;
};

export type FaqEntryInput = Omit<FaqEntry, "id">;

const isCategory = (value: unknown): value is FaqCategory =>
  typeof value === "string" &&
  (FAQ_CATEGORIES as readonly string[]).includes(value);

/**
 * Yalnız kurumun bütününün yöneticisi (şubesiz) düzenler. Kullanıcı
 * deneyimidir; asıl karar `faq_entries_insert_admin` / `…_update_admin`.
 */
export function canEditFaq(role: EducationRole, orgWide: boolean) {
  return role === "admin" && orgWide;
}

function translateFaqError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : undefined;
  if (code === "42501")
    return "Sık sorulan soruları yalnız kurum yöneticisi düzenleyebilir.";
  if (code === "23514") {
    return "Yayına almak için cevabı yazın ve en az bir okur (öğrenci, veli, öğretmen) seçin.";
  }
  return (
    userFacingErrorText(error) ||
    "Sık sorulan sorular işlenirken bir hata oluştu."
  );
}

/** Formun sunucuya gitmeden önceki denetimi; aynı kurallar veritabanında da var. */
export function validateFaqInput(input: FaqEntryInput): string | null {
  const question = input.question.trim();
  if (!question) return "Soruyu yazın.";
  if (question.length > FAQ_QUESTION_MAX) {
    return `Soru en fazla ${FAQ_QUESTION_MAX} karakter olabilir.`;
  }
  if (input.answer.length > FAQ_ANSWER_MAX) {
    return `Cevap en fazla ${FAQ_ANSWER_MAX} karakter olabilir.`;
  }
  if (input.isPublished) {
    if (!input.answer.trim()) return "Yayına almak için cevabı yazın.";
    const { students, guardians, teachers } = input.audience;
    if (!students && !guardians && !teachers) {
      return "Yayına almak için en az bir okur seçin.";
    }
  }
  return null;
}

function toEntry(row: Record<string, unknown>): FaqEntry | null {
  if (typeof row.id !== "string" || !isCategory(row.category)) return null;
  return {
    id: row.id,
    category: row.category,
    question: String(row.question ?? ""),
    answer: String(row.answer ?? ""),
    audience: {
      students: row.for_students === true,
      guardians: row.for_guardians === true,
      teachers: row.for_teachers === true,
    },
    isPublished: row.is_published === true,
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
  };
}

/**
 * Çağıranın görebildiği arşivlenmemiş kayıtlar. Yönetici taslakları da
 * alır; diğer rollere RLS yalnız yayındaki ve rolü işaretli olanları verir.
 */
export async function loadFaqEntries(): Promise<FaqEntry[]> {
  const { data, error } = await supabase
    .from("faq_entries")
    .select(
      "id, category, question, answer, for_students, for_guardians, for_teachers, is_published, sort_order"
    )
    .is("archived_at", null)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(translateFaqError(error), { cause: error });
  const entries: FaqEntry[] = [];
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const entry = toEntry(row);
    if (entry) entries.push(entry);
  }
  return entries;
}

function toRow(input: FaqEntryInput) {
  return {
    category: input.category,
    question: input.question.trim(),
    answer: input.answer.trim(),
    for_students: input.audience.students,
    for_guardians: input.audience.guardians,
    for_teachers: input.audience.teachers,
    is_published: input.isPublished,
    sort_order: input.sortOrder,
  };
}

export async function createFaqEntries(
  organizationId: string,
  inputs: FaqEntryInput[]
): Promise<void> {
  if (inputs.length === 0) return;
  const { error } = await supabase.from("faq_entries").insert(
    inputs.map(input => ({
      organization_id: organizationId,
      ...toRow(input),
    }))
  );
  if (error) throw new Error(translateFaqError(error), { cause: error });
}

/** Satır güncellenmediyse (yetki yok) sessiz geçmez: hata verir. */
async function updateEntry(id: string, patch: Record<string, unknown>) {
  const { data, error } = await supabase
    .from("faq_entries")
    .update(patch)
    .eq("id", id)
    .select("id");
  if (error) throw new Error(translateFaqError(error), { cause: error });
  if (!data || data.length === 0) {
    throw new Error(
      "Sık sorulan soruları yalnız kurum yöneticisi düzenleyebilir."
    );
  }
}

export function updateFaqEntry(id: string, input: FaqEntryInput) {
  return updateEntry(id, toRow(input));
}

export function archiveFaqEntry(id: string) {
  return updateEntry(id, { archived_at: new Date().toISOString() });
}

/** Okurun göreceği liste: yayında, rolü işaretli, aramaya uyan; kategoriye göre. */
export function visibleFaqEntries(
  entries: FaqEntry[],
  role: EducationRole,
  query: string
): FaqEntry[] {
  return entries.filter(entry => {
    if (!entry.isPublished) return false;
    if (role === "student" && !entry.audience.students) return false;
    if (role === "parent" && !entry.audience.guardians) return false;
    if (role === "teacher" && !entry.audience.teachers) return false;
    return matchesSearch(`${entry.question} ${entry.answer}`, query);
  });
}

/** Kategori sırasıyla gruplar; boş kategori dönmez. */
export function groupFaqByCategory(
  entries: FaqEntry[]
): { category: FaqCategory; entries: FaqEntry[] }[] {
  return FAQ_CATEGORIES.map(category => ({
    category,
    entries: entries.filter(entry => entry.category === category),
  })).filter(group => group.entries.length > 0);
}
