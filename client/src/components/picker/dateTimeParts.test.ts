import { describe, expect, it } from "vitest";
import {
  formatTime,
  isDayAllowed,
  isoDay,
  minuteOptions,
  monthGridDays,
  parseIsoDay,
  parseTime,
} from "./dateTimeParts";

describe("telefondaki tarih seçicisi (2026-12-23)", () => {
  it("gün metni yerel güne ve geri çevrilir; bozuk değer boş sayılır", () => {
    expect(isoDay(parseIsoDay("2026-12-23") as Date)).toBe("2026-12-23");
    expect(parseIsoDay("")).toBeNull();
    expect(parseIsoDay("2026-13-40")).toBeNull();
  });

  it("ay ızgarası pazartesi başlar, pazar biter, ayın bütün günlerini taşır", () => {
    const days = monthGridDays(new Date(2026, 11, 1)).map(isoDay);
    expect(days[0]).toBe("2026-11-30"); // pazartesi
    expect(days.at(-1)).toBe("2027-01-03"); // pazar
    expect(days.length % 7).toBe(0);
    expect(days).toContain("2026-12-31");
  });

  it("en erken ve en geç gün dahil", () => {
    expect(isDayAllowed("2026-12-23", "2026-12-23", undefined)).toBe(true);
    expect(isDayAllowed("2026-12-22", "2026-12-23", undefined)).toBe(false);
    expect(isDayAllowed("2026-12-24", undefined, "2026-12-23")).toBe(false);
  });
});

describe("telefondaki saat seçicisi (2026-12-23)", () => {
  it("saat metni okunur ve yazılır; saniye atılır", () => {
    expect(parseTime("09:00:00")).toEqual({ hour: 9, minute: 0 });
    expect(parseTime("25:00")).toBeNull();
    expect(formatTime({ hour: 7, minute: 5 })).toBe("07:05");
  });

  it("dakikalar varsayılan 5'er; adım saniyeyle verilir; uymayan kayıtlı dakika korunur", () => {
    expect(minuteOptions(undefined, null)).toHaveLength(12);
    expect(minuteOptions(900, null)).toEqual([0, 15, 30, 45]);
    expect(minuteOptions(undefined, 7)).toContain(7);
  });
});
