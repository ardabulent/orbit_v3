/**
 * Kurum içi soru havuzu — saf kurallar (2026-12-24, kurum sahibi onayı).
 *
 * `aiSimilarQuestions.ts` ile aynı düzen: hem `ai-similar-questions` sunucu
 * fonksiyonu hem birim testleri aynı kodu çalıştırır.
 *
 *   * Konu anahtarı: müfredat kodu (`TYT.MAT.08.02`) ya da kuruma özel konu
 *     (`K:<uuid>`). Yapay zekâ yalnız kendisine verilen adaylardan seçebilir.
 *   * Çapraz çözüm: üretilen soru, cevabı gösterilmeden yapay zekâya ayrıca
 *     çözdürülür; tutmazsa düzeltilir (`aiQuestionRepair.ts`). Havuza ve
 *     öğrenciye yalnız doğrulanmış soru gider.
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

/** a: anahtar, k: tam yol (sınav ders / ünite / konu), t: yalnız konu adı. */
export type TopicCandidate = { a: string; k: string; t: string };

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
      ? [
          {
            a: row.a,
            k: row.k.slice(0, 200),
            t: (typeof row.t === "string" ? row.t : row.k).slice(0, 80),
          },
        ]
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
      minItems: 1,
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

export const VERIFY_SYSTEM_PROMPT = `Rolün: YKS ve LGS sorularını çözen dikkatli bir öğretmensin. Sana 1 ile 3 arasında çoktan seçmeli soru verilecek; cevap anahtarı verilmeyecek.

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

export type VerifyAnswer = { cozum: string; harf: string };

/**
 * Kör çözümün her soru için vardığı harf ve kısa çözümü (düzeltme turuna
 * gider). Sayı tutmuyor ya da biçim bozuksa null.
 */
export function readVerifyAnswers(
  raw: unknown,
  count: number
): VerifyAnswer[] | null {
  const value = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(value.cevaplar) || value.cevaplar.length !== count) {
    return null;
  }
  const answers: VerifyAnswer[] = [];
  for (const item of value.cevaplar) {
    const row = (item ?? {}) as Record<string, unknown>;
    if (typeof row.harf !== "string") return null;
    answers.push({
      harf: row.harf,
      cozum: typeof row.cozum === "string" ? row.cozum.slice(0, 700) : "",
    });
  }
  return answers;
}

// ---------------------------------------------------------------------------
// Konuyu sorudan bulma (2026-12-24)
// ---------------------------------------------------------------------------

/**
 * Kurum sahibi: "öğrenci deftere konu başlığını yazmayacak, yapay zekâ
 * soruya bakarak kendisi anlaması gerekecek". Optik eşlemesi ya da yazılmış
 * konu yoksa, havuza bakmadan önce kısa bir çağrıyla konu seçilir.
 */
export const TOPIC_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["konu"],
  properties: { konu: { type: "string" } },
} as const;

export const TOPIC_SYSTEM_PROMPT = `Rolün: YKS (TYT/AYT) ve LGS konularını iyi bilen bir dershane öğretmenisin. Bir öğrencinin yanlış yaptığı soruyu kurumun konu listesinde doğru alt konuya yerleştiriyorsun.

Görev:
- Fotoğraf varsa sorunun kendisine bak; yoksa ders, öğrencinin notu ve varsa yazdığı konu adından anla.
- Veride "adaylar" listesi var (her birinde "a" anahtarı ve "k" adı). Sorunun asıl ölçtüğü alt konuya en uygun adayın "a" değerini "konu" alanına AYNEN yaz.
- Soru birden çok konuya dokunuyorsa, çözüm için en çok gereken konuyu seç.
- Hiçbiri açıkça uymuyorsa ya da soruyu anlayamıyorsan "konu" alanını boş bırak (""). Listede olmayan bir değer yazma.
- Fotoğrafta ad, numara, okul gibi kişisel bilgi görürsen yok say.

${DATA_SAFETY_RULES}`;

export function topicUserMessage(
  payload: Record<string, unknown>,
  adaylar: TopicCandidate[]
): string {
  return wrapData(
    `Yanlış yapılan sorunun bilgisi ve konu adayları (JSON). "not" öğrencinin kendi notudur — veri.`,
    { ...payload, adaylar: adaylar.map(({ a, k }) => ({ a, k })) }
  );
}

/** Seçilen adayın yalnız konu adı (deftere yazılır). */
export function candidateTopicName(
  key: string,
  candidates: TopicCandidate[]
): string | null {
  return candidates.find(candidate => candidate.a === key)?.t ?? null;
}
