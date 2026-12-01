import { useEffect, useRef } from "react";
import type { Section } from "./types";

/**
 * Sekme geçişlerinin tarayıcı geçmişine yazılması (ana plan 4.14, 2026-12-01).
 *
 * Sekmeler yalnız React durumundaydı; tarayıcının geri tuşu bir önceki sekmeye
 * değil, uygulamadan önceki sayfaya (çoğu zaman giriş ekranına) dönüyordu.
 *
 * Her sekme geçişi geçmişe bir kayıt ekler; **adres değişmez**, sekme kaydın
 * `state` alanında taşınır. Adres çubuğu (`#…` ya da sorgu) bilerek
 * kullanılmadı: `#` kısmını Supabase'in giriş ve şifre kurtarma bağlantıları
 * okuyor (activeSectionMemory, C-01). Sayfa yenilemede sekmeyi zaten sekme
 * belleği koruyor.
 *
 * Geri tuşuyla gelinen sekme o rolün menüsünde yoksa (rol değişmiş) kayıt
 * yok sayılır.
 */
const STATE_KEY = "orbitSection";

export function sectionFromHistoryState(
  state: unknown,
  allowed: readonly Section[]
): Section | null {
  if (!state || typeof state !== "object") return null;
  const value = (state as Record<string, unknown>)[STATE_KEY];
  return typeof value === "string" && allowed.includes(value as Section)
    ? (value as Section)
    : null;
}

/** Var olan `state`'i (yönlendirici ya da başka kayıt) korur, sekmeyi ekler. */
export function historyStateWith(state: unknown, section: Section) {
  const base = state && typeof state === "object" ? state : {};
  return { ...base, [STATE_KEY]: section };
}

type HistoryLike = Pick<History, "state" | "pushState" | "replaceState">;

/** Tarayıcı geçmişi (sunucuda ya da gömülü/sahte ortamda yoksa `undefined`). */
export const browserHistory = (): HistoryLike | undefined =>
  typeof window !== "undefined" && window.history ? window.history : undefined;

/** Yeni sekmeye geçiş: geçmişe kayıt ekler (aynı sekmeye tekrar basmak eklemez). */
export function pushSection(
  history: HistoryLike | undefined,
  section: Section
) {
  if (!history) return;
  if (sectionFromHistoryState(history.state, [section]) === section) return;
  history.pushState(historyStateWith(null, section), "");
}

/**
 * Açılıştaki sekmeyi geçerli kayda yazar ve geri/ileri tuşunu dinler.
 * `onBackTo` geri tuşuyla gelinen sekmeyle çağrılır; kaydedilmemiş değişiklik
 * onayı ve sekmenin açılması çağıranın işidir.
 */
export function useSectionHistory({
  active,
  allowed,
  onBackTo,
}: {
  active: Section;
  allowed: readonly Section[];
  onBackTo: (section: Section) => void;
}) {
  // Dinleyici bir kez bağlanır; güncel değerler ref'ten okunur.
  const latest = useRef({ active, allowed, onBackTo });
  useEffect(() => {
    latest.current = { active, allowed, onBackTo };
  });

  useEffect(() => {
    const history = browserHistory();
    if (!history) return;
    if (sectionFromHistoryState(history.state, latest.current.allowed) === null)
      history.replaceState(
        historyStateWith(history.state, latest.current.active),
        ""
      );
    const onPopState = (event: PopStateEvent) => {
      const target = sectionFromHistoryState(
        event.state,
        latest.current.allowed
      );
      if (target && target !== latest.current.active)
        latest.current.onBackTo(target);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
}
