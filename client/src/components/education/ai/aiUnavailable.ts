import { isDemoMode, isDemoSite } from "@/auth/runtime";

/**
 * Yapay zekâ kartları yalnız tanıtım içindir (GH4): arkalarında henüz analiz
 * yok (6.6, kurum sahibi 2026-12-11'de pilot önüne aldı). 2026-12-11
 * envanteri: gerçek kurumda "varmış gibi" görünmesinler diye yalnız demo
 * sitesinde ve veritabanısız yerel geliştirmede çizilir. Gerçek özellik
 * gelince bu kapı kalkar.
 */
export function aiPreviewVisible(
  env: { demoSite: boolean; demoMode: boolean } = {
    demoSite: isDemoSite,
    demoMode: isDemoMode,
  }
): boolean {
  return env.demoSite || env.demoMode;
}

/** Yapay zekâ düğmelerine basınca çıkan not (GH4). */
export const AI_UNAVAILABLE_TEXT =
  "Bu özellik demoda kullanılamaz. Yapay zekâ analizleri pilot döneminde, kurumun onayıyla açılacak.";
