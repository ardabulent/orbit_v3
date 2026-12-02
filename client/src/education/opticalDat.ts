import type { ImportTable } from "./importMapping";

/**
 * Optik okuyucunun .dat çıktısından sınav sonucu (ana plan 4.20, 2026-12-02).
 *
 * Kâğıdı kurumun kendi okuyucusu okur (OMR kapsam dışı kararı, 2026-09-16,
 * bozulmadı). Okuyucu her öğrenci için sabit genişlikli bir satır yazar:
 * numara, ad, kitapçık türü ve ders ders işaretlenen şıklar belli sütun
 * aralıklarındadır. Aralıklar okuyucudan okuyucuya değişir; bu yüzden kurum
 * bir kez "form şablonu" işaretler.
 *
 * Bu modül saf: metni ve şablonu alır, anahtarı ve öğrenci satırlarını
 * ayrıştırır, değerlendirir ve Excel aktarmanın tablo biçimine çevirir.
 * Öğrenci eşleştirme ve kayıt `netImport.buildNetImport` ile mevcut yoldan
 * geçer (K-06: ikinci bir eşleştirme yazılmaz). Ham dosya sunucuya gitmez.
 *
 * Kurallar (kurum sahibi, 2026-12-02; ürünler arasında farklı olduğu için
 * soruldu):
 *   - çift işaret (`*` ya da şık dışı karakter) yanlış sayılır, sayısı ayrıca
 *     gösterilir;
 *   - anahtarda iptal edilen soru (`*`, `X`, boş) herkese doğru sayılır.
 */

/**
 * Okuma ekranında küçük not olarak gösterilen kurallar (kurum sahibi,
 * 2026-12-02: "kuralları okuma ekranında bir yere yazalım … çok büyük
 * yazmamıza gerek yok"). Değerlendirme aşağıdaki kodla aynı kalmalı; test
 * ikisini birlikte sınar.
 */
export const OPTICAL_RULES: readonly string[] = [
  "İptal edilen soru herkese doğru sayılır.",
  "Birden fazla şık işaretlenen soru yanlış sayılır.",
  "Boş bırakılan soru boş sayılır; nete etkisi yoktur.",
  "Kitapçık türü okunamayan öğrenci, birden fazla anahtar varsa değerlendirilmez ve listelenir.",
];

/** 1'den başlayan, iki ucu dahil sütun aralığı (okuyucu kılavuzlarındaki gibi). */
export type ColumnRange = { start: number; end: number };

export type OpticalSection = {
  /** Şablondaki ad (sınavın bölümüyle sırayla ya da adla eşlenir). */
  name: string;
  /** İlk sorunun sütunu (1'den). Her soru bir sütun. */
  start: number;
  questionCount: number;
};

export type OpticalTemplate = {
  number: ColumnRange;
  name: ColumnRange | null;
  booklet: ColumnRange | null;
  sections: OpticalSection[];
  /**
   * Anahtar satırları: dosyanın ilk `count` satırı ya da numara alanı
   * `value` olan satırlar. `none`: anahtar elle yazılır (2026-12-02 kararı).
   */
  keyRows:
    | { kind: "firstLines"; count: number }
    | { kind: "numberEquals"; value: string }
    | { kind: "none" };
};

/** Bir sorunun okunmuş hali: şık, boş ya da geçersiz (çift işaret vb.). */
export type Mark = "A" | "B" | "C" | "D" | "E" | "" | "?";

export type DatRow = {
  /** Dosyadaki satır numarası (1'den). */
  line: number;
  number: string;
  name: string;
  /** Büyük harf; şablonda kitapçık yoksa "". */
  booklet: string;
  /** Şablonun bölüm sırasıyla, soru soru. */
  answers: Mark[][];
};

/** Kitapçık → bölüm bölüm anahtar. `?` iptal edilmiş soru. Kitapçıksız: "". */
export type AnswerKeys = Record<string, Mark[][]>;

export type DatProblem = { line: number; message: string };

export type ParsedDat = {
  keys: AnswerKeys;
  rows: DatRow[];
  problems: DatProblem[];
};

const CHOICES = new Set(["A", "B", "C", "D", "E"]);
/** Okuyucuların boş için yazdığı karakterler. */
const BLANKS = new Set([" ", "-", ".", "_", "0", ""]);

export function readMark(char: string | undefined): Mark {
  const c = (char ?? "").toLocaleUpperCase("tr");
  if (CHOICES.has(c)) return c as Mark;
  if (BLANKS.has(c)) return "";
  return "?";
}

const slice = (line: string, range: ColumnRange | null) =>
  range ? line.slice(range.start - 1, range.end).trim() : "";

