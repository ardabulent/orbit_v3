import type { EducationRole } from "@/components/educationAccess";
import { canEditFaq } from "@/communication/faqService";

/**
 * Maskot panelinin sekmeleri (U6, karar 2026-12-05). 1. PR yalnız SSS'yi
 * getirir; "Soru sor", "Sorularım" ve "Gelen sorular" 2. PR'da eklenir.
 *
 *   öğrenci, veli, öğretmen, şube yöneticisi → Sık sorulanlar (okur)
 *   kurumun bütününün yöneticisi             → SSS'yi düzenle
 */
export type MascotTab = "faq" | "faq-edit";

export const MASCOT_TAB_LABELS: Record<MascotTab, string> = {
  faq: "Sık sorulanlar",
  "faq-edit": "SSS'yi düzenle",
};

export function mascotTabs(role: EducationRole, orgWide: boolean): MascotTab[] {
  return canEditFaq(role, orgWide) ? ["faq-edit"] : ["faq"];
}
