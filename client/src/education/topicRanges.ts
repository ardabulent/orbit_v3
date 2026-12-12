/**
 * Konu dağılımı metni ↔ aralık listesi (konu bazlı başarı KB1, 2026-12-12).
 *
 * Ekranda dağılım düz metin olarak yazılır ya da yayınevinin Excel
 * tablosundan yapıştırılır. Tanınan satırlar:
 *
 *   1-4 Sayılar        1–4⇥Sayılar        1 - 4; Sayılar
 *   Sayılar⇥1-4        (konu önce)
 *   7⇥Sayılar          (soru başına satır; ardışık aynı konu birleşir)
 *
 * Numara içermeyen satırlar (ör. tablo başlığı) atlanır ve sayılır.
 * Doğrulamanın asıl yeri `save_exam_topic_map`'tır; buradaki denetim
 * yalnız kullanıcıya kaydetmeden önce söylemek içindir.
 */

export type TopicRange = { first: number; last: number; topic: string };

export type ParsedTopics = {
  ranges: TopicRange[];
  /** Numara bulunamadığı için atlanan dolu satırlar (başlık vb.). */
  skipped: number;
  /** Kaydı engelleyen sorunlar; boşsa kaydedilebilir. */
  problems: string[];
};

const RANGE = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/;
const MAX_TOPIC = 80;

function splitLine(line: string): [string, string] | null {
  const cells = line
    .split(/\t|;|\s{2,}/)
    .map(cell => cell.trim())
    .filter(Boolean);
  if (cells.length >= 2) {
    if (RANGE.test(cells[0])) return [cells[0], cells.slice(1).join(" ")];
    const last = cells[cells.length - 1];
    if (RANGE.test(last)) return [last, cells.slice(0, -1).join(" ")];
  }
  // Tek boşlukla ayrılmış "1-4 Sayılar" / "1 - 4 Sayılar".
  const lead = line
    .trim()
    .match(/^(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)[\s.):]+(.+)$/);
  if (lead) return [lead[1], lead[2]];
  return null;
}

export function parseTopicText(
  text: string,
  questionCount: number
): ParsedTopics {
  const raw: TopicRange[] = [];
  let skipped = 0;
  const problems: string[] = [];

  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = splitLine(line);
    if (!parts) {
      skipped += 1;
      continue;
    }
    const match = parts[0].match(RANGE);
    if (!match) {
      skipped += 1;
      continue;
    }
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    const topic = parts[1].replace(/\s+/g, " ").trim();
    if (!topic) {
      skipped += 1;
      continue;
    }
    raw.push({ first, last, topic });
  }

  raw.sort((a, b) => a.first - b.first || a.last - b.last);

  // Ardışık, aynı konulu satırları birleştir (soru başına tablolar).
  const ranges: TopicRange[] = [];
  for (const range of raw) {
    const previous = ranges[ranges.length - 1];
    if (
      previous &&
      previous.topic.toLocaleLowerCase("tr") ===
        range.topic.toLocaleLowerCase("tr") &&
      range.first === previous.last + 1
    ) {
      previous.last = range.last;
    } else {
      ranges.push({ ...range });
    }
  }

  for (const range of ranges) {
    const label =
      range.first === range.last
        ? `${range.first}`
        : `${range.first}–${range.last}`;
    if (range.first < 1 || range.last < range.first) {
      problems.push(`${label}: aralık ters yazılmış.`);
    } else if (range.last > questionCount) {
      problems.push(`${label}: bu bölümde ${questionCount} soru var.`);
    }
    if (range.topic.length > MAX_TOPIC) {
      problems.push(
        `${label}: konu adı en çok ${MAX_TOPIC} karakter olabilir.`
      );
    }
  }
  for (let index = 1; index < ranges.length; index += 1) {
    if (ranges[index].first <= ranges[index - 1].last) {
      problems.push(
        `${ranges[index].first}. soru iki konuya yazılmış (${ranges[index - 1].topic}, ${ranges[index].topic}).`
      );
    }
  }

  return { ranges, skipped, problems };
}

/** Kaydedilmiş aralıkları düzenlenebilir metne çevirir. */
export function formatTopicText(ranges: readonly TopicRange[]): string {
  return ranges
    .map(range =>
      range.first === range.last
        ? `${range.first} ${range.topic}`
        : `${range.first}–${range.last} ${range.topic}`
    )
    .join("\n");
}

/** Konusu yazılmış soru sayısı (örtüşme yoksa). */
export function coveredQuestions(ranges: readonly TopicRange[]): number {
  return ranges.reduce((sum, range) => sum + (range.last - range.first + 1), 0);
}
