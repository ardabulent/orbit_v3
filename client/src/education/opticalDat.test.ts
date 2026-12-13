import { describe, expect, it } from "vitest";
import { buildNetImport } from "./netImport";
import {
  OPTICAL_RULES,
  columnField,
  marksFromText,
  parseDat,
  pickKey,
  readMark,
  scoreRows,
  scoreSection,
  scoredRowsToTable,
  templateProblem,
  type OpticalTemplate,
} from "./opticalDat";

/**
 * Uydurma .dat satırları (gerçek kişi yok). Düzen, araştırmada görülen
 * yaygın biçim: ad 1–25, numara 26–34, kitapçık 35, cevaplar 37'den.
 */
const line = (name: string, number: string, booklet: string, answers: string) =>
  name.padEnd(25) + number.padEnd(9) + booklet.padEnd(2) + answers;

const template: OpticalTemplate = {
  name: { start: 1, end: 25 },
  number: { start: 26, end: 34 },
  booklet: { start: 35, end: 35 },
  sections: [
    { name: "Türkçe", start: 37, questionCount: 5 },
    { name: "Matematik", start: 42, questionCount: 5 },
  ],
  keyRows: { kind: "numberEquals", value: "000000000" },
};

const dat = [
  line("ANAHTAR A", "000000000", "A", "ABCDE" + "EDCBA"),
  line("ANAHTAR B", "000000000", "B", "EDCBA" + "ABCDE"),
  line("DENEME BIR", "990000001", "A", "ABCDE" + "EDCBA"), // tam
  line("DENEME IKI", "990000002", "B", "EDCBA" + "ABCDA"), // 9 D, 1 Y
  line("DENEME UC", "990000003", "A", "AB*  " + "EDC  "), // çift işaret + boş
  line("DENEME DORT", "990000004", " ", "ABCDE" + "EDCBA"), // kitapçık yok
].join("\r\n");

