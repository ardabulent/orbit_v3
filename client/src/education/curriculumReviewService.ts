import { supabase } from "@/lib/supabaseClient";
import { AI_INSIGHT_ERROR_TEXT, invokeAiFunction } from "./aiInsightService";
import type { SimilarQuestion } from "./aiSimilarQuestionsService";
import type { CurriculumExam } from "./curriculumService";
import { readPoolContent } from "./questionPoolFeedbackService";

/**
 * Yeni öğretim yılı (PR D, 2026-12-24, kurum sahibi onayı).
 *
 * Yönetici yeni yılın programını ders ders yükler (metin ya da tarayıcıda
 * metne çevrilen PDF); yapay zekâ kurumun bugünkü konu listesiyle
 * karşılaştırıp öneri çıkarır; yönetici onaylamadan hiçbir şey değişmez.
 * Konusu kalkan, taşınan ya da kapsamı değişen havuz soruları da öneri
 * listesine düşer. Kurallar SQL'de ve `ai-curriculum-review` sunucu
 * fonksiyonunda; buradaki gizlemeler deneyimdir.
 */

export const REVIEW_TEXT_MIN = 200;
export const REVIEW_TEXT_MAX = 60_000;

export type SuggestionKind = "yeni" | "yok" | "degisti";

export const SUGGESTION_KIND_LABEL: Record<SuggestionKind, string> = {
  yeni: "Yeni konu",
  yok: "Programda yok",
  degisti: "Kapsamı değişti",
};

/** Onaylanınca ne olur (yöneticiye karar vermeden önce söylenir). */
export const SUGGESTION_KIND_EFFECT: Record<SuggestionKind, string> = {
  yeni: "Onaylarsanız kuruma özel konu olarak eklenir.",
  yok: "Onaylarsanız konu kapsam dışı olur; soru havuzu bu konudan soru seçmez.",
  degisti:
    "Onaylarsanız bu konunun havuz soruları Soru Havuzu'ndaki onay listesine düşer.",
};

export type CurriculumSuggestion = {
  id: string;
  exam: CurriculumExam;
  subject: string;
  kind: SuggestionKind;
  /** yeni: önerilen ünite ve konu; yok/degisti: listedeki konu. */
  unit: string;
  topic: string;
  reason: string;
  placeholder: boolean;
  createdAt: string;
};

export const curriculumSuggestionsKey = (organizationId: string) =>
  ["education", "curriculumSuggestions", { organizationId }] as const;

export const poolTopicReviewKey = (organizationId: string) =>
  ["education", "questionPool", "topicReview", { organizationId }] as const;

type SuggestionRow = {
  id: string;
  exam: CurriculumExam;
  subject: string;
  kind: SuggestionKind;
  unit: string | null;
  topic: string | null;
  reason: string;
  model: string;
  created_at: string;
  curriculum_topics: { unit: string; topic: string } | null;
  organization_custom_topics: { unit: string; topic: string } | null;
};

export function mapSuggestions(
  rows: SuggestionRow[] | null
): CurriculumSuggestion[] {
  return (rows ?? []).map(row => {
    const linked = row.curriculum_topics ?? row.organization_custom_topics;
    return {
      id: row.id,
      exam: row.exam,
      subject: row.subject,
      kind: row.kind,
      unit: row.unit ?? linked?.unit ?? "",
      topic: row.topic ?? linked?.topic ?? "",
      reason: row.reason,
      placeholder: row.model === "yer-tutucu",
      createdAt: row.created_at,
    };
  });
}

/** Bekleyen öneriler (yalnız yönetici okur, RLS). */
export async function loadCurriculumSuggestions(
  organizationId: string
): Promise<CurriculumSuggestion[]> {
  const { data, error } = await supabase
    .from("curriculum_suggestions")
    .select(
      "id, exam, subject, kind, unit, topic, reason, model, created_at, curriculum_topics(unit, topic), organization_custom_topics(unit, topic)"
    )
    .eq("organization_id", organizationId)
    .eq("status", "bekliyor")
    .order("exam")
    .order("subject")
    .order("kind")
    .order("created_at");
  if (error) throw new Error("Öneriler okunamadı.", { cause: error });
  return mapSuggestions(data as unknown as SuggestionRow[] | null);
}

