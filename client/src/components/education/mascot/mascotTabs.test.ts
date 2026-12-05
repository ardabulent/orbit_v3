import { describe, expect, it } from "vitest";
import { mascotTabForNotification } from "./mascotEvents";
import { canAskQuestions, mascotTabs, receivesQuestions } from "./mascotTabs";

describe("maskot sekmeleri", () => {
  it("rol başına karar 2026-12-05'teki sekmeleri verir", () => {
    expect(mascotTabs("student", false)).toEqual(["faq", "ask", "mine"]);
    expect(mascotTabs("parent", false)).toEqual(["faq", "ask", "mine"]);
    expect(mascotTabs("teacher", false)).toEqual(["faq", "incoming"]);
    expect(mascotTabs("admin", true)).toEqual(["incoming", "faq-edit"]);
    expect(mascotTabs("admin", false)).toEqual(["faq"]);
  });

  it("yalnız öğrenci ve veli sorar; öğretmen ve şubesiz yönetici alır", () => {
    expect(canAskQuestions("student")).toBe(true);
    expect(canAskQuestions("teacher")).toBe(false);
    expect(receivesQuestions("teacher", false)).toBe(true);
    expect(receivesQuestions("admin", true)).toBe(true);
    expect(receivesQuestions("admin", false)).toBe(false);
    expect(receivesQuestions("student", false)).toBe(false);
  });

  it("soru bildirimi gelen sorulara, cevap bildirimi sorularıma götürür", () => {
    expect(mascotTabForNotification("question")).toBe("incoming");
    expect(mascotTabForNotification("answer")).toBe("mine");
    expect(mascotTabForNotification("homework")).toBeNull();
  });
});
