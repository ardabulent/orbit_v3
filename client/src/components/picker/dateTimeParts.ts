import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parse,
  startOfMonth,
  startOfWeek,
} from "date-fns";

/**
 * Telefondaki tarih ve saat seçicisinin hesapları (2026-12-23). Değerler
 * tarayıcının alanıyla aynı biçimdedir: tarih "yyyy-MM-dd", saat "HH:mm".
 */

/** "2026-12-23" → yerel gün; geçersizse `null`. */
export function parseIsoDay(value: string | undefined): Date | null {
  if (!value) return null;
  const day = parse(value, "yyyy-MM-dd", new Date());
  return isValid(day) ? day : null;
}

export function isoDay(day: Date): string {
  return format(day, "yyyy-MM-dd");
}

/** Ay ızgarası: pazartesiden başlayan tam haftalar. */
export function monthGridDays(month: Date): Date[] {
  return eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
}

/** `min`/`max` tarayıcıdaki gibi uçlar dahil; biçim aynı olduğu için metin karşılaştırması yeter. */
export function isDayAllowed(
  value: string,
  min: string | undefined,
  max: string | undefined
): boolean {
  if (min && value < min) return false;
  if (max && value > max) return false;
  return true;
}

export type TimeParts = { hour: number; minute: number };

/** "14:30" ya da "14:30:00" → parçalar; geçersizse `null`. */
export function parseTime(value: string | undefined): TimeParts | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? "");
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function formatTime({ hour, minute }: TimeParts): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * Dakika seçenekleri. Alanın `step`'i saniyedir (tarayıcı kuralı); verilmemişse
 * 5 dakika. Kayıtlı değer adıma uymuyorsa (ör. 14:07) o dakika da listede
 * kalır: açıp kapatınca değer kendiliğinden değişmesin.
 */
export function minuteOptions(
  step: number | string | undefined,
  current: number | null
): number[] {
  const seconds = Number(step);
  const every =
    Number.isFinite(seconds) && seconds >= 60
      ? Math.max(1, Math.round(seconds / 60))
      : 5;
  const minutes: number[] = [];
  for (let minute = 0; minute < 60; minute += every) minutes.push(minute);
  if (current !== null && !minutes.includes(current)) {
    minutes.push(current);
    minutes.sort((a, b) => a - b);
  }
  return minutes;
}
