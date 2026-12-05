import { useMyQuestions } from "@/communication/communicationQueries";
import { EmptyBox, ErrorBox, LoadingText } from "./QuestionStates";
import { shortDate } from "./questionDate";

/** "Sorularım" (U6): soran kendi sorularını ve tek cevabı görür. */
export function MyQuestions() {
  const query = useMyQuestions();
  if (query.isPending) return <LoadingText />;
  if (query.isError) {
    return (
      <ErrorBox
        message={`Sorularınız alınamadı: ${query.error.message}`}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.length === 0) {
    return (
      <EmptyBox>
        Henüz soru sormadınız. Sorularınız 30 gün burada kalır.
      </EmptyBox>
    );
  }
  return (
    <ul className="space-y-3">
      {query.data.map(question => (
        <li
          key={question.id}
          className="rounded-xl border border-slate-200 bg-white p-3.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-semibold">
              Kime: {question.recipientName}
            </span>
            <span>{shortDate(question.createdAt)}</span>
          </div>
          <p className="whitespace-pre-line text-[13px] text-slate-800">
            {question.body}
          </p>
          {question.answer ? (
            <div className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2.5">
              <p className="mb-1 text-[11px] font-bold text-emerald-800">
                Cevap
              </p>
              <p className="whitespace-pre-line text-[13px] text-emerald-900">
                {question.answer}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-[11px] font-semibold text-amber-700">
              Cevap bekleniyor
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