export const AI_CURRICULUM_ERROR_TEXT: Record<string, string> = {
  ...AI_INSIGHT_ERROR_TEXT,
  not_admin: "Müfredat önerilerini yalnız kurum yöneticisi isteyebilir.",
  no_topics:
    "Bu sınav ve derste kurumunuzun konu listesi boş. Dersi kontrol edin.",
  text_too_short: `Program metni çok kısa. En az ${REVIEW_TEXT_MIN} karakterlik bir bölüm yapıştırın.`,
  invalid_input: `İstek geçersiz. Program metni ${REVIEW_TEXT_MIN}–${REVIEW_TEXT_MAX.toLocaleString("tr-TR")} karakter olmalı.`,
  review_rejected:
    "Hazırlanan öneriler kalite denetiminden geçmedi ve kaydedilmedi. Yeniden deneyin.",
  review_failed:
    "Öneriler hazırlanırken bir sorun oluştu. Biraz sonra yeniden deneyin.",
};

/** Yapay zekâya programı karşılaştırtır; dersin eski önerileri yenilenir. */
export async function requestCurriculumReview(input: {
  organizationId: string;
  exam: CurriculumExam;
  subject: string;
  text: string;
}): Promise<void> {
  await invokeAiFunction(
    "ai-curriculum-review",
    input,
    AI_CURRICULUM_ERROR_TEXT
  );
}

function failure(error: { code?: string; message?: string }, fallback: string) {
  // 42501/22023 sunucunun Türkçe iletisini taşır.
  return ["42501", "22023"].includes(error.code ?? "")
    ? (error.message ?? fallback)
    : fallback;
}

export async function decideCurriculumSuggestions(
  ids: readonly string[],
  decision: "approve" | "reject"
): Promise<number> {
  const { data, error } = await supabase.rpc("decide_curriculum_suggestions", {
    suggestion_ids: [...ids],
    decision,
  });
  if (error) {
    throw new Error(failure(error, "Karar kaydedilemedi."), { cause: error });
  }
  return Number(data ?? 0);
}

// ---------------------------------------------------------------------------
// Konusu değişen havuz soruları
// ---------------------------------------------------------------------------

export type PoolReviewReason = "tasindi" | "kalkti" | "degisti";

export const POOL_REVIEW_REASON_TEXT: Record<PoolReviewReason, string> = {
  tasindi: "Konu kalktı, yerine yeni konu geldi",
  kalkti: "Konu kalktı",
  degisti: "Konunun kapsamı değişti",
};

export type PoolReviewItem = {
  itemId: string;
  question: SimilarQuestion | null;
  hidden: boolean;
  reason: PoolReviewReason;
  topicLabel: string;
  targetCode: string | null;
  targetLabel: string | null;
};

type PoolReviewRow = {
  item_id: string;
  content: unknown;
  status: string;
  reason: PoolReviewReason;
  topic_label: string | null;
  target_code: string | null;
  target_label: string | null;
};

export function mapPoolReview(rows: PoolReviewRow[] | null): PoolReviewItem[] {
  return (rows ?? []).map(row => ({
    itemId: row.item_id,
    question: readPoolContent(row.content),
    hidden: row.status === "hidden",
    reason: row.reason,
    topicLabel: row.topic_label ?? "",
    targetCode: row.target_code,
    targetLabel: row.target_label,
  }));
}

export async function loadPoolTopicReview(
  organizationId: string
): Promise<PoolReviewItem[]> {
  const { data, error } = await supabase.rpc("pool_topic_review", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Konusu değişen sorular okunamadı.", { cause: error });
  }
  return mapPoolReview(data as PoolReviewRow[] | null);
}

export async function resolvePoolTopicReview(
  itemIds: readonly string[],
  action: "move" | "keep" | "archive"
): Promise<number> {
  const { data, error } = await supabase.rpc("resolve_pool_topic_review", {
    item_ids: [...itemIds],
    action,
  });
  if (error) {
    throw new Error(failure(error, "Karar kaydedilemedi."), { cause: error });
  }
  return Number(data ?? 0);
}
