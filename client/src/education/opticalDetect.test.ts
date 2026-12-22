import { describe, expect, it } from "vitest";
import { parseDat, type OpticalTemplate } from "./opticalDat";
import { detectTemplate } from "./opticalDetect";

/**
 * Optik sihirbazın tahmini (2026-12-23). Gerçek okuyucu dosyası yok
 * (kurum sahibi); okuyucu kılavuzlarında ve T5 test setinde görülen düzenler
 * uydurma satırlarla taklit edilir. Bütün adlar ve numaralar uydurmadır.
 */

const TYT = [
  { name: "Türkçe", questionCount: 40 },
  { name: "Sosyal Bilimler", questionCount: 20 },
  { name: "Temel Matematik", questionCount: 40 },
  { name: "Fen Bilimleri", questionCount: 20 },
];
const SMALL = [
  { name: "Türkçe", questionCount: 10 },
  { name: "Matematik", questionCount: 10 },
];

const NAMES = [
  "AYŞE YILMAZ",
  "MEHMET KARA",
  "ZEYNEP ÖZTÜRK",
  "BURAK ŞAHİN",
  "ELİF DEMİR",
  "OĞUZ ÇELİK",
  "İREM KOÇ",
  "HÜSEYİN AYDIN",
  "SELİN GÜNEŞ",
  "TUNA POLAT",
  "NİSA ARSLAN",
  "KEREM DOĞAN",
];

/** Tekrarlanabilir sözde rastgele şıklar; öğrencilerin bir kısmı boş bırakır. */
function answers(seed: number, count: number, blankEvery = 7): string {
  let x = seed * 9301 + 49297;
  let out = "";
  for (let i = 0; i < count; i++) {
    x = (x * 9301 + 49297) % 233280;
    out += (i + seed) % blankEvery === 0 ? " " : "ABCDE"[x % 5];
  }
  return out;
}

const total = (sections: { questionCount: number }[]) =>
  sections.reduce((s, x) => s + x.questionCount, 0);

/** Detektörün bulduğunun, beklenenle aynı satırları okuduğunu sınar. */
function expectSameReading(
  text: string,
  found: OpticalTemplate,
  expected: OpticalTemplate
) {
  const a = parseDat(text, found);
  const b = parseDat(text, expected);
  expect(a.rows).toEqual(b.rows);
  expect(a.keys).toEqual(b.keys);
}

