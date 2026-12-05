/**
 * Robot doğrulaması, sunucu tarafı (A4a, 2026-12-05).
 *
 * Tarayıcıdaki Cloudflare Turnstile kutusu bir jeton üretir; jeton isteğe
 * eklenir ve burada Cloudflare'in doğrulama adresine sorulur. Jeton tek
 * kullanımlıktır ve birkaç dakika geçerlidir.
 *
 * Sonuçlar:
 *   - "gecti"       → istek sürer
 *   - "kapali"      → gizli anahtar tanımlı değil (yerel, demo, henüz
 *                     kurulmamış canlı): doğrulama yapılmaz, istek sürer
 *   - "reddedildi"  → jeton yok, geçersiz, süresi dolmuş ya da başka bir
 *                     form için üretilmiş: 403
 *   - "ulasilamadi" → Cloudflare'e ulaşılamadı: 503. Belirsiz durumda kilitli
 *                     tarafta kalınır (AGENTS.md — fail-open olunmaz)
 *
 * Taşınabilirlik: düz bir HTTP çağrısı. hCaptcha aynı biçimde (secret +
 * response) doğrular; sağlayıcı değişirse yalnız adres değişir.
 *
 * Deno'ya bağlı değil: anahtar ve `fetch` dışarıdan verilir, `pnpm test`
 * içinde sınanır (`supabase/tests/deployment/humanCheck.test.ts`).
 */

export const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Cloudflare'in yanıtı bu sürede gelmezse ulaşılamadı sayılır. */
export const VERIFY_TIMEOUT_MS = 5000;

export type HumanCheckResult =
  "gecti" | "kapali" | "reddedildi" | "ulasilamadi";

export type HumanCheckInput = {
  /** `TURNSTILE_SECRET_KEY`; boşsa doğrulama kapalı. */
  secret: string | null | undefined;
  token: string | null | undefined;
  /** Widget'a verilen işlem adı: başka bir form için üretilen jeton geçmez. */
  action: string;
  /** Cloudflare'in yazdığı `cf-connecting-ip`; Cloudflare'e ek sinyal. */
  remoteIp?: string | null;
  fetchImpl?: typeof fetch;
};

export async function checkHuman(
  input: HumanCheckInput
): Promise<HumanCheckResult> {
  const secret = input.secret?.trim();
  if (!secret) return "kapali";

  const token = input.token?.trim();
  // Turnstile jetonları en çok 2048 karakter.
  if (!token || token.length > 2048) return "reddedildi";

  const form = new FormData();
  form.set("secret", secret);
  form.set("response", token);
  if (input.remoteIp) form.set("remoteip", input.remoteIp);

  let body: unknown;
  try {
    const response = await (input.fetchImpl ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (!response.ok) return "ulasilamadi";
    body = await response.json();
  } catch {
    // Ağ hatası, süre aşımı ya da okunamayan yanıt: kilitli tarafta kal.
    return "ulasilamadi";
  }

  if (typeof body !== "object" || body === null) return "ulasilamadi";
  const sonuc = body as {
    success?: unknown;
    action?: unknown;
    metadata?: { result_with_testing_key?: unknown };
  };
  if (sonuc.success !== true) return "reddedildi";
  // Cloudflare'in yayımladığı test anahtarlarının yanıtında işlem adı yoktur
  // (yerelde ölçüldü, 2026-12-05). Test anahtarı yalnız test gizli
  // anahtarıyla çalışır; canlıdaki gerçek anahtarda işlem adı her zaman denetlenir.
  const testAnahtari = sonuc.metadata?.result_with_testing_key === true;
  if (!testAnahtari && sonuc.action !== input.action) return "reddedildi";
  return "gecti";
}

/** İstemciye dönen hata kodu ve HTTP durumu; "gecti"/"kapali" için null. */
export function humanCheckFailure(
  result: HumanCheckResult
): { error: string; status: number } | null {
  if (result === "reddedildi") {
    return { error: "human_check_failed", status: 403 };
  }
  if (result === "ulasilamadi") {
    return { error: "human_check_unavailable", status: 503 };
  }
  return null;
}
