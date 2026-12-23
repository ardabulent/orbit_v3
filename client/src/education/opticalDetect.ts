import {
  parseDat,
  templateProblem,
  usesByteColumns,
  type ColumnRange,
  type OpticalTemplate,
} from "./opticalDat";

/**
 * Optik form şablonunu örnek dosyadan tahmin etmek (optik sihirbaz,
 * 2026-12-23).
 *
 * Kurum sahibi: "optik form şablonu oluşturmayı anlamadım, çok karışık".
 * Eski ekran sütun numaralarını sayı olarak istiyordu. Sihirbaz önce örnek
 * dosyayı alır, sınav türünden ders ve soru sayılarını bilir ve sütunları
 * dosyanın kendisinden çıkarır; kullanıcı yalnız "doğru mu?" sorusuna bakar.
 *
 * Yöntem, satırlar alt alta konunca sütunların karakterinden çıkar:
 *   - cevap sütununda A–E (ya da 1–5) ve boşluk olur, başka harf olmaz;
 *   - numara sütununda hemen her satırda rakam olur;
 *   - ad sütunlarında A–E dışındaki harfler de görülür;
 *   - kitapçık tek bir sütundur, yalnız A/B (C/D) taşır.
 * Tahmin yalnız öneridir: sonuç ekranında okunmuş hâli gösterilir, yanlışsa
 * kullanıcı satırın üstüne tıklayarak düzeltir. Modül saf; dosya sunucuya
 * gitmez.
 */

export type DetectSection = { name: string; questionCount: number };

export type DetectResult = {
  /** Tahmin edilen şablon; numara ya da cevaplar bulunamazsa null. */
  template: OpticalTemplate | null;
  /** Hepsi tuttu mu? false ise sonuç ekranı "kontrol edin" der. */
  confident: boolean;
  /** Kullanıcıya gösterilecek kısa Türkçe uyarılar. */
  warnings: string[];
  /** Dosyadaki ilk öğrenci satırının (anahtar olmayan) dolu satırlar içindeki sırası. */
  firstStudentIndex: number;
};

const CHOICES = "ABCDE";
const isLetter = (c: string) => /\p{L}/u.test(c);

/** Satırı sütun sütun karakter dizisine çevirir (bayt hizalıysa bayt başına bir hücre). */
function cellsOf(line: string, byBytes: boolean): string[] {
  if (!byBytes) return Array.from(line);
  // Bayt hizalı dosyada ASCII dışı her bayt bir harf hücresidir (ad alanı).
  return Array.from(new TextEncoder().encode(line), b =>
    b < 128 ? String.fromCharCode(b) : "Ğ"
  );
}

type ColumnStats = {
  choice: number;
  digit15: number;
  digit0: number;
  digit69: number;
  other: number;
  letter: number;
  star: number;
  filled: number;
  /** Dolu hücrelerde görülen farklı A–D harfleri. */
  bookletValues: Set<string>;
  nonBookletFilled: number;
};

function columnStats(rows: string[][], width: number): ColumnStats[] {
  const stats: ColumnStats[] = Array.from({ length: width }, () => ({
    choice: 0,
    digit15: 0,
    digit0: 0,
    digit69: 0,
    other: 0,
    letter: 0,
    star: 0,
    filled: 0,
    bookletValues: new Set<string>(),
    nonBookletFilled: 0,
  }));
  for (const row of rows) {
    for (let i = 0; i < width; i++) {
      const raw = row[i] ?? " ";
      const c = raw.toLocaleUpperCase("tr");
      const s = stats[i];
      if (c === " " || c === "") continue;
      s.filled++;
      if (CHOICES.includes(c)) s.choice++;
      if (c >= "1" && c <= "5") s.digit15++;
      else if (c === "0") s.digit0++;
      else if (c >= "6" && c <= "9") s.digit69++;
      if (isLetter(c)) {
        s.letter++;
        if (!CHOICES.includes(c)) s.other++;
      }
      if (c === "*") s.star++;
      if ("ABCD".includes(c)) s.bookletValues.add(c);
      else s.nonBookletFilled++;
    }
  }
  return stats;
}

