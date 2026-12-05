import qrcode from "qrcode-generator";
import type { AttendanceState } from "../types";

/**
 * QR yoklamanın saf yardımcıları (U8).
 */

/** Kodun karelerini çıkarır; SVG olarak çizilir (innerHTML yok). */
export function qrMatrix(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => qr.isDark(row, col))
  );
}

/**
 * Canlı liste: sunucudan gelen durumu ekrana işler ama öğretmenin bu
 * ekranda değiştirdiği satıra dokunmaz (son söz öğretmende). Değişmemiş
 * satırın hem ekrandaki hem "kayıtlı" değeri sunucununkine eşitlenir —
 * okutma zaten kayıtlıdır, "kaydedilmemiş değişiklik" sayılmaz.
 */
export function mergeServerStatuses(
  studentIds: readonly string[],
  statuses: Record<string, AttendanceState | null>,
  initial: Record<string, AttendanceState | null>,
  server: Record<string, AttendanceState | null>
): {
  statuses: Record<string, AttendanceState | null>;
  initial: Record<string, AttendanceState | null>;
} {
  const nextStatuses = { ...statuses };
  const nextInitial = { ...initial };
  for (const id of studentIds) {
    const edited = (statuses[id] ?? null) !== (initial[id] ?? null);
    if (edited) continue;
    const value = server[id] ?? null;
    nextStatuses[id] = value;
    nextInitial[id] = value;
  }
  return { statuses: nextStatuses, initial: nextInitial };
}

/** "Yoklamayı bitir": işaretlenmemiş herkes "Gelmedi". */
export function markRemainingAbsent(
  studentIds: readonly string[],
  statuses: Record<string, AttendanceState | null>
): { statuses: Record<string, AttendanceState | null>; marked: number } {
  const next = { ...statuses };
  let marked = 0;
  for (const id of studentIds) {
    if (!next[id]) {
      next[id] = "Gelmedi";
      marked += 1;
    }
  }
  return { statuses: next, marked };
}
