import {
  codeFromBody,
  operationOf,
  type ServerFailure,
} from "@/errorReporting/serverFailure";
import { REQUEST_TIMEOUT_ERROR_NAME } from "./requestTimeout";

/**
 * Sunucuyla konuşan tek kapıdaki gözcü (A3c-3, 2026-12-05).
 *
 * Uygulama sunucuyla 230'dan fazla yerden konuşuyor; her birine hata
 * kaydı eklemek yerine istek zincirinin en dışına bu sarmalayıcı konur
 * (`supabaseClient.ts`). Başarısız yanıtı ya da ulaşılamayan isteği
 * dinleyiciye bildirir, isteğin sonucunu HİÇ değiştirmez: yanıt aynen
 * döner, hata aynen fırlatılır.
 *
 * Dinleyiciyi hata kaydedici kurar (`installErrorReporting.ts`); böylece bu
 * dosya kaydediciye, kaydedici de istemciye bağlı olmaz (döngüsel içe
 * aktarma yok). Dinleyici yoksa (demo, test) hiçbir şey yapılmaz.
 *
 * Bildirilmeyenler: çağıranın iptal ettiği istek (sayfadan ayrılma) ve
 * tarayıcı çevrimdışıyken düşen istek — ikisi de sistem hatası değil.
 */

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export type ServerFailureListener = (failure: ServerFailure) => void;

let listener: ServerFailureListener | null = null;

export function setServerFailureListener(
  next: ServerFailureListener | null
): void {
  listener = next;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method.toUpperCase();
  if (typeof input === "object" && "method" in input) {
    return input.method.toUpperCase();
  }
  return "GET";
}

async function codeOf(response: Response): Promise<string | null> {
  // Gövde yalnız kod için okunur, kaydedilmez. Kopyası okunur: çağıran
  // gövdeyi aynen alır.
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  return codeFromBody(body);
}

export function createObservedFetch(
  inner: FetchLike,
  isOnline: () => boolean = () =>
    typeof navigator === "undefined" || navigator.onLine
): FetchLike {
  return async (input, init) => {
    const notify = listener;
    if (!notify) return inner(input, init);

    const base = {
      operation: operationOf(urlOf(input)),
      method: methodOf(input, init),
    };

    let response: Response;
    try {
      response = await inner(input, init);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === REQUEST_TIMEOUT_ERROR_NAME) {
        notify({ ...base, status: null, code: null, transport: "sure" });
      } else if (name !== "AbortError" && isOnline()) {
        notify({ ...base, status: null, code: null, transport: "ag" });
      }
      throw error;
    }

    if (!response.ok) {
      // Bildirim yanıtı bekletmez.
      void codeOf(response).then(code =>
        notify({ ...base, status: response.status, code, transport: null })
      );
    }
    return response;
  };
}
