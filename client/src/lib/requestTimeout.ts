/**
 * Süresi olan istek (R1, 2026-12-04).
 *
 * Bugüne kadar hiçbir isteğin süre sınırı yoktu: sunucu bağlantıyı açık tutup
 * cevap vermezse ekran sonsuza kadar "yükleniyor"da kalıyordu. Bu sarmalayıcı
 * süre dolunca isteği gerçekten iptal eder (bağlantı kapanır) ve adı
 * `RequestTimeoutError` olan bir hata fırlatır; hata çevirmeni
 * (`userFacingError.ts`) ve tekrar kuralı (`queryRetry.ts`) bu adı tanır.
 *
 * Çağıranın kendi iptal sinyali (ör. React Query'nin sorgu iptali) korunur:
 * çağıran iptal ederse istek onun hatasıyla (AbortError) biter, zaman aşımı
 * sayılmaz.
 */

export const REQUEST_TIMEOUT_ERROR_NAME = "RequestTimeoutError";

export class RequestTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Sunucu ${Math.round(timeoutMs / 1000)} saniyede yanıt vermedi.`);
    this.name = REQUEST_TIMEOUT_ERROR_NAME;
    this.timeoutMs = timeoutMs;
  }
}

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export function createTimeoutFetch(
  baseFetch: FetchLike,
  timeoutMs: number
): FetchLike {
  return async (input, init) => {
    const callerSignal = init?.signal ?? undefined;
    // Baştan iptal edilmiş istek hiç gönderilmez (`fetch`'in kendi davranışı).
    if (callerSignal?.aborted) {
      const aborted = new Error("İstek iptal edildi.");
      aborted.name = "AbortError";
      throw aborted;
    }
    const controller = new AbortController();
    let timedOut = false;

    // `AbortSignal.any` eski Safari'de yok; iki sinyali elle bağlıyoruz.
    const onCallerAbort = () => controller.abort(callerSignal?.reason);
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      return await baseFetch(input, { ...init, signal: controller.signal });
    } catch (error) {
      if (timedOut) throw new RequestTimeoutError(timeoutMs);
      throw error;
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    }
  };
}
