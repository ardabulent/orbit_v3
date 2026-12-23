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
  /**
   * Dosyanın tamamı için okuma notları (T5, 2026-12-13): şıklar rakamla
   * yazılmışsa ya da sütunlar bayt genişliğiyle hizalanmışsa kullanıcıya
   * nasıl okunduğu söylenir.
   */
  notes: string[];
};

const CHOICES = new Set(["A", "B", "C", "D", "E"]);
/** Okuyucuların boş için yazdığı karakterler. */
const BLANKS = new Set([" ", "-", ".", "_", "0", ""]);

/** Bazı okuyucular şıkları rakamla yazar: 1=A … 5=E (0 boş). */
const DIGIT_CHOICES: Record<string, Mark> = {
  "1": "A",
  "2": "B",
  "3": "C",
  "4": "D",
  "5": "E",
};

export type ChoiceCoding = "letters" | "digits";

export function readMark(
  char: string | undefined,
  coding: ChoiceCoding = "letters"
): Mark {
  const c = (char ?? "").toLocaleUpperCase("tr");
  if (coding === "digits" && DIGIT_CHOICES[c]) return DIGIT_CHOICES[c];
  if (CHOICES.has(c)) return c as Mark;
  if (BLANKS.has(c)) return "";
  return "?";
}

/**
 * Bir satırın sütunları. Okuyucular sütunu çoğunlukla karakterle sayar
 * (Windows-1254'te karakter = bayt), ama UTF-8 yazan ve alanı **baytla**
 * dolduran okuyucuda Türkçe harf iki bayt tutar ve karakterle saymak sonraki
 * bütün alanları kaydırır (T5 ölçümü, 2026-12-13). Hangisi olduğu dosya
 * düzeyinde `usesByteColumns` ile seçilir.
 */
type Columns = {
  length: number;
  cut: (range: ColumnRange | null) => string;
  at: (index: number) => string | undefined;
};

const encoder = new TextEncoder();
const utf8 = new TextDecoder("utf-8");

const charColumns = (line: string): Columns => ({
  length: line.length,
  cut: range => (range ? line.slice(range.start - 1, range.end).trim() : ""),
  at: index => line[index],
});

const byteColumns = (line: string): Columns => {
  const bytes = encoder.encode(line);
  return {
    length: bytes.length,
    cut: range =>
      range ? utf8.decode(bytes.slice(range.start - 1, range.end)).trim() : "",
    // Cevap sütununda ASCII dışı bayt şık olamaz: geçersiz işaret sayılır.
    at: index =>
      index < bytes.length
        ? bytes[index] < 128
          ? String.fromCharCode(bytes[index])
          : "?"
        : undefined,
  };
};