type Coding = "letters" | "digits";

/** Bir sütunun cevap sütununa benzerliği; boş sütun 0, ad ya da numara eksi. */
function answerScore(s: ColumnStats, n: number, coding: Coding): number {
  if (coding === "letters")
    return (
      (s.choice + 0.5 * s.star - 2 * s.other - 2 * (s.digit15 + s.digit69)) / n
    );
  return (s.digit15 + 0.5 * s.star - 2 * s.letter - 2 * s.digit69) / n;
}

type Run = { start: number; end: number }; // 0'dan, iki uç dahil

function runsOf(flags: boolean[]): Run[] {
  const runs: Run[] = [];
  let start = -1;
  flags.forEach((on, i) => {
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      runs.push({ start, end: i - 1 });
      start = -1;
    }
  });
  if (start >= 0) runs.push({ start, end: flags.length - 1 });
  return runs;
}

/**
 * Dersleri cevap öbeklerine yerleştirir: dersler sırayla, her öbek bir ya da
 * art arda birkaç dersi tam doldurur. Öbeğin başında kitapçık sütunu
 * yapışık durabilir; o tek sütun atlanabilir. Tutmazsa null.
 */
function placeOnRuns(
  runs: Run[],
  sections: DetectSection[],
  isBookletLike: (col: number) => boolean
): number[] | null {
  const tryFrom = (r0: number, pos0: number): number[] | null => {
    let r = r0;
    let pos = pos0;
    const starts: number[] = [];
    for (const section of sections) {
      if (r >= runs.length || pos + section.questionCount - 1 > runs[r].end)
        return null;
      starts.push(pos);
      pos += section.questionCount;
      if (pos === runs[r].end + 1) {
        r++;
        if (r < runs.length) pos = runs[r].start;
      }
    }
    // Son ders bir öbeğin sonunda bitmeli (yarım kalan öbek yok).
    const lastEnd =
      starts[starts.length - 1] +
      sections[sections.length - 1].questionCount -
      1;
    return runs.some(run => run.end === lastEnd) ? starts : null;
  };
  for (let first = 0; first < runs.length; first++) {
    const run = runs[first];
    const found =
      tryFrom(first, run.start) ??
      (run.end > run.start && isBookletLike(run.start)
        ? tryFrom(first, run.start + 1)
        : null);
    if (found) return found;
  }
  return null;
}

/** Bütün soruları tek blok sayıp en iyi pencereyi bulur (eşitlikte en soldaki). */
function bestWindow(scores: number[], length: number): number {
  let best = 0;
  let bestSum = -Infinity;
  let sum = 0;
  for (let i = 0; i < scores.length; i++) {
    sum += scores[i];
    if (i >= length) sum -= scores[i - length];
    if (i >= length - 1 && sum > bestSum + 1e-9) {
      bestSum = sum;
      best = i - length + 1;
    }
  }
  return best;
}

const toRange = (run: Run): ColumnRange => ({
  start: run.start + 1,
  end: run.end + 1,
});

/** Dolu satırlar (BOM ve boş satır atılmış). Sihirbazın önizlemesi de bunu kullanır. */
export function datLines(text: string): string[] {
  return text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .filter(line => line.trim());
}

