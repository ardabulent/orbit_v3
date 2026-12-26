import { supabase } from "@/lib/supabaseClient";
import {
  OPTION_LETTERS,
  SIMILAR_STEP_LABEL,
  type SimilarQuestion,
  type SimilarStep,
} from "./aiSimilarQuestionsService";

/**
 * Soru havuzu geri bildirimi (C2, 2026-12-24): favori, zorluk, hata
 * bildirimi ve öğretmen/yönetici incelemesi.
 *
 * Kurallar SQL'de (`20270304000000_students_flag_and_keep_pool_questions`):
 * favoriyi soruyu gören öğrenci ya da kurumun öğretmeni/yöneticisi ekler;
 * zorluk ve hata bildirimi soruyu çözen öğrencinindir; iki farklı öğrenci
 * bildirince soru gizlenir. Buradaki düğme gizlemeleri yalnız deneyimdir.
 */

export type Difficulty = "kolay" | "uygun" | "zor";

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  kolay: "Kolay",
  uygun: "Tam bana göre",
  zor: "Zor",
};

export type PoolItemStatus = "active" | "hidden" | "archived";

export type PoolFeedback = {
  favorite: boolean;
  difficulty: Difficulty | null;
  /** Kişinin açık (incelenmemiş) bildirimi var mı? */
  reported: boolean;
  /** Kişi "anlamadım" dedi mi (C3)? */
  confused: boolean;
};

export type PoolFeedbackState = {
  /** Kişinin kendi geri bildirimi; satır yoksa listede yok. */
  feedback: Record<string, PoolFeedback>;
  /** Okunabilen soruların durumu (öğrenci gördüğünü, öğretmen hepsini). */
  status: Record<string, PoolItemStatus>;
};

function isDifficulty(value: unknown): value is Difficulty {
  return value === "kolay" || value === "uygun" || value === "zor";
}

function isStatus(value: unknown): value is PoolItemStatus {
  return value === "active" || value === "hidden" || value === "archived";
}

/** Havuzdaki içerik (sunucunun yazdığı biçim); bozuksa `null`. */
export function readPoolContent(content: unknown): SimilarQuestion | null {
  const q = (content ?? {}) as Record<string, unknown>;
  const secenekler = Array.isArray(q.secenekler)
    ? q.secenekler.filter((o): o is string => typeof o === "string")
    : [];
  if (
    typeof q.soru !== "string" ||
    typeof q.dogru !== "string" ||
    typeof q.cozum !== "string" ||
    secenekler.length !== OPTION_LETTERS.length
  ) {
    return null;
  }
  return {
    ...(typeof q.basamak === "string" && q.basamak in SIMILAR_STEP_LABEL
      ? { basamak: q.basamak as SimilarStep }
      : {}),
    ...(q.kaynak === "kurum" ? { kurum: true } : {}),
    soru: q.soru,
    secenekler,
    dogru: q.dogru,
    cozum: q.cozum,
  };
}

export async function loadPoolFeedback(
  userId: string,
  itemIds: readonly string[]
): Promise<PoolFeedbackState> {
  if (itemIds.length === 0) return { feedback: {}, status: {} };
  const [own, items] = await Promise.all([
    supabase
      .from("question_pool_feedback")
      .select(
        "item_id, favorite, difficulty, reported_at, report_resolved_at, confused_at"
      )
      // Öğretmen kurumun bütün satırlarını görür; burada yalnız kendisininki.
      .eq("user_id", userId)
      .in("item_id", [...itemIds]),
    supabase
      .from("question_pool_items")
      .select("id, status")
      .in("id", [...itemIds]),
  ]);
  if (own.error || items.error) {
    throw new Error("Soru geri bildirimi okunamadı.", {
      cause: own.error ?? items.error,
    });
  }
  const feedback: Record<string, PoolFeedback> = {};
  for (const row of own.data ?? []) {
    feedback[row.item_id as string] = {
      favorite: row.favorite === true,
      difficulty: isDifficulty(row.difficulty) ? row.difficulty : null,
      reported: row.reported_at != null && row.report_resolved_at == null,
      confused: row.confused_at != null,
    };
  }
  const status: Record<string, PoolItemStatus> = {};
  for (const row of items.data ?? []) {
    if (isStatus(row.status)) status[row.id as string] = row.status;
  }
  return { feedback, status };
}

