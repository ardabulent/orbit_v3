import { supabase } from "@/lib/supabaseClient";

/**
 * Kurum tarafı: açık ORBIT kurulum erişimi (K2b, 2026-12-07). Yöneticiler
 * görür ve kapatır; kurulum hesabının kendisi "Teslim et" der. Yetki
 * sunucuda (`organization_setup_access`, `close_setup_access`).
 */
export type OrganizationSetupAccess = {
  expiresAt: string;
  setupName: string;
  isMe: boolean;
};

export async function loadOrganizationSetupAccess(
  organizationId: string
): Promise<OrganizationSetupAccess | null> {
  const { data, error } = await supabase.rpc("organization_setup_access", {
    target_organization_id: organizationId,
  });
  if (error) throw new Error("Kurulum erişimi okunamadı.", { cause: error });
  const row = (
    (data ?? []) as {
      expires_at: string;
      setup_name: string | null;
      is_me: boolean;
    }[]
  )[0];
  return row
    ? {
        expiresAt: row.expires_at,
        setupName: row.setup_name ?? "ORBIT Kurulum",
        isMe: row.is_me,
      }
    : null;
}

export async function closeOrganizationSetupAccess(
  organizationId: string
): Promise<void> {
  const { error } = await supabase.rpc("close_setup_access", {
    target_organization_id: organizationId,
  });
  if (error) throw new Error("Erişim kapatılamadı.", { cause: error });
}
