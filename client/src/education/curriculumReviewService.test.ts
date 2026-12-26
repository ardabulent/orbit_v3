import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

const { mapPoolReview, mapSuggestions, SUGGESTION_KIND_EFFECT } =
  await import("./curriculumReviewService");

/** Yeni öğretim yılı (PR D): öneri ve havuz satırlarının okunması. */

describe("mapSuggestions", () => {
  it("takes the topic from the linked list for yok/degisti", () => {
    const [yeni, yok] = mapSuggestions([
      {
        id: "1",
        exam: "TYT",
        subject: "Matematik",
        kind: "yeni",
        unit: "Olasılık",
        topic: "Deney",
        reason: "Programda yeni.",
        model: "claude-sonnet-5-5",
        created_at: "2026-12-24T10:00:00Z",
        curriculum_topics: null,
        organization_custom_topics: null,
      },
      {
        id: "2",
        exam: "TYT",
        subject: "Matematik",
        kind: "yok",
        unit: null,
        topic: null,
        reason: "Yer tutucu.",
        model: "yer-tutucu",
        created_at: "2026-12-24T10:00:00Z",
        curriculum_topics: null,
        organization_custom_topics: { unit: "Kurum", topic: "Hızlı işlem" },
      },
    ]);
    expect(yeni).toMatchObject({
      unit: "Olasılık",
      topic: "Deney",
      placeholder: false,
    });
    expect(yok).toMatchObject({
      unit: "Kurum",
      topic: "Hızlı işlem",
      placeholder: true,
    });
  });

  it("tells the admin what approval does, for every kind", () => {
    for (const text of Object.values(SUGGESTION_KIND_EFFECT)) {
      expect(text).toMatch(/^Onaylarsanız .+\.$/);
    }
  });
});

describe("mapPoolReview", () => {
  it("reads the question, the reason and the target", () => {
    const [row] = mapPoolReview([
      {
        item_id: "a",
        content: {
          basamak: "ikiz",
          kaynak: "kurum",
          soru: "S",
          secenekler: ["1", "2", "3", "4", "5"],
          dogru: "A",
          cozum: "c",
        },
        status: "hidden",
        reason: "tasindi",
        topic_label: "Matematik · Eski",
        target_code: "TYT.MAT.99.02",
        target_label: "Matematik · Yeni",
      },
    ]);
    expect(row).toMatchObject({
      itemId: "a",
      hidden: true,
      reason: "tasindi",
      targetCode: "TYT.MAT.99.02",
    });
    expect(row.question).toMatchObject({ basamak: "ikiz", kurum: true });
  });
});
