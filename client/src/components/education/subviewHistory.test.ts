import { describe, expect, it } from "vitest";
import { historyStateWith, sectionFromHistoryState } from "./sectionHistory";
import { stateWithSubview, subviewMarkOf } from "./subviewHistory";

describe("sekme içi alt görünüm geçmişi (2026-12-02)", () => {
  it("alt görünüm işareti sekme kaydını korur", () => {
    const state = stateWithSubview(historyStateWith(null, "Sınavlar"), ":r1:");
    expect(subviewMarkOf(state)).toBe(":r1:");
    // Sekme geçmişi aynı kayıttan sekmeyi okumaya devam eder.
    expect(sectionFromHistoryState(state, ["Sınavlar"])).toBe("Sınavlar");
  });

  it("işaretsiz ya da bozuk kayıtta işaret yok", () => {
    expect(subviewMarkOf(null)).toBeNull();
    expect(subviewMarkOf({ orbitSection: "Sınavlar" })).toBeNull();
    expect(subviewMarkOf({ orbitSubview: 7 })).toBeNull();
  });
});
