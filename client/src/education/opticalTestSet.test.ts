import { describe, expect, it } from "vitest";
import type { ExamSection } from "./examNetService";
import { decodeCsv } from "./importFile";
import {
  parseDat,
  scoreRows,
  usesByteColumns,
  type OpticalTemplate,
} from "./opticalDat";
import { buildOpticalImport } from "./opticalImport";

/**
 * T5 optik test seti (ana plan adım 9, 2026-12-13). Okuyucudan okuyucuya
 * değişen biçimler: kodlama (Windows-1254, UTF-8 karakter ya da bayt
 * hizalı), satır sonu, sondaki boşlukların silinmesi, rakamla yazılan şık,
 * A/B kitapçığı, iptal soru, çift işaret ve 500 öğrencilik dosya.
 *
 * Bütün satırlar uydurmadır, gerçek kişi yoktur. Düzen başlangıç
 * şablonununki: ad 1–25, numara 26–34, kitapçık 35, cevaplar 37'den.
 */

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

const KEY_A = "ABCDE" + "EDCBA";
const KEY_B = "EDCBA" + "ABCDE";

const line = (name: string, number: string, booklet: string, answers: string) =>
  name.padEnd(25) + number.padEnd(9) + booklet.padEnd(2) + answers;

/** Ad alanını BAYTLA dolduran UTF-8 okuyucu. */
const byteLine = (
  name: string,
  number: string,
  booklet: string,
  answers: string
) => {
  const bytes = new TextEncoder().encode(name).length;
  return (
    name +
    " ".repeat(25 - bytes) +
    number.padEnd(9) +
    booklet.padEnd(2) +
    answers
  );
};

/** Windows-1254 baytları (TextEncoder yalnız UTF-8 yazar). */
const CP1254: Record<string, number> = {
  Ç: 0xc7,
  Ğ: 0xd0,
  İ: 0xdd,
  Ö: 0xd6,
  Ş: 0xde,
  Ü: 0xdc,
  ç: 0xe7,
  ğ: 0xf0,
  ı: 0xfd,
  ö: 0xf6,
  ş: 0xfe,
  ü: 0xfc,
};
const cp1254 = (text: string) =>
  new Uint8Array(
    Array.from(text, ch => {
      const code = CP1254[ch] ?? ch.charCodeAt(0);
      if (code > 0x7f && !(ch in CP1254)) throw new Error(`kodlanamaz: ${ch}`);
      return code;
    })
  ).buffer;

const utf8 = (text: string) => new TextEncoder().encode(text).buffer;

const TURKISH = [
  ["ŞÜKRÜ ÇAĞLAYAN", "990000001", "A", KEY_A], // tam
  ["İPEK ÖZGÜR", "990000002", "B", KEY_B], // tam
  ["ILGIN GÜNEŞ", "990000003", "A", "ABCDA" + "EDCBA"], // 9 D 1 Y
];

const expectTurkishRows = (text: string) => {
  const parsed = parseDat(text, template);
  expect(parsed.rows.map(r => [r.name, r.number, r.booklet])).toEqual(
    TURKISH.map(([name, number, booklet]) => [name, number, booklet])
  );
  const scored = scoreRows(parsed.rows, parsed.keys);
  expect(scored.map(r => r.scores.map(s => `${s.correct}/${s.wrong}`))).toEqual(
    [
      ["5/0", "5/0"],
      ["5/0", "5/0"],
      ["4/1", "5/0"],
    ]
  );
  return parsed;
};

const keyLines = [
  line("ANAHTAR A", "000000000", "A", KEY_A),
  line("ANAHTAR B", "000000000", "B", KEY_B),
];

