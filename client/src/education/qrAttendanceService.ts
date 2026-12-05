import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * QR ile yoklama (U8, karar 2026-12-06).
 *
 * Kodu ve imzasını yalnız sunucu üretir ve doğrular (`20261220000000`);
 * istemci kodun içini bilmez. Ders saati, sınıf kaydı ve tek okutma
 * sunucuda denetlenir — buradaki hiçbir kontrol güvenlik sınırı değildir.
 */

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

export async function startQrAttendance(sessionId: string): Promise<void> {
  const { error } = await supabase.rpc("start_qr_attendance", {
    target_session_id: sessionId,
  });
  if (error) fail(error, "QR yoklama açılamadı.");
}

export async function loadQrAttendanceCode(sessionId: string): Promise<string> {
  const { data, error } = await supabase.rpc("qr_attendance_code", {
    target_session_id: sessionId,
  });
  if (error) fail(error, "QR kodu alınamadı.");
  return String(data);
}

export async function finishQrAttendance(sessionId: string): Promise<void> {
  const { error } = await supabase.rpc("finish_qr_attendance", {
    target_session_id: sessionId,
  });
  if (error) fail(error, "QR yoklama kapatılamadı.");
}

export type QrCheckInResult = {
  lesson: string;
  className: string;
  /** Öğrenci bu derste zaten işaretliydi; hiçbir şey değişmedi. */
  already: boolean;
};

/**
 * Okutulan kodla katılır. Kod ~20 sn geçerli; okuttuktan sonra giriş yapan
 * öğrenci için 2 dakika (sunucu oturumun açılış anına bakar).
 */
export async function checkInWithQr(code: string): Promise<QrCheckInResult> {
  const { data, error } = await supabase.rpc("check_in_with_qr", { code });
  if (error) fail(error, "Yoklamaya katılınamadı.");
  const row = (Array.isArray(data) ? data[0] : data) as
    { lesson: string; class_name: string; already: boolean } | undefined;
  if (!row) throw new Error("Yoklamaya katılınamadı.");
  return {
    lesson: row.lesson,
    className: row.class_name,
    already: row.already,
  };
}

/** Tahtadaki QR'ın taşıdığı adres: telefon kamerası bunu açar. */
export function qrAttendanceUrl(code: string, origin: string): string {
  return `${origin}/?yoklama=${encodeURIComponent(code)}`;
}
