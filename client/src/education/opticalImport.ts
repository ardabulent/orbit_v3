import type { ExamSection } from "./examNetService";
import {
  buildNetImport,
  sameStudentNumber,
  type NetImportResult,
  type NetImportStudent,
} from "./netImport";
import { turkishNameKey } from "./importNormalize";
import {
  marksFromText,
  scoredRowsToTable,
  type AnswerKeys,
  type DatRow,
  type Mark,
  type OpticalTemplate,
  type ScoredRow,
} from "./opticalDat";

/**
 * .dat'tan sınav sonucu aktarma: pencerenin saf mantığı (ana plan 4.20,
 * 2. parça, 2026-12-02).
 *
 * Okuma ve değerlendirme `opticalDat.ts`te; burada sınava bağlanır:
 * şablon dersi → sınav bölümü eşlemesi, aynı numaralı satırlar (kurum
 * sahibi hangisinin alınacağını seçer — araştırmadaki Delta kalıbı), elle
 * anahtar ve Excel aktarmanın eşleştirmesi (`buildNetImport`, K-06).
 * Kayıt yapmaz: hücreler net tablosuna dolar, kullanıcı "Netleri kaydet"e
 * basar.
 */

/** Şablon dersi sırasıyla → sınav bölümü kimliği (eşlenmediyse null). */
export type SectionMap = (string | null)[];

/**
 * Önce adla (Türkçe harf ve boşluk farkı önemsiz), olmazsa sırayla eşler.
 * Sırayla eşleme yalnız ders sayıları aynıysa yapılır; aksi hâlde kullanıcı
 * seçer — yanlış derse not yazmaktansa sormak yeğdir.
 */
export function guessSectionMap(
  templateSections: { name: string }[],
  examSections: ExamSection[]
): SectionMap {
  const used = new Set<string>();
  const byName = templateSections.map(section => {
    const key = turkishNameKey(section.name);
    const match = examSections.find(
      exam => !used.has(exam.id) && turkishNameKey(exam.name) === key
    );
    if (match) used.add(match.id);
    return match?.id ?? null;
  });
  if (byName.every(Boolean)) return byName;
  if (templateSections.length === examSections.length) {
    return templateSections.map((_, index) => examSections[index].id);
  }
  return byName;
}

/** Aynı numarayı taşıyan satır grupları (iki ya da daha çok satır). */
export function duplicateGroups(rows: DatRow[]): DatRow[][] {
  const groups: DatRow[][] = [];
  for (const row of rows) {
    const group = groups.find(g => sameStudentNumber(g[0].number, row.number));
    if (group) group.push(row);
    else groups.push([row]);
  }
  return groups.filter(group => group.length > 1);
}

/**
 * Aynı numaralı satırlardan kullanıcının seçtiğini bırakır. `chosen`:
 * numara → alınacak satırın dosyadaki satır numarası. Seçilmemiş grup
 * olduğu sürece aktarma başlamaz (çağıran `unresolvedDuplicates`a bakar).
 */
export function keepChosenRows(
  rows: DatRow[],
  chosen: Record<string, number>
): DatRow[] {
  const groups = duplicateGroups(rows);
  return rows.filter(row => {
    const group = groups.find(g => g.includes(row));
    if (!group) return true;
    return chosen[group[0].number] === row.line;
  });
}

export function unresolvedDuplicates(
  rows: DatRow[],
  chosen: Record<string, number>
): DatRow[][] {
  return duplicateGroups(rows).filter(
    group => !group.some(row => chosen[group[0].number] === row.line)
  );
}

/**
 * Elle yazılan anahtar: kitapçık → ders → dizi. Boş dizi "bu kitapçık yok"
 * demektir. Kitapçıksız şablonda kitapçık adı "".
 */
export function keysFromText(
  template: OpticalTemplate,
  texts: Record<string, string[]>
): AnswerKeys {
  const keys: AnswerKeys = {};
  for (const [booklet, perSection] of Object.entries(texts)) {
    if (perSection.every(text => !text.trim())) continue;
    keys[booklet] = template.sections.map((section, index) =>
      // Elle anahtarda boş bırakılan soru iptal sayılır (dosyadaki gibi).
      marksFromText(perSection[index] ?? "", section.questionCount).map(mark =>
        mark === "" ? "?" : mark
      )
    );
  }
  return keys;
}

/** Kayda gidecek soru soru cevaplar (4.20 C). Diziler bölüm uzunluğunda. */
export type AnswerSheetPayload = {
  keys: { sectionId: string; booklet: string; answers: string }[];
  sheets: {
    sectionId: string;
    studentId: string;
    booklet: string;
    answers: string;
  }[];
};

