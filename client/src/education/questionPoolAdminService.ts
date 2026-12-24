import { supabase } from "@/lib/supabaseClient";
import { buildXlsx } from "@/lib/xlsxWriter";
import {
  OPTION_LETTERS,
  type SimilarQuestion,
} from "./aiSimilarQuestionsService";
import type { CurriculumTopic } from "./curriculumService";
import type { ImportSheet } from "./importMapping";
import { readPoolContent } from "./questionPoolFeedbackService";

/**
 * Yöneticinin Soru Havuzu sekmesi (2026-12-24).
 *
 * Kurum sahibi kararları: toplu ekleme Excel şablonuyla; yönetici onayı
 * yeter (yapay zekâ kontrolü yok); onaylanan soru öğrencilere dağıtılır.
 * Kurallar SQL'de (`import_pool_questions`, `manage_pool_questions`); bu
 * modül şablonu yazar, dosyayı satırlara çevirir ve çağırır.
 */

// ---------------------------------------------------------------------------
// Liste
// ---------------------------------------------------------------------------

/** Sekmedeki süzgeçler. */
export type PoolFilter = "active" | "pending" | "reported" | "archived";

export const POOL_FILTER_LABEL: Record<PoolFilter, string> = {
  active: "Yayında",
  pending: "Onay bekleyen",
  reported: "Bildirilen",
  archived: "Arşiv",
};

export const POOL_PAGE_SIZE = 30;

export type PoolSource = "ai" | "institution";

export type PoolItem = {
  id: string;
  question: SimilarQuestion;
  topic: string | null;
  source: PoolSource;
  createdAt: string;
  favorites: number;
  openReports: number;
  difficulty: { kolay: number; uygun: number; zor: number };
};

type RawItem = {
  id: string;
  content: unknown;
  model: string;
  created_at: string;
  curriculum_topics: { topic?: string } | null;
  organization_custom_topics: { topic?: string } | null;
  question_pool_feedback: {
    favorite: boolean;
    difficulty: string | null;
    reported_at: string | null;
    report_resolved_at: string | null;
  }[];
};

export function mapPoolItem(raw: RawItem): PoolItem | null {
  const question = readPoolContent(raw.content);
  if (!question) return null;
  const feedback = Array.isArray(raw.question_pool_feedback)
    ? raw.question_pool_feedback
    : [];
  const difficulty = { kolay: 0, uygun: 0, zor: 0 };
  for (const row of feedback) {
    if (
      row.difficulty === "kolay" ||
      row.difficulty === "uygun" ||
      row.difficulty === "zor"
    ) {
      difficulty[row.difficulty] += 1;
    }
  }
  return {
    id: raw.id,
    question,
    topic:
      raw.curriculum_topics?.topic ??
      raw.organization_custom_topics?.topic ??
      null,
    source: raw.model === "kurum" ? "institution" : "ai",
    createdAt: raw.created_at,
    favorites: feedback.filter(row => row.favorite).length,
    openReports: feedback.filter(
      row => row.reported_at != null && row.report_resolved_at == null
    ).length,
    difficulty,
  };
}

const ITEM_COLUMNS =
  "id, content, model, created_at, curriculum_topics(topic), organization_custom_topics(topic), question_pool_feedback(favorite, difficulty, reported_at, report_resolved_at)";

/** Süzgecin sütun koşulları: [sütun, eşit mi, değer]. */
export function filterConditions(
  filter: PoolFilter
): [column: string, equal: boolean, value: string][] {
  if (filter === "active") {
    return [
      ["status", true, "active"],
      ["verify_status", true, "passed"],
    ];
  }
  if (filter === "pending") {
    return [
      ["status", true, "active"],
      ["verify_status", false, "passed"],
    ];
  }
  if (filter === "reported") return [["status", true, "hidden"]];
  return [["status", true, "archived"]];
}

