import type { MascotTab } from "./mascotTabs";

/**
 * Soru/cevap bildirimi bir sekmeye değil maskota götürür (U6). Zil ve
 * Gelişmeler penceresi maskotu bu olayla açar; maskot dinler.
 */
const EVENT = "orbit:open-mascot";

export function openMascot(tab: MascotTab): void {
  window.dispatchEvent(new CustomEvent<MascotTab>(EVENT, { detail: tab }));
}

export function listenMascotOpen(
  handler: (tab: MascotTab) => void
): () => void {
  const listener = (event: Event) =>
    handler((event as CustomEvent<MascotTab>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** Bildirim türünden açılacak maskot sekmesi; maskota gitmeyen türde null. */
export function mascotTabForNotification(kind: string): MascotTab | null {
  if (kind === "question") return "incoming";
  if (kind === "answer") return "mine";
  return null;
}
