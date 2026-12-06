/**
 * Giriş ekranının hata dili (pilot planı Y5, 2026-12-04).
 *
 * Önceden her başarısız giriş tek cümleydi — "E-posta veya şifre
 * doğrulanamadı." — ve köşede kaybolan bir bildirimle gösteriliyordu. Numarayla
 * giren kullanıcı "e-posta" okuyordu; internet kopukluğu, deneme sınırı ve
 * sunucu kesintisi de yanlış şifre gibi görünüyordu.
 *
 * Burada sebep ayrılır, ama tek bir ayrım bilerek YAPILMAZ: "bu numara kayıtlı
 * değil" ile "şifre yanlış" aynı mesajdır. Ayırmak, hangi numaraların var
 * olduğunu dışarıya söylerdi (`loginIdentifier.ts` aynı gerekçeyle çözümlenemeyen
 * girdiyi de sunucuya gönderiyor). Biçim kuralları (8 hane) zaten herkese
 * açık olduğu için istemcide söylenebilir.
 *
 * İstemcideki bu kontroller yalnız kullanıcı deneyimidir; yetki ve deneme
 * sınırı sunucudadır (GoTrue).
 */

export type LoginFailureKind =
  | "invalid_credentials"
  | "rate_limited"
  | "network"
  | "unavailable"
  | "human_check"
  // G1a: numara + kurum koduyla ilk giriş.
  | "first_login_no_match"
  | "first_login_already_set"
  | "guardian_no_match"
  | "guardian_already_set";

export type LoginFailureMessage = {
  title: string;
  detail: string;
  /** "Şifremi unuttum" yolu bu hatada işe yarar mı? */
  suggestReset: boolean;
};

const MESSAGES: Record<LoginFailureKind, LoginFailureMessage> = {
  invalid_credentials: {
    title: "Giriş numarası ya da şifre hatalı.",
    detail: "Tekrar deneyin ya da “Şifremi unuttum” ile yeni şifre isteyin.",
    suggestReset: true,
  },
  rate_limited: {
    title: "Çok sayıda deneme yapıldı.",
    detail: "Güvenliğiniz için birkaç dakika bekleyip tekrar deneyin.",
    suggestReset: false,
  },
  network: {
    title: "İnternet bağlantısı yok gibi görünüyor.",
    detail: "Bağlantınızı kontrol edip tekrar deneyin.",
    suggestReset: false,
  },
  unavailable: {
    title: "Şu an giriş yapılamıyor.",
    detail: "Sorun sizde değil. Birkaç dakika sonra tekrar deneyin.",
    suggestReset: false,
  },
  // A4b: şifre doğru olsa bile reddedilir; "şifre hatalı" demek yanıltırdı.
  human_check: {
    title: "Robot doğrulaması geçilemedi.",
    detail: "Sayfayı yenileyip tekrar deneyin.",
    suggestReset: false,
  },
  first_login_no_match: {
    title: "Giriş numarası ya da kurum kodu hatalı.",
    detail:
      "Kurumunuzun verdiği listedeki numarayı ve ilk giriş kodunu kontrol edin.",
    suggestReset: false,
  },
  first_login_already_set: {
    title: "Bu hesabın şifresi zaten belirlenmiş.",
    detail:
      "Kendi şifrenizle girin. Unuttuysanız “Şifremi unuttum”u ya da kurum yöneticinizi deneyin.",
    suggestReset: true,
  },
  // G1b: veli öğrencinin numarasıyla girer. Numara, telefon ve şifre
  // hataları ayrılmaz (hangi öğrencinin veli hesabı olduğu öğrenilmesin).
  guardian_no_match: {
    title: "Öğrenci numarası, telefon ya da şifre hatalı.",
    detail:
      "Velisi olduğunuz öğrencinin numarasını yazın. İlk girişte şifre yerine kuruma kayıtlı telefonunuzu, sonra kendi şifrenizi kullanın.",
    suggestReset: false,
  },
  guardian_already_set: {
    title: "Bu veli hesabının şifresi zaten belirlenmiş.",
    detail:
      "Telefon yerine kendi şifrenizle girin. Unuttuysanız öğrenciden ya da kurum yöneticisinden yardım isteyin.",
    suggestReset: false,
  },
};

