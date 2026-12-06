import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import {
  loadScheduleWarnings,
  type ScheduleWarning,
} from "@/education/availabilityService";
import { weekDayToIso, type WeekDay } from "@/education/weekDays";

/**
 * Ders formunda kaydetmeden önce uyarı (U2, karar 2026-12-06): sınıf,
 * öğretmen ve derslik çakışması (kayıt bunlarla zaten reddedilir) ve
 * öğretmenin uygun olmadığı saat (yalnız uyarı; son söz yöneticinin).
 * Alanlar değiştikçe kısa bir beklemeden sonra sunucuya sorulur.
 */
export function useScheduleFormWarnings(fields: {
  classId: string;
  membershipId: string;
  roomId: string;
  day: WeekDay;
  startsAt: string;
  endsAt: string;
  exceptEntryId: string | null;
}) {
  const input = {
    classId: fields.classId,
    membershipId: fields.membershipId || null,
    roomId: fields.roomId || null,
    day: weekDayToIso(fields.day),
    startsAt: fields.startsAt,
    endsAt: fields.endsAt || null,
    exceptEntryId: fields.exceptEntryId,
  };
  const key = JSON.stringify(input);
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(key), 300);
    return () => window.clearTimeout(timer);
  }, [key]);

  const ready =
    !isDemoMode &&
    Boolean(fields.classId) &&
    /^\d{2}:\d{2}$/.test(fields.startsAt) &&
    (!fields.endsAt || fields.endsAt > fields.startsAt);
  const query = useQuery({
    queryKey: ["education", "scheduleWarnings", settled],
    queryFn: () => loadScheduleWarnings(JSON.parse(settled) as typeof input),
    enabled: ready && settled === key,
    staleTime: 10_000,
  });

  const warnings: ScheduleWarning[] = ready ? (query.data ?? []) : [];
  const blocking = warnings.filter(w => w.kind !== "unavailable").length;
  const summary =
    blocking > 0
      ? "Bu saatte çakışma var (aşağıda)."
      : warnings.length > 0
        ? "Öğretmen bu saatte uygun değil."
        : null;
  return { warnings, failed: ready && query.isError, summary };
}