describe("T5 optik test seti: okuyucu biçimleri", () => {
  it("Windows-1254 dosyada Türkçe adlar doğru, sütunlar kaymaz", () => {
    const text = [
      ...keyLines,
      ...TURKISH.map(r => line(r[0], r[1], r[2], r[3])),
    ].join("\r\n");
    const parsed = expectTurkishRows(decodeCsv(cp1254(text)));
    expect(parsed.notes).toEqual([]);
    expect(parsed.problems).toEqual([]);
  });

  it("UTF-8, karakterle hizalı: Türkçe adlar doğru", () => {
    const text = [
      ...keyLines,
      ...TURKISH.map(r => line(r[0], r[1], r[2], r[3])),
    ].join("\n");
    const parsed = expectTurkishRows(decodeCsv(utf8("﻿" + text)));
    expect(parsed.notes).toEqual([]);
  });

  it("UTF-8, baytla hizalı: sütunlar baytla okunur ve not düşülür", () => {
    const text = [
      ...keyLines,
      ...TURKISH.map(r => byteLine(r[0], r[1], r[2], r[3])),
    ].join("\n");
    const parsed = expectTurkishRows(decodeCsv(utf8(text)));
    expect(parsed.notes[0]).toContain("bayt genişliğiyle");
    expect(parsed.problems).toEqual([]);
  });

  it("bayt mı karakter mi: eşitlikte karakter seçilir, ASCII dosya etkilenmez", () => {
    expect(usesByteColumns(keyLines)).toBe(false);
    expect(usesByteColumns([])).toBe(false);
    const mixed = TURKISH.map(r => line(r[0], r[1], r[2], r[3]));
    expect(usesByteColumns([...keyLines, ...mixed])).toBe(false);
  });

  it("satır sonu CRLF, LF ya da yalnız CR olabilir", () => {
    const rows = [...keyLines, line("BIR", "990000001", "A", KEY_A)];
    for (const eol of ["\r\n", "\n", "\r"]) {
      const parsed = parseDat(rows.join(eol) + eol, template);
      expect(parsed.rows.map(r => r.number)).toEqual(["990000001"]);
      expect(Object.keys(parsed.keys).sort()).toEqual(["A", "B"]);
    }
  });

  it("sondaki boşlukları silinmiş satırlar tek uyarıda toplanır, boş sayılır", () => {
    const parsed = parseDat(
      [
        ...keyLines,
        line("BIR", "990000001", "A", "ABC").trimEnd(),
        line("IKI", "990000002", "A", "ABCDE" + "ED").trimEnd(),
        line("UC", "990000003", "A", KEY_A),
      ].join("\n"),
      template
    );
    expect(parsed.problems).toHaveLength(1);
    expect(parsed.problems[0]).toEqual({
      line: 3,
      message: expect.stringContaining("2 satırın sonundaki sorular eksik"),
    });
    const scored = scoreRows(parsed.rows, parsed.keys);
    expect(scored[0].scores.map(s => `${s.correct}/${s.blank}`)).toEqual([
      "3/2",
      "0/5",
    ]);
  });

  it("numarası bile yarım kalan satır kendi satırında uyarılır", () => {
    const parsed = parseDat(
      [...keyLines, "KESIK SATIR              9900"].join("\n"),
      template
    );
    expect(parsed.problems[0].line).toBe(3);
    expect(parsed.problems[0].message).toContain("Satır şablondan kısa");
  });

  it("şıklar rakamla yazılmışsa 1=A … 5=E okunur, 0 boş; not düşülür", () => {
    const parsed = parseDat(
      [
        line("ANAHTAR", "000000000", "", "12345" + "54321"),
        line("BIR", "990000001", "", "12345" + "54300"),
      ].join("\n"),
      { ...template, booklet: null }
    );
    expect(parsed.notes).toEqual([expect.stringContaining("1=A")]);
    expect(parsed.keys[""][0]).toEqual(["A", "B", "C", "D", "E"]);
    const [row] = scoreRows(parsed.rows, parsed.keys);
    expect(row.scores.map(s => `${s.correct}/${s.wrong}/${s.blank}`)).toEqual([
      "5/0/0",
      "3/0/2",
    ]);
    expect(row.scores.every(s => s.cancelled === 0)).toBe(true);
  });

  it("harfle yazılmış dosyada rakam geçersiz işarettir (rakam kipi açılmaz)", () => {
    const parsed = parseDat(
      [
        line("ANAHTAR", "000000000", "A", KEY_A),
        line("BIR", "990000001", "A", "1BCDE" + "EDCBA"),
      ].join("\n"),
      template
    );
    expect(parsed.notes).toEqual([]);
    const [row] = scoreRows(parsed.rows, parsed.keys);
    expect(row.scores[0]).toMatchObject({ correct: 4, wrong: 1, invalid: 1 });
  });

  it("anahtarında hiç şık okunamayan ders uyarılır (yanlış şablon herkese tam puan vermesin)", () => {
    const parsed = parseDat(
      [
        line("ANAHTAR", "000000000", "A", "ABCDE" + "#####"),
        line("BIR", "990000001", "A", KEY_A),
      ].join("\n"),
      template
    );
    expect(parsed.problems).toEqual([
      {
        line: 1,
        message: expect.stringContaining(
          "Matematik: anahtarda hiç şık okunamadı"
        ),
      },
    ]);
  });

  it("anahtar ilk satırlardan okunurken baştaki boş satır sayılmaz", () => {
    const parsed = parseDat(
      ["", line("", "", "", KEY_A), line("BIR", "990000001", "", KEY_A)].join(
        "\n"
      ),
      { ...template, booklet: null, keyRows: { kind: "firstLines", count: 1 } }
    );
    expect(parsed.keys[""]).toBeDefined();
    expect(parsed.rows.map(r => r.number)).toEqual(["990000001"]);
  });
});