export function loginFailureMessage(
  kind: LoginFailureKind
): LoginFailureMessage {
  return MESSAGES[kind];
}

type AuthLikeError = {
  name?: unknown;
  status?: unknown;
  code?: unknown;
};

/**
 * Supabase Auth hatasını sebebine ayırır. `@supabase/auth-js` sınıflarına
 * bağlanmamak için alanlara bakar (`status`, `code`, `name`); bilinmeyen her
 * şey "hatalı bilgi" sayılır — en sık sebep odur ve hiçbir şey sızdırmaz.
 */
export function loginFailureKind(
  error: unknown,
  online: boolean = true
): LoginFailureKind {
  if (!online) return "network";

  const candidate = (
    typeof error === "object" && error !== null ? error : {}
  ) as AuthLikeError;
  const status =
    typeof candidate.status === "number" ? candidate.status : undefined;
  const code = typeof candidate.code === "string" ? candidate.code : "";
  const name = typeof candidate.name === "string" ? candidate.name : "";

  if (status === 429 || code === "over_request_rate_limit") {
    return "rate_limited";
  }
  // A4b: Supabase Auth'un robot doğrulaması (Bot Protection). Jeton yoksa ya
  // da Cloudflare reddederse 400 + `captcha_failed`; Cloudflare'e
  // ulaşılamazsa 500 döner ve aşağıda "kesinti" olur. Kaynak: supabase/auth
  // `internal/api/middleware.go` verifyCaptcha (2026-12-05'te okundu).
  if (code === "captcha_failed") return "human_check";
  if (status !== undefined && status >= 500) return "unavailable";
  if (name === "AuthRetryableFetchError" || status === 0) return "network";
  if (error instanceof TypeError) return "network"; // fetch'in kendi hatası
  return "invalid_credentials";
}

/** `signIn`'in fırlattığı, sebebini taşıyan hata. `message` başlıktır. */
export class LoginFailedError extends Error {
  readonly kind: LoginFailureKind;

  constructor(kind: LoginFailureKind) {
    super(MESSAGES[kind].title);
    this.name = "LoginFailedError";
    this.kind = kind;
  }
}

export type LoginFieldErrors = {
  identifier?: string;
  password?: string;
};

/**
 * Gönderimden önce yalnız biçim denetlenir: boş alan ve 8 hane olmayan numara.
 * `@` içeren girdi e-posta sayılır ve biçimi sunucuya bırakılır
 * (`resolveLoginIdentifier` ile aynı kural).
 */
export function validateLoginForm(
  identifier: string,
  password: string,
  asGuardian = false
): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const trimmed = identifier.trim();

  if (asGuardian) {
    // Veli öğrencinin 8 haneli numarasıyla girer; e-posta yok.
    if (!/^\d{8}$/.test(trimmed.replace(/\s/g, ""))) {
      errors.identifier = "Öğrencinin 8 haneli giriş numarasını yazın.";
    }
  } else if (trimmed.length === 0) {
    errors.identifier = "Giriş numaranızı yazın.";
  } else if (!trimmed.includes("@")) {
    if (/^\d+$/.test(trimmed)) {
      if (trimmed.length !== 8) {
        errors.identifier =
          "Giriş numarası 8 hanedir; size verilen numarayı kontrol edin.";
      }
    } else {
      errors.identifier =
        "Giriş numaranızı (8 hane) ya da e-posta adresinizi yazın.";
    }
  }

  if (password.length === 0) {
    errors.password = "Şifrenizi ya da ilk giriş kodunu yazın.";
  }

  return errors;
}

export function hasFieldErrors(errors: LoginFieldErrors): boolean {
  return Boolean(errors.identifier || errors.password);
}
