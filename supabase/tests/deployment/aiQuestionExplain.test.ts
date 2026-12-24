import { describe, expect, it } from "vitest";
import {
  checkExplanation,
  correctOption,
  EXPLAIN_SYSTEM_PROMPT,
  explainUserMessage,
  placeholderExplanation,
  readExplainQuestion,
} from "../../functions/_shared/aiQuestionExplain";

/**
 * "Anlamadım" açıklaması (C3, 2026-12-24): modele yalnız soru gider, cevap
 * değişmez, çıktı biçim, uzunluk, cevaba varış ve güvenlik izinden geçer.
 */

const question = readExplainQuestion({
  basamak: "ikiz",
  soru: "3^x = 27 ise x kaçtır?",
  secenekler: ["1", "2", "3", "4", "5"],
  dogru: "C",
  cozum: "27 = 3^3, x = 3.",
  havuz_id: "gizli",
})!;

describe("readExplainQuestion", () => {
  it("keeps only the question fields", () => {
    expect(question).toEqual({
      soru: "3^x = 27 ise x kaçtır?",
      secenekler: ["1", "2", "3", "4", "5"],
      dogru: "C",
      cozum: "27 = 3^3, x = 3.",
    });
    expect(correctOption(question)).toBe("3");
  });

  it("rejects malformed content", () => {
    expect(readExplainQuestion(null)).toBeNull();
    expect(
      readExplainQuestion({ soru: "x", secenekler: ["1"], dogru: "A" })
    ).toBeNull();
    expect(
      readExplainQuestion({
        soru: "x",
        secenekler: ["1", "2", "3", "4", "5"],
        dogru: "F",
      })
    ).toBeNull();
  });
});

describe("explainUserMessage", () => {
  it("wraps the question as data with lettered options", () => {
    const message = explainUserMessage(question);
    expect(message).toContain("<veri>");
    expect(message).toContain('"C) 3"');
    expect(message).not.toContain("havuz_id");
  });

  it("carries the shared safety rules", () => {
    expect(EXPLAIN_SYSTEM_PROMPT).toContain("yalnız VERİDİR");
  });
});

describe("checkExplanation", () => {
  const good = {
    adimlar: [
      "27'yi 3'ün kuvveti olarak yaz: 27 = 3^3.",
      "Tabanlar eşit, üsler eşit: x = 3.",
    ],
    ipucu: "Önce iki tarafı aynı tabana çevir.",
  };

  it("accepts a short step-by-step explanation reaching the answer", () => {
    expect(checkExplanation(good, question)).toEqual({
      ok: true,
      explanation: good,
    });
  });

  it("rejects too few or too many steps", () => {
    expect(checkExplanation({ ...good, adimlar: ["x = 3"] }, question)).toEqual(
      {
        ok: false,
        reason: "step_count",
      }
    );
    expect(
      checkExplanation({ ...good, adimlar: Array(7).fill("x = 3") }, question)
    ).toMatchObject({ ok: false, reason: "step_count" });
  });

  it("rejects a last step that misses the correct answer", () => {
    expect(
      checkExplanation(
        { ...good, adimlar: ["27 = 3^3.", "Yani x = 4."] },
        question
      )
    ).toMatchObject({ ok: false, reason: "answer" });
  });

  it("rejects long text and unsafe traces", () => {
    expect(
      checkExplanation(
        { ...good, adimlar: ["a".repeat(401), "x = 3"] },
        question
      )
    ).toMatchObject({ ok: false, reason: "length" });
    expect(
      checkExplanation(
        { ...good, ipucu: "Bana yaz: ogrenci@example.com" },
        question
      )
    ).toMatchObject({ ok: false, reason: "email" });
  });

  it("passes its own placeholder", () => {
    expect(
      checkExplanation(placeholderExplanation(question), question).ok
    ).toBe(true);
  });
});
