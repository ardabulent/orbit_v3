import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  groupForPrint,
  mistakeSuggestions,
  topicSuggestions,
  withoutTaken,
  translateMistakeError,
  type MistakeEntry,
} from "./mistakeNotebookService";

const entry = (over: Partial<MistakeEntry>): MistakeEntry => ({
  id: "e",
  subjectId: null,
  topic: "",
  note: "",
  status: "review",
  examId: null,
  sectionId: null,
  questionNumber: null,
  givenAnswer: null,
  correctAnswer: null,
  createdAt: "2026-12-03T10:00:00Z",
  examName: null,
  sectionName: null,
  photoPath: null,
  ...over,
});

const base = {
  sections: [
    { id: "mat", name: "Matematik", subject_id: "sub-mat", position: 2 },
    { id: "tr", name: "Türkçe", subject_id: null, position: 1 },
  ],
  exams: [{ id: "x", name: "TYT 7", exam_date: "2026-12-01" }],
};

describe("yanlış defteri önerileri (4.21)", () => {
  it("yanlış, boş ve çift işaret önerilir; doğru ve iptal önerilmez", () => {
    const list = mistakeSuggestions({
      ...base,
      sheets: [
        { exam_id: "x", section_id: "mat", booklet: "A", answers: "AB ?C" },
      ],
      keys: [
        { exam_id: "x", section_id: "mat", booklet: "A", answers: "ACD?C" },
      ],
      existing: [],
    });
    expect(
      list.map(s => [s.questionNumber, s.kind, s.givenAnswer, s.correctAnswer])
    ).toEqual([
      [2, "wrong", "B", "C"],
      [3, "blank", " ", "D"],
    ]);
    expect(list[0]).toMatchObject({
      sectionName: "Matematik",
      subjectId: "sub-mat",
      examName: "TYT 7",
    });
  });

  it("defterde olan soru önerilmez; kitapçığa göre anahtar seçilir; ders sırası korunur", () => {
    const list = mistakeSuggestions({
      ...base,
      sheets: [
        { exam_id: "x", section_id: "mat", booklet: "B", answers: "AA" },
        { exam_id: "x", section_id: "tr", booklet: "B", answers: "AA" },
      ],
      keys: [
        { exam_id: "x", section_id: "mat", booklet: "A", answers: "AA" },
        { exam_id: "x", section_id: "mat", booklet: "B", answers: "BB" },
        { exam_id: "x", section_id: "tr", booklet: "B", answers: "AB" },
      ],
      existing: [entry({ sectionId: "mat", questionNumber: 1 })],
    });
    expect(list.map(s => `${s.sectionId}:${s.questionNumber}`)).toEqual([
      "tr:2",
      "mat:2",
    ]);
  });

  it("anahtarı görünmeyen kâğıttan öneri çıkmaz", () => {
    expect(
      mistakeSuggestions({
        ...base,
        sheets: [
          { exam_id: "x", section_id: "mat", booklet: "A", answers: "AB" },
        ],
        keys: [],
        existing: [],
      })
    ).toEqual([]);
  });

  it("konu önerileri: büyük/küçük harf birleşir, sık kullanılan önce", () => {
    expect(
      topicSuggestions([
        entry({ topic: "Türev" }),
        entry({ topic: "limit" }),
        entry({ topic: "türev" }),
        entry({ topic: " " }),
      ])
    ).toEqual(["Türev", "limit"]);
  });

  it("defterdeki soru güncel kayıtlarla öneriden çıkar", () => {
    const list = mistakeSuggestions({
      ...base,
      sheets: [
        { exam_id: "x", section_id: "mat", booklet: "A", answers: "BB" },
      ],
      keys: [{ exam_id: "x", section_id: "mat", booklet: "A", answers: "AA" }],
      existing: [],
    });
    expect(list).toHaveLength(2);
    expect(
      withoutTaken(list, [entry({ sectionId: "mat", questionNumber: 2 })]).map(
        s => s.questionNumber
      )
    ).toEqual([1]);
  });

  it("hatalar Türkçe", () => {
    expect(translateMistakeError({ code: "23505" })).toContain("zaten");
  });

  it("PDF düzeni: ders > konu, alfabetik; dersiz ve konusuz en sonda; eskiden yeniye", () => {
    const names: Record<string, string> = { m: "Matematik", t: "Türkçe" };
    const groups = groupForPrint(
      [
        entry({
          id: "1",
          subjectId: "t",
          topic: "Paragraf",
          createdAt: "2026-12-02",
        }),
        entry({
          id: "2",
          subjectId: "m",
          topic: "türev",
          createdAt: "2026-12-03",
        }),
        entry({
          id: "3",
          subjectId: "m",
          topic: "Türev",
          createdAt: "2026-12-01",
        }),
        entry({ id: "4", subjectId: "m", topic: "", createdAt: "2026-12-01" }),
        entry({
          id: "5",
          subjectId: null,
          topic: "Genel",
          createdAt: "2026-12-01",
        }),
        entry({
          id: "6",
          subjectId: "m",
          topic: "Limit",
          createdAt: "2026-12-01",
        }),
      ],
      id => (id ? names[id] : null)
    );
    expect(groups.map(g => g.subject)).toEqual([
      "Matematik",
      "Türkçe",
      "Ders seçilmedi",
    ]);
    expect(groups[0].topics.map(t => t.topic)).toEqual([
      "Limit",
      "türev",
      "Konu yazılmadı",
    ]);
    expect(groups[0].topics[1].entries.map(e => e.id)).toEqual(["3", "2"]);
  });
});
