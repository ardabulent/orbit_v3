import { supabase } from "@/lib/supabaseClient";
import { readFunctionErrorCode } from "@/organization/memberService";

/**
 * Veli hesabı oluştur (G1b-1, 2026-12-06). Öğrencinin kendisi ya da kurum
 * yöneticisi çağırır; yetki ve kural sunucudadır
 * (`create-guardian-account`, `internal_prepare_guardian_account`).
 * İstemcideki hiçbir kontrol güvenlik sınırı değildir.
 */
export type GuardianAccountResult = { created: boolean; linked: boolean };

export async function createGuardianAccount(
  input: { studentId?: string | null; fullName: string; phone: string },
  idempotencyKey: string
): Promise<GuardianAccountResult> {
  const { data, error } = await supabase.functions.invoke(
    "create-guardian-account",
    {
      body: {
        ...(input.studentId ? { studentId: input.studentId } : {}),
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
      },
      headers: { "Idempotency-Key": idempotencyKey },
    }
  );
  if (error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response && context.status === 409) {
      const body = (await context
        .clone()
        .json()
        .catch((parseError: unknown) => {
          console.warn("[guardian-account] hata gövdesi okunamadı", parseError);
          return null;
        })) as { message?: unknown } | null;
      if (typeof body?.message === "string") throw new Error(body.message);
    }
    const code = await readFunctionErrorCode(error);
    throw new Error(
      code === "unauthorized"
        ? "Oturumunuz düşmüş görünüyor. Tekrar giriş yapın."
        : code === "forbidden"
          ? "Veli hesabını yalnız öğrencinin kendisi ya da kurum yöneticisi açabilir."
          : code === "rate_limited"
            ? "Kısa sürede çok fazla deneme yapıldı; biraz sonra tekrar deneyin."
            : "Veli hesabı açılamadı. Biraz sonra tekrar deneyin.",
      { cause: error }
    );
  }
  const result = (data as { data?: { created?: boolean; linked?: boolean } })
    ?.data;
  return { created: result?.created === true, linked: result?.linked === true };
}

/** Öğrencinin veli hesabı durumu (öğrencinin kendisi ya da yönetici). */
export async function loadStudentGuardianAccount(studentId?: string | null) {
  const { data, error } = await supabase.rpc(
    "student_guardian_account",
    studentId ? { target_student_id: studentId } : {}
  );
  if (error) throw new Error("Veli bilgisi okunamadı.", { cause: error });
  return (data ?? []) as {
    student_id: string;
    guardian_name: string;
    has_account: boolean;
    first_login_done: boolean;
  }[];
}
