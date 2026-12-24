/**
 * Kurum içi soru havuzu — saf kurallar (2026-12-24, kurum sahibi onayı).
 *
 * `aiSimilarQuestions.ts` ile aynı düzen: hem `ai-similar-questions` sunucu
 * fonksiyonu hem birim testleri aynı kodu çalıştırır.
 *
 *   * Konu anahtarı: müfredat kodu (`TYT.MAT.08.02`) ya da kuruma özel konu
 *     (`K:<uuid>`). Yapay zekâ yalnız kendisine verilen adaylardan seçebilir.
 *   * Çapraz çözüm: üretilen soru, cevabı gösterilmeden yapay zekâya ayrıca
 *     çözdürülür; harf tutmazsa soru havuza "failed" girer ve dağıtılmaz,
 *     ilk öğrenciye de "ikinci kontrolde farklı cevap" notuyla gösterilir.
 */

import { DATA_SAFETY_RULES, wrapData } from "./aiSafety.ts";
import { SIMILAR_STEPS, type SimilarQuestion } from "./aiSimilarQuestions.ts";

/** Havuzdan getirme günlük sınırı (yapay zekâ üretiminin 5'inden ayrı). */
export const POOL_DAILY_LIMIT = 20;

/** Havuzdan gelen kayıtların `model` sütunu. */
export const POOL_MODEL = "havuz";

const CODE_PATTERN = /^(TYT|AYT|LGS)\.[A-Z]{3}\.[0-9]{2}\.[0-9]{2}$/;
const CUSTOM_PATTERN =
  /^K:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type TopicCandidate = { a: string; k: string };

export function isTopicKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    (CODE_PATTERN.test(value) || CUSTOM_PATTERN.test(value))
  );
}

/** Konu anahtarının tablo sütunları. */
export function topicColumns(key: string | null): {
  topic_code: string | null;
  custom_topic_id: string | null;
} {
  if (!key) return { topic_code: null, custom_topic_id: null };
  return key.startsWith("K:")
    ? { topic_code: null, custom_topic_id: key.slice(2) }
    : { topic_code: key, custom_topic_id: null };
}

/** `ai_similar_question_source.adaylar` → güvenli aday listesi. */
export function readCandidates(raw: unknown): TopicCandidate[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(item => {
    const row = (item ?? {}) as Record<string, unknown>;
    return isTopicKey(row.a) && typeof row.k === "string"
      ? [{ a: row.a, k: row.k.slice(0, 200) }]
      : [];
  });
}

/** Modelin seçtiği konu yalnız adaylardan biriyse kabul edilir. */
export function pickTopicKey(
  raw: unknown,
  candidates: TopicCandidate[]
): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  return candidates.some(candidate => candidate.a === value) ? value : null;
}

// ---------------------------------------------------------------------------
// Havuzdan seçim
// ---------------------------------------------------------------------------

export type PoolQuestion = SimilarQuestion & {
  /** Havuz satırı; favori ve hata bildirimi buna bağlanır. */
  havuz_id: string;
  /** Çapraz çözüm: true tuttu, false tutmadı, null yapılamadı. */
  dogrulandi?: boolean | null;
};

/**
 * `internal_pick_pool_questions` çıktısı: her basamaktan bir soru, sırayla.
 * Biçim bozuksa null (yapay zekâ üretir).
 */
export function readPoolPick(raw: unknown): PoolQuestion[] | null {
  if (!Array.isArray(raw) || raw.length !== SIMILAR_STEPS.length) return null;
  const sorular: PoolQuestion[] = [];
  for (const [index, item] of raw.entries()) {
    const row = (item ?? {}) as Record<string, unknown>;
    const content = (row.content ?? {}) as Record<string, unknown>;
    if (
      typeof row.id !== "string" ||
      content.basamak !== SIMILAR_STEPS[index] ||
      typeof content.soru !== "string" ||
      typeof content.dogru !== "string" ||
      typeof content.cozum !== "string" ||
      !Array.isArray(content.secenekler)
    ) {
      return null;
    }
    sorular.push({
      ...(content as unknown as SimilarQuestion),
      havuz_id: row.id,
      dogrulandi: true,
    });
  }
  return sorular;
}

// ---------------------------------------------------------------------------
// Çapraz çözüm
// ---------------------------------------------------------------------------

export const VERIFY_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["cevaplar"],
  properties: {
    cevaplar: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["cozum", "harf"],
        properties: {
          cozum: { type: "string" },
          harf: { type: "string", enum: ["A", "B", "C", "D", "E", "-"] },
        },
      },
    },
  },
} as const;

export const VERIFY_SYSTEM_PROMPT = `Rolün: YKS ve LGS sorularını çözen dikkatli bir öğretmensin. Sana 3 çoktan seçmeli soru verilecek; cevap anahtarı verilmeyecek.

Görev: Her soruyu baştan, kendin çöz. Her soru için önce "cozum" alanına kısa çözümünü yaz (en çok 400 karakter, adım atlamadan), sonra "harf" alanına doğru seçeneğin harfini yaz (1. seçenek A, 2. B, 3. C, 4. D, 5. E).
- Soru eksik, çelişkili ya da birden çok seçenek doğruysa "harf" alanına "-" yaz.
- Seçeneklerin sırasını değiştirme; harfi yazmadan önce sırayı say.
- Soruları verildikleri sırayla cevapla.

${DATA_SAFETY_RULES}`;

export function verifyUserMessage(sorular: SimilarQuestion[]): string {
  return wrapData(
    `Çözülecek sorular (JSON). Her birinde "soru" ve sırayla A–E "secenekler" var.`,
    {
      sorular: sorular.map(row => ({
        soru: row.soru,
        secenekler: row.secenekler,
      })),
    }
  );
}

/**
 * Çapraz çözümün sonucu, soru başına: true tuttu, false tutmadı. Biçim
 * bozuksa null (soru havuza "pending" girer, dağıtılmaz).
 */
export function readVerifyResult(
  raw: unknown,
  sorular: SimilarQuestion[]
): boolean[] | null {
  const value = (raw ?? {}) as Record<string, unknown>;
  if (
    !Array.isArray(value.cevaplar) ||
    value.cevaplar.length !== sorular.length
  ) {
    return null;
  }
  const result: boolean[] = [];
  for (const [index, item] of value.cevaplar.entries()) {
    const harf = ((item ?? {}) as Record<string, unknown>).harf;
    if (typeof harf !== "string") return null;
    result.push(harf === sorular[index].dogru);
  }
  return result;
}

export function verifyStatus(
  result: boolean | null
): "passed" | "failed" | "pending" {
  if (result === null) return "pending";
  return result ? "passed" : "failed";
}