export async function loadPoolItems(
  organizationId: string,
  filter: PoolFilter,
  page: number
): Promise<{ rows: PoolItem[]; hasMore: boolean }> {
  const from = page * POOL_PAGE_SIZE;
  let query = supabase
    .from("question_pool_items")
    .select(ITEM_COLUMNS)
    .eq("organization_id", organizationId);
  for (const [column, equal, value] of filterConditions(filter)) {
    query = equal ? query.eq(column, value) : query.neq(column, value);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + POOL_PAGE_SIZE);
  if (error) throw new Error("Soru havuzu okunamadı.", { cause: error });
  const raw = (data ?? []) as unknown as RawItem[];
  return {
    rows: raw
      .slice(0, POOL_PAGE_SIZE)
      .map(mapPoolItem)
      .filter((row): row is PoolItem => row !== null),
    hasMore: raw.length > POOL_PAGE_SIZE,
  };
}

export async function loadPoolCounts(
  organizationId: string
): Promise<Record<PoolFilter, number>> {
  const filters = Object.keys(POOL_FILTER_LABEL) as PoolFilter[];
  const results = await Promise.all(
    filters.map(filter => {
      let query = supabase
        .from("question_pool_items")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId);
      for (const [column, equal, value] of filterConditions(filter)) {
        query = equal ? query.eq(column, value) : query.neq(column, value);
      }
      return query;
    })
  );
  const counts = {} as Record<PoolFilter, number>;
  filters.forEach((filter, index) => {
    const result = results[index];
    if (result.error) {
      throw new Error("Soru havuzu okunamadı.", { cause: result.error });
    }
    counts[filter] = result.count ?? 0;
  });
  return counts;
}

export type PoolDecision = "approve" | "archive" | "restore";

export async function managePoolQuestions(
  itemIds: string[],
  decision: PoolDecision
): Promise<number> {
  const { data, error } = await supabase.rpc("manage_pool_questions", {
    item_ids: itemIds,
    decision,
  });
  if (error) {
    throw new Error(
      error.code === "42501"
        ? "Bu işlem için yetkiniz yok."
        : "İşlem yapılamadı.",
      { cause: error }
    );
  }
  return Number(data ?? 0);
}

// ---------------------------------------------------------------------------
// Excel şablonu
// ---------------------------------------------------------------------------

export const POOL_TEMPLATE_HEADER = [
  "Konu",
  "Seviye",
  "Soru",
  "A",
  "B",
  "C",
  "D",
  "E",
  "Doğru cevap",
  "Çözüm",
] as const;

/**
 * Şablon: "Sorular" sayfası (başlık + bir örnek) ve kurumun kapsamdaki
 * konuları ("Konular": kod, sınav, ders, ünite, konu). Konu sütununa kod ya
 * da kurum listesinde tek olan konu adı yazılır.
 */
export function buildPoolTemplate(topics: CurriculumTopic[]): Uint8Array {
  const inScope = topics.filter(
    topic => topic.inScope && topic.retiredYear === null
  );
  const sample = inScope[0];
  return buildXlsx([
    {
      name: "Sorular",
      rows: [
        [...POOL_TEMPLATE_HEADER],
        [
          sample ? (sample.isCustom ? sample.topic : sample.key) : "",
          "Orta",
          "Örnek: 2^x = 8 ise x kaçtır? (Bu satırı silin)",
          "1",
          "2",
          "3",
          "4",
          "5",
          "C",
          "8 = 2^3 olduğundan x = 3.",
        ],
      ],
    },
    {
      name: "Konular",
      rows: [
        ["Konu kodu", "Sınav", "Ders", "Ünite", "Konu"],
        ...inScope.map(topic => [
          topic.isCustom ? "" : topic.key,
          topic.exam === "DIGER" ? "Diğer" : topic.exam,
          topic.subject,
          topic.unit,
          topic.topic,
        ]),
      ],
    },
  ]);
}

