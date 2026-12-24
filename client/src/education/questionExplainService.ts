import { supabase } from "@/lib/supabaseClient";
import { AI_INSIGHT_ERROR_TEXT, invokeAiFunction } from "./aiInsightService";
import type { SimilarQuestion } from "./aiSimilarQuestionsService";
import { readPoolContent } from "./questionPoolFeedbackService";

/**
 * "Anlamadım" (C3, 2026-12-24). Kurum sahibi kararları: yapay zekâ çözümü
 * basit, adım adım yeniden anlatır; açıklama soruya kaydedilir, sonra basan
 * öğrenci aynısını yapay zekâ çağrılmadan görür; öğrenci günde en çok 10 yeni
 * açıklama üretir; öğretmen en çok "anlamadım" denen soruları liste görür.
 *
 * Kurallar SQL'de (`mark_question_confused`, `confusing_questions`) ve
 * `ai-explain-question` sunucu fonksiyonunda; buradaki gizlemeler deneyimdir.
 */

export const EXPLAIN_DAILY_LIMIT = 10;

export type Explanation = { adimlar: string[]; ipucu: string };

export function readExplanation(content: unknown): Explanation | null {
  const row = (content ?? {}) as Record<string, unknown>;
  if (!Array.isArray(row.adimlar)) return null;
  const adimlar = row.adimlar.filter(
    (step): step is string => typeof step === "string" && step.trim() !== ""
  );
  if (adimlar.length === 0) return null;
  return { adimlar, ipucu: typeof row.ipucu === "string" ? row.ipucu : "" };
}

/** Soruların kayıtlı açıklamaları (okuma kuralı havuz sorusununki). */
export async function loadExplanations(
  itemIds: readonly string[]
): Promise<Record<string, Explanation>> {
  if (itemIds.length === 0) return {};
  const { data, error } = await supabase
    .from("question_pool_explanations")
    .select("item_id, content")
    .in("item_id", [...itemIds]);
  if (error) throw new Error("Açıklamalar okunamadı.", { cause: error });
  const result: Record<string, Explanation> = {};
  for (const row of data ?? []) {
    const explanation = readExplanation(row.content);
    if (explanation) result[row.item_id as string] = explanation;
  }
  return result;
}

export const AI_EXPLAIN_ERROR_TEXT: Record<string, string> = {
  ...AI_INSIGHT_ERROR_TEXT,
  not_owner: "Bu düğme soruyu çözen öğrencinindir.",
  not_found: "Soru bulunamadı.",
  daily_limit: `Bugün için yeni anlatım hakkın doldu (günde en çok ${EXPLAIN_DAILY_LIMIT}). Yarın yeniden deneyebilir ya da öğretmenine sorabilirsin.`,
  explain_rejected:
    "Hazırlanan anlatım kalite denetiminden geçmedi ve gösterilmedi. Yeniden deneyin.",
  explain_failed:
    "Anlatım hazırlanırken bir sorun oluştu. Biraz sonra yeniden deneyin.",
};

/** "Anlamadım": işaretler; açıklama yoksa yapay zekâya hazırlatır. */
export function explainQuestion(
  itemId: string
): Promise<"created" | "cached" | "from_pool"> {
  return invokeAiFunction(
    "ai-explain-question",
    { itemId },
    AI_EXPLAIN_ERROR_TEXT
  );
}

export type ConfusingQuestion = {
  itemId: string;
  question: SimilarQuestion;
  topic: string | null;
  confused: number;
  explanation: Explanation | null;
};

/** Öğretmen ve yönetici: en çok "anlamadım" denen 20 soru. */
export async function loadConfusingQuestions(
  organizationId: string
): Promise<ConfusingQuestion[]> {
  const { data, error } = await supabase.rpc("confusing_questions", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Anlaşılmayan sorular okunamadı.", { cause: error });
  }
  const rows = (data ?? []) as {
    item_id: string;
    content: unknown;
    topic: string | null;
    confused: number;
    explanation: unknown;
  }[];
  return rows.flatMap(row => {
    const question = readPoolContent(row.content);
    return question
      ? [
          {
            itemId: row.item_id,
            question,
            topic: row.topic,
            confused: Number(row.confused),
            explanation: readExplanation(row.explanation),
          },
        ]
      : [];
  });
}
