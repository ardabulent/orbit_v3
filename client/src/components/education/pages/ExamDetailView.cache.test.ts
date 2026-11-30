import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

(globalThis as unknown as { React: typeof React }).React = React;

vi.mock("@/auth/runtime", () => ({ isDemoMode: false }));
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

import { educationKeys } from "@/education/queries/educationKeys";
import type { ExamSheet, LatestExamDetail } from "@/education/examService";
import { ExamDetailView } from "./ExamDetailView";

const exam: LatestExamDetail = {
  id: "exam-1",
  name: "Matematik 1. Yazılı",
  examDate: "2026-11-18",
  maxScore: 100,
  classId: "class-1",
  className: "12-A",
  participantCount: 1,
};

const sheet: ExamSheet = {
  exam: {
    id: "exam-1",
    organizationId: "org-1",
    classId: "class-1",
    className: "12-A",
    subjectId: null,
    subjectName: null,
    name: exam.name,
    examDate: exam.examDate,
    maxScore: 100,
  },
  students: [
    { studentId: "s-1", studentName: "Deniz Kaya", score: 85 },
    { studentId: "s-2", studentName: "Ece Kaya", score: null },
  ],
};

function render(liveParticipantCount?: number | null) {
  const client = new QueryClient();
  // Sınav daha önce açılmış: çizelge önbellekte hazır.
  client.setQueryData(educationKeys.examSheet("org-1", "exam-1"), {
    sheet,
    absences: new Map(),
  });
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(ExamDetailView, {
        role: "admin",
        onNavigate: vi.fn(),
        organizationId: "org-1",
        exam,
        embedded: true,
        liveParticipantCount,
      })
    )
  );
}

describe("Sınav detayı önbellekten açılır (4.12, 2026-11-30)", () => {
  it("ikinci açılışta tablo önbellekteki öğrencilerle dolar, 'Öğrenci bulunamadı' demez", () => {
    const html = render();
    expect(html).toContain("Deniz Kaya");
    expect(html).toContain("Ece Kaya");
    expect(html).not.toContain("Öğrenci bulunamadı");
  });

  it("başlıktaki katılımcı sayısı listeden canlı okunur", () => {
    expect(render(2)).toContain("2 katılımcı");
    expect(render()).toContain("1 katılımcı");
  });
});