export function downloadPoolTemplate(topics: CurriculumTopic[]): void {
  const bytes = buildPoolTemplate(topics);
  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "soru-havuzu-sablonu.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Dosyadan satırlara
// ---------------------------------------------------------------------------

export const POOL_IMPORT_LIMIT = 200;

export type PoolImportRow = {
  satir: number;
  konu: string;
  seviye: string;
  soru: string;
  secenekler: string[];
  dogru: string;
  cozum: string;
};

const headerKey = (value: string) =>
  value.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();

/**
 * "Sorular" sayfasını (yoksa ilk sayfayı) satırlara çevirir. Başlıklar
 * şablondaki adlarla eşlenir; sıra değişebilir. Örnek satır ("Bu satırı
 * silin") ve tamamen boş satırlar atlanır. Asıl denetim SQL'de.
 */
export function parsePoolSheets(
  sheets: ImportSheet[]
): { ok: true; rows: PoolImportRow[] } | { ok: false; message: string } {
  const sheet =
    sheets.find(item => headerKey(item.name) === "sorular") ?? sheets[0];
  if (!sheet || sheet.table.length < 2) {
    return { ok: false, message: "Dosyada soru satırı bulunamadı." };
  }
  const header = sheet.table[0].map(headerKey);
  const index = Object.fromEntries(
    POOL_TEMPLATE_HEADER.map(name => [name, header.indexOf(headerKey(name))])
  ) as Record<(typeof POOL_TEMPLATE_HEADER)[number], number>;
  const missing = POOL_TEMPLATE_HEADER.filter(
    name => name !== "Seviye" && name !== "Çözüm" && index[name] === -1
  );
  if (missing.length > 0) {
    return {
      ok: false,
      message: `Şablondaki sütunlar bulunamadı: ${missing.join(", ")}. Şablonu indirip onu doldurun.`,
    };
  }
  const cell = (row: string[], name: (typeof POOL_TEMPLATE_HEADER)[number]) =>
    index[name] === -1 ? "" : (row[index[name]] ?? "").trim();

  const rows: PoolImportRow[] = [];
  sheet.table.slice(1).forEach((row, i) => {
    if (row.every(value => (value ?? "").trim() === "")) return;
    const soru = cell(row, "Soru");
    if (soru.includes("(Bu satırı silin)")) return;
    rows.push({
      satir: i + 2,
      konu: cell(row, "Konu"),
      seviye: cell(row, "Seviye"),
      soru,
      secenekler: OPTION_LETTERS.map(letter => cell(row, letter)),
      dogru: cell(row, "Doğru cevap"),
      cozum: cell(row, "Çözüm"),
    });
  });
  if (rows.length === 0) {
    return { ok: false, message: "Dosyada soru satırı bulunamadı." };
  }
  if (rows.length > POOL_IMPORT_LIMIT) {
    return {
      ok: false,
      message: `Bir seferde en çok ${POOL_IMPORT_LIMIT} soru eklenir; dosyada ${rows.length} soru var. Dosyayı bölün.`,
    };
  }
  return { ok: true, rows };
}

export type PoolImportResult = {
  ready: number;
  errors: { row: number; reason: string }[];
  added: number;
};

export async function importPoolQuestions(
  organizationId: string,
  rows: PoolImportRow[],
  dryRun: boolean
): Promise<PoolImportResult> {
  const { data, error } = await supabase.rpc("import_pool_questions", {
    target_organization_id: organizationId,
    question_rows: rows,
    dry_run: dryRun,
  });
  if (error) {
    throw new Error(
      error.code === "42501"
        ? "Soru havuzuna yalnız yönetici soru ekler."
        : error.code === "22023"
          ? error.message
          : "Sorular eklenemedi.",
      { cause: error }
    );
  }
  const result = (data ?? {}) as {
    eklenebilir?: number;
    hatalar?: { satir?: number; neden?: string }[];
    eklenen?: number;
  };
  return {
    ready: Number(result.eklenebilir ?? 0),
    errors: (result.hatalar ?? []).map(item => ({
      row: Number(item.satir ?? 0),
      reason: String(item.neden ?? ""),
    })),
    added: Number(result.eklenen ?? 0),
  };
}
