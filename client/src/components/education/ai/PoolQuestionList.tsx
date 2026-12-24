import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import type { SimilarQuestion } from "@/education/aiSimilarQuestionsService";
import { loadPoolFeedback } from "@/education/questionPoolFeedbackService";
import { educationKeys } from "@/education/queries/educationKeys";
import { PoolQuestionActions } from "./PoolQuestionActions";
import { SimilarQuestionItem } from "./SimilarQuestionItem";

/**
 * Defterdeki benzer sorular, her birinin altında geri bildirim düğmeleriyle
 * (C2, 2026-12-24). Düğmeler yalnız havuzdaki sorularda çıkar (eski kayıtlar
 * ve yer tutucular havuzda değil).
 *
 * Kim ne yapar (kural SQL'de; burası yalnız deneyim):
 * - kaydın sahibi öğrenci: favori, zorluk, hata bildir;
 * - öğretmen ve yönetici: favori;
 * - veli: yalnız okur.
 */
export function PoolQuestionList({
  setId,
  questions,
  isOwner,
}: {
  setId: string;
  questions: SimilarQuestion[];
  isOwner: boolean;
}) {
  const { identity } = useAuth();
  const userId = identity?.userId ?? "";
  const role = identity?.membership?.role;
  const isStaff = role === "admin" || role === "teacher";
  const canFavorite = isOwner || isStaff;

  const itemIds = questions
    .map(question => question.havuzId)
    .filter((id): id is string => typeof id === "string")
    .sort();
  const feedback = useQuery({
    queryKey: educationKeys.poolFeedback(userId, itemIds),
    queryFn: () => loadPoolFeedback(userId, itemIds),
    enabled: userId !== "" && itemIds.length > 0 && canFavorite,
  });

  return (
    <ol className="space-y-3">
      {questions.map((question, index) => {
        const itemId = question.havuzId;
        const hidden =
          itemId !== undefined && feedback.data?.status[itemId] === "hidden";
        return (
          <SimilarQuestionItem
            key={`${setId}-${index}`}
            index={index}
            question={question}
            notice={
              hidden ? (
                <p className="mb-2 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] font-semibold leading-4 text-amber-900">
                  Bu soru öğrenciler tarafından hatalı bildirildi; öğretmen
                  inceliyor.
                </p>
              ) : null
            }
            footer={
              itemId && canFavorite && feedback.data ? (
                <PoolQuestionActions
                  itemId={itemId}
                  feedback={feedback.data.feedback[itemId]}
                  canRate={isOwner}
                  hidden={hidden}
                />
              ) : null
            }
          />
        );
      })}
    </ol>
  );
}
