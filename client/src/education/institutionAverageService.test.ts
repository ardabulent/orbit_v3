import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc: vi.fn() } }));

import {
  institutionComparison,
  readInstitutionAverages,
} from "./institutionAverageService";
import type { ExamAverage } from "./reportService";

const netExam: ExamAverage = {
  examId: "a",
  examName: "Kurum Geneli Deneme",
  examDate: "2026-11-28",
  isNet: true,
  averageNet: 47.8,
  resultCount: 5,
};
const scoredExam: ExamAverage = {
  examId: "b",
  examName: "Yazılı",
  examDate: "2026-12-01",
  isNet: false,
  averagePercent: 70,
  resultCount: 5,
};

describe("institutionComparison", () => {
  it("pairs report exams with institution averages and skips the rest", () => {
    const rows = institutionComparison(
      [netExam, scoredExam, { ...netExam, examId: "c" }],
      readInstitutionAverages([
        {
          exam_id: "a",
          scope: "organization",
          result_count: 8,
          average_net: "52.69",
          average_percent: null,
        },
        {
          exam_id: "b",
          scope: "branch",
          result_count: 4,
          average_net: null,
          average_percent: null,
        },
      ])
    );
    expect(rows.map(r => [r.exam.examId, r.difference])).toEqual([
      ["a", -4.89],
      // 5'ten az sonuç: kurum ortalaması yok, fark da yok.
      ["b", null],
    ]);
    expect(rows[1].institution.scope).toBe("branch");
  });

  it("ignores malformed rows", () => {
    expect(readInstitutionAverages(null)).toEqual([]);
    expect(readInstitutionAverages([{ scope: "organization" }])).toEqual([]);
  });
});
