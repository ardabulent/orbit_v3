import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import { startingTemplate, templateProblem } from "./opticalDat";
import { EXAM_TEMPLATES } from "./examNetService";
import {
  templateFromDefinition,
  translateOpticalTemplateError,
} from "./opticalTemplateService";

describe("optik form şablonu saklama (4.20)", () => {
  it("hazır TYT/AYT/LGS başlangıçları tutarlı ve dersler art arda", () => {
    for (const exam of EXAM_TEMPLATES) {
      const template = startingTemplate(exam.sections);
      expect(templateProblem(template), exam.label).toBeNull();
    }
    const tyt = startingTemplate(EXAM_TEMPLATES[0].sections);
    expect(tyt.sections.map(s => s.start)).toEqual([37, 77, 97, 137]);
  });

  it("saklanan tarif geri okunur; bozuk ya da tutarsız tarif null döner", () => {
    const template = startingTemplate([{ name: "Türkçe", questionCount: 40 }]);
    expect(
      templateFromDefinition(JSON.parse(JSON.stringify(template)))
    ).toEqual(template);
    expect(templateFromDefinition({})).toBeNull();
    expect(templateFromDefinition("metin")).toBeNull();
    expect(
      templateFromDefinition({ ...template, keyRows: { kind: "bilinmeyen" } })
    ).toBeNull();
    // Çakışan aralık: biçim doğru ama şablon tutarsız.
    expect(
      templateFromDefinition({
        ...template,
        sections: [{ name: "Türkçe", start: 30, questionCount: 10 }],
      })
    ).toBeNull();
  });

  it("veritabanı hataları Türkçe ve anlaşılır", () => {
    expect(translateOpticalTemplateError({ code: "23505" })).toContain(
      "zaten var"
    );
    expect(translateOpticalTemplateError({ code: "42501" })).toContain(
      "yönetici"
    );
  });
});
