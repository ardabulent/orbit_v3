import { supabase } from "@/lib/supabaseClient";

/**
 * Kurum bazında özellik anahtarı (C6b, 2026-12-12).
 *
 * Yetki ve kayıt sunucuda: `platform_organization_features` ve
 * `platform_set_organization_feature` yalnız kilitsiz platform operatörüne
 * açık; aç/kapa platform denetim kaydına yazılır. Katalog yalnız göçle
 * dolar — panel yeni özellik uyduramaz, yalnız var olanı açıp kapatır.
 */

export type OrganizationFeature = {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  enabledAt: string | null;
};

function featureError(
  error: { code?: string; message?: string },
  fallback: string
): Error {
  if (error.code === "42501") {
    return new Error("Bu işlem için platform operatörü yetkisi gerekiyor.", {
      cause: error,
    });
  }
  if (error.code === "23503" && typeof error.message === "string") {
    return new Error(error.message, { cause: error });
  }
  return new Error(fallback, { cause: error });
}

export async function loadOrganizationFeatures(
  organizationId: string
): Promise<OrganizationFeature[]> {
  const { data, error } = await supabase.rpc("platform_organization_features", {
    target_organization_id: organizationId,
  });
  if (error) throw featureError(error, "Özellikler okunamadı.");
  return ((data ?? []) as Record<string, unknown>[]).map(row => ({
    key: String(row.feature_key ?? ""),
    label: String(row.label ?? ""),
    description: String(row.description ?? ""),
    enabled: row.enabled === true,
    enabledAt: typeof row.enabled_at === "string" ? row.enabled_at : null,
  }));
}

export async function setOrganizationFeature(
  organizationId: string,
  featureKey: string,
  turnOn: boolean
): Promise<void> {
  const { error } = await supabase.rpc("platform_set_organization_feature", {
    target_organization_id: organizationId,
    target_feature_key: featureKey,
    turn_on: turnOn,
  });
  if (error) {
    throw featureError(
      error,
      turnOn ? "Özellik açılamadı." : "Özellik kapatılamadı."
    );
  }
}