/** Şablon tutarlı mı? Sorun varsa ilkini Türkçe döndürür, yoksa null. */
export function templateProblem(template: OpticalTemplate): string | null {
  const ranges: [string, ColumnRange][] = [["Numara", template.number]];
  if (template.name) ranges.push(["Ad", template.name]);
  if (template.booklet) ranges.push(["Kitapçık", template.booklet]);
  for (const [label, r] of ranges) {
    if (!Number.isInteger(r.start) || !Number.isInteger(r.end) || r.start < 1)
      return `${label} aralığı 1'den başlayan tam sayılar olmalı.`;
    if (r.end < r.start) return `${label} aralığının sonu başından önce.`;
  }
  if (template.sections.length === 0) return "En az bir ders ekleyin.";
  const used: [string, number, number][] = ranges.map(([l, r]) => [
    l,
    r.start,
    r.end,
  ]);
  for (const s of template.sections) {
    if (!s.name.trim()) return "Her dersin bir adı olmalı.";
    if (!Number.isInteger(s.start) || s.start < 1)
      return `${s.name}: başlangıç sütunu 1 ya da büyük olmalı.`;
    if (!Number.isInteger(s.questionCount) || s.questionCount < 1)
      return `${s.name}: soru sayısı 1 ya da büyük olmalı.`;
    used.push([s.name, s.start, s.start + s.questionCount - 1]);
  }
  for (let i = 0; i < used.length; i++) {
    for (let j = i + 1; j < used.length; j++) {
      const [a, as, ae] = used[i];
      const [b, bs, be] = used[j];
      if (as <= be && bs <= ae) return `${a} ve ${b} aralıkları çakışıyor.`;
    }
  }
  if (template.keyRows.kind === "firstLines") {
    const n = template.keyRows.count;
    if (!Number.isInteger(n) || n < 1 || n > 4)
      return "Anahtar satırı sayısı 1 ile 4 arasında olmalı.";
    if (n > 1 && !template.booklet)
      return "Birden fazla anahtar satırı için kitapçık sütununu işaretleyin.";
  }
  if (
    template.keyRows.kind === "numberEquals" &&
    !template.keyRows.value.trim()
  )
    return "Anahtar satırını tanıtan numarayı yazın.";
  return null;
}

const answersOf = (line: string, template: OpticalTemplate): Mark[][] =>
  template.sections.map(s =>
    Array.from({ length: s.questionCount }, (_, q) =>
      readMark(line[s.start - 1 + q])
    )
  );

const lastColumn = (template: OpticalTemplate) =>
  Math.max(
    template.number.end,
    template.name?.end ?? 0,
    template.booklet?.end ?? 0,
    ...template.sections.map(s => s.start + s.questionCount - 1)
  );

/**
 * Metni satırlara böler, anahtar satırlarını ayırır ve öğrenci satırlarını
 * okur. Değerlendirmez; şablon hatalıysa çağıran önce `templateProblem`'e
 * bakmalıdır.
 */
export function parseDat(text: string, template: OpticalTemplate): ParsedDat {
  const result: ParsedDat = { keys: {}, rows: [], problems: [] };
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const width = lastColumn(template);
  const keyRows = template.keyRows;

  lines.forEach((raw, index) => {
    const lineNo = index + 1;
    if (!raw.trim()) return; // boş satır (dosya sonu dahil)
    const number = slice(raw, template.number);
    const booklet = slice(raw, template.booklet).toLocaleUpperCase("tr");

    const isKey =
      (keyRows.kind === "firstLines" && lineNo <= keyRows.count) ||
      (keyRows.kind === "numberEquals" &&
        number.replace(/\s+/g, "") === keyRows.value.replace(/\s+/g, ""));
    if (isKey) {
      if (result.keys[booklet]) {
        result.problems.push({
          line: lineNo,
          message: booklet
            ? `${booklet} kitapçığının anahtarı ikinci kez geçiyor; ilki alındı.`
            : "Anahtar satırı ikinci kez geçiyor; ilki alındı.",
        });
        return;
      }
      // Anahtarda boş ya da geçersiz karakter = iptal soru.
      result.keys[booklet] = answersOf(raw, template).map(section =>
        section.map(mark => (mark === "" ? "?" : mark))
      );
      return;
    }

    if (raw.length < width) {
      result.problems.push({
        line: lineNo,
        message: `Satır şablondan kısa (${raw.length} < ${width} karakter); eksik sorular boş sayıldı.`,
      });
    }
    if (!number) {
      result.problems.push({
        line: lineNo,
        message: "Numara alanı boş; satır atlandı.",
      });
      return;
    }
    result.rows.push({
      line: lineNo,
      number,
      name: slice(raw, template.name),
      booklet,
      answers: answersOf(raw, template),
    });
  });
  return result;
}

export type SectionScore = {
  correct: number;
  wrong: number;
  blank: number;
  /** Çift işaret ya da okunamayan karakter (yanlışa dahil). */
  invalid: number;
  /** Anahtarda iptal edilmiş soru (doğruya dahil, herkese doğru). */
  cancelled: number;
};

export type ScoredRow = DatRow & {
  scores: SectionScore[];
  /** Değerlendirilemediyse sebep (ör. kitapçığın anahtarı yok). */
  problem: string | null;
};

