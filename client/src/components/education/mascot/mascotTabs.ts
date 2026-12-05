import type { EducationRole } from "@/components/educationAccess";
import { canEditFaq } from "@/communication/faqService";

/**
 * Maskot panelinin sekmeleri (U6, karar 2026-12-05).
 *
 *   öğrenci, veli              → Sık sorulanlar · Soru sor · Sorularım
 *   öğretmen                   → Sık sorulanlar · Gelen sorular
 *   kurumun bütününün yöneticisi → Gelen sorular · SSS'yi düzenle
 *   şube yöneticisi            → Sık sorulanlar (soru alamaz; alıcı şubesiz yöneticidir)
 */
export type MascotTab = "faq" | "ask" | "mine" | "incoming" | "faq-edit";

export const MASCOT_TAB_LABELS: Record<MascotTab, string> = {
  faq: "Sık sorulanlar",
  ask: "Soru sor",
  mine: "Sorularım",
  incoming: "Gelen sorular",
  "faq-edit": "SSS'yi düzenle",
};

export function mascotTabs(role: EducationRole, orgWide: boolean): MascotTab[] {
  if (canEditFaq(role, orgWide)) return ["incoming", "faq-edit"];
  if (role === "student" || role === "parent") return ["faq", "ask", "mine"];
  if (role === "teacher") return ["faq", "incoming"];
  return ["faq"];
}

/** Soru sorabilen roller (asıl kural `ask_question`'da). */
export function canAskQuestions(role: EducationRole): boolean {
  return role === "student" || role === "parent";
}

/** Soru alabilen roller: öğretmen ve kurumun bütününün yöneticisi. */
export function receivesQuestions(
  role: EducationRole,
  orgWide: boolean
): boolean {
  return role === "teacher" || canEditFaq(role, orgWide);
}
