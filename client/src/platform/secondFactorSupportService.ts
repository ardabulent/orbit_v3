import { supabase } from "@/lib/supabaseClient";

/**
 * ORBIT destek: iki adımlı girişi sıfırlama (C2b, 2026-12-12).
 *
 * Yetki ve kayıt sunucuda: `platform_second_factor_lookup` ve
 * `platform_reset_second_factor` yalnız kilitsiz platform operatörüne açık;
 * sıfırlama platform denetim kaydına yazılır. Önizleme kişinin adını
 * taşımaz (operatör kurum içeriğine erişmez).
 */

export type SecondFactorLookup =
  | { found: false }
  | {
      found: true;
      organizationName: string | null;
      role: string | null;
      secondFactor: boolean;
    };

const ROLE_LABELS: Record<string, string> = {
  admin: "Yönetici",
  teacher: "Öğretmen",
  student: "Öğrenci",
  guardian: "Veli",
};

export function supportRoleLabel(role: string | null): string {
  return role ? (ROLE_LABELS[role] ?? role) : "Üyeliği yok";
}

/** 8 haneli giriş numarası (boşluklar yok sayılır). */
export function normalizeLoginNumber(input: string): string | null {
  const value = input.replace(/\s+/g, "");
  return /^[1-9]\d{3}[1-9]\d{3}$/.test(value) ? value : null;
}

function supportError(
  error: { code?: string; message?: string },
  fallback: string
): Error {
  if (error.code === "42501") {
    return new Error("Bu işlem için platform operatörü yetkisi gerekiyor.", {
      cause: error,
    });
  }
  // Sunucunun Türkçe cümleleri (not eksik, hesap yok) olduğu gibi gösterilir.
  if (
    (error.code === "22023" || error.code === "23503") &&
    typeof error.message === "string"
  ) {
    return new Error(error.message, { cause: error });
  }
  return new Error(fallback, { cause: error });
}

export async function lookupSecondFactor(
  loginNumber: string
): Promise<SecondFactorLookup> {
  const { data, error } = await supabase.rpc("platform_second_factor_lookup", {
    login_number: loginNumber,
  });
  if (error) throw supportError(error, "Hesap sorgulanamadı.");
  const row = (data ?? {}) as Record<string, unknown>;
  if (row.found !== true) return { found: false };
  return {
    found: true,
    organizationName:
      typeof row.organization_name === "string" ? row.organization_name : null,
    role: typeof row.role === "string" ? row.role : null,
    secondFactor: row.second_factor === true,
  };
}

export async function resetSecondFactor(
  loginNumber: string,
  note: string
): Promise<{ factorsRemoved: number }> {
  const { data, error } = await supabase.rpc("platform_reset_second_factor", {
    login_number: loginNumber,
    note,
  });
  if (error) throw supportError(error, "İki adımlı giriş sıfırlanamadı.");
  const removed = Number(
    (data as Record<string, unknown> | null)?.factors_removed
  );
  return { factorsRemoved: Number.isFinite(removed) ? removed : 0 };
}