describe("T5 optik test seti: değerlendirme kuralları", () => {
  const dat = [
    line("ANAHTAR A", "000000000", "A", "AB*DE" + "EDCB "), // 2 iptal
    line("ANAHTAR B", "000000000", "b", KEY_B), // küçük harf kitapçık
    line("A KITAPCIK", "990000001", "A", "AXCDE" + "EDCBA"),
    line("B KITAPCIK", "990000002", "b", KEY_B),
    line("KITAPCIKSIZ", "990000003", " ", KEY_A),
    line("CIFT ISARET", "990000004", "A", "*BCD*" + "     "),
  ].join("\n");
  const parsed = parseDat(dat, template);
  const scored = scoreRows(parsed.rows, parsed.keys);
  const byNumber = (n: string) => scored.find(r => r.number === n)!;

  it("A ve B kitapçığı kendi anahtarıyla; küçük harf kitapçık büyük harfe çevrilir", () => {
    expect(Object.keys(parsed.keys).sort()).toEqual(["A", "B"]);
    expect(byNumber("990000002").scores.map(s => s.correct)).toEqual([5, 5]);
  });

  it("iptal soru (* ya da boş) herkese doğru, kaç tane olduğu sayılır", () => {
    const a = byNumber("990000001");
    // Türkçe: X geçersiz (yanlış), C iptal → doğru; Matematik: son iptal.
    expect(a.scores[0]).toMatchObject({ correct: 4, wrong: 1, cancelled: 1 });
    expect(a.scores[1]).toMatchObject({ correct: 5, cancelled: 1 });
  });

  it("çift işaret yanlış ve ayrıca sayılır; boş bırakılan boş kalır", () => {
    const c = byNumber("990000004");
    expect(c.scores[0]).toMatchObject({
      correct: 3, // B, D ve iptal C
      wrong: 2,
      invalid: 2,
    });
    // Matematik: 4 boş + 1 iptal (iptal herkese doğru).
    expect(c.scores[1]).toMatchObject({ correct: 1, blank: 4 });
  });

  it("iki anahtar varken kitapçığı okunamayan öğrenci değerlendirilmez", () => {
    expect(byNumber("990000003").problem).toContain("Kitapçık türü okunamadı");
  });
});

