import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { loadConfusingQuestions } from "@/education/questionExplainService";
import { educationKeys } from "@/education/queries/educationKeys";
import { QuestionExplanation } from "./QuestionExplanation";
import { SimilarQuestionItem } from "./SimilarQuestionItem";

/**
 * Anlaşılmayan sorular (C3, 2026-12-24): öğrencilerin en çok "anlamadım"
 * dediği 20 havuz sorusu, kaç öğrencinin dediğiyle. Öğrenci adı yok,
 * bildirim gitmez (kurum sahibi). Öğretmen derste ya da mesajla anlatır.
 */
export function ConfusingQuestions() {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";

  const list = useQuery({
    queryKey: educationKeys.confusingQuestions(organizationId),
    queryFn: () => loadConfusingQuestions(organizationId),
    enabled: organizationId !== "",
  });

  if (list.isPending) {
    return <p className="text-[12px] text-slate-500">Yükleniyor…</p>;
  }
  if (list.isError) {
    return (
      <p role="alert" className="text-[12px] text-rose-600">
        {list.error.message}
      </p>
    );
  }
  if (list.data.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-slate-500">
        Henüz "anlamadım" denen soru yok. Öğrenciler benzer sorularda
        "Anlamadım" düğmesine bastıkça burada en çok zorlananlar görünür.
      </p>
    );
  }

  return (
    <ol className="grid gap-3 lg:grid-cols-2">
      {list.data.map((row, index) => (
        <SimilarQuestionItem
          key={row.itemId}
          index={index}
          question={row.question}
          notice={
            <p className="mb-2 flex flex-wrap gap-x-2 text-[11px] text-slate-500">
              <span className="font-bold text-slate-700">
                {row.topic ?? "Konusu belirsiz"}
              </span>
              <span className="font-bold text-sky-800">
                {row.confused} öğrenci anlamadım dedi
              </span>
            </p>
          }
          footer={
            row.explanation ? (
              <details className="mt-2 border-t border-slate-100 pt-2">
                <summary className="cursor-pointer text-[11px] font-bold text-sky-800">
                  Öğrencilere gösterilen anlatım
                </summary>
                <div className="mt-2">
                  <QuestionExplanation explanation={row.explanation} />
                </div>
              </details>
            ) : null
          }
        />
      ))}
    </ol>
  );
}
