import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Maskottan soru (U6, karar 2026-12-05): sohbet değil, tek cevap.
 *
 * Öğrenci ve veli sorar: kuruma (kurumun seçtiği yönetici) ya da sınıfını
 * okutan öğretmene. Günde 5 soru, 500 karakter; 30 gün sonra silinir. Bütün
 * yazma ve sınırlar veritabanı fonksiyonlarında (`ask_question`,
 * `answer_question`, `set_question_recipient`); buradaki denetimler yalnız
 * kullanıcı deneyimidir. Metin kişisel veridir: log'a yazılmaz.
 */

export const QUESTION_DAILY_LIMIT = 5;
export const QUESTION_BODY_MAX = 500;
export const ANSWER_BODY_MAX = 2000;

export type QuestionTarget = "institution" | "teacher";

export type QuestionOptions = {
  remaining: number;
  dailyLimit: number;
  canAskInstitution: boolean;
  teachers: { membershipId: string; name: string }[];
};

export type MyQuestion = {
  id: string;
  target: QuestionTarget;
  recipientName: string;
  body: string;
  answer: string | null;
  createdAt: string;
  answeredAt: string | null;
};

export type IncomingQuestion = {
  id: string;
  target: QuestionTarget;
  askerName: string;
  askerRole: "student" | "parent" | "other";
  body: string;
  answer: string | null;
  createdAt: string;
  answeredAt: string | null;
};

export type RecipientSettings = {
  recipientMembershipId: string | null;
  admins: { membershipId: string; name: string }[];
};

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

const asTarget = (value: unknown): QuestionTarget =>
  value === "teacher" ? "teacher" : "institution";

const asText = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

export function validateQuestion(
  target: QuestionTarget | null,
  teacherId: string | null,
  body: string
): string | null {
  if (!target) return "Soruyu kime soracağınızı seçin.";
  if (target === "teacher" && !teacherId) return "Öğretmeni seçin.";
  const text = body.trim();
  if (!text) return "Sorunuzu yazın.";
  if (text.length > QUESTION_BODY_MAX) {
    return `Soru en fazla ${QUESTION_BODY_MAX} karakter olabilir.`;
  }
  return null;
}

export function validateAnswer(body: string): string | null {
  const text = body.trim();
  if (!text) return "Cevabı yazın.";
  if (text.length > ANSWER_BODY_MAX) {
    return `Cevap en fazla ${ANSWER_BODY_MAX} karakter olabilir.`;
  }
  return null;
}

/** "Bugün 3 soru hakkınız kaldı (günde 5)." */
export function remainingText(
  options: Pick<QuestionOptions, "remaining" | "dailyLimit">
) {
  if (options.remaining <= 0) {
    return `Bugünkü soru hakkınız doldu (günde ${options.dailyLimit}). Yarın yeniden soru sorabilirsiniz.`;
  }
  return `Bugün ${options.remaining} soru hakkınız kaldı (günde ${options.dailyLimit}).`;
}

export async function loadQuestionOptions(): Promise<QuestionOptions> {
  const { data, error } = await supabase.rpc("question_options");
  if (error) fail(error, "Soru seçenekleri alınamadı.");
  const raw = (data ?? {}) as Record<string, unknown>;
  const teachers = Array.isArray(raw.teachers) ? raw.teachers : [];
  return {
    remaining: typeof raw.remaining === "number" ? raw.remaining : 0,
    dailyLimit:
      typeof raw.daily_limit === "number"
        ? raw.daily_limit
        : QUESTION_DAILY_LIMIT,
    canAskInstitution: raw.can_ask_institution === true,
    teachers: teachers
      .map(item => item as Record<string, unknown>)
      .filter(item => typeof item.membership_id === "string")
      .map(item => ({
        membershipId: String(item.membership_id),
        name: String(item.name ?? "Öğretmen"),
      })),
  };
}

export async function askQuestion(
  target: QuestionTarget,
  teacherMembershipId: string | null,
  body: string,
  /**
   * Sorunun istemcide üretilen kimliği (R1b-2b, `lib/submissionKey.ts`).
   * Aynı kimlikle tekrar yeni soru açmaz ve günlük hakkı yemez.
   */
  questionId?: string
): Promise<void> {
  const { error } = await supabase.rpc("ask_question", {
    question_target: target,
    teacher_membership_id: target === "teacher" ? teacherMembershipId : null,
    question_body: body.trim(),
    question_id: questionId ?? null,
  });
  if (error) fail(error, "Soru gönderilemedi.");
}

export async function loadMyQuestions(): Promise<MyQuestion[]> {
  const { data, error } = await supabase.rpc("my_questions");
  if (error) fail(error, "Sorularınız alınamadı.");
  return ((data ?? []) as Record<string, unknown>[])
    .filter(row => typeof row.id === "string")
    .map(row => ({
      id: String(row.id),
      target: asTarget(row.target),
      recipientName: String(row.recipient_name ?? "Kurum"),
      body: String(row.body ?? ""),
      answer: asText(row.answer),
      createdAt: String(row.created_at ?? ""),
      answeredAt: asText(row.answered_at),
    }));
}

export async function loadIncomingQuestions(): Promise<IncomingQuestion[]> {
  const { data, error } = await supabase.rpc("incoming_questions");
  if (error) fail(error, "Gelen sorular alınamadı.");
  return ((data ?? []) as Record<string, unknown>[])
    .filter(row => typeof row.id === "string")
    .map(row => ({
      id: String(row.id),
      target: asTarget(row.target),
      askerName: String(row.asker_name ?? "Kurum üyesi"),
      askerRole:
        row.asker_role === "student" || row.asker_role === "parent"
          ? row.asker_role
          : "other",
      body: String(row.body ?? ""),
      answer: asText(row.answer),
      createdAt: String(row.created_at ?? ""),
      answeredAt: asText(row.answered_at),
    }));
}

export async function answerQuestion(
  questionId: string,
  answer: string,
  addToFaq: boolean
): Promise<void> {
  const { error } = await supabase.rpc("answer_question", {
    target_question_id: questionId,
    answer_body: answer.trim(),
    add_to_faq: addToFaq,
  });
  if (error) fail(error, "Cevap kaydedilemedi.");
}

export async function loadRecipientSettings(): Promise<RecipientSettings> {
  const { data, error } = await supabase.rpc("question_recipient_settings");
  if (error) fail(error, "Soru alıcısı ayarı alınamadı.");
  const raw = (data ?? {}) as Record<string, unknown>;
  const admins = Array.isArray(raw.admins) ? raw.admins : [];
  return {
    recipientMembershipId: asText(raw.recipient_membership_id),
    admins: admins
      .map(item => item as Record<string, unknown>)
      .filter(item => typeof item.membership_id === "string")
      .map(item => ({
        membershipId: String(item.membership_id),
        name: String(item.name ?? "Yönetici"),
      })),
  };
}

export async function setQuestionRecipient(
  membershipId: string
): Promise<void> {
  const { error } = await supabase.rpc("set_question_recipient", {
    target_membership_id: membershipId,
  });
  if (error) fail(error, "Soru alıcısı değiştirilemedi.");
}
