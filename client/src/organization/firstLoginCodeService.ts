import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Kurumun ilk giriş kodu (G1a, 2026-12-06). Yalnız kurum yöneticisi okur ve
 * değiştirir; yetki sunucuda (`organization_first_login_code`,
 * `rotate_organization_first_login_code`).
 */
export async function loadFirstLoginCode(
  organizationId: string
): Promise<string | null> {
  const { data, error } = await supabase.rpc("organization_first_login_code", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error(userFacingErrorText(error) || "Kod okunamadı.", {
      cause: error,
    });
  }
  return typeof data === "string" ? data : null;
}

export async function rotateFirstLoginCode(
  organizationId: string
): Promise<string> {
  const { data, error } = await supabase.rpc(
    "rotate_organization_first_login_code",
    { target_organization_id: organizationId }
  );
  if (error || typeof data !== "string") {
    throw new Error(userFacingErrorText(error) || "Kod değiştirilemedi.", {
      cause: error,
    });
  }
  return data;
}

export const firstLoginCodeKey = (organizationId: string) =>
  ["organization", "firstLoginCode", { organizationId }] as const;
