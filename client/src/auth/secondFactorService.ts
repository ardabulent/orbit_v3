import type { Session } from "@supabase/auth-js";
import { supabase } from "@/lib/supabaseClient";

/**
 * İki adımlı giriş (C2a, 2026-12-11; kurum sahibi: herkes için isteğe bağlı).
 *
 * Şifreden sonra Authenticator uygulamasının (Google Authenticator,
 * Microsoft Authenticator…) ürettiği 6 haneli kod istenir. Kod standart
 * TOTP'dir; Supabase Auth üretir ve doğrular, SMS ve ücret yoktur.
 *
 * ⚠️ Buradaki denetimler yalnız kullanıcı deneyimidir. Asıl sınır
 * veritabanında: ikinci adımı açık ama kodu girmemiş (aal1) oturum
 * `current_user_must_change_password()` üzerinden kilitlidir; Edge
 * fonksiyonları da aynı kilide bakar (`_shared/requestGuard.ts`).
 */

/** Jetondaki güvence seviyesi; okunamazsa `null` (aal2 sayılmaz). */
export function assuranceLevelOfToken(accessToken: string): string | null {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const claims = JSON.parse(atob(padded)) as { aal?: unknown };
    return typeof claims.aal === "string" ? claims.aal : null;
  } catch {
    return null;
  }
}

/**
 * Bu oturum kod bekliyor mu: kullanıcının doğrulanmış bir ikinci adımı var
 * ve jeton henüz `aal2` değil. İkinci adımı olmayan kullanıcı için her zaman
 * `false` — özellik isteğe bağlı.
 */
export function sessionNeedsSecondFactor(
  session: Pick<Session, "access_token" | "user">
): boolean {
  const verified = (session.user.factors ?? []).some(
    factor => factor.status === "verified"
  );
  if (!verified) return false;
  return assuranceLevelOfToken(session.access_token) !== "aal2";
}

/** Supabase'in MFA hatasını kullanıcıya gösterilecek cümleye çevirir. */
export function secondFactorErrorMessage(error: {
  code?: string;
  status?: number;
}): string {
  if (error.status === 429 || error.code === "over_request_rate_limit") {
    return "Çok fazla deneme yapıldı; birkaç dakika sonra yeniden deneyin.";
  }
  if (
    error.code === "mfa_verification_failed" ||
    error.code === "mfa_challenge_expired" ||
    error.code === "invalid_credentials"
  ) {
    return "Kod hatalı ya da süresi geçti. Uygulamadaki güncel kodu girin.";
  }
  if (
    error.code === "mfa_totp_enroll_not_enabled" ||
    error.code === "mfa_totp_verify_not_enabled"
  ) {
    return "İki adımlı giriş bu sistemde şu an kullanılamıyor.";
  }
  return "İşlem tamamlanamadı. Bağlantınızı kontrol edip yeniden deneyin.";
}

/** Kodun biçimi: tam 6 rakam (boşluklar yok sayılır). */
export function normalizeSecondFactorCode(input: string): string | null {
  const code = input.replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

function requireCode(input: string): string {
  const code = normalizeSecondFactorCode(input);
  if (!code) throw new Error("Kod 6 rakamdan oluşur.");
  return code;
}

async function verifiedTotpFactorId(): Promise<string | null> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) {
    throw new Error(secondFactorErrorMessage(error), { cause: error });
  }
  return data.totp.find(factor => factor.status === "verified")?.id ?? null;
}

async function verifyWithFactor(factorId: string, code: string) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code,
  });
  if (error) {
    throw new Error(secondFactorErrorMessage(error), { cause: error });
  }
}

/** İkinci adım açık mı (Ayarlar ekranı için). */
export async function readSecondFactorEnabled(): Promise<boolean> {
  return (await verifiedTotpFactorId()) !== null;
}

export type SecondFactorSetup = {
  factorId: string;
  /** QR kod, SVG veri adresi (`data:image/svg+xml…`). */
  qrCode: string;
  /** QR okutulamazsa uygulamaya elle yazılacak anahtar. */
  secret: string;
  /**
   * `otpauth://` bağlantısı: kurulum telefondan yapılıyorsa kişi kendi
   * ekranındaki QR'ı okutamaz; bu bağlantı doğrulama uygulamasını açar.
   */
  uri: string;
};

/**
 * Kurulumu başlatır. Yarım kalmış eski kurulumlar önce silinir; yoksa her
 * vazgeçilen denemede hesapta doğrulanmamış bir faktör birikirdi.
 */
export async function startSecondFactorSetup(): Promise<SecondFactorSetup> {
  const { data: list, error: listError } =
    await supabase.auth.mfa.listFactors();
  if (listError) {
    throw new Error(secondFactorErrorMessage(listError), { cause: listError });
  }
  for (const factor of list.all) {
    if (factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "ORBIT",
    issuer: "ORBIT",
  });
  if (error) {
    throw new Error(secondFactorErrorMessage(error), { cause: error });
  }
  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

/** Uygulamadaki ilk kodla kurulumu tamamlar; oturum aal2'ye yükselir. */
export async function confirmSecondFactorSetup(
  factorId: string,
  input: string
): Promise<void> {
  await verifyWithFactor(factorId, requireCode(input));
}

/** Kurulumdan vazgeçildi: doğrulanmamış faktör silinir. */
export async function cancelSecondFactorSetup(factorId: string): Promise<void> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    throw new Error(secondFactorErrorMessage(error), { cause: error });
  }
}

/** Girişte istenen kod. */
export async function verifySignInCode(input: string): Promise<void> {
  const code = requireCode(input);
  const factorId = await verifiedTotpFactorId();
  if (!factorId) {
    throw new Error("Hesabınızda iki adımlı giriş bulunamadı.");
  }
  await verifyWithFactor(factorId, code);
}

/**
 * İki adımlı girişi kapatır. O anki kod istenir: açık bırakılmış bir
 * oturumun başına oturan biri korumayı kaldıramasın.
 */
export async function turnOffSecondFactor(input: string): Promise<void> {
  const code = requireCode(input);
  const factorId = await verifiedTotpFactorId();
  if (!factorId) return;
  await verifyWithFactor(factorId, code);
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    throw new Error(secondFactorErrorMessage(error), { cause: error });
  }
}
