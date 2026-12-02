import { describe, expect, it } from "vitest";
import { netOf } from "./examNetService";
import { isNetExam, netKindLabel, netRuleText } from "./examScoring";
import {
  choiceOf,
  examKindOf,
  penaltyOf,
} from "@/components/education/pages/examSections";

describe("yanlış götürmeyen kurum içi sınav (ceza 0, 2026-12-02)", () => {
  it("ceza 0 netli sınavdır; yalnız boş ceza tek puandır", () => {
    expect(isNetExam(0)).toBe(true);
    expect(isNetExam(4)).toBe(true);
    expect(isNetExam(null)).toBe(false);
    expect(isNetExam(undefined)).toBe(false);
  });

  it("ekran önizlemesi veritabanıyla aynı: ceza 0'da yanlış düşmez", () => {
    expect(netOf(12, 6, 0)).toBe(12);
    expect(netOf(12, 6, 4)).toBe(10.5);
    expect(netOf(12, 6, 3)).toBe(10);
  });

  it("etiket ve kural cümlesi", () => {
    expect(netKindLabel(0)).toBe("Kurum içi");
    expect(netKindLabel(3)).toBe("LGS");
    expect(netKindLabel(4)).toBe("YKS");
    expect(netRuleText(0)).toBe("yanlış doğruyu götürmez");
    expect(netRuleText(4)).toBe("4 yanlış 1 doğruyu götürür");
  });

  it("formda seçim gidip gelir: 0 tek puana dönüşmez", () => {
    expect(choiceOf(0)).toBe("0");
    expect(penaltyOf("0")).toBe(0);
    expect(choiceOf(null)).toBe("score");
    expect(choiceOf(3)).toBe("3");
  });

  it("kurum içi sınav Okul sınavları sekmesinde, YKS/LGS denemeleri Deneme'de", () => {
    expect(examKindOf({ netPenalty: 0 })).toBe("school");
    expect(examKindOf({ netPenalty: null })).toBe("school");
    expect(examKindOf({ netPenalty: 4 })).toBe("trial");
  });
});