describe("T5 optik test seti: 500 öğrenci", () => {
  const N = 500;
  const CHOICES = "ABCDE";
  /** Belirlenimli sahte rastgele: her koşuda aynı dosya. */
  const rng = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const sections = [
    { name: "Türkçe", questionCount: 40 },
    { name: "Matematik", questionCount: 40 },
    { name: "Fen", questionCount: 20 },
    { name: "Sosyal", questionCount: 20 },
  ];
  let start = 37;
  const bigTemplate: OpticalTemplate = {
    ...template,
    sections: sections.map(s => {
      const placed = { ...s, start };
      start += s.questionCount;
      return placed;
    }),
  };
  const total = 120;
  const random = rng(2026);
  const randomKey = () =>
    Array.from({ length: total }, () => CHOICES[Math.floor(random() * 5)]).join(
      ""
    );
  const keys: Record<string, string> = { A: randomKey(), B: randomKey() };
  // Her öğrenci için beklenen doğru/yanlış/boş ayrıca hesaplanır.
  const expected: { correct: number[]; wrong: number[] }[] = [];
  const studentLines: string[] = [];
  for (let i = 0; i < N; i++) {
    const booklet = i % 2 ? "B" : "A";
    const key = keys[booklet];
    let answers = "";
    const correct = sections.map(() => 0);
    const wrong = sections.map(() => 0);
    let q = 0;
    sections.forEach((s, si) => {
      for (let k = 0; k < s.questionCount; k++, q++) {
        const r = random();
        if (r < 0.6) {
          answers += key[q];
          correct[si]++;
        } else if (r < 0.85) {
          answers += CHOICES[(CHOICES.indexOf(key[q]) + 1) % 5];
          wrong[si]++;
        } else if (r < 0.95) {
          answers += " ";
        } else {
          answers += "*";
          wrong[si]++;
        }
      }
    });
    expected.push({ correct, wrong });
    // Numara 9 hane, baştaki sıfırlar dahil; ad Türkçe harfli.
    studentLines.push(
      line(
        `ÖĞRENCİ ŞÜKÜR ${i + 1}`,
        String(100000000 + i + 1).slice(1),
        booklet,
        answers
      ).trimEnd()
    );
  }
  const text = [
    line("ANAHTAR A", "000000000", "A", keys.A),
    line("ANAHTAR B", "000000000", "B", keys.B),
    ...studentLines,
  ].join("\r\n");
  const examSections: ExamSection[] = sections.map((s, position) => ({
    id: `sec${position}`,
    examId: "e",
    subjectId: null,
    name: s.name,
    questionCount: s.questionCount,
    position,
  }));
  // Okulda numara sıfırsız kayıtlı: "1", "2", … (sayıca eşleşmeli).
  const students = Array.from({ length: N }, (_, i) => ({
    studentId: `s${i + 1}`,
    studentName: `Öğrenci ${i + 1}`,
    studentCode: String(i + 1),
  }));

  it("Windows-1254 dosya okunur, her öğrencinin her dersi doğru hesaplanır, 2 saniyenin altında", () => {
    const began = performance.now();
    const parsed = parseDat(decodeCsv(cp1254(text)), bigTemplate);
    const scored = scoreRows(parsed.rows, parsed.keys);
    const summary = buildOpticalImport({
      scored,
      keys: parsed.keys,
      template: bigTemplate,
      sectionMap: examSections.map(s => s.id),
      examSections,
      students,
      absentStudentIds: new Set(),
    });
    const elapsed = performance.now() - began;

    expect(parsed.rows).toHaveLength(N);
    expect(parsed.rows[0].name).toBe("ÖĞRENCİ ŞÜKÜR 1");
    expect(summary.matchedStudents).toBe(N);
    expect(summary.unknown).toEqual([]);
    expect(summary.unscored).toEqual([]);
    for (let i = 0; i < N; i++) {
      sections.forEach((_, si) => {
        expect(summary.cells[`s${i + 1}|sec${si}`]).toEqual({
          correct: String(expected[i].correct[si]),
          wrong: String(expected[i].wrong[si]),
        });
      });
    }
    expect(summary.answerSheets.sheets).toHaveLength(N * sections.length);
    expect(summary.answerSheets.keys).toHaveLength(2 * sections.length);
    // Ölçüm (2026-12-13, geliştirici makinesi): ~130 ms. CI daha yavaş
    // olabilir diye sınır bol; aşılırsa eşleştirmede karesel bir döngü
    // büyümüş demektir.
    expect(elapsed).toBeLessThan(2000);
  });
});
