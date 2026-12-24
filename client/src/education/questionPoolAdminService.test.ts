import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  buildPoolTemplate,
  mapPoolItem,
  parsePoolSheets,
  POOL_TEMPLATE_HEADER,
} from "./questionPoolAdminService";
import type { CurriculumTopic } from "./curriculumService";

const header = [...POOL_TEMPLATE_HEADER] as string[];
const row = (soru: string) => [
  "TYT.MAT.08.02",
  "Orta",
  soru,
  "1",
  "2",
  "3",
  "4",
  "5",
  "C",
  "",
];

describe("parsePoolSheets", () => {
  it("reads the Sorular sheet, skipping the sample and empty rows", () => {
    const result = parsePoolSheets([
      { name: "Konular", table: [["Konu kodu"], ["X"]] },
      {
        name: "Sorular",
        table: [
          header,
          row("Örnek: 2^x = 8 ise x kaçtır? (Bu satırı silin)"),
          ["", "", "", "", "", "", "", "", "", ""],
          row("3^x = 27 ise x?"),
        ],
      },
    ]);
    expect(result).toEqual({
      ok: true,
      rows: [
        {
          satir: 4,
          konu: "TYT.MAT.08.02",
          seviye: "Orta",
          soru: "3^x = 27 ise x?",
          secenekler: ["1", "2", "3", "4", "5"],
          dogru: "C",
          cozum: "",
        },
      ],
    });
  });

  it("matches headers in any order and case", () => {
    const shuffled = ["SORU", "doğru cevap", "a", "b", "c", "d", "e", "konu"];
    const result = parsePoolSheets([
      {
        name: "Sayfa1",
        table: [shuffled, ["Soru?", "B", "1", "2", "3", "4", "5", "Üslü"]],
      },
    ]);
    expect(result.ok && result.rows[0]).toMatchObject({
      soru: "Soru?",
      dogru: "B",
      konu: "Üslü",
      seviye: "",
      cozum: "",
    });
  });

  it("names the missing template columns", () => {
    const result = parsePoolSheets([
      {
        name: "Sorular",
        table: [
          ["Konu", "Soru"],
          ["x", "y"],
        ],
      },
    ]);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toContain("A, B, C, D, E");
  });

  it("refuses more than 200 questions", () => {
    const table = [header];
    for (let i = 0; i < 201; i += 1) table.push(row(`Soru ${i}`));
    const result = parsePoolSheets([{ name: "Sorular", table }]);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toContain("201");
  });
});

describe("buildPoolTemplate", () => {
  it("lists only in-scope, current topics", () => {
    const topic = (over: Partial<CurriculumTopic>): CurriculumTopic => ({
      key: "TYT.MAT.08.02",
      exam: "TYT",
      subject: "Matematik",
      unit: "Üslü",
      topic: "Üslü denklemler",
      sort: 1,
      inScope: true,
      term: null,
      isCustom: false,
      retiredYear: null,
      ...over,
    });
    const bytes = buildPoolTemplate([
      topic({}),
      topic({ key: "TYT.MAT.09.01", inScope: false, topic: "Kapsam dışı" }),
      topic({ key: "TYT.MAT.09.02", retiredYear: 2026, topic: "Eskimiş" }),
    ]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("Üslü denklemler");
    expect(text).not.toContain("Kapsam dışı");
    expect(text).not.toContain("Eskimiş");
  });
});

describe("mapPoolItem", () => {
  it("counts favorites, open reports and difficulty", () => {
    const item = mapPoolItem({
      id: "1",
      content: {
        basamak: "ikiz",
        soru: "Soru",
        secenekler: ["1", "2", "3", "4", "5"],
        dogru: "A",
        cozum: "x",
      },
      model: "kurum",
      created_at: "2026-12-24T00:00:00Z",
      curriculum_topics: { topic: "Üslü denklemler" },
      organization_custom_topics: null,
      question_pool_feedback: [
        {
          favorite: true,
          difficulty: "zor",
          reported_at: null,
          report_resolved_at: null,
        },
        {
          favorite: false,
          difficulty: "zor",
          reported_at: "x",
          report_resolved_at: null,
        },
        {
          favorite: true,
          difficulty: null,
          reported_at: "x",
          report_resolved_at: "y",
        },
      ],
    });
    expect(item).toMatchObject({
      source: "institution",
      topic: "Üslü denklemler",
      favorites: 2,
      openReports: 1,
      difficulty: { kolay: 0, uygun: 0, zor: 2 },
    });
  });
});
