import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

(globalThis as unknown as { React: typeof React }).React = React;

vi.mock("@/auth/runtime", () => ({ isDemoMode: false }));
vi.mock("@/education/trDate", async importOriginal => ({
  ...(await importOriginal<typeof import("@/education/trDate")>()),
  getOrbitToday: () => "2026-09-29",
}));

import type { ExamListItem } from "@/education/examNetService";
import { AssessmentsPage } from "./AssessmentsPage";
import {
  defaultExamKind,
  defaultTrialScoring,
  examKindOf,
  splitExams,
} from "./examSections";

const exam = (over: Partial<ExamListItem>): ExamListItem => ({
  id: "e",
  name: "Sınav",
  examDate: "2026-09-29",
  maxScore: null,
  netPenalty: null,
  classId: "c1",
  className: "12-A",
  subjectName: null,
  resultCount: null,
  average: null,
  ...over,
});

const rows = [
  exam({
    id: "past",
    name: "TYT Deneme 1",
    examDate: "2026-09-20",
    netPenalty: 4,
    resultCount: 24,
    average: 61.25,
  }),
  exam({ id: "far", name: "Yazılı 2", examDate: "2026-10-15" }),
  exam({
    id: "today",
    name: "LGS Deneme",
    examDate: "2026-09-29",
    netPenalty: 3,
  }),
];

describe("Sınavlar listesi (2026-09-28, C-07)", () => {
  it("yaklaşan en yakın önce; bugünkü sınav yaklaşandır, geçmiş ayrı", () => {
    const { upcoming, past } = splitExams(rows, "2026-09-29");
    expect(upcoming.map(r => r.id)).toEqual(["today", "far"]);
    expect(past.map(r => r.id)).toEqual(["past"]);
  });

  it("öğretmen listeyi görür; netli sınav rozeti, sonuç sayısı ve ortalama yazılır", () => {
    const html = renderToStaticMarkup(
      createElement(AssessmentsPage, {
        role: "teacher",
        onNavigate: vi.fn(),
        exams: rows,
        organizationId: "org-1",
      })
    );
    expect(html).toContain("Yaklaşan");
    expect(html).toContain("Geçmiş");
    expect(html).toContain("Net · YKS");
    expect(html).toContain("Net · LGS");
    expect(html).toContain("24 sonuç");
    expect(html).toContain("Ort. 61,25 net");
    // "Yeni sınav" yalnız başlıkta — bir sınavın düğmesi gibi durmaz.
    expect(html.match(/Yeni sınav/g)?.length).toBe(1);
  });

  it("liste boşsa 'Henüz sınav kaydı yok'", () => {
    const html = renderToStaticMarkup(
      createElement(AssessmentsPage, {
        role: "admin",
        onNavigate: vi.fn(),
        exams: [],
      })
    );
    expect(html).toContain("Henüz sınav kaydı yok");
  });
});

describe("Deneme ve okul sınavı ayrımı (4.12, 2026-11-30)", () => {
  const karma = [
    ...rows,
    exam({
      id: "yazili1",
      name: "Matematik 1. Yazılı",
      examDate: "2026-09-10",
    }),
  ];

  it("netli sınav deneme, tek puanlı sınav okul sınavıdır", () => {
    expect(examKindOf({ netPenalty: 4 })).toBe("trial");
    expect(examKindOf({ netPenalty: 3 })).toBe("trial");
    expect(examKindOf({ netPenalty: null })).toBe("school");
  });

  it("açılışta deneme sekmesi; yalnız okul sınavı varsa okul sekmesi", () => {
    expect(defaultExamKind(karma)).toBe("trial");
    expect(defaultExamKind([exam({ netPenalty: null })])).toBe("school");
    expect(defaultExamKind([])).toBe("trial");
  });

  it("yeni denemenin puanlaması kurumun son denemesinden: LGS kurumunda LGS", () => {
    expect(
      defaultTrialScoring([
        exam({ netPenalty: 4, examDate: "2026-09-01" }),
        exam({ netPenalty: 3, examDate: "2026-09-20" }),
      ])
    ).toBe("3");
    expect(defaultTrialScoring([exam({ netPenalty: null })])).toBe("4");
  });

  it("iki sekme sayılarıyla çizilir; deneme sekmesinde yazılı görünmez", () => {
    const html = renderToStaticMarkup(
      createElement(AssessmentsPage, {
        role: "admin",
        onNavigate: vi.fn(),
        exams: karma,
        organizationId: "org-1",
      })
    );
    expect(html).toContain("Deneme sınavları");
    expect(html).toContain("Okul sınavları");
    expect(html).toMatch(/Deneme sınavları<span[^>]*>2<\/span>/);
    expect(html).toMatch(/Okul sınavları<span[^>]*>2<\/span>/);
    expect(html).toContain("TYT Deneme 1");
    expect(html).not.toContain("Matematik 1. Yazılı");
    expect(html).not.toContain("Yazılı 2");
  });

  it("yalnız okul sınavı olan kurumda açılışta okul sekmesi seçilir", () => {
    const html = renderToStaticMarkup(
      createElement(AssessmentsPage, {
        role: "admin",
        onNavigate: vi.fn(),
        exams: [exam({ id: "y", name: "Fizik Quiz" })],
        organizationId: "org-1",
      })
    );
    expect(html).toContain("Fizik Quiz");
    expect(html).toMatch(/aria-selected="true"[^>]*>Okul sınavları/);
  });
});