const RPC_ERROR_TEXT: Record<string, string> = {
  "42501": "Bu işlem için yetkiniz yok.",
  P0002: "Soru bulunamadı.",
  "22023": "Geçersiz seçim.",
};

async function callRpc<T>(
  name: string,
  args: Record<string, unknown>
): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    throw new Error(RPC_ERROR_TEXT[error.code ?? ""] ?? "İşlem yapılamadı.", {
      cause: error,
    });
  }
  return data as T;
}

export function setQuestionFavorite(
  itemId: string,
  favorite: boolean
): Promise<boolean> {
  return callRpc("set_question_favorite", {
    target_item_id: itemId,
    is_favorite: favorite,
  });
}

export function setQuestionDifficulty(
  itemId: string,
  level: Difficulty | null
): Promise<Difficulty | null> {
  return callRpc("set_question_difficulty", {
    target_item_id: itemId,
    level,
  });
}

/** `true`: bu bildirimle soru gizlendi. */
export function reportQuestion(
  itemId: string,
  reason: string
): Promise<boolean> {
  return callRpc("report_question", {
    target_item_id: itemId,
    reason: reason.trim() || null,
  });
}

export function reviewReportedQuestion(
  itemId: string,
  decision: "restore" | "archive"
): Promise<string> {
  return callRpc("review_reported_question", {
    target_item_id: itemId,
    decision,
  });
}

export type FavoriteQuestion = {
  itemId: string;
  question: SimilarQuestion;
  status: PoolItemStatus;
};

export async function loadFavoriteQuestions(
  userId: string
): Promise<FavoriteQuestion[]> {
  const { data, error } = await supabase
    .from("question_pool_feedback")
    .select("item_id, updated_at, question_pool_items(content, status)")
    .eq("user_id", userId)
    .eq("favorite", true)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) {
    throw new Error("Favori sorular okunamadı.", { cause: error });
  }
  return (data ?? []).flatMap(row => {
    const item = (row as { question_pool_items?: unknown })
      .question_pool_items as { content?: unknown; status?: unknown } | null;
    const question = readPoolContent(item?.content);
    return question && isStatus(item?.status)
      ? [{ itemId: row.item_id as string, question, status: item.status }]
      : [];
  });
}

export type ReportedQuestion = {
  itemId: string;
  question: SimilarQuestion;
  topic: string | null;
  reports: number;
  reasons: string[];
  difficulty: Record<Difficulty, number>;
};

/** Gizlenmiş (incelenmeyi bekleyen) sorular; öğretmen ve yönetici. */
export async function loadReportedQuestions(
  organizationId: string
): Promise<ReportedQuestion[]> {
  const { data, error } = await supabase
    .from("question_pool_items")
    .select(
      "id, content, updated_at, curriculum_topics(topic), organization_custom_topics(topic), question_pool_feedback(difficulty, reported_at, report_reason, report_resolved_at)"
    )
    .eq("organization_id", organizationId)
    .eq("status", "hidden")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) {
    throw new Error("Bildirilen sorular okunamadı.", { cause: error });
  }
  return (data ?? []).flatMap(row => {
    const r = row as Record<string, unknown>;
    const question = readPoolContent(r.content);
    if (!question) return [];
    const feedback = (
      Array.isArray(r.question_pool_feedback) ? r.question_pool_feedback : []
    ) as Record<string, unknown>[];
    const open = feedback.filter(
      f => f.reported_at != null && f.report_resolved_at == null
    );
    const difficulty: Record<Difficulty, number> = {
      kolay: 0,
      uygun: 0,
      zor: 0,
    };
    for (const f of feedback) {
      if (isDifficulty(f.difficulty)) difficulty[f.difficulty] += 1;
    }
    const national = r.curriculum_topics as { topic?: string } | null;
    const custom = r.organization_custom_topics as { topic?: string } | null;
    return [
      {
        itemId: r.id as string,
        question,
        topic: national?.topic ?? custom?.topic ?? null,
        reports: open.length,
        reasons: open
          .map(f =>
            typeof f.report_reason === "string" ? f.report_reason : ""
          )
          .filter(reason => reason !== ""),
        difficulty,
      },
    ];
  });
}