export function detectTemplate(
  text: string,
  sections: DetectSection[]
): DetectResult {
  const warnings: string[] = [];
  const fail = (message: string): DetectResult => ({
    template: null,
    confident: false,
    warnings: [message],
    firstStudentIndex: 0,
  });
  const lines = datLines(text);
  if (lines.length === 0) return fail("Dosyada okunacak satır yok.");
  const total = sections.reduce((sum, s) => sum + s.questionCount, 0);
  if (sections.length === 0 || total === 0)
    return fail("Önce ders ve soru sayılarını seçin.");

  const byBytes = usesByteColumns(lines);
  const rows = lines.map(line => cellsOf(line, byBytes));
  const width = Math.max(...rows.map(r => r.length));
  if (width < total)
    return fail(
      `Satırlar ${width} karakter; seçilen sınavın ${total} sorusu sığmıyor. Sınav türünü kontrol edin.`
    );
  const n = rows.length;
  const stats = columnStats(rows, width);

  const lettersLook = stats.some(s => s.choice / n > 0.2 && s.other / n < 0.02);
  const coding: Coding = lettersLook ? "letters" : "digits";
  const scores = stats.map(s => answerScore(s, n, coding));
  const isBookletLike = (col: number) => {
    const s = stats[col];
    return (
      s.filled / n >= 0.6 &&
      s.nonBookletFilled === 0 &&
      s.bookletValues.size <= 2
    );
  };

  // 1) Cevaplar.
  const runs = runsOf(scores.map(v => v >= 0.15));
  let starts = placeOnRuns(runs, sections, isBookletLike);
  if (!starts) {
    const s0 = bestWindow(scores, total);
    starts = [];
    let pos = s0;
    for (const section of sections) {
      starts.push(pos);
      pos += section.questionCount;
    }
    warnings.push(
      "Ders sınırları kesin bulunamadı; dersler art arda varsayıldı. Okunan cevaplara bakın."
    );
  }
  const answerCols = new Set<number>();
  sections.forEach((section, i) => {
    for (let q = 0; q < section.questionCount; q++)
      answerCols.add(starts![i] + q);
  });
  const answerStart = Math.min(...starts);
  const answerAvg =
    [...answerCols].reduce((sum, c) => sum + Math.max(0, scores[c] ?? 0), 0) /
    total;

  // 2) Kitapçık: cevapların dışında, yalnız A/B taşıyan, harfli ad sütunlarına yapışık olmayan tek sütun.
  const nameLike = (col: number) =>
    col >= 0 && col < width && stats[col].other / n >= 0.1;
  const bookletCandidates = stats
    .map((_, col) => col)
    .filter(
      col =>
        !answerCols.has(col) &&
        isBookletLike(col) &&
        !(nameLike(col - 1) && nameLike(col + 1))
    );
  const booklet =
    bookletCandidates.length > 0
      ? bookletCandidates.reduce((best, col) =>
          Math.abs(col - answerStart) < Math.abs(best - answerStart)
            ? col
            : best
        )
      : null;
  const used = (col: number) => answerCols.has(col) || col === booklet;

  // 3) Numara: rakam sütunlarının en uzun öbeği.
  const digitShare = (col: number) =>
    (stats[col].digit15 + stats[col].digit0 + stats[col].digit69) / n;
  const numberRuns = runsOf(
    stats.map((_, col) => !used(col) && digitShare(col) >= 0.6)
  ).filter(run => run.end - run.start + 1 >= 3);
  if (numberRuns.length === 0)
    return {
      ...fail(
        "Öğrenci numarası bulunamadı: satırlarda en az 3 haneli bir rakam öbeği yok."
      ),
    };
  const numberRun = numberRuns.reduce((best, run) =>
    run.end - run.start > best.end - best.start ? run : best
  );

  // 4) Ad: kullanılmayan sütunlar arasında en çok harf taşıyan parça.
  const isUsed = (col: number) =>
    used(col) || (col >= numberRun.start && col <= numberRun.end);
  const freeSegments = runsOf(stats.map((_, col) => !isUsed(col)));
  let nameRange: ColumnRange | null = null;
  let bestLetters = 0;
  for (const seg of freeSegments) {
    let letters = 0;
    let first = -1;
    let last = -1;
    for (let col = seg.start; col <= seg.end; col++) {
      if (stats[col].letter > 0) {
        letters += stats[col].letter;
        if (first < 0) first = col;
        last = col;
      }
    }
    if (first >= 0 && letters > bestLetters && letters >= n * 2) {
      bestLetters = letters;
      nameRange = toRange({ start: first, end: last });
    }
  }

  // 5) Anahtar satırları: numarası tek rakamın tekrarı (000000000) ya da baştaki numarasız satırlar.
  const numberOf = (row: string[]) =>
    row
      .slice(numberRun.start, numberRun.end + 1)
      .join("")
      .trim();
  const numbers = rows.map(numberOf);
  const repeated = numbers.filter(v => /^(\d)\1+$/.test(v));
  let keyRows: OpticalTemplate["keyRows"] = { kind: "none" };
  let keyIndexes = new Set<number>();
  if (repeated.length > 0 && repeated.length <= 4) {
    const counts = new Map<string, number>();
    repeated.forEach(v => counts.set(v, (counts.get(v) ?? 0) + 1));
    const value = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    keyRows = { kind: "numberEquals", value };
    numbers.forEach((v, i) => v === value && keyIndexes.add(i));
  } else {
    let k = 0;
    while (k < Math.min(4, n - 1) && numbers[k] === "") k++;
    if (k > 0 && (k === 1 || booklet !== null)) {
      keyRows = { kind: "firstLines", count: k };
      keyIndexes = new Set(Array.from({ length: k }, (_, i) => i));
    }
  }
  if (keyRows.kind === "none")
    warnings.push(
      "Dosyada cevap anahtarı satırı görülmedi; anahtar sonuç girerken elle yazılır."
    );

  const template: OpticalTemplate = {
    number: toRange(numberRun),
    name: nameRange,
    booklet: booklet === null ? null : { start: booklet + 1, end: booklet + 1 },
    sections: sections.map((s, i) => ({
      name: s.name,
      start: starts![i] + 1,
      questionCount: s.questionCount,
    })),
    keyRows,
  };

  // Güven: öğrenci satırlarında numara dolu ve tekil mi, cevaplar cevaba benziyor mu?
  const studentNumbers = numbers.filter((_, i) => !keyIndexes.has(i));
  const filledNumbers = studentNumbers.filter(v => /^\d+$/.test(v));
  if (studentNumbers.length === 0)
    warnings.push("Dosyada öğrenci satırı görülmedi.");
  else if (filledNumbers.length / studentNumbers.length < 0.9)
    warnings.push("Bazı satırlarda öğrenci numarası okunamadı.");
  else if (new Set(filledNumbers).size / filledNumbers.length < 0.9)
    warnings.push("Aynı numaralı çok satır var; numara alanını kontrol edin.");
  if (answerAvg < 0.35)
    warnings.push(
      "Cevap sütunları belirgin değil; sınav türünün doğru seçildiğinden emin olun."
    );
  const problem = templateProblem(template);
  if (problem) warnings.push(problem);

  const firstStudentIndex = Math.max(
    0,
    rows.findIndex((_, i) => !keyIndexes.has(i))
  );
  return {
    template,
    confident:
      warnings.filter(w => !w.startsWith("Dosyada cevap anahtarı")).length ===
      0,
    warnings,
    firstStudentIndex,
  };
}

