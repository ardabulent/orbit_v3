import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { loadAttendanceSheet } from "@/education/attendanceService";
import {
  finishQrAttendance,
  startQrAttendance,
} from "@/education/qrAttendanceService";
import type { AttendanceState } from "../types";

/** Okutanlar listeye bu aralıkla düşer. */
const POLL_MS = 4_000;

/**
 * Bir dersin QR yoklama turu (U8): aç, açıkken listeyi sunucudan tazele,
 * kapat. Ekrandan çıkılırsa tur da kapanır — açık kalan tur ders bitince
 * zaten kod üretmez, ama boşuna açık durmasın.
 */
export function useQrAttendanceRound({
  organizationId,
  sessionId,
  onServerStatuses,
}: {
  organizationId: string;
  sessionId: string | null;
  onServerStatuses: (server: Record<string, AttendanceState | null>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const callback = useRef(onServerStatuses);
  useEffect(() => {
    callback.current = onServerStatuses;
  }, [onServerStatuses]);

  useEffect(() => {
    if (!open || !sessionId) return;
    let stopped = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const sheet = await loadAttendanceSheet(organizationId, sessionId);
        if (stopped) return;
        const server: Record<string, AttendanceState | null> = {};
        for (const student of sheet.students) {
          server[student.studentId] = student.status ?? null;
        }
        callback.current(server);
      } catch (err: unknown) {
        // Bir tazeleme kaçarsa liste bir sonrakinde gelir; tur sürer.
        console.warn("[yoklama] canlı liste tazelenemedi", err);
      }
      if (!stopped) timer = window.setTimeout(() => void poll(), POLL_MS);
    };
    timer = window.setTimeout(() => void poll(), POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      void finishQrAttendance(sessionId).catch((err: unknown) =>
        console.warn("[yoklama] QR turu kapatılamadı", err)
      );
    };
  }, [open, organizationId, sessionId]);

  const start = useCallback(async () => {
    if (!sessionId) return;
    setStarting(true);
    try {
      await startQrAttendance(sessionId);
      setOpen(true);
    } catch (err: unknown) {
      toast.error("QR yoklama açılamadı", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setStarting(false);
    }
  }, [sessionId]);

  /** Tur kapanır (efekt temizliği `finish_qr_attendance` çağırır). */
  const stop = useCallback(() => setOpen(false), []);

  return { open, starting, start, stop };
}
