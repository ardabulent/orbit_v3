import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

const { stepLabel } = await import("./aiSimilarQuestionsService");

/**
 * Kurum soruları Kolay/Orta/Zor yazar; yapay zekânın benzer soruları basamak
 * adlarını korur (kurum sahibi, 2026-12-24).
 */
describe("stepLabel", () => {
  it("uses levels for institution questions", () => {
    expect(stepLabel({ basamak: "ikiz", kurum: true })).toBe("Kolay");
    expect(stepLabel({ basamak: "baglam", kurum: true })).toBe("Orta");
    expect(stepLabel({ basamak: "zor", kurum: true })).toBe("Zor");
  });

  it("keeps step names for AI questions and nothing without a step", () => {
    expect(stepLabel({ basamak: "ikiz" })).toBe("Aynı kalıp");
    expect(stepLabel({})).toBeNull();
  });
});
