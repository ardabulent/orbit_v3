import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Kişinin verisini kalıcı silme (7.3, 2026-12-12; KVKK silme talebi).
 *
 * Kurallar sunucuda: `erasure_preview` ve `erase-person` (→
 * `internal_erasure_check`, `internal_erase_person`) yalnız kurum
 * yöneticisine, yalnız kurumdan çıkarılmış kişiye ve kişinin adı doğru
 * yazıldığında çalışır. Ekrandaki ad karşılaştırması yalnız deneyimdir.
 */

export type ErasureKind = "student" | "guardian" | "member";

export type ErasurePreview = {
  name: string;
  guardiansErased: string[];
  guardiansUnlinked: number;
  paymentPlans: number;
  photos: number;
};

export type ErasureResult = {
  accountsEmptied: number;
  guardiansErased: number;
  guardiansUnlinked: number;
  photos: number;
};

const ERROR_TEXT: Record<string, string> = {
  files_not_deleted:
    "Fotoğraflar silinemedi; hiçbir veri silinmedi. Birkaç dakika sonra yeniden deneyin.",
  password_change_required:
    "Bu işlemi yapmadan önce şifrenizi değiştirmeniz gerekiyor.",
  rate_limited: "Kısa sürede çok fazla silme yapıldı. Bir saat sonra deneyin.",
  request_in_progress: "Bu silme zaten sürüyor.",
  unauthorized: "Oturumunuz düşmüş görünüyor. Tekrar giriş yapın.",
  forbidden: "Bu işlem için kurum yöneticisi olmalısınız.",
};

/** Ekran tarafında ad karşılaştırması (sunucu `search_fold` ile yeniden bakar). */
export function sameName(typed: string, recorded: string): boolean {
  const fold = (value: string) =>
    value.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
  return fold(typed) !== "" && fold(typed) === fold(recorded);
}

export async function previewErasure(
  kind: ErasureKind,
  id: string
): Promise<ErasurePreview> {
  const { data, error } = await supabase.rpc("erasure_preview", {
    target_kind: kind,
    target_id: id,
  });
  if (error) {
    throw new Error(
      typeof error.message === "string" && error.code === "22023"
        ? error.message
        : (userFacingErrorText(error) ?? "Silme bilgisi alınamadı."),
      { cause: error }
    );
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    name: String(row.name ?? ""),
    guardiansErased: Array.isArray(row.guardians_erased)
      ? row.guardians_erased.map(String)
      : [],
    guardiansUnlinked: Number(row.guardians_unlinked ?? 0),
    paymentPlans: Number(row.payment_plans ?? 0),
    photos: Number(row.photos ?? 0),
  };
}

export async function erasePerson(
  kind: ErasureKind,
  id: string,
  confirmName: string,
  idempotencyKey: string
): Promise<ErasureResult> {
  const { data, error } = await supabase.functions.invoke("erase-person", {
    body: { kind, id, confirmName },
    headers: { "Idempotency-Key": idempotencyKey },
  });
  if (error) {
    let payload: { error?: string; message?: string | null } | undefined;
    try {
      payload = (await (
        error as { context?: { json?: () => Promise<unknown> } }
      ).context?.json?.()) as typeof payload;
    } catch {
      payload = undefined;
    }
    const text =
      (payload?.error === "erase_refused" && payload.message) ||
      (payload?.error ? ERROR_TEXT[payload.error] : undefined) ||
      "Veri silinemedi. Lütfen yeniden deneyin.";
    throw new Error(text, { cause: error });
  }
  const row = ((data as { data?: unknown } | null)?.data ?? {}) as Record<
    string,
    unknown
  >;
  return {
    accountsEmptied: Number(row.accounts_emptied ?? 0),
    guardiansErased: Number(row.guardians_erased ?? 0),
    guardiansUnlinked: Number(row.guardians_unlinked ?? 0),
    photos: Number(row.photos ?? 0),
  };
}
