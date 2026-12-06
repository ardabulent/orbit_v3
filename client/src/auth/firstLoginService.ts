import { supabase } from "@/lib/supabaseClient";
import { LoginFailedError } from "./loginErrors";

/**
 * İlk giriş: giriş numarası + kurumun ilk giriş kodu (G1a, 2026-12-06).
 *
 * Kurum kodu 6 karakterdir (harf ve rakam; karışan O/0, I/1 yok). Şifre en
 * az 8 karakter ve küçük harf + büyük harf + rakam ister; ikisi birbirine
 * karışamaz. Giriş formu şifre alanında bir kod görürse normal giriş yerine
 * bu yolu kullanır — tek form, tek robot doğrulama jetonu.
 *
 * Kural sunucudadır (`first-login`, `internal_claim_first_login`); buradaki
 * biçim denetimi yalnız hangi yolun deneneceğini seçer.
 */
const FIRST_LOGIN_CODE = /^[A-HJ-NP-Za-hj-np-z2-9]{6}$/;

export function looksLikeFirstLoginCode(value: string): boolean {
  return FIRST_LOGIN_CODE.test(value.trim());
}

/**
 * G1b: velinin ilk girişte şifre yerine yazdığı telefon. Şifre harf istediği
 * için yalnız rakam (ve boşluk, +, -, parantez) olan değer şifre olamaz.
 */
export function looksLikePhone(value: string): boolean {
  const trimmed = value.trim();
  return (
    /^[\d\s()+-]+$/.test(trimmed) && trimmed.replace(/\D/g, "").length >= 10
  );
}

type FunctionErrorBody = { error?: unknown };

async function errorCodeOf(error: unknown): Promise<string | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = (await context.clone().json()) as FunctionErrorBody;
      return typeof body.error === "string" ? body.error : null;
    } catch (parseError) {
      console.warn("[first-login] hata gövdesi okunamadı", parseError);
      return null;
    }
  }
  return null;
}

/**
 * Kodu sunucuya sorar; tutarsa kişinin hesabıyla bir oturum açar. Oturum
 * açıldığında kişinin profili hâlâ "şifre belirlenmeli" kilidindedir; uygulama
 * onu zorunlu şifre belirleme ekranına götürür.
 */
export async function signInWithFirstLoginCode(input: {
  loginNumber: string;
  code: string;
  captchaToken?: string | null;
  /** G1b: `loginNumber` öğrencinin numarası, `code` velinin telefonu. */
  asGuardian?: boolean;
}) {
  const guardian = input.asGuardian === true;
  const { data, error } = await supabase.functions.invoke("first-login", {
    body: {
      loginNumber: input.loginNumber,
      kind: guardian ? "guardian" : "member",
      code: guardian ? input.code.trim() : input.code.trim().toUpperCase(),
      ...(input.captchaToken ? { captchaToken: input.captchaToken } : {}),
    },
  });

  if (error) {
    const code = await errorCodeOf(error);
    if (code === "no_match") {
      throw new LoginFailedError(
        guardian ? "guardian_no_match" : "first_login_no_match"
      );
    }
    if (code === "already_set") {
      throw new LoginFailedError(
        guardian ? "guardian_already_set" : "first_login_already_set"
      );
    }
    if (code === "rate_limited") throw new LoginFailedError("rate_limited");
    if (code === "human_check_failed" || code === "captcha_failed") {
      throw new LoginFailedError("human_check");
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new LoginFailedError("network");
    }
    throw new LoginFailedError("unavailable");
  }

  const tokenHash = (data as { data?: { tokenHash?: unknown } } | null)?.data
    ?.tokenHash;
  if (typeof tokenHash !== "string") {
    throw new LoginFailedError("unavailable");
  }

  const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });
  if (verifyError || !verified.session) {
    throw new LoginFailedError("unavailable");
  }
  return verified.session;
}

/**
 * G1b: veli kendi şifresiyle girerken öğrencinin numarasından velinin giriş
 * adresini sorar; girişi ardından Supabase'e şifreyle kendisi yapar (şifre
 * bu sorgudan geçmez). Robot doğrulama jetonu girişe saklanır.
 */
export async function guardianLoginEmail(loginNumber: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("first-login", {
    body: { loginNumber, kind: "guardian_lookup" },
  });
  if (error) {
    const code = await errorCodeOf(error);
    if (code === "no_match") throw new LoginFailedError("guardian_no_match");
    if (code === "rate_limited") throw new LoginFailedError("rate_limited");
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new LoginFailedError("network");
    }
    throw new LoginFailedError("unavailable");
  }
  const email = (data as { data?: { email?: unknown } } | null)?.data?.email;
  if (typeof email !== "string") throw new LoginFailedError("unavailable");
  return email;
}
