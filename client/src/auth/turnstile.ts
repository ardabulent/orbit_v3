/**
 * Robot doğrulaması, tarayıcı tarafı (A4a, 2026-12-05).
 *
 * Cloudflare Turnstile betiği yalnız doğrulama gereken ekran açıldığında,
 * bir kez yüklenir. npm paketi yok: Cloudflare betiğin kopyalanmasını
 * desteklemez, her zaman kendi adresinden yüklenmesini ister.
 *
 * Site anahtarı (`VITE_TURNSTILE_SITE_KEY`) herkese açıktır; tanımlı değilse
 * (yerel, demo) kutu hiç çizilmez. Güvenlik sınırı burası değil, sunucudaki
 * doğrulamadır (`supabase/functions/_shared/humanCheck.ts`): istemcideki
 * kontrol yalnız kullanıcı deneyimidir.
 *
 * Taşınabilirlik: hCaptcha aynı biçimde (render + callback) çalışır.
 */

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export type TurnstileRenderOptions = {
  sitekey: string;
  action: string;
  language: string;
  appearance: "always" | "execute" | "interaction-only";
  size: "normal" | "flexible" | "compact";
  "refresh-expired": "auto" | "manual" | "never";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": (code: string) => void;
};

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Site anahtarı; boşsa robot doğrulaması bu derlemede kapalı. */
export function turnstileSiteKey(): string | null {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  return typeof key === "string" && key.trim() ? key.trim() : null;
}

let loading: Promise<TurnstileApi> | null = null;

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;

  loading = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("turnstile_missing"));
    };
    script.onerror = () => reject(new Error("turnstile_load_failed"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    // Bir sonraki ekran açılışında yeniden denensin.
    loading = null;
    throw error;
  });

  return loading;
}
