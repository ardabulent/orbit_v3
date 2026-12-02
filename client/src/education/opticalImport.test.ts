import { describe, expect, it } from "vitest";
import type { ExamSection } from "./examNetService";
import { parseDat, scoreRows, type OpticalTemplate } from "./opticalDat";
import {
  buildOpticalImport,
  duplicateGroups,
  guessSectionMap,
  keepChosenRows,
  keysFromText,
  unresolvedDuplicates,
} from "./opticalImport";

const section = (
  id: string,
  name: string,
  questionCount: number,
  position: number
) =>
  ({
    id,
    examId: "e",
    subjectId: null,
    name,
    questionCount,
    position,
  }) as ExamSection;

const examSections = [
  section("tr", "Türkçe", 5, 0),
  section("mat", "Matematik", 5, 1),
];

const template: OpticalTemplate = {
  name: { start: 1, end: 25 },
  number: { start: 26, end: 34 },
  booklet: { start: 35, end: 35 },
  sections: [
    { name: "TÜRKÇE", start: 37, questionCount: 5 },
    { name: "Matematik", start: 42, questionCount: 5 },
  ],
  keyRows: { kind: "numberEquals", value: "000000000" },
};

const line = (name: string, number: string, booklet: string, answers: string) =>
  name.padEnd(25) + number.padEnd(9) + booklet.padEnd(2) + answers;

const dat = [
  line("ANAHTAR", "000000000", "A", "ABCDE" + "ABCD*"), // son soru iptal
  line("BIR", "990000001", "A", "ABCDE" + "ABCDA"),
  line("IKI", "990000002", "A", "AB*  " + "EEEEE"),
  line("IKI TEKRAR", "990000002", "A", "ABCDE" + "ABCDE"),
  line("YABANCI", "990000099", "A", "ABCDE" + "ABCDE"),
].join("\n");

const students = [
  { studentId: "s1", studentName: "Bir", studentCode: "990000001" },
  { studentId: "s2", studentName: "İki", studentCode: "990000002" },
];

describe("optik aktarma (4.20, 2. parça)", () => {
  it("ders eşlemesi adla yapılır; büyük harf farkı önemsiz", () => {
    expect(guessSectionMap(template.sections, examSections)).toEqual([
      "tr",
      "mat",
    ]);
  });

  it("adlar tutmazsa ve sayılar eşitse sırayla, değilse boş bırakılır", () => {
    expect(
      guessSectionMap([{ name: "TDE" }, { name: "MAT" }], examSections)
    ).toEqual(["tr", "mat"]);
    expect(guessSectionMap([{ name: "TDE" }], examSections)).toEqual([null]);
  });

  it("aynı numaralı satırlar bulunur; seçilmeden aktarma başlamaz, seçilen kalır", () => {
    const rows = parseDat(dat, template).rows;
    expect(duplicateGroups(rows).map(g => g.map(r => r.line))).toEqual([
      [3, 4],
    ]);
    expect(unresolvedDuplicates(rows, {})).toHaveLength(1);
    const kept = keepChosenRows(rows, { "990000002": 4 });
    expect(unresolvedDuplicates(rows, { "990000002": 4 })).toHaveLength(0);
    expect(kept.map(r => r.name)).toEqual(["BIR", "IKI TEKRAR", "YABANCI"]);
  });

  it("sonuç tabloya dolar; iptal herkese doğru, bilinmeyen numara listelenir", () => {
    const parsed = parseDat(dat, template);
    const rows = keepChosenRows(parsed.rows, { "990000002": 3 });
    const summary = buildOpticalImport({
      scored: scoreRows(rows, parsed.keys),
      keys: parsed.keys,
      template,
      sectionMap: ["tr", "mat"],
      examSections,
      students,
      absentStudentIds: new Set(),
    });
    // BİR: Türkçe 5 D; Matematik 4 doğru + iptal = 5 D
    expect(summary.cells["s1|tr"]).toEqual({ correct: "5", wrong: "0" });
    expect(summary.cells["s1|mat"]).toEqual({ correct: "5", wrong: "0" });
    // İKİ (ilk satır): Türkçe 2 D, 1 çift işaret = yanlış, 2 boş
    expect(summary.cells["s2|tr"]).toEqual({ correct: "2", wrong: "1" });
    expect(summary.invalidMarks).toBe(1);
    expect(summary.cancelledQuestions).toBe(1);
    expect(summary.unknown.map(u => u.number)).toEqual(["990000099"]);
    // .dat dosyasındaki gerçek satır (ara tablonun satırı değil).
    expect(summary.unknown[0].row).toBe(5);
    // Cevap kâğıdı (4.20 C): yalnız tabloya düşen öğrenciler; boş " ",
    // çift işaret "?"; anahtarda iptal "?".
    const sheet = (student: string, section: string) =>
      summary.answerSheets.sheets.find(
        x => x.studentId === student && x.sectionId === section
      )?.answers;
    expect(sheet("s1", "tr")).toBe("ABCDE");
    expect(sheet("s2", "tr")).toBe("AB?  ");
    expect(summary.answerSheets.sheets.map(x => x.studentId)).not.toContain(
      "s99"
    );
    expect(
      summary.answerSheets.keys.find(k => k.sectionId === "mat")?.answers
    ).toBe("ABCD?");
    expect(summary.answerSheets.keys).toHaveLength(2);
  });

  it("eşlenmemiş ders sonuca girmez ve adıyla bildirilir", () => {
    const parsed = parseDat(dat, template);
    const summary = buildOpticalImport({
      scored: scoreRows(
        keepChosenRows(parsed.rows, { "990000002": 4 }),
        parsed.keys
      ),
      keys: parsed.keys,
      template,
      sectionMap: ["tr", null],
      examSections,
      students,
      absentStudentIds: new Set(),
    });
    expect(summary.cells["s1|mat"]).toBeUndefined();
    expect(summary.unmappedSections).toEqual(["Matematik"]);
  });

  it("elle anahtar: boş kitapçık atlanır, boş soru iptal sayılır", () => {
    const keys = keysFromText(template, {
      A: ["ABCDE", "ABC-E"],
      B: ["", ""],
    });
    expect(Object.keys(keys)).toEqual(["A"]);
    expect(keys.A[1]).toEqual(["A", "B", "C", "?", "E"]);
  });

  it("anahtarsız dosyada herkes değerlendirilemeyenlere düşer", () => {
    const parsed = parseDat(dat, { ...template, keyRows: { kind: "none" } });
    const summary = buildOpticalImport({
      scored: scoreRows(keepChosenRows(parsed.rows, { "990000002": 3 }), {}),
      keys: {},
      template,
      sectionMap: ["tr", "mat"],
      examSections,
      students,
      absentStudentIds: new Set(),
    });
    // Şablon "anahtar dosyada yok" dediği için 000000000 satırı da öğrenci sayılır.
    expect(summary.unscored).toHaveLength(4);
    expect(Object.keys(summary.cells)).toHaveLength(0);
  });
});