describe("optik .dat okuma (4.20, 2026-12-02)", () => {
  it("şık, boş ve geçersiz işaret ayrılır; küçük harf kabul edilir", () => {
    expect(["a", "E", " ", "-", ".", "*", "F"].map(c => readMark(c))).toEqual([
      "A",
      "E",
      "",
      "",
      "",
      "?",
      "?",
    ]);
  });

  it("numarası 000000000 olan satırlar kitapçık anahtarı olur, öğrenci sayılmaz", () => {
    const parsed = parseDat(dat, template);
    expect(Object.keys(parsed.keys).sort()).toEqual(["A", "B"]);
    expect(parsed.keys.A[0].join("")).toBe("ABCDE");
    expect(parsed.rows.map(r => r.number)).toEqual([
      "990000001",
      "990000002",
      "990000003",
      "990000004",
    ]);
    expect(parsed.rows[0].name).toBe("DENEME BIR");
  });

  it("her öğrenci kendi kitapçığının anahtarıyla değerlendirilir", () => {
    const parsed = parseDat(dat, template);
    const scored = scoreRows(parsed.rows, parsed.keys);
    expect(scored[0].scores.map(s => s.correct)).toEqual([5, 5]);
    expect(scored[1].scores[1]).toMatchObject({ correct: 4, wrong: 1 });
  });

  it("çift işaret yanlış sayılır ve ayrıca sayılır; boş boş kalır", () => {
    const parsed = parseDat(dat, template);
    const [, , uc] = scoreRows(parsed.rows, parsed.keys);
    expect(uc.scores[0]).toMatchObject({
      correct: 2,
      wrong: 1,
      invalid: 1,
      blank: 2,
    });
  });

  it("birden çok anahtar varken kitapçığı okunamayan öğrenci değerlendirilmez", () => {
    const parsed = parseDat(dat, template);
    const dort = scoreRows(parsed.rows, parsed.keys)[3];
    expect(dort.scores).toEqual([]);
    expect(dort.problem).toContain("Kitapçık türü okunamadı");
  });

  it("tek anahtar varsa kitapçık harfinden bağımsız herkese uygulanır", () => {
    expect(pickKey({ A: [["A"]] }, "")).toEqual([["A"]]);
    expect(pickKey({ A: [["A"]], B: [["B"]] }, "")).toBeNull();
  });

  it("ekrandaki kural notu kodla aynı şeyi söyler", () => {
    expect(OPTICAL_RULES.join(" ")).toContain(
      "İptal edilen soru herkese doğru"
    );
    expect(OPTICAL_RULES.join(" ")).toContain("yanlış sayılır");
    expect(scoreSection(["?"], ["A"])).toMatchObject({ wrong: 1, invalid: 1 });
    expect(scoreSection(["B"], ["?"])).toMatchObject({ correct: 1 });
  });

  it("anahtarda iptal edilen soru herkese doğru sayılır", () => {
    expect(scoreSection(["", "B", "C"], ["?", "B", "A"])).toMatchObject({
      correct: 2,
      wrong: 1,
      blank: 0,
      cancelled: 1,
    });
  });

  it("anahtar ilk satırlardan da okunabilir; kısa satır boş sayılıp uyarılır", () => {
    const parsed = parseDat(
      [
        line("", "", "A", "ABCDEABCDE"),
        line("KISA", "990000009", "A", "AB"),
      ].join("\n"),
      { ...template, keyRows: { kind: "firstLines", count: 1 } }
    );
    expect(parsed.keys.A).toBeDefined();
    expect(parsed.rows[0].answers[0]).toEqual(["A", "B", "", "", ""]);
    expect(parsed.problems[0].message).toContain("sonundaki sorular eksik");
  });

  it("önizleme her sütunun hangi alana düştüğünü bilir", () => {
    expect(columnField(template, 1)).toEqual({ kind: "name" });
    expect(columnField(template, 30)).toEqual({ kind: "number" });
    expect(columnField(template, 35)).toEqual({ kind: "booklet" });
    expect(columnField(template, 36)).toBeNull();
    expect(columnField(template, 43)).toEqual({
      kind: "section",
      index: 1,
      question: 2,
    });
  });

  it("elle yazılan dizi: '-' ve boşluk boş, eksik soru boş", () => {
    expect(marksFromText("AB-d", 6)).toEqual(["A", "B", "", "D", "", ""]);
  });

  it("şablon denetimi çakışan aralığı ve kitapçıksız çoklu anahtarı yakalar", () => {
    expect(templateProblem(template)).toBeNull();
    expect(
      templateProblem({
        ...template,
        sections: [{ name: "Türkçe", start: 30, questionCount: 5 }],
      })
    ).toContain("çakışıyor");
    expect(
      templateProblem({
        ...template,
        booklet: null,
        keyRows: { kind: "firstLines", count: 2 },
      })
    ).toContain("kitapçık");
  });

  it("sonuç Excel aktarmanın eşleştirmesinden geçer: numara eşleşir, bilinmeyen listelenir", () => {
    const parsed = parseDat(dat, template);
    const table = scoredRowsToTable(
      scoreRows(parsed.rows, parsed.keys),
      template
    );
    const result = buildNetImport({
      table,
      mapping: {
        headerRow: 0,
        numberColumn: 0,
        nameColumn: 1,
        sections: {
          tr: { correct: 2, wrong: 3 },
          mat: { correct: 4, wrong: 5 },
        },
      },
      sections: [
        { id: "tr", name: "Türkçe", questionCount: 5 },
        { id: "mat", name: "Matematik", questionCount: 5 },
      ] as never,
      students: [
        { studentId: "s1", studentName: "Bir", studentCode: "990000001" },
      ],
      absentStudentIds: new Set(),
    });
    expect(result.cells["s1|tr"]).toEqual({ correct: "5", wrong: "0" });
    expect(result.unknown.map(u => u.number)).toEqual([
      "990000002",
      "990000003",
    ]);
  });
});
