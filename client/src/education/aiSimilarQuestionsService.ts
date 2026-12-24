import { supabase } from "@/lib/supabaseClient";
import { AI_INSIGHT_ERROR_TEXT, invokeAiFunction } from "./aiInsightService";

/**
 * Yapay zekâ benzer soru (6.6 / YZ3, 2026-12-13).
 *
 * Kurallar sunucuda: soruları `ai-similar-questions` yazar (yalnız kaydın
 * sahibi öğrenci, günde 5 kez, kurum tavanı, fotoğraf yalnız onayla); okumayı
 * RLS süzer (defteri görenler, özellik açıkken). Burada yalnız çağrılır.
 */

/** Üç basamak (2026-12-24); eski kayıtlarda yok. */
export type SimilarStep = "ikiz" | "baglam" | "zor";

export const SIMILAR_STEP_LABEL: Record<SimilarStep, string> = {
  ikiz: "Aynı kalıp",
  baglam: "Farklı bağlam",
  zor: "Bir adım zor",
};

/**
 * Yöneticinin eklediği sorular (`kaynak: "kurum"`) basamak adı yerine zorluk
 * yazar (kurum sahibi, 2026-12-24): yönetici Excel'de Kolay/Orta/Zor seçer.
 */
export const INSTITUTION_LEVEL_LABEL: Record<SimilarStep, string> = {
  ikiz: "Kolay",
  baglam: "Orta",
  zor: "Zor",
};

export function stepLabel(question: {
  basamak?: SimilarStep;
  kurum?: boolean;
}): string | null {
  if (!question.basamak) return null;
  return question.kurum
    ? INSTITUTION_LEVEL_LABEL[question.basamak]
    : SIMILAR_STEP_LABEL[question.basamak];
}

export type SimilarQuestion = {
  basamak?: SimilarStep;
  /** Yöneticinin eklediği soru (etiket Kolay/Orta/Zor). */
  kurum?: boolean;
  soru: string;
  secenekler: string[];
  dogru: string;
  cozum: string;
  /** Kurum içi havuzdaki satır (2026-12-24); favori ve hata bildirimi buna bağlanır. */
  havuzId?: string;
};

export type SimilarQuestionSet = {
  id: string;
  createdAt: string;
  /** Anahtar tanımlı değilken kuralla yazılmış örnek mi? */
  placeholder: boolean;
  /** Kurum içi havuzdan mı geldi (yapay zekâ bu öğrenci için çağrılmadı)? */
  fromPool: boolean;
  usedPhoto: boolean;
  sorular: SimilarQuestion[];
};

export const SIMILAR_DAILY_LIMIT = 5;
export const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

/** Sunucudan gelen satırı savunmacı okur; biçimi bozuksa `null`. */
export function readSimilarQuestions(row: unknown): SimilarQuestionSet | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const content = (r.content ?? {}) as Record<string, unknown>;
  if (typeof r.id !== "string" || !Array.isArray(content.sorular)) return null;
  const sorular = content.sorular.flatMap(item => {
    const q = (item ?? {}) as Record<string, unknown>;
    const secenekler = Array.isArray(q.secenekler)
      ? q.secenekler.filter((o): o is string => typeof o === "string")
      : [];
    return typeof q.soru === "string" &&
      typeof q.dogru === "string" &&
      typeof q.cozum === "string" &&
      secenekler.length === OPTION_LETTERS.length
      ? [
          {
            ...(typeof q.basamak === "string" && q.basamak in SIMILAR_STEP_LABEL
              ? { basamak: q.basamak as SimilarStep }
              : {}),
            ...(q.kaynak === "kurum" ? { kurum: true } : {}),
            soru: q.soru,
            secenekler,
            dogru: q.dogru,
            cozum: q.cozum,
            ...(typeof q.havuz_id === "string" ? { havuzId: q.havuz_id } : {}),
          },
        ]
      : [];
  });
  if (sorular.length === 0) return null;
  return {
    id: r.id,
    createdAt: String(r.created_at ?? ""),
    placeholder: r.model === "yer-tutucu",
    fromPool: r.model === "havuz",
    usedPhoto: r.used_photo === true,
    sorular,
  };
}

export async function loadSimilarQuestions(
  entryId: string
): Promise<SimilarQuestionSet | null> {
  const { data, error } = await supabase
    .from("ai_similar_questions")
    .select("id, created_at, model, used_photo, content")
    .eq("mistake_entry_id", entryId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error("Benzer sorular okunamadı.", { cause: error });
  }
  return readSimilarQuestions(data);
}

export const AI_SIMILAR_ERROR_TEXT: Record<string, string> = {
  ...AI_INSIGHT_ERROR_TEXT,
  not_owner: "Benzer soruyu yalnız defterin sahibi öğrenci üretebilir.",
  not_found: "Bu kayıt bulunamadı.",
  daily_limit: `Bugün için benzer soru hakkın doldu (günde en çok ${SIMILAR_DAILY_LIMIT}). Yarın yeniden deneyebilirsin.`,
  not_enough_data:
    "Benzer soru için konu, not ya da fotoğraf gerekiyor. Kaydı düzenleyip konuyu yaz.",
  photo_too_large: "Fotoğraf çok büyük; kaydı düzenleyip yeniden ekle.",
  questions_rejected:
    "Hazırlanan sorular kalite denetiminden geçmedi ve gösterilmedi. Yeniden deneyin.",
};

export function requestSimilarQuestions(
  entryId: string,
  includePhoto: boolean
): Promise<"created" | "cached" | "from_pool"> {
  return invokeAiFunction(
    "ai-similar-questions",
    { entryId, includePhoto },
    AI_SIMILAR_ERROR_TEXT
  );
}