/** İşaretler → saklama biçimi: şık harfi, boş " ", geçersiz "?". */
function marksToText(marks: Mark[], length: number, pad: string): string {
  const text = marks
    .slice(0, length)
    .map(mark => (mark === "" ? " " : mark))
    .join("");
  return text.padEnd(length, pad);
}

export type OpticalImportSummary = NetImportResult & {
  /** Tabloya aktarılan öğrencilerin cevap kâğıtları ve anahtar. */
  answerSheets: AnswerSheetPayload;
  /** Değerlendirilemeyen satırlar (anahtar/kitapçık sorunu). */
  unscored: ScoredRow[];
  /** Çift işaret ya da okunamayan karakter sayısı (yanlışa dahil). */
  invalidMarks: number;
  /** Anahtarda iptal edilmiş soru sayısı (ders başına, herkese doğru). */
  cancelledQuestions: number;
  /** Şablonda olup sınavda karşılığı seçilmemiş dersler. */
  unmappedSections: string[];
};

export function buildOpticalImport(input: {
  scored: ScoredRow[];
  /** Değerlendirmede kullanılan anahtar (dosyadan ya da elle). */
  keys: AnswerKeys;
  template: OpticalTemplate;
  sectionMap: SectionMap;
  examSections: ExamSection[];
  students: NetImportStudent[];
  absentStudentIds: Set<string>;
  otherStudents?: { code?: string; name: string; group: string | null }[];
}): OpticalImportSummary {
  const { scored, template, sectionMap, examSections } = input;
  const table = scoredRowsToTable(scored, template);
  const sections: Record<string, { correct: number; wrong: number }> = {};
  sectionMap.forEach((sectionId, index) => {
    if (sectionId)
      sections[sectionId] = { correct: 2 + index * 2, wrong: 3 + index * 2 };
  });
  const result = buildNetImport({
    table,
    mapping: { headerRow: 0, numberColumn: 0, nameColumn: 1, sections },
    sections: examSections,
    students: input.students,
    absentStudentIds: input.absentStudentIds,
    otherStudents: input.otherStudents,
  });
  const scoredOk = scored.filter(row => !row.problem);
  const firstKeyed = scoredOk[0];
  // `buildNetImport` ara tablonun satır numarasını yazar (başlık 1. satır);
  // kullanıcıya .dat dosyasındaki gerçek satır gösterilir.
  const datLine = (tableRow: number) =>
    scoredOk[tableRow - 2]?.line ?? tableRow;

  // Cevap kâğıdı yalnız tabloya hücresi düşen öğrenci ve ders için.
  const answerSheets: AnswerSheetPayload = { keys: [], sheets: [] };
  const keysUsed = new Set<string>();
  for (const row of scoredOk) {
    const student = input.students.find(
      s => s.studentCode && sameStudentNumber(s.studentCode, row.number)
    );
    if (!student) continue;
    sectionMap.forEach((sectionId, index) => {
      if (!sectionId || !result.cells[`${student.studentId}|${sectionId}`])
        return;
      const exam = examSections.find(e => e.id === sectionId);
      if (!exam) return;
      answerSheets.sheets.push({
        sectionId,
        studentId: student.studentId,
        booklet: row.booklet,
        answers: marksToText(row.answers[index] ?? [], exam.questionCount, " "),
      });
      for (const [booklet, key] of Object.entries(input.keys)) {
        const id = `${sectionId}|${booklet}`;
        if (keysUsed.has(id) || !key[index]) continue;
        keysUsed.add(id);
        answerSheets.keys.push({
          sectionId,
          booklet,
          // Anahtarda eksik soru iptal ("?") sayılır.
          answers: marksToText(
            key[index].map(mark => (mark === "" ? "?" : mark)),
            exam.questionCount,
            "?"
          ),
        });
      }
    });
  }

  return {
    ...result,
    answerSheets,
    unknown: result.unknown.map(u => ({ ...u, row: datLine(u.row) })),
    problems: result.problems.map(p => ({ ...p, row: datLine(p.row) })),
    unscored: scored.filter(row => row.problem),
    invalidMarks: scoredOk.reduce(
      (sum, row) => sum + row.scores.reduce((s, score) => s + score.invalid, 0),
      0
    ),
    cancelledQuestions: firstKeyed
      ? firstKeyed.scores.reduce((sum, score) => sum + score.cancelled, 0)
      : 0,
    unmappedSections: template.sections
      .filter((_, index) => !sectionMap[index])
      .map(section => section.name),
  };
}
