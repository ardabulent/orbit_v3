import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  useIncomingQuestions,
  useQuestionRecipient,
} from "@/communication/communicationQueries";
import {
  ANSWER_BODY_MAX,
  answerQuestion,
  setQuestionRecipient,
  validateAnswer,
  type IncomingQuestion,
} from "@/communication/questionService";
import { EmptyBox, ErrorBox, LoadingText } from "./QuestionStates";
import { shortDate } from "./questionDate";
import { ChoiceSelect } from "@/components/ChoiceSelect";

const ROLE_TEXT = {
  student: "Öğrenci",
  parent: "Veli",
  other: "Kurum üyesi",
} as const;

/**
 * "Gelen sorular" (U6): öğretmen ve kurumun soru yöneticisi. Tek cevap;
 * yönetici "SSS'ye de ekle" diyebilir (taslak, soranın adı olmadan).
 */
export function IncomingQuestions({ isOrgAdmin }: { isOrgAdmin: boolean }) {
  const query = useIncomingQuestions();
  return (
    <div className="space-y-4">
      {isOrgAdmin ? <RecipientSetting /> : null}
      {query.isPending ? (
        <LoadingText />
      ) : query.isError ? (
        <ErrorBox
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.length === 0 ? (
        <EmptyBox>Size gelen soru yok. Sorular 30 gün sonra silinir.</EmptyBox>
      ) : (
        <ul className="space-y-3">
          {query.data.map(question => (
            <IncomingItem
              key={question.id}
              question={question}
              isOrgAdmin={isOrgAdmin}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function IncomingItem({
  question,
  isOrgAdmin,
}: {
  question: IncomingQuestion;
  isOrgAdmin: boolean;
}) {
  const queryClient = useQueryClient();
  const [answer, setAnswer] = useState("");
  const [addToFaq, setAddToFaq] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validateAnswer(answer);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await answerQuestion(question.id, answer, isOrgAdmin && addToFaq);
      toast.success(
        addToFaq
          ? "Cevap gönderildi, SSS'ye taslak olarak eklendi"
          : "Cevap gönderildi"
      );
      await queryClient.invalidateQueries({ queryKey: ["communication"] });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Cevap kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="min-w-0 truncate font-semibold">
          {question.askerName} · {ROLE_TEXT[question.askerRole]}
        </span>
        <span className="shrink-0">{shortDate(question.createdAt)}</span>
      </div>
      <p className="whitespace-pre-line text-[13px] text-slate-800">
        {question.body}
      </p>

      {question.answer ? (
        <div className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2.5">
          <p className="mb-1 text-[11px] font-bold text-emerald-800">
            Cevabınız
          </p>
          <p className="whitespace-pre-line text-[13px] text-emerald-900">
            {question.answer}
          </p>
        </div>
      ) : (
        <form
          onSubmit={event => void submit(event)}
          className="mt-2.5 space-y-2"
        >
          <label className="block">
            <span className="sr-only">Cevap</span>
            <textarea
              value={answer}
              onChange={event => setAnswer(event.target.value)}
              maxLength={ANSWER_BODY_MAX}
              rows={3}
              placeholder="Cevabınızı yazın (tek cevap)."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px]"
            />
          </label>
          {isOrgAdmin ? (
            <label className="flex items-start gap-2 text-[12px] text-slate-600">
              <input
                type="checkbox"
                checked={addToFaq}
                onChange={event => setAddToFaq(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                SSS'ye de ekle{" "}
                <span className="text-slate-400">
                  (taslak olarak, soranın adı olmadan; yayına almadan önce
                  kişisel bilgiyi silin)
                </span>
              </span>
            </label>
          ) : null}
          {error ? (
            <p role="alert" className="text-[12px] text-rose-700">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="h-9 rounded-xl bg-slate-900 px-4 text-[12px] font-bold text-white disabled:opacity-50"
          >
            {saving ? "Gönderiliyor…" : "Cevabı gönder"}
          </button>
        </form>
      )}
    </li>
  );
}

/** Kurum sorularını kim alır (yalnız şubesiz yönetici görür). */
function RecipientSetting() {
  const queryClient = useQueryClient();
  const query = useQuestionRecipient();
  const [saving, setSaving] = useState(false);

  if (query.isPending || query.isError || query.data.admins.length < 2)
    return null;

  const change = async (membershipId: string) => {
    setSaving(true);
    try {
      await setQuestionRecipient(membershipId);
      toast.success("Kurum soruları artık bu yöneticiye gidiyor");
      await queryClient.invalidateQueries({
        queryKey: ["communication", "questions"],
      });
    } catch (err: unknown) {
      toast.error("Soru alıcısı değiştirilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <label className="block rounded-xl bg-slate-50 px-3.5 py-3">
      <span className="mb-1.5 block text-[12px] font-bold text-slate-700">
        Kurum sorularını kim cevaplar?
      </span>
      <ChoiceSelect
        value={query.data.recipientMembershipId ?? ""}
        disabled={saving}
        onChange={event => void change(event.target.value)}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[13px]"
      >
        {query.data.admins.map(admin => (
          <option key={admin.membershipId} value={admin.membershipId}>
            {admin.name}
          </option>
        ))}
      </ChoiceSelect>
      <span className="mt-1 block text-[11px] text-slate-500">
        Cevaplanmamış kurum soruları seçilen yöneticiye geçer.
      </span>
    </label>
  );
}
