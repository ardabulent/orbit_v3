import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import { compareSheet } from "./answerSheetService";
import { scoreSection, readMark } from "./opticalDat";

describe("cevap kâğıdı karşılaştırması (4.20 C)", () => {
  it("doğru, yanlış, boş, çift işaret, iptal", () => {
    const rows = compareSheet("AB ?C", "AC?BD".replace("?", "?"));
    expect(rows.map(r => r.status)).toEqual([
      "correct",
      "wrong",
      "cancelled",
      "invalid",
      "wrong",
    ]);
    expect(rows[1]).toMatchObject({ number: 2, given: "B", right: "C" });
  });

  it("anahtar görünmüyorsa durum yok, yalnız verilen cevap", () => {
    expect(compareSheet("AB", null).map(r => r.status)).toEqual([null, null]);
  });

  it("ekrandaki sayım değerlendirmeyle aynı (iptal doğruya, çift işaret yanlışa)", () => {
    const answers = "AB ?CE";
    const key = "AC?BCD";
    const rows = compareSheet(answers, key);
    const count = (s: string) => rows.filter(r => r.status === s).length;
    const score = scoreSection(
      Array.from(answers).map(c => readMark(c)),
      Array.from(key).map(c => (c === "?" ? "?" : readMark(c)))
    );
    expect(count("correct") + count("cancelled")).toBe(score.correct);
    expect(count("wrong") + count("invalid")).toBe(score.wrong);
    expect(count("blank")).toBe(score.blank);
  });
});