/**
 * Ekranda dokunulacak hücreler: sütun başına bir görünen karakter. Bayt
 * hizalı dosyada Türkçe harf iki sütun tutar; ikinci sütun boş gösterilir.
 */
export function displayCells(line: string, byBytes: boolean): string[] {
  if (!byBytes) return Array.from(line);
  const encoder = new TextEncoder();
  const out: string[] = [];
  for (const ch of line) {
    out.push(ch);
    for (let i = 1; i < encoder.encode(ch).length; i++) out.push("");
  }
  return out;
}

/**
 * Numara alanı elle düzeltilince anahtar satırının numarası da değişir
 * ("000000000" → "000000"). Anahtar numarayla tanınıyorsa yeni alandaki
 * tek rakam tekrarına göre yeniden bulunur; bulunamazsa olduğu gibi kalır.
 */
export function keyRowsForNumber(
  text: string,
  template: OpticalTemplate
): OpticalTemplate["keyRows"] {
  if (template.keyRows.kind !== "numberEquals" || templateProblem(template))
    return template.keyRows;
  const rows = parseDat(text, { ...template, keyRows: { kind: "none" } }).rows;
  const repeated = rows.map(row => row.number).filter(v => /^(\d)\1+$/.test(v));
  if (repeated.length === 0 || repeated.length > 4) return template.keyRows;
  return { kind: "numberEquals", value: repeated[0] };
}
