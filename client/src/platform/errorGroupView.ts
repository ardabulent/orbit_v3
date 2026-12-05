import type {
  ClientErrorGroup,
  ErrorSeverity,
} from "@/errorReporting/errorReportService";

/**
 * Hata Kayıtları ekranının süzgeçleri ve etiketleri (A3c-2). Ekrandan ayrı
 * dosyada: saf işlevler, `errorGroupView.test.ts` sınar.
 */

export const ERROR_WINDOWS = [
  { hours: 24, label: "Son 24 saat" },
  { hours: 168, label: "Son 7 gün" },
  { hours: 720, label: "Son 30 gün" },
] as const;

/** Kurum sahibi kararı (2026-12-05): ekran açılınca son 7 gün. */
export const DEFAULT_ERROR_WINDOW_HOURS = 168;

export type SeverityFilter = "tumu" | ErrorSeverity;

export const SEVERITY_LABELS: Record<ErrorSeverity, string> = {
  kritik: "🔴 Kritik",
  orta: "🟠 Orta",
  dusuk: "⚪ Düşük",
};

export const SEVERITY_FILTERS: readonly SeverityFilter[] = [
  "tumu",
  "kritik",
  "orta",
  "dusuk",
];

export function countBySeverity(
  groups: ClientErrorGroup[]
): Record<SeverityFilter, number> {
  const counts: Record<SeverityFilter, number> = {
    tumu: groups.length,
    kritik: 0,
    orta: 0,
    dusuk: 0,
  };
  for (const group of groups) counts[group.severity] += 1;
  return counts;
}

export function filterBySeverity(
  groups: ClientErrorGroup[],
  filter: SeverityFilter
): ClientErrorGroup[] {
  return filter === "tumu"
    ? groups
    : groups.filter(group => group.severity === filter);
}

/**
 * "14 kez · 5 kişi · 2 kurum". Kişisi bilinmeyen (silinmiş hesap) ya da
 * kurumsuz kayıtlarda sıfır sayı yazılmaz.
 */
export function groupCountsLine(group: ClientErrorGroup): string {
  return [
    `${group.occurrences} kez`,
    group.people > 0 ? `${group.people} kişi` : null,
    group.organizations > 0 ? `${group.organizations} kurum` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const KIND_LABELS: Record<ClientErrorGroup["kind"], string> = {
  error: "Yakalanmamış hata",
  unhandledrejection: "Yarım kalan işlem",
  server: "Sunucu hatası",
  render: "Ekran çizilemedi",
};

/** "5 Aralık 12:40" */
export function formatErrorTime(value: string): string {
  return new Date(value).toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}
