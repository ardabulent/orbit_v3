import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

const { AI_INSIGHT_ERROR_TEXT } = await import("./aiInsightService");
const { AI_INSTITUTION_ERROR_TEXT } =
  await import("./aiInstitutionInsightService");
const { AI_SIMILAR_ERROR_TEXT } = await import("./aiSimilarQuestionsService");
const { AI_EXPLAIN_ERROR_TEXT } = await import("./questionExplainService");
const { AI_CURRICULUM_ERROR_TEXT } = await import("./curriculumReviewService");

/**
 * Mesaj kataloğu (2026-12-24, plan A): yapay zekâ sunucu fonksiyonlarının
 * döndürebildiği HER hata kodunun ekranda bir Türkçe karşılığı olmalı.
 * Yeni bir kod eklenip metni unutulursa bu test kırmızı yanar; kullanıcı
 * İngilizce kod ya da genel bir hata görmez.
 */

function codesIn(fn: string): string[] {
  const source = readFileSync(
    resolve(__dirname, `../../../supabase/functions/${fn}/index.ts`),
    "utf8"
  );
  return [
    ...new Set([...source.matchAll(/error: "([a-z_]+)"/g)].map(m => m[1])),
  ];
}

const tables: [string, Record<string, string>][] = [
  ["ai-student-insight", AI_INSIGHT_ERROR_TEXT],
  ["ai-institution-insight", AI_INSTITUTION_ERROR_TEXT],
  ["ai-similar-questions", AI_SIMILAR_ERROR_TEXT],
  ["ai-explain-question", AI_EXPLAIN_ERROR_TEXT],
  ["ai-curriculum-review", AI_CURRICULUM_ERROR_TEXT],
];

describe("yapay zekâ mesaj kataloğu", () => {
  for (const [fn, texts] of tables) {
    it(`${fn}: her hata kodunun Türkçe metni var`, () => {
      const codes = codesIn(fn);
      expect(codes.length).toBeGreaterThan(5);
      const missing = codes.filter(code => !texts[code]?.trim());
      expect(missing).toEqual([]);
    });
  }

  it("metinler Türkçe ve kod sızdırmıyor", () => {
    for (const [, texts] of tables) {
      for (const [code, text] of Object.entries(texts)) {
        expect(text, code).not.toMatch(/[a-z]+_[a-z]+/);
        expect(text, code).toMatch(/[.!?]$/);
      }
    }
  });
});
