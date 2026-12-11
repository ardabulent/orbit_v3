/**
 * Panel sekmeleri.
 *
 * Bileşen dosyasından ayrı duruyor: `react-refresh/only-export-components`
 * kuralı, bileşen dosyalarının yanında sabit dışa aktarmasına izin vermiyor —
 * karışık dosyalarda hızlı yenileme sessizce bozuluyor.
 */
export type PlatformTab =
  "organizations" | "operators" | "support" | "audit" | "errors" | "speed";

export const PLATFORM_TABS: { id: PlatformTab; label: string }[] = [
  { id: "organizations", label: "Kurumlar" },
  { id: "operators", label: "Operatörler" },
  // C2b (2026-12-12): iki adımlı girişi sıfırlama.
  { id: "support", label: "Destek" },
  { id: "audit", label: "Denetim Kaydı" },
  { id: "errors", label: "Hata Kayıtları" },
  // A3d (2026-12-05): kullanıcının beklediği süreler.
  { id: "speed", label: "Hız" },
];