/** Anahtarı ve öğrenci cevabını soru soru karşılaştırır. */
export function scoreSection(answers: Mark[], key: Mark[]): SectionScore {
  const score: SectionScore = {
    correct: 0,
    wrong: 0,
    blank: 0,
    invalid: 0,
    cancelled: 0,
  };
  key.forEach((right, q) => {
    if (right === "?" || right === "") {
      score.cancelled++;
      score.correct++;
      return;
    }
    const given = answers[q] ?? "";
    if (given === "") score.blank++;
    else if (given === "?") {
      score.invalid++;
      score.wrong++;
    } else if (given === right) score.correct++;
    else score.wrong++;
  });
  return score;
}

/**
 * Kitapçığına göre anahtarı seçer. Tek anahtar varsa (kitapçıksız şablon ya
 * da dosyada tek kitapçık) herkese o uygulanır; birden çok anahtar varken
 * kitapçığı okunamayan öğrenci değerlendirilmez — yanlış anahtarla not
 * vermektense sormak yeğdir.
 */
export function pickKey(keys: AnswerKeys, booklet: string): Mark[][] | null {
  const booklets = Object.keys(keys);
  if (booklets.length === 0) return null;
  if (keys[booklet]) return keys[booklet];
  if (booklets.length === 1) return keys[booklets[0]];
  return null;
}

export function scoreRows(rows: DatRow[], keys: AnswerKeys): ScoredRow[] {
  const booklets = Object.keys(keys).filter(Boolean).sort();
  return rows.map(row => {
    const key = pickKey(keys, row.booklet);
    if (!key) {
      return {
        ...row,
        scores: [],
        problem:
          booklets.length === 0
            ? "Cevap anahtarı yok."
            : row.booklet
              ? `${row.booklet} kitapçığının anahtarı yok (var olanlar: ${booklets.join(", ")}).`
              : `Kitapçık türü okunamadı (var olanlar: ${booklets.join(", ")}).`,
      };
    }
    return {
      ...row,
      scores: row.answers.map((answers, s) =>
        scoreSection(answers, key[s] ?? [])
      ),
      problem: null,
    };
  });
}

/**
 * Elle yazılan anahtar ya da cevap dizisi: "ABCD E-..." → işaretler.
 * Boşluk ve tire boş sayılır; fazla karakter kesilir, eksik boş kalır.
 */
export function marksFromText(text: string, questionCount: number): Mark[] {
  const chars = Array.from(text.replace(/\r?\n/g, ""));
  return Array.from({ length: questionCount }, (_, q) => readMark(chars[q]));
}

/**
 * Değerlendirilmiş satırları Excel aktarmanın tablo biçimine çevirir:
 * başlık + [numara, ad, ders1 doğru, ders1 yanlış, …]. Böylece öğrenci
 * eşleştirme `buildNetImport` ile aynı kalır.
 */
export function scoredRowsToTable(
  rows: ScoredRow[],
  template: OpticalTemplate
): ImportTable {
  const header = ["Numara", "Ad"];
  for (const s of template.sections) header.push(`${s.name} D`, `${s.name} Y`);
  const table: ImportTable = [header];
  for (const row of rows) {
    if (row.problem) continue;
    const cells = [row.number, row.name];
    for (const score of row.scores)
      cells.push(String(score.correct), String(score.wrong));
    table.push(cells);
  }
  return table;
}

/**
 * Başlangıç şablonu: araştırmada görülen yaygın düzen (ad 1–25, numara
 * 26–34, kitapçık 35, cevaplar 37'den) ve dersler art arda. Okuyucudan
 * okuyucuya değiştiği için yalnız öneridir; kurum önizlemeye bakıp düzeltir.
 * Anahtar varsayılanı: numarası 000000000 olan satır (Uşak Üniversitesi ve
 * Delta kalıbı).
 */
export function startingTemplate(
  sections: { name: string; questionCount: number }[]
): OpticalTemplate {
  let start = 37;
  return {
    name: { start: 1, end: 25 },
    number: { start: 26, end: 34 },
    booklet: { start: 35, end: 35 },
    sections: sections.map(section => {
      const placed = {
        name: section.name,
        start,
        questionCount: section.questionCount,
      };
      start += section.questionCount;
      return placed;
    }),
    keyRows: { kind: "numberEquals", value: "000000000" },
  };
}

export type ColumnField =
  | { kind: "number" | "name" | "booklet" }
  | { kind: "section"; index: number; question: number };

/**
 * Önizlemede bir sütunun hangi alana düştüğü (1'den). Şablon ekranı satırları
 * bu bilgiyle boyar; çakışma `templateProblem`'de ayrıca yakalanır.
 */
export function columnField(
  template: OpticalTemplate,
  column: number
): ColumnField | null {
  const inside = (r: ColumnRange | null) =>
    r !== null && column >= r.start && column <= r.end;
  if (inside(template.number)) return { kind: "number" };
  if (inside(template.name)) return { kind: "name" };
  if (inside(template.booklet)) return { kind: "booklet" };
  for (let index = 0; index < template.sections.length; index++) {
    const s = template.sections[index];
    if (column >= s.start && column < s.start + s.questionCount)
      return { kind: "section", index, question: column - s.start + 1 };
  }
  return null;
}
