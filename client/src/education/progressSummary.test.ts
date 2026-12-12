import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc: vi.fn() } }));

import {
  hasNoProgressData,
  progressSentences,
  readProgressFacts,
  type ProgressFacts,
} from "./progressSummary";

const empty: ProgressFacts = {
  nets: [],
  attendance: { lessons: 0, present: 0, late: 0, absent: 0 },
  homework: { expected: 0, submitted: 0 },
  targetNet: null,
};

const exam = (net: number, average: number | null = null) => ({
  name: "D",
  date: "2026-12-01",
  net,
  average,
  scope: "class" as const,
});

const texts = (facts: ProgressFacts) =>
  progressSentences(facts).map(s => `${s.tone}: ${s.text}`);

describe("progressSentences", () => {
  it("writes a falling trend and the gap to the class average", () => {
    expect(
      texts({ ...empty, nets: [exam(52), exam(47), exam(40.5, 51)] })
    ).toEqual([
      "warning: Son 3 denemede net düşüyor: 52 → 47 → 40,5.",
      "warning: Son denemede sınıf ortalamasının 10,5 net altında (40,5 · ortalama 51).",
    ]);
  });

  it("praises a rising trend, a personal best and a near target", () => {
    expect(
      texts({
        ...empty,
        nets: [exam(40), exam(43), exam(46)],
        targetNet: 50,
      })
    ).toEqual([
      "positive: Son 3 denemede net yükseliyor: 40 → 43 → 46.",
      "positive: Son denemedeki 46 net, son 3 denemenin en iyisi.",
      "positive: Hedef nete 4 net kaldı (46 / hedef 50).",
    ]);
  });

  it("uses the attention list limits for attendance and homework", () => {
    expect(
      texts({
        ...empty,
        attendance: { lessons: 10, present: 6, late: 1, absent: 3 },
        homework: { expected: 5, submitted: 2 },
      })
    ).toEqual([
      "warning: Son 4 haftada devam %70 (7/10 ders).",
      "warning: Son 4 haftada ödevlerin 2/5 kadarı teslim edildi.",
    ]);
    // Eşiğin altındaki örneklem (4 ders, 2 ödev) cümle üretmez.
    expect(
      texts({
        ...empty,
        attendance: { lessons: 4, present: 1, late: 0, absent: 3 },
        homework: { expected: 2, submitted: 0 },
      })
    ).toEqual([]);
    expect(
      texts({
        ...empty,
        attendance: { lessons: 8, present: 7, late: 1, absent: 0 },
        homework: { expected: 3, submitted: 3 },
      })
    ).toEqual([
      "positive: Son 4 haftada hiç devamsızlık yok (8 ders).",
      "positive: Son 4 haftada bütün ödevler teslim edildi (3 ödev).",
    ]);
  });

  it("names the weakest topic with enough questions", () => {
    const sentences = progressSentences(empty, [
      {
        subject: "Türkçe",
        topic: "Paragraf",
        questions: 10,
        correct: 9,
        wrong: 1,
        blank: 0,
        exams: 1,
      },
      {
        subject: "Türkçe",
        topic: "Dil Bilgisi",
        questions: 10,
        correct: 3,
        wrong: 5,
        blank: 2,
        exams: 1,
      },
      {
        subject: "Türkçe",
        topic: "Yazım",
        questions: 2,
        correct: 0,
        wrong: 2,
        blank: 0,
        exams: 1,
      },
    ]);
    expect(sentences).toEqual([
      {
        tone: "warning",
        text: "En zayıf konu Dil Bilgisi (Türkçe): 10 soruda %30 doğru.",
      },
    ]);
  });

  it("stays quiet for small changes", () => {
    expect(texts({ ...empty, nets: [exam(50), exam(52, 50)] })).toEqual([]);
  });
});

describe("readProgressFacts", () => {
  it("reads the server shape and null", () => {
    expect(readProgressFacts(null)).toBeNull();
    const facts = readProgressFacts({
      nets: [
        {
          name: "D1",
          date: "2026-12-05",
          net: 57.75,
          average: null,
          scope: "organization",
        },
      ],
      attendance: { lessons: 1, present: 1, late: 0, absent: 0 },
      homework: { expected: 0, submitted: 0 },
      target_net: "60",
    });
    expect(facts?.nets[0]).toEqual({
      name: "D1",
      date: "2026-12-05",
      net: 57.75,
      average: null,
      scope: "organization",
    });
    expect(facts?.targetNet).toBe(60);
    expect(hasNoProgressData(empty)).toBe(true);
    expect(facts && hasNoProgressData(facts)).toBe(false);
  });
});
