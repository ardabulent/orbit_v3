import { useSyncExternalStore } from "react";

/**
 * Telefon mu? (2026-12-23). Dar ekran ya da dokunmatik işaretçide seçim,
 * tarih ve saat alanları uygulamanın kendi penceresini (ekranın ortasında)
 * kullanır; bilgisayarda tarayıcının alanı kalır.
 */
const COMPACT_QUERY = "(max-width: 639px), (pointer: coarse)";

// `matchMedia` olmayan ortamda (eski tarayıcı, test ortamı) düz alan kalır:
// bilinmeyen durumda bugünkü davranış korunur.
function compactQuery(): MediaQueryList | null {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia(COMPACT_QUERY)
    : null;
}

function subscribeCompact(onChange: () => void) {
  const query = compactQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

export function useCompactPicker(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => compactQuery()?.matches ?? false,
    () => false
  );
}
