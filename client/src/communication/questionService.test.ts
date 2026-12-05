import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  QUESTION_BODY_MAX,
  remainingText,
  validateAnswer,
  validateQuestion,
} from "./questionService";

describe("soru formu denetimleri", () => {
  it("kime, öğretmen ve metin ister", () => {
    expect(validateQuestion(null, null, "x")).toBe(
      "Soruyu kime soracağınızı seçin."
    );
    expect(validateQuestion("teacher", null, "x")).toBe("Öğretmeni seçin.");
    expect(validateQuestion("institution", null, "   ")).toBe(
      "Sorunuzu yazın."
    );
    expect(
      validateQuestion("institution", null, "Telafi ne zaman?")
    ).toBeNull();
  });

  it("500 karakteri aşan soruyu reddeder", () => {
    expect(
      validateQuestion("institution", null, "a".repeat(QUESTION_BODY_MAX))
    ).toBeNull();
    expect(
      validateQuestion("institution", null, "a".repeat(QUESTION_BODY_MAX + 1))
    ).toBe("Soru en fazla 500 karakter olabilir.");
  });

  it("boş cevabı reddeder", () => {
    expect(validateAnswer("  ")).toBe("Cevabı yazın.");
    expect(validateAnswer("Cumartesi.")).toBeNull();
  });

  it("kalan hakkı ve sınırı söyler", () => {
    expect(remainingText({ remaining: 3, dailyLimit: 5 })).toBe(
      "Bugün 3 soru hakkınız kaldı (günde 5)."
    );
    expect(remainingText({ remaining: 0, dailyLimit: 5 })).toBe(
      "Bugünkü soru hakkınız doldu (günde 5). Yarın yeniden soru sorabilirsiniz."
    );
  });
});