describe("optik sihirbaz: şablonu örnek dosyadan tahmin", () => {
  it("yaygın düzen: ad 1–25, numara 26–34, kitapçık 35, cevaplar 37'den, anahtar 000000000", () => {
    const line = (name: string, no: string, booklet: string, ans: string) =>
      name.padEnd(25) + no.padEnd(9) + booklet.padEnd(2) + ans;
    const q = total(TYT);
    const text = [
      line("CEVAP ANAHTARI", "000000000", "A", answers(99, q, 1000)),
      line("CEVAP ANAHTARI", "000000000", "B", answers(98, q, 1000)),
      ...NAMES.map((name, i) =>
        line(name, String(100000101 + i), i % 2 ? "B" : "A", answers(i, q))
      ),
    ].join("\r\n");
    const result = detectTemplate(text, TYT);
    expect(result.warnings).toEqual([]);
    expect(result.confident).toBe(true);
    expect(result.template).toMatchObject({
      number: { start: 26, end: 34 },
      booklet: { start: 35, end: 35 },
      keyRows: { kind: "numberEquals", value: "000000000" },
    });
    expect(result.template?.sections.map(s => s.start)).toEqual([
      37, 77, 97, 137,
    ]);
    expect(result.template?.name?.start).toBe(1);
    expect(result.firstStudentIndex).toBe(2);
  });

  it("numara başta, ad sonra, kitapçık cevaplara yapışık", () => {
    const line = (no: string, name: string, booklet: string, ans: string) =>
      no.padEnd(10) + name.padEnd(20) + booklet + ans;
    const q = total(SMALL);
    const text = [
      line("0000000000", "ANAHTAR", "A", answers(50, q, 1000)),
      ...NAMES.map((name, i) =>
        line(String(2024000 + i), name, "A", answers(i + 3, q))
      ),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.confident).toBe(true);
    expect(result.template).toMatchObject({
      number: { start: 1, end: 7 },
      booklet: { start: 31, end: 31 },
    });
    expect(result.template?.sections.map(s => s.start)).toEqual([32, 42]);
    expect(result.template?.name).toEqual({ start: 11, end: 23 });
  });

  it("ad ve kitapçık yok, anahtar yok: anahtar elle yazılır uyarısı", () => {
    const q = total(SMALL);
    const text = NAMES.map(
      (_, i) => String(5500 + i).padEnd(9) + answers(i, q)
    ).join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.confident).toBe(true);
    expect(result.template).toMatchObject({
      number: { start: 1, end: 4 },
      name: null,
      booklet: null,
      keyRows: { kind: "none" },
    });
    expect(result.template?.sections.map(s => s.start)).toEqual([10, 20]);
    expect(result.warnings[0]).toMatch(/elle yazılır/);
  });

  it("dersler arasında boşluk bırakan okuyucu", () => {
    const q1 = answers.bind(null);
    const line = (name: string, no: string, a: string, b: string) =>
      name.padEnd(20) + no.padEnd(8) + a + "   " + b;
    const text = [
      line("ANAHTAR", "00000000", q1(70, 10, 1000), q1(71, 10, 1000)),
      ...NAMES.map((name, i) =>
        line(name, String(31000000 + i), q1(i, 10), q1(i + 20, 10))
      ),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.confident).toBe(true);
    expect(result.template?.sections.map(s => s.start)).toEqual([29, 42]);
  });

  it("şıkları rakamla yazan okuyucu (1=A … 5=E)", () => {
    const toDigits = (s: string) =>
      s.replace(/[A-E ]/g, c =>
        c === " " ? "0" : String(" ABCDE".indexOf(c))
      );
    const q = total(SMALL);
    const line = (name: string, no: string, ans: string) =>
      name.padEnd(20) + no.padEnd(10) + toDigits(ans);
    const text = [
      line("ANAHTAR", "999999999", answers(80, q, 1000)),
      ...NAMES.map((name, i) =>
        line(name, String(678000100 + i * 37), answers(i, q))
      ),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.template).toMatchObject({
      number: { start: 21, end: 29 },
      keyRows: { kind: "numberEquals", value: "999999999" },
    });
    expect(result.template?.sections.map(s => s.start)).toEqual([31, 41]);
  });

  it("anahtar dosyanın ilk satırında, numara alanı boş", () => {
    const q = total(SMALL);
    const line = (name: string, no: string, ans: string) =>
      name.padEnd(20) + no.padEnd(8) + ans;
    const text = [
      line("", "", answers(60, q, 1000)),
      ...NAMES.map((name, i) => line(name, String(4100 + i), answers(i, q))),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.template?.keyRows).toEqual({ kind: "firstLines", count: 1 });
    expect(result.firstStudentIndex).toBe(1);
  });

  it("UTF-8 ve ad alanını baytla dolduran okuyucu: önerilen şablon doğru okur", () => {
    const enc = new TextEncoder();
    const byteLine = (name: string, no: string, ans: string) =>
      name +
      " ".repeat(25 - enc.encode(name).length) +
      no.padEnd(9) +
      " " +
      ans;
    const q = total(SMALL);
    const text = [
      byteLine("ANAHTAR", "000000000", answers(40, q, 1000)),
      ...NAMES.map((name, i) =>
        byteLine(name, String(700000000 + i), answers(i, q))
      ),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    const expected: OpticalTemplate = {
      name: { start: 1, end: 25 },
      number: { start: 26, end: 34 },
      booklet: null,
      sections: [
        { name: "Türkçe", start: 36, questionCount: 10 },
        { name: "Matematik", start: 46, questionCount: 10 },
      ],
      keyRows: { kind: "numberEquals", value: "000000000" },
    };
    expect(result.template).toMatchObject({
      number: expected.number,
      sections: expected.sections,
    });
    expectSameReading(text, result.template!, expected);
  });

  it("satır sonundaki boşlukları silen okuyucu (kısa satırlar)", () => {
    const q = total(SMALL);
    const line = (name: string, no: string, ans: string) =>
      (name.padEnd(20) + no.padEnd(8) + ans).trimEnd();
    const text = [
      line("ANAHTAR", "00000000", answers(10, q, 1000)),
      ...NAMES.map((name, i) =>
        // son sorular boş: satır kısalır
        line(name, String(12300000 + i), answers(i, q - 3) + "   ")
      ),
    ].join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.template?.sections.map(s => s.start)).toEqual([29, 39]);
  });

  it("yanlış sınav türü: soru sığmıyorsa açıkça söyler", () => {
    const text = NAMES.map(
      (_, i) => String(100 + i) + " " + answers(i, 20)
    ).join("\n");
    const result = detectTemplate(text, TYT);
    expect(result.template).toBeNull();
    expect(result.warnings[0]).toMatch(/sığmıyor/);
  });

  it("numara yoksa şablon önerilmez", () => {
    const q = total(SMALL);
    const text = NAMES.map(name => name.padEnd(20) + answers(3, q)).join("\n");
    const result = detectTemplate(text, SMALL);
    expect(result.template).toBeNull();
    expect(result.warnings[0]).toMatch(/numarası bulunamadı/);
  });
});

describe("optik sihirbaz: numara düzeltilince anahtar", () => {
  it("anahtar numarası yeni alana göre yeniden bulunur", async () => {
    const { keyRowsForNumber } = await import("./opticalDetect");
    const line = (name: string, no: string, ans: string) =>
      name.padEnd(20) + no.padEnd(10) + ans;
    const text = [
      line("ANAHTAR", "000000000", answers(5, 20, 1000)),
      ...NAMES.map((name, i) =>
        line(name, String(240000101 + i), answers(i, 20))
      ),
    ].join("\n");
    const narrowed: OpticalTemplate = {
      name: { start: 1, end: 20 },
      number: { start: 24, end: 29 },
      booklet: null,
      sections: [
        { name: "Türkçe", start: 31, questionCount: 10 },
        { name: "Matematik", start: 41, questionCount: 10 },
      ],
      keyRows: { kind: "numberEquals", value: "000000000" },
    };
    expect(keyRowsForNumber(text, narrowed)).toEqual({
      kind: "numberEquals",
      value: "000000",
    });
  });
});
