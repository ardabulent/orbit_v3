import { describe, expect, it } from "vitest";
import {
  mapOverviewTrends,
  trimTrailingEmptyWeeks,
} from "./overviewTrendsService";

describe("Genel Bakış eğilimi (GH2)", () => {
  it("sunucunun sayı ve metin olarak gönderdiği değerleri sayıya çevirir", () => {
    const view = mapOverviewTrends({
      attendance: [{ week_start: "2026-11-30", records: 10, rate: 90 }],
      exams: [
        {
          exam_id: "e1",
          name: "TYT Deneme 1",
          exam_date: "2026-12-01",
          students: 2,
          average_net: "37.50",
        },
      ],
      payments: [{ month: "2026-12-01", collected: "1500.00", due: 3000 }],
    });
    expect(view.exams[0].averageNet).toBe(37.5);
    expect(view.payments[0]).toEqual({
      month: "2026-12-01",
      collected: 1500,
      due: 3000,
    });
    expect(mapOverviewTrends(null)).toEqual({
      attendance: [],
      exams: [],
      payments: [],
    });
  });

  it("sondaki kayıtsız haftaları atar, aradaki tatil haftası kalır", () => {
    const rows = [
      { weekStart: "a", records: 5, rate: 90 },
      { weekStart: "b", records: 0, rate: null },
      { weekStart: "c", records: 5, rate: 80 },
      { weekStart: "d", records: 0, rate: null },
    ];
    expect(trimTrailingEmptyWeeks(rows).map(r => r.weekStart)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});
