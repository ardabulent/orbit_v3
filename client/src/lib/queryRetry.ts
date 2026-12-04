import { jitteredRetryDelayMs } from "./jitter";
import { REQUEST_TIMEOUT_ERROR_NAME } from "./requestTimeout";
import { isNetworkError } from "./userFacingError";

/**
 * Hangi sorgu hatası kaç kez, ne aralıkla yeniden denenir (R1, 2026-12-04).
 *
 *   - ağ hatası, 5xx, bağlantı havuzu   → 2 tekrar (1–2 sn, 3–6 sn)
 *   - zaman aşımı (15 sn)               → 1 tekrar
 *   - yetki reddi, sorgu süre sınırı    → hiç
 *   - bilinmeyen                        → 1 tekrar (eskisi gibi)
 *
 * Tek yer burası. Önceden iki katman üst üste deniyordu: PostgREST istemcisi
 * okuma isteklerini kendi içinde 3 kez (1-2-4 sn, rastgelelik yok), React
 * Query her hatayı bir kez daha. Kesintide tek bir ekran isteği 8 isteğe
 * dönüşüyor, herkesinki aynı saniyelere düşüyordu. İstemcinin kendi tekrarı
 * kapatıldı (`supabaseClient.ts`, `retry: false`); kural yalnız burada.
 *
 * Mutasyonlar (kayıt, silme) hiç tekrar denenmez — React Query'nin
 * varsayılanı; bir yazmayı iki kez göndermek çift kayıt demektir.
 */

export type RetryClass = "never" | "slow" | "transient" | "unknown";

/** Geçici hatada en çok tekrar: 2 (1–2 sn, sonra 3–6 sn bekleyerek). */
export const TRANSIENT_MAX_RETRIES = 2;
/**
 * Zaman aşımında tek tekrar: her deneme 15 sn bekletiyor; iki tekrarla
 * kullanıcı hatayı ~52 sn sonra görüyordu (tarayıcıda ölçüldü) ve 15 sn
 * cevap vermeyen sunucu zaten zorlanıyordur. Tek tekrarla ~33 sn.
 */
export const SLOW_MAX_RETRIES = 1;
/** Ne olduğu bilinmeyen hatada eskisi gibi bir tekrar. */
export const UNKNOWN_MAX_RETRIES = 1;

/** Veritabanı bağlantısı/havuzu geçici olarak yok (PostgREST kodları). */
const TRANSIENT_POSTGREST_CODES = new Set([
  "PGRST000", // veritabanına bağlanılamadı
  "PGRST001", // bağlantı iç hatası
  "PGRST002", // şema önbelleği yüklenemedi
  "PGRST003", // havuzdan bağlantı alınamadı (zaman aşımı)
]);

const GATEWAY_PATTERN =
  /\b(502|503|504|520)\b|bad gateway|service unavailable|gateway time-?out|upstream/i;

function field(error: unknown, key: string): unknown {
  return typeof error === "object" && error !== null
    ? (error as Record<string, unknown>)[key]
    : undefined;
}

function textOf(error: unknown): string {
  const message = field(error, "message");
  return typeof message === "string" ? message : "";
}

/**
 * Yetki hatası: RLS'in reddettiği sorgu tekrar denense de reddedilir; tek
 * sonucu kullanıcının hatayı geç görmesi ve sunucuya boş yük (v1.3-00).
 */
export function isPermissionOrAuthError(error: unknown): boolean {
  const status = field(error, "status") ?? field(error, "statusCode");
  if (status === 401 || status === 403) return true;
  const code = field(error, "code");
  return code === "42501" || code === "PGRST301";
}

/**
 * Servisler Supabase hatasını Türkçe bir `Error` ile sarar ve asıl hatayı
 * `cause`'a koyar (R1, 2026-12-04; önceden konmuyordu ve hem bu sınıflama
 * hem "yetki hatası tekrar denenmez" kuralı sarılı hatayı göremiyordu).
 * Zincirde herhangi bir halka "hiç" diyorsa hiç; "geçici" diyorsa geçici.
 */
export function classifyQueryError(error: unknown): RetryClass {
  let current: unknown = error;
  let found: RetryClass = "unknown";
  for (let depth = 0; current && depth < 5; depth++) {
    const own = classifySingle(current);
    if (own === "never") return "never";
    if (own === "slow") found = "slow";
    else if (own === "transient" && found === "unknown") found = "transient";
    current = field(current, "cause");
  }
  return found;
}

function classifySingle(error: unknown): RetryClass {
  if (!error) return "unknown";
  if (isPermissionOrAuthError(error)) return "never";
  // Sorgu süre sınırını aştı (veritabanının `statement_timeout`'u): aynı
  // sorgu tekrar da aşar, yalnız yükü katlar.
  if (field(error, "code") === "57014") return "never";

  const name = field(error, "name");
  const text = textOf(error);
  if (
    name === REQUEST_TIMEOUT_ERROR_NAME ||
    text.includes(REQUEST_TIMEOUT_ERROR_NAME)
  ) {
    return "slow";
  }
  const code = field(error, "code");
  if (typeof code === "string" && TRANSIENT_POSTGREST_CODES.has(code)) {
    return "transient";
  }
  const status = field(error, "status");
  if (typeof status === "number" && status >= 500) return "transient";
  if (isNetworkError(error) || GATEWAY_PATTERN.test(text)) return "transient";
  return "unknown";
}

/** React Query `retry`: `failureCount` o ana kadarki başarısız deneme sayısı. */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown
): boolean {
  switch (classifyQueryError(error)) {
    case "never":
      return false;
    case "slow":
      return failureCount < SLOW_MAX_RETRIES;
    case "transient":
      return failureCount < TRANSIENT_MAX_RETRIES;
    default:
      return failureCount < UNKNOWN_MAX_RETRIES;
  }
}

/** React Query `retryDelay`: 0'dan başlayan tekrar sırası. */
export function queryRetryDelayMs(attemptIndex: number): number {
  return jitteredRetryDelayMs(attemptIndex);
}
