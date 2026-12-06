import type { IsoWeekDay } from "./weekDays";

/**
 * Kurumun ders saatleri çizelgesi (U3a, karar 2026-12-06) ve ondan çıkan
 * ders saatleri. Sunucudaki `set_lesson_timetable` ile aynı kural: öğle arası
 * `lunchAfter`. dersten sonraki teneffüsün yerine geçer.
 */
export type LessonTimetable = {
  days: IsoWeekDay[];
  /** "HH:MM" */
  firstStartsAt: string;
  lessonMinutes: number;
  breakMinutes: number;
  lessonsPerDay: number;
  /** Kaçıncı dersten sonra öğle arası; yoksa null. */
  lunchAfter: number | null;
  lunchMinutes: number;
};

export type LessonPeriod = {
  /** 1'den başlar. */
  index: number;
  startsAt: string;
  endsAt: string;
};

export const DEFAULT_TIMETABLE: LessonTimetable = {
  days: [1, 2, 3, 4, 5, 6],
  firstStartsAt: "09:00",
  lessonMinutes: 40,
  breakMinutes: 10,
  lessonsPerDay: 8,
  lunchAfter: null,
  lunchMinutes: 0,
};

function toMinutes(time: string): number {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Bir günün ders saatleri. Çizelge geçersizse boş liste. */
export function timetablePeriods(timetable: LessonTimetable): LessonPeriod[] {
  if (timetableProblem(timetable)) return [];
  const periods: LessonPeriod[] = [];
  let cursor = toMinutes(timetable.firstStartsAt);
  for (let index = 1; index <= timetable.lessonsPerDay; index += 1) {
    const end = cursor + timetable.lessonMinutes;
    periods.push({ index, startsAt: toTime(cursor), endsAt: toTime(end) });
    cursor =
      end +
      (timetable.lunchAfter === index
        ? timetable.lunchMinutes
        : timetable.breakMinutes);
  }
  return periods;
}

/** Haftada kaç ders saati var (gün × günlük ders). */
export function weeklyCapacity(timetable: LessonTimetable): number {
  return timetable.days.length * timetable.lessonsPerDay;
}

/**
 * Kaydetmeden önce kullanıcıya gösterilecek sorun; yoksa null. Sunucu aynı
 * kuralları yine denetler.
 */
export function timetableProblem(timetable: LessonTimetable): string | null {
  const {
    days,
    firstStartsAt,
    lessonMinutes,
    breakMinutes,
    lessonsPerDay,
    lunchAfter,
    lunchMinutes,
  } = timetable;
  if (days.length === 0) return "En az bir gün seçin.";
  if (!/^\d{2}:\d{2}/.test(firstStartsAt)) return "İlk dersin saatini yazın.";
  if (
    !Number.isInteger(lessonMinutes) ||
    lessonMinutes < 20 ||
    lessonMinutes > 120
  )
    return "Ders süresi 20 ile 120 dakika arasında olmalı.";
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 60)
    return "Teneffüs 0 ile 60 dakika arasında olmalı.";
  if (
    !Number.isInteger(lessonsPerDay) ||
    lessonsPerDay < 1 ||
    lessonsPerDay > 14
  )
    return "Günde 1 ile 14 arasında ders olabilir.";
  if (lunchAfter !== null) {
    if (lunchAfter < 1 || lunchAfter > lessonsPerDay - 1)
      return "Öğle arası iki ders arasında olmalı.";
    if (lunchMinutes < breakMinutes || lunchMinutes > 180)
      return "Öğle arası teneffüsten kısa ya da 180 dakikadan uzun olamaz.";
  }
  const total =
    toMinutes(firstStartsAt) +
    lessonsPerDay * lessonMinutes +
    (lessonsPerDay - 1) * breakMinutes +
    (lunchAfter === null ? 0 : lunchMinutes - breakMinutes);
  if (total > 24 * 60 - 1)
    return "Son ders gece yarısını geçiyor; ders sayısını ya da süreleri azaltın.";
  return null;
}
