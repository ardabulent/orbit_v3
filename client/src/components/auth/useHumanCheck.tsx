import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { loadTurnstile, turnstileSiteKey } from "@/auth/turnstile";

/**
 * Robot doğrulama kutusu (A4a, 2026-12-05).
 *
 * Görünmez çalışır (`interaction-only`): Cloudflare kişiden emin olursa hiçbir
 * şey göstermez, emin olmazsa formun içinde tek bir onay kutusu çıkar. Jeton
 * tek kullanımlıktır; her gönderimden sonra `reset()` ile yenisi alınır.
 *
 * Site anahtarı yoksa (yerel, demo) `enabled` yanlıştır, kutu çizilmez ve
 * jeton gönderilmez. Bu yalnız kullanıcı deneyimidir: kararı sunucu verir.
 */

export const HUMAN_CHECK_PENDING_TEXT =
  "Robot doğrulaması sürüyor. Birkaç saniye sonra tekrar deneyin.";

const PROBLEM_TEXT =
  "Robot doğrulaması yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.";

/**
 * Cloudflare'in esnek kutusu en az 300 px ister. Ayarlar'daki kartlar telefonda
 * daha dar (390 px ekranda 260, 360'ta 230; 2026-12-05'te ölçüldü) ve kutu
 * formun sütununu genişletip alanları kartın dışına taşırıyordu. Yer darsa
 * küçük kutu (150 px) çizilir.
 */
export const FLEXIBLE_MIN_WIDTH = 300;

export function widgetSize(availableWidth: number): "flexible" | "compact" {
  return availableWidth < FLEXIBLE_MIN_WIDTH ? "compact" : "flexible";
}

export type HumanCheck = {
  /** Site anahtarı tanımlı mı. */
  enabled: boolean;
  /** Gönderilecek jeton; doğrulama kapalıysa ya da henüz yoksa `null`. */
  token: string | null;
  /** Kutu yüklenemediyse kullanıcıya gösterilecek metin. */
  problem: string | null;
  /** Gönderimden sonra yeni jeton ister. */
  reset: () => void;
  /** Formun içine konacak kutu. */
  node: ReactNode;
};

export function useHumanCheck(action: string): HumanCheck {
  const siteKey = turnstileSiteKey();
  // Kap state'te: kutu ekrana sonradan girerse (ör. bir adım sonra) de çizilir.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const widgetRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!siteKey || !container) return;
    let cancelled = false;

    loadTurnstile()
      .then(api => {
        if (cancelled) return;
        widgetRef.current = api.render(container, {
          sitekey: siteKey,
          action,
          language: "tr",
          appearance: "interaction-only",
          size: widgetSize(container.getBoundingClientRect().width),
          "refresh-expired": "auto",
          callback: value => {
            setToken(value);
            setProblem(null);
          },
          "expired-callback": () => setToken(null),
          "error-callback": code => {
            // Cloudflare'in hata kodu kişisel veri taşımaz.
            console.warn("[humanCheck] doğrulama hatası", code);
            setToken(null);
            setProblem(PROBLEM_TEXT);
          },
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.warn("[humanCheck] betik yüklenemedi", String(error));
        setProblem(PROBLEM_TEXT);
      });

    return () => {
      cancelled = true;
      if (widgetRef.current && window.turnstile) {
        window.turnstile.remove(widgetRef.current);
      }
      widgetRef.current = null;
      setToken(null);
    };
  }, [siteKey, action, container]);

  const reset = useCallback(() => {
    setToken(null);
    if (widgetRef.current && window.turnstile) {
      window.turnstile.reset(widgetRef.current);
    }
  }, []);

  return {
    enabled: siteKey !== null,
    token,
    problem,
    reset,
    // Görünmez kipte Cloudflare çerçeveyi gizli tutar; div yer kaplamaz.
    node: siteKey ? <div ref={setContainer} /> : null,
  };
}
