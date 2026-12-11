import type { EducationRole } from "@/components/educationAccess";
import type { MyDuty } from "./staffDutyService";

/**
 * Y1 (2026-12-11): görevin arayüzdeki karşılığı. Yalnız kullanıcı deneyimi —
 * yetki kararı SQL'de (`current_user_valid_duties` ve ödeme kuralları);
 * burada yanlış bir "evet" olsa bile sunucu reddeder.
 */
export type PaymentAccess = "none" | "view" | "manage" | "admin";

export function paymentAccessFor(
  role: EducationRole,
  duties: readonly Pick<MyDuty, "duty">[]
): PaymentAccess {
  if (role === "admin") return "admin";
  if (role === "parent") return "view";
  if (role !== "teacher") return "none";
  if (duties.some(d => d.duty === "payments_manage")) return "manage";
  if (duties.some(d => d.duty === "payments_view")) return "view";
  return "none";
}
