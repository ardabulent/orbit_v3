import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMETABLE,
  timetablePeriods,
  timetableProblem,
  weeklyCapacity,
} from "./timetable";

describe("timetablePeriods", () => {
  it("ders, teneffüs ve öğle arasıyla bir günün saatlerini üretir", () => {
    const periods = timetablePeriods({
      ...DEFAULT_TIMETABLE,
      lessonsPerDay: 4,
      lunchAfter: 2,
      lunchMinutes: 50,
    });
    expect(periods).toEqual([
      { index: 1, startsAt: "09:00", endsAt: "09:40" },
      { index: 2, startsAt: "09:50", endsAt: "10:30" },
      { index: 3, startsAt: "11:20", endsAt: "12:00" },
      { index: 4, startsAt: "12:10", endsAt: "12:50" },
    ]);
  });

  it("geçersiz çizelgede boş liste döner", () => {
    expect(timetablePeriods({ ...DEFAULT_TIMETABLE, days: [] })).toEqual([]);
  });
});

describe("timetableProblem", () => {
  it("varsayılan çizelgede sorun yok", () => {
    expect(timetableProblem(DEFAULT_TIMETABLE)).toBeNull();
  });

  it("gece yarısını geçen çizelgeyi reddeder", () => {
    expect(
      timetableProblem({
        ...DEFAULT_TIMETABLE,
        firstStartsAt: "20:00",
        lessonMinutes: 60,
      })
    ).toMatch(/gece yarısını/);
  });

  it("son dersten sonraki öğle arasını reddeder", () => {
    expect(
      timetableProblem({
        ...DEFAULT_TIMETABLE,
        lunchAfter: 8,
        lunchMinutes: 50,
      })
    ).toMatch(/iki ders arasında/);
  });
});

describe("weeklyCapacity", () => {
  it("gün sayısı çarpı günlük ders", () => {
    expect(weeklyCapacity(DEFAULT_TIMETABLE)).toBe(48);
  });
});
