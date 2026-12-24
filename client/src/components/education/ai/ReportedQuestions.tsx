import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import {
  type Difficulty,
  DIFFICULTY_LABEL,
  loadReportedQuestions,
  type ReportedQuestion,
  reviewReportedQuestion,
} from "@/education/questionPoolFeedbackService";
import { educationKeys } from "@/education/queries/educationKeys";
import { SimilarQuestionItem } from "./SimilarQuestionItem";

/**
 * Bildirilen sorular (C2, 2026-12-24): iki öğrencinin hatalı bildirdiği ve
 * bu yüzden gizlenen havuz soruları. Öğretmen ya da yönetici inceler:
 * "Yayına geri al" (soru doğruysa) ya da "Arşivle" (gerçekten hatalıysa).
 * Soru silinmez. Yöneticinin Soru Havuzu sekmesi gelince oraya da taşınır.
 */
export function ReportedQuestions() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";

  const reported = useQuery({
    queryKey: educationKeys.reportedQuestions(organizationId),
    queryFn: () => loadReportedQuestions(organizationId),
    enabled: organizationId !== "",
  });

  if (reported.isPending) {
    return <p className="text-[12px] text-slate-500">Yükleniyor…</p>;
  }
  if (reported.isError) {
    return (
      <p role="alert" className="text-[12px] text-rose-600">
        {reported.error.message}
      </p>
    );
  }
  if (reported.data.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-500">
        İncelenmeyi bekleyen soru yok. İki öğrenci aynı soruyu hatalı bildirirse
        soru gizlenir ve burada görünür.
      </p>
    );
  }
  return (
    <ol className="space-y-3">
      {reported.data.map((row, index) => (
        <ReportedItem key={row.itemId} row={row} index={index} />
      ))}
    </ol>
  );
}

function ReportedItem({
  row,
  index,
}: {
  row: ReportedQuestion;
  index: number;
}) {
  const queryClient = useQueryClient();
  const review = useMutation({
    mutationFn: (decision: "restore" | "archive") =>
      reviewReportedQuestion(row.itemId, decision),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["education", "questionPool"],
      }),
  });
  const rated = (Object.keys(DIFFICULTY_LABEL) as Difficulty[]).filter(
    level => row.difficulty[level] > 0
  );

  return (
    <SimilarQuestionItem
      index={index}
      question={row.question}
      notice={
        <div className="mb-2 space-y-1 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] leading-4 text-amber-900">
          <p className="font-bold">
            {row.topic ?? "Konusu belirsiz"} · {row.reports} öğrenci hatalı
            bildirdi
          </p>
          {row.reasons.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4">
              {row.reasons.map((reason, i) => (
                <li key={i} className="break-words">
                  {reason}
                </li>
              ))}
            </ul>
          ) : null}
          {rated.length > 0 ? (
            <p className="text-amber-800">
              Zorluk:{" "}
              {rated
                .map(
                  level => `${DIFFICULTY_LABEL[level]} ${row.difficulty[level]}`
                )
                .join(" · ")}
            </p>
          ) : null}
        </div>
      }
      footer={
        <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={review.isPending}
              onClick={() => review.mutate("restore")}
            >
              Soru doğru, yayına geri al
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={review.isPending}
              onClick={() => review.mutate("archive")}
            >
              Hatalı, arşivle
            </Button>
          </div>
          {review.error ? (
            <p role="alert" className="text-[11px] text-rose-600">
              {review.error.message}
            </p>
          ) : null}
        </div>
      }
    />
  );
}