const mostCommon = (values: number[]) => {
  const counts = new Map<number, number>();
  let best = -1;
  let bestCount = 0;
  for (const v of values) {
    const c = (counts.get(v) ?? 0) + 1;
    counts.set(v, c);
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
};

/**
 * Sabit genişlikli dosyada satırların hepsi aynı uzunluktadır. Türkçe harf
 * içeren satırların uzunluğu baytla sayınca tutuyor, karakterle sayınca
 * tutmuyorsa dosya baytla hizalanmıştır. Eşitlikte karakter (bugünkü
 * davranış) seçilir.
 */
export function usesByteColumns(lines: string[]): boolean {
  const filled = lines.filter(line => line.trim());
  const byteLengths = filled.map(line => encoder.encode(line).length);
  const byteMode = mostCommon(byteLengths);
  const charMode = mostCommon(filled.map(line => line.length));
  let byByte = 0;
  let byChar = 0;
  filled.forEach((line, i) => {
    if (byteLengths[i] === line.length) return; // yalnız ASCII
    if (byteLengths[i] === byteMode) byByte++;
    if (line.length === charMode) byChar++;
  });
  return byByte > byChar;
}

/**
 * Şıklar rakamla mı yazılmış? Cevap sütunlarında hiç A–E harfi yoksa ve
 * 1–5 rakamı varsa evet. Aksi halde rakamlar geçersiz işaret sayılır ve
 * anahtar baştan sona "iptal" olur: herkes tam puan alırdı (T5 ölçümü).
 */
function choiceCodingOf(
  rows: Columns[],
  template: OpticalTemplate
): ChoiceCoding {
  let letters = 0;
  let digits = 0;
  for (const row of rows) {
    for (const s of template.sections) {
      for (let q = 0; q < s.questionCount; q++) {
        const c = (row.at(s.start - 1 + q) ?? "").toLocaleUpperCase("tr");
        if (CHOICES.has(c)) letters++;
        else if (DIGIT_CHOICES[c]) digits++;
      }
    }
  }
  return letters === 0 && digits > 0 ? "digits" : "letters";
}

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

const answersOf = (
  line: Columns,
  template: OpticalTemplate,
  coding: ChoiceCoding
): Mark[][] =>
  template.sections.map(s =>
    Array.from({ length: s.questionCount }, (_, q) =>
      readMark(line.at(s.start - 1 + q), coding)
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
  const result: ParsedDat = { keys: {}, rows: [], problems: [], notes: [] };
  // \r tek başına da satır sonudur (eski Mac biçimi).
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  const byBytes = usesByteColumns(lines);
  const columns = lines.map(line =>
    byBytes ? byteColumns(line) : charColumns(line)
  );
  const coding = choiceCodingOf(
    columns.filter((_, i) => lines[i].trim()),
    template
  );
  if (byBytes)
    result.notes.push(
      "Sütunlar bayt genişliğiyle hizalanmış (UTF-8); Türkçe harfler buna göre okundu."
    );
  if (coding === "digits")
    result.notes.push(
      "Şıklar rakamla yazılmış; 1=A, 2=B, 3=C, 4=D, 5=E okundu."
    );

  const width = lastColumn(template);
  const identityEnd = Math.max(
    template.number.end,
    template.name?.end ?? 0,
    template.booklet?.end ?? 0
  );
  const keyRows = template.keyRows;
  /** Yalnız sondaki cevapları eksik satırlar: tek uyarıda toplanır. */
  const shortAnswers: number[] = [];
  let filledIndex = 0;

  lines.forEach((raw, index) => {
    const lineNo = index + 1;
    if (!raw.trim()) return; // boş satır (dosya sonu dahil)
    filledIndex++;
    const line = columns[index];
    const number = line.cut(template.number);
    const booklet = line.cut(template.booklet).toLocaleUpperCase("tr");

    const isKey =
      (keyRows.kind === "firstLines" && filledIndex <= keyRows.count) ||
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
      const key = answersOf(line, template, coding).map(section =>
        section.map(mark => (mark === "" ? "?" : mark))
      );
      result.keys[booklet] = key;
      // Bütün soruları iptal bir ders neredeyse her zaman yanlış şablondur
      // (sütun kaymış ya da şık biçimi tanınmamış): herkes tam puan alırdı.
      template.sections.forEach((section, s) => {
        if (key[s].every(mark => mark === "?"))
          result.problems.push({
            line: lineNo,
            message: `${booklet ? `${booklet} kitapçığı, ` : ""}${section.name}: anahtarda hiç şık okunamadı, bütün sorular iptal (herkese doğru) sayılır. Şablondaki sütunları kontrol edin.`,
          });
      });
      return;
    }

    if (line.length < identityEnd) {
      result.problems.push({
        line: lineNo,
        message: `Satır şablondan kısa (${line.length} < ${width} karakter); eksik sorular boş sayıldı.`,
      });
    } else if (line.length < width) {
      shortAnswers.push(lineNo);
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
      name: line.cut(template.name),
      booklet,
      answers: answersOf(line, template, coding),
    });
  });
  if (shortAnswers.length > 0)
    result.problems.push({
      line: shortAnswers[0],
      message:
        shortAnswers.length === 1
          ? "Satırın sonundaki sorular eksik; boş sayıldı."
          : `${shortAnswers.length} satırın sonundaki sorular eksik (ilki bu satır); boş sayıldı. Okuyucu sondaki boşlukları silmiş olabilir.`,
    });
  result.problems.sort((a, b) => a.line - b.line);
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
