import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Ayarlar → Veri ve Saklama (D1, 2026-12-13).
 *
 * Tek çağrı (`organization_data_overview`): saklama süreleri, önümüzdeki 35
 * günde süresi dolacak kayıtlar, son gece temizliği, son gece yedeği ve
 * kurumun dosya alanı. Süreler `retention_rules` tablosundan gelir; kurum
 * görür, değiştiremez. Sunucu yalnız kurum geneli yöneticiye cevap verir;
 * şube yöneticisi ve öğretmen 42501 alır (`isOverviewForbidden`).
 */

export type RetentionRule = {
  key: string;
  label: string;
  description: string;
  /** "1 yıl", "90 gün", "Kurum durdukça" — sunucu süreden üretir. */
  kept: string;
  warns: boolean;
};

export type UpcomingDeletion = {
  key: string;
  label: string;
  count: number;
  /** İlk kaydın silineceği gün (gece temizliği). */
  firstAt: string;
};

export type DataOverview = {
  rules: RetentionRule[];
  upcoming: UpcomingDeletion[];
  lastPurge: { at: string; ok: boolean } | null;
  lastBackup: { at: string; ok: boolean } | null;
  storage: { files: number; bytes: number };
};

/** Ücretsiz planda bütün kurumların paylaştığı dosya deposu (1 GB). */
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

export class OverviewForbiddenError extends Error {}

type RawOverview = {
  rules: RetentionRule[];
  upcoming: { key: string; label: string; count: number; first_at: string }[];
  last_purge: { at: string; ok: boolean } | null;
  last_backup: { at: string; ok: boolean } | null;
  storage: { files: number; bytes: number };
};

export function mapOverview(raw: RawOverview): DataOverview {
  return {
    rules: raw.rules ?? [],
    upcoming: (raw.upcoming ?? []).map(item => ({
      key: item.key,
      label: item.label,
      count: Number(item.count),
      firstAt: item.first_at,
    })),
    lastPurge: raw.last_purge ?? null,
    lastBackup: raw.last_backup ?? null,
    storage: {
      files: Number(raw.storage?.files ?? 0),
      bytes: Number(raw.storage?.bytes ?? 0),
    },
  };
}

export async function loadDataOverview(
  organizationId: string
): Promise<DataOverview> {
  const { data, error } = await supabase.rpc("organization_data_overview", {
    target_organization_id: organizationId,
  });
  if (error) {
    if (error.code === "42501") {
      throw new OverviewForbiddenError(error.message, { cause: error });
    }
    throw new Error(
      `Saklama bilgisi yüklenemedi. ${userFacingErrorText(error) ?? "Yeniden deneyin."}`,
      { cause: error }
    );
  }
  return mapOverview(data as RawOverview);
}

/** "2,4 MB", "830 KB", "0 KB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / 1024 ** 3).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 ** 2).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.round(bytes / 1024).toLocaleString("tr-TR")} KB`;
}

/**
 * Gece işinin ne zaman koştuğu: "Bugün 03:00", "Dün 03:17", "11 Aralık 03:00".
 * 26 saatten eskiyse `stale` (sunucudaki sağlık denetimiyle aynı eşik).
 */
export function describeRun(
  run: { at: string; ok: boolean } | null,
  now: Date = new Date()
): { text: string; stale: boolean; ok: boolean } | null {
  if (!run) return null;
  const at = new Date(run.at);
  if (Number.isNaN(at.getTime())) return null;
  const gun = (d: Date) =>
    d.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
  const dun = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const saat = at.toLocaleTimeString("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  });
  const tarih =
    gun(at) === gun(now)
      ? "Bugün"
      : gun(at) === gun(dun)
        ? "Dün"
        : at.toLocaleDateString("tr-TR", {
            timeZone: "Europe/Istanbul",
            day: "numeric",
            month: "long",
          });
  return {
    text: `${tarih} ${saat}`,
    stale: now.getTime() - at.getTime() > 26 * 60 * 60 * 1000,
    ok: run.ok,
  };
}
