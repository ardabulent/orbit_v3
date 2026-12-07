import { describe, expect, it } from "vitest";
import { daysUntil, examLabel, mapExamGoal } from "./examGoalService";

describe("Sınavım kartı (GH8)", () => {
  it("kalan gün İstanbul günleri arasındaki farktır", () => {
    expect(daysUntil("2027-06-19", "2026-12-07")).toBe(194);
    expect(daysUntil("2026-12-07", "2026-12-07")).toBe(0);
    expect(daysUntil("2026-12-06", "2026-12-07")).toBe(-1);
  });

  it("sınav adı: tür + ek bilgi; 'Diğer'de yalnız ad", () => {
    const base = {
      examDate: null,
      targetSchool: null,
      targetProgram: null,
    };
    expect(examLabel({ ...base, examType: "YKS", examName: "Sayısal" })).toBe(
      "YKS · Sayısal"
    );
    expect(examLabel({ ...base, examType: "LGS", examName: null })).toBe("LGS");
    expect(
      examLabel({ ...base, examType: "diger", examName: "Bursluluk" })
    ).toBe("Bursluluk");
  });

  it("sunucunun metin sayılarını sayıya çevirir; boş kart boş döner", () => {
    expect(
      mapExamGoal({
        goal: null,
        target_net: "85.00",
        recent: [{ name: "TYT 1", exam_date: "2026-11-01", net: "60.25" }],
      })
    ).toEqual({
      goal: null,
      targetNet: 85,
      recent: [{ name: "TYT 1", examDate: "2026-11-01", net: 60.25 }],
    });
    expect(mapExamGoal(null)).toEqual({
      goal: null,
      targetNet: null,
      recent: [],
    });
  });
});
