import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentAttendanceWeeks } from "./studentAttendanceWeeks";

const fromMock = vi.fn();

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    from: (table: string) => fromMock(table),
  },
}));

/** PostgREST zincirini taklit eder; çağrıları kaydeder, sonucu verir. */
function chain(result: { data: unknown; error: unknown }) {
  const calls: [string, unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const name of ["select", "eq", "in"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, args]);
      return builder;
    };
  }
  builder.then = (resolve: (value: unknown) => unknown) => resolve(result);
  return { builder, calls };
}

// T3 sorgu turu 5 (2026-12-18): Haftalık Rapor'un devam sayıları sayaçtan okunur.
describe("loadStudentAttendanceWeeks (attendance_weekly_counts)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("yalnız istenen haftalar; sınıf satırları haftaya toplanır; boş hafta sıfır", async () => {
    const { builder, calls } = chain({
      data: [
        {
          week_start: "2026-12-14",
          present_count: 3,
          late_count: 1,
          absent_count: 0,
          excused_count: 0,
        },
        {
          week_start: "2026-12-14",
          present_count: 2,
          late_count: 0,
          absent_count: 1,
          excused_count: 1,
        },
      ],
      error: null,
    });
    fromMock.mockReturnValue(builder);

    const weeks = await loadStudentAttendanceWeeks("org", "ogr", [
      "2026-12-14",
      "2026-12-07",
    ]);

    expect(fromMock).toHaveBeenCalledWith("attendance_weekly_counts");
    expect(calls).toContainEqual(["eq", ["organization_id", "org"]]);
    expect(calls).toContainEqual(["eq", ["student_id", "ogr"]]);
    expect(calls).toContainEqual([
      "in",
      ["week_start", ["2026-12-07", "2026-12-14"]],
    ]);
    expect(weeks).toEqual([
      { weekStart: "2026-12-07", present: 0, late: 0, absent: 0, excused: 0 },
      { weekStart: "2026-12-14", present: 5, late: 1, absent: 1, excused: 1 },
    ]);
  });

  it("hata yutulmaz (K-22)", async () => {
    const { builder } = chain({ data: null, error: { message: "boom" } });
    fromMock.mockReturnValue(builder);
    await expect(
      loadStudentAttendanceWeeks("org", "ogr", ["2026-12-14"])
    ).rejects.toThrow();
  });

  it("hafta yoksa veritabanına gitmez", async () => {
    expect(await loadStudentAttendanceWeeks("org", "ogr", [])).toEqual([]);
    expect(fromMock).not.toHaveBeenCalled();
  });
});
