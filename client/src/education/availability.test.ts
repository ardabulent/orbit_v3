import { describe, expect, it } from "vitest";
import {
  lessonsOutsideAvailability,
  rangeCoversLesson,
  rangeLabel,
} from "./availability";
import type { UnavailableRange } from "./availabilityService";

const tuesdayAfternoon: UnavailableRange = {
  id: "r1",
  day: 2,
  startsAt: "13:00",
  endsAt: "18:00",
  note: null,
  lessonCount: 0,
};

describe("U2 uygunluk hesapları", () => {
  it("aralığa düşen dersi bulur, sınırdaki ve başka gündeki dersi bulmaz", () => {
    expect(
      rangeCoversLesson(tuesdayAfternoon, {
        day: "Salı",
        time: "14:00",
        endsAt: "14:40",
      })
    ).toBe(true);
    // 12:20–13:00 aralığın başına değer ama kesişmez.
    expect(
      rangeCoversLesson(tuesdayAfternoon, {
        day: "Salı",
        time: "12:20",
        endsAt: "13:00",
      })
    ).toBe(false);
    expect(
      rangeCoversLesson(tuesdayAfternoon, {
        day: "Salı",
        time: "18:00",
        endsAt: "18:40",
      })
    ).toBe(false);
    expect(
      rangeCoversLesson(tuesdayAfternoon, {
        day: "Çarşamba",
        time: "14:00",
        endsAt: "14:40",
      })
    ).toBe(false);
  });

  it("bitişi yazılmamış ders tek dakika sayılır (sunucuyla aynı)", () => {
    expect(
      rangeCoversLesson(tuesdayAfternoon, { day: "Salı", time: "17:59" })
    ).toBe(true);
    expect(
      rangeCoversLesson(tuesdayAfternoon, { day: "Salı", time: "18:00" })
    ).toBe(false);
  });

  it("uygunluk dışı derslerin kimliklerini toplar", () => {
    const outside = lessonsOutsideAvailability(
      [tuesdayAfternoon],
      [
        { id: "a", day: "Salı", time: "14:00", endsAt: "14:40" },
        { id: "b", day: "Salı", time: "09:00", endsAt: "09:40" },
        { day: "Salı", time: "15:00", endsAt: "15:40" },
      ]
    );
    expect([...outside]).toEqual(["a"]);
  });

  it("aralığı gün adı ve saatle yazar", () => {
    expect(rangeLabel(tuesdayAfternoon)).toBe("Salı 13:00–18:00");
  });
});
