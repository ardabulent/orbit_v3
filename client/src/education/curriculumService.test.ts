import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

const { curriculumChanges, mapCurriculum } =
  await import("./curriculumService");

const rows = mapCurriculum([
  {
    key: "TYT.MAT.08.01",
    exam: "TYT",
    subject: "Matematik",
    unit: "Üslü Sayılar",
    topic: "Üs kuralları",
    sort: 10,
    in_scope: true,
    term: null,
    is_custom: false,
    retired_year: null,
  },
  {
    key: "TYT.MAT.08.02",
    exam: "TYT",
    subject: "Matematik",
    unit: "Üslü Sayılar",
    topic: "Üslü denklemler",
    sort: 20,
    in_scope: false,
    term: 2,
    is_custom: false,
    retired_year: null,
  },
  {
    key: "K:1",
    exam: "DIGER",
    subject: "Rehberlik",
    unit: "Çalışma",
    topic: "Zaman yönetimi",
    sort: 1000000,
    in_scope: true,
    term: 7,
    is_custom: true,
    retired_year: null,
  },
]);

describe("müfredat", () => {
  it("geçersiz dönem dönemsiz okunur", () => {
    expect(rows.map(row => row.term)).toEqual([null, 2, null]);
  });

  it("yalnız gerçekten değişen ulusal konular kaydedilir", () => {
    const edits = new Map([
      ["TYT.MAT.08.01", { inScope: false, term: null }],
      ["TYT.MAT.08.02", { inScope: false, term: 2 as const }],
      ["K:1", { inScope: false, term: null }],
    ]);
    expect(curriculumChanges(rows, edits)).toEqual([
      { code: "TYT.MAT.08.01", inScope: false, term: null },
    ]);
  });
});
