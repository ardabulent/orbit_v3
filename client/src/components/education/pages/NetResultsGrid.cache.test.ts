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
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({ identity: { userId: "u-1", organizationId: "org-1" } }),
}));

import { educationKeys } from "@/education/queries/educationKeys";
import type { ExamSection } from "@/education/examNetService";
import { NetResultsGrid } from "./NetResultsGrid";

const sections = [
  {
    id: "sec-1",
    examId: "exam-1",
    name: "Türkçe",
    questionCount: 40,
    position: 1,
  },
] as unknown as ExamSection[];

function render() {
  const client = new QueryClient();
  // Deneme daha önce açılmış: ders listesi ve sonuçlar önbellekte hazır.
  client.setQueryData([...educationKeys.examSheet("org-1", "exam-1"), "net"], {
    sections,
    cells: { "s-1|sec-1": { correct: "31", wrong: "4" } },
    absences: new Map(),
    averages: new Map(),
  });
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(NetResultsGrid, {
        examId: "exam-1",
        netPenalty: 4,
        students: [
          { studentId: "s-1", studentName: "Deniz Kaya", score: null },
        ],
        canEdit: true,
        organizationId: "org-1",
      })
    )
  );
}

describe("Deneme sonuç tablosu önbellekten açılır (2026-12-01)", () => {
  it("ikinci açılışta ders sütunları ve kayıtlı D/Y önbellekten çizilir, iskelette kalmaz", () => {
    const html = render();
    expect(html).toContain("Türkçe");
    expect(html).toContain("Deniz Kaya");
    expect(html).toContain('value="31"');
    expect(html).toContain('value="4"');
  });
});
