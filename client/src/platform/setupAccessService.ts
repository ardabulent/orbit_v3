import { supabase } from "@/lib/supabaseClient";
import { readFunctionErrorCode } from "@/organization/memberService";

/**
 * Kurum kurulum erişimi — platform tarafı (K2b, 2026-12-07; DECISION_LOG
 * "Kurum kurulum erişimi"). Operatör kontrolü ve kurallar sunucuda
 * (`setup-access`, `platform_*_setup_access`); buradaki hiçbir şey güvenlik
 * sınırı değildir.
 */

export type PlatformSetupAccess = {
  startedAt: string;
  expiresAt: string;
  contractReference: string;
  setupName: string;
  loginNumber: string;
};

export async function loadPlatformSetupAccess(
  organizationId: string
): Promise<PlatformSetupAccess | null> {
  const { data, error } = await supabase.rpc("platform_setup_access", {
    target_organization_id: organizationId,
  });
  if (error) throw new Error("Kurulum erişimi okunamadı.", { cause: error });
  const row = (
    (data ?? []) as {
      started_at: string;
      expires_at: string;
      contract_reference: string;
      setup_name: string | null;
      login_number: string;
    }[]
  )[0];
  return row
    ? {
        startedAt: row.started_at,
        expiresAt: row.expires_at,
        contractReference: row.contract_reference,
        setupName: row.setup_name ?? "ORBIT Kurulum",
        loginNumber: row.login_number,
      }
    : null;
}

async function functionError(error: unknown, fallback: string) {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response && context.status === 409) {
    try {
      const body = (await context.clone().json()) as { message?: unknown };
      if (typeof body.message === "string") return new Error(body.message);
    } catch (parseError) {
      console.warn("[setup-access] hata gövdesi okunamadı", parseError);
    }
  }
  const code = await readFunctionErrorCode(error);
  return new Error(
    code === "unauthorized"
      ? "Oturumunuz düşmüş görünüyor. Tekrar giriş yapın."
      : code === "forbidden"
        ? "Bu işlem için platform operatörü yetkisi gerekiyor."
        : code === "rate_limited"
          ? "Kısa sürede çok fazla işlem yapıldı; biraz sonra tekrar deneyin."
          : fallback,
    { cause: error }
  );
}

export async function startSetupAccess(
  organizationId: string,
  contract: string,
  idempotencyKey: string
): Promise<void> {
  const { error } = await supabase.functions.invoke("setup-access", {
    body: { action: "start", organizationId, contract: contract.trim() },
    headers: { "Idempotency-Key": idempotencyKey },
  });
  if (error) throw await functionError(error, "Kurulum erişimi başlatılamadı.");
}

/**
 * "Kuruma geç": bu tarayıcıdaki oturum kurulum hesabına geçer (operatörün
 * platform oturumu kapanır). Ardından kurum ekranı açılır.
 */
export async function enterSetupAccess(organizationId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("setup-access", {
    body: { action: "enter", organizationId },
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
  if (error) throw await functionError(error, "Kuruma geçilemedi.");
  const tokenHash = (data as { data?: { tokenHash?: unknown } } | null)?.data
    ?.tokenHash;
  if (typeof tokenHash !== "string") throw new Error("Kuruma geçilemedi.");
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });
  if (verifyError) {
    throw new Error("Kuruma geçilemedi.", { cause: verifyError });
  }
}

export async function extendSetupAccess(organizationId: string) {
  const { error } = await supabase.rpc("platform_extend_setup_access", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error(
      error.code === "P0001" ? error.message : "Süre uzatılamadı.",
      { cause: error }
    );
  }
}

export async function handOverSetupAccess(organizationId: string) {
  const { error } = await supabase.rpc("platform_close_setup_access", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error(
      error.code === "P0001" ? error.message : "Erişim kapatılamadı.",
      { cause: error }
    );
  }
}
