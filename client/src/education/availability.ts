import type { UnavailableRange } from "./availabilityService";
import { weekDayToIso, type WeekDay } from "./weekDays";

/**
 * Uygunluğun saf hesapları (U2): ders ile "uygun değilim" aralığı kesişiyor
 * mu. Sunucudaki `internal_lesson_minutes` ile aynı kural: bitişi yazılmamış
 * ders tek dakikalık sayılır. Yalnız ekran içindir; uyarının asıl kaynağı
 * `schedule_entry_warnings`.
 */

export function toMinutes(time: string): number {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

function lessonSpan(
  startsAt: string,
  endsAt?: string | null
): [number, number] {
  const start = toMinutes(startsAt);
  return [start, endsAt ? toMinutes(endsAt) : start + 1];
}

/** Yarı açık aralıklar [a, b) ve [c, d) kesişiyor mu. */
function overlaps([a, b]: [number, number], [c, d]: [number, number]) {
  return a < d && c < b;
}

export function rangeCoversLesson(
  range: Pick<UnavailableRange, "day" | "startsAt" | "endsAt">,
  lesson: { day: WeekDay; time: string; endsAt?: string | null }
): boolean {
  if (weekDayToIso(lesson.day) !== range.day) return false;
  return overlaps(
    [toMinutes(range.startsAt), toMinutes(range.endsAt)],
    lessonSpan(lesson.time, lesson.endsAt)
  );
}

/** Aralıklardan birine düşen derslerin kimlikleri. */
export function lessonsOutsideAvailability(
  ranges: readonly UnavailableRange[],
  lessons: readonly {
    id?: string;
    day: WeekDay;
    time: string;
    endsAt?: string | null;
  }[]
): Set<string> {
  const result = new Set<string>();
  for (const lesson of lessons) {
    if (!lesson.id) continue;
    if (ranges.some(range => rangeCoversLesson(range, lesson))) {
      result.add(lesson.id);
    }
  }
  return result;
}

const DAY_NAMES = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
] as const;

/** "Salı 13:00–18:00" */
export function rangeLabel(
  range: Pick<UnavailableRange, "day" | "startsAt" | "endsAt">
): string {
  return `${DAY_NAMES[range.day - 1]} ${range.startsAt}–${range.endsAt}`;
}
