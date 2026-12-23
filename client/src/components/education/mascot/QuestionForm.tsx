import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  communicationKeys,
  useQuestionOptions,
} from "@/communication/communicationQueries";
import {
  QUESTION_BODY_MAX,
  askQuestion,
  remainingText,
  validateQuestion,
  type QuestionTarget,
} from "@/communication/questionService";
import { ErrorBox, LoadingText } from "./QuestionStates";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";

/**
 * "Soru sor" (U6): sohbet değil, tek cevaplı soru. Kime: Kurum ya da
 * Öğretmenim. Günde 5, 500 karakter. Sınır ve kalan hak ekranda yazar;
 * asıl sınır `ask_question`'da.
 */
export function QuestionForm({
  initialText,
  onSent,
}: {
  initialText: string;
  onSent: () => void;
}) {
  const queryClient = useQueryClient();
  // Çift kayıt engeli (R1b-2b): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const options = useQuestionOptions();
  const [target, setTarget] = useState<QuestionTarget | null>(null);
  const [teacherId, setTeacherId] = useState<string>("");
  const [body, setBody] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (options.isPending) return <LoadingText />;
  if (options.isError) {
    return (
      <ErrorBox
        message={`Soru formu açılamadı: ${options.error.message}`}
        onRetry={() => void options.refetch()}
      />
    );
  }

  const data = options.data;
  const teachers = data.teachers;
  const chosenTarget =
    target ??
    (data.canAskInstitution
      ? "institution"
      : teachers.length > 0
        ? "teacher"
        : null);
  const chosenTeacher =
    teacherId || (teachers.length === 1 ? teachers[0].membershipId : "");
  const noQuota = data.remaining <= 0;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validateQuestion(chosenTarget, chosenTeacher || null, body);
    if (problem || !chosenTarget) {
      setError(problem);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const content = {
        target: chosenTarget,
        teacher: chosenTeacher || null,
        body: body.trim(),
      };
      await askQuestion(
        chosenTarget,
        chosenTeacher || null,
        body,
        submission.idFor(content)
      );
      submission.settle();
      toast.success("Sorunuz gönderildi", {
        description: "Cevap geldiğinde bildirim alacaksınız.",
      });
      setBody("");
      await queryClient.invalidateQueries({
        queryKey: ["communication", "questions"],
      });
      onSent();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Soru gönderilemedi.");
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.all,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={event => void submit(event)} className="space-y-4">
      <p
        className={`rounded-xl px-3.5 py-2.5 text-[12px] font-semibold ${
          noQuota ? "bg-amber-50 text-amber-800" : "bg-sky-50 text-sky-800"
        }`}
      >
        {remainingText(data)}
      </p>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-[12px] font-bold text-slate-700">
          Kime?
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <TargetButton
            label="Kurum"
            hint="Kurum yöneticisine gider"
            active={chosenTarget === "institution"}
            disabled={!data.canAskInstitution}
            onClick={() => setTarget("institution")}
          />
          <TargetButton
            label="Öğretmenim"
            hint={
              teachers.length > 0
                ? "Sınıfınızın öğretmeni"
                : "Öğretmen bulunamadı"
            }
            active={chosenTarget === "teacher"}
            disabled={teachers.length === 0}
            onClick={() => setTarget("teacher")}
          />
        </div>
      </fieldset>

      {chosenTarget === "teacher" && teachers.length > 1 ? (
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-bold text-slate-700">
            Öğretmen
          </span>
          <ChoiceSelect
            value={chosenTeacher}
            onChange={event => setTeacherId(event.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px]"
          >
            <option value="">Seçin</option>
            {teachers.map(teacher => (
              <option key={teacher.membershipId} value={teacher.membershipId}>
                {teacher.name}
              </option>
            ))}
          </ChoiceSelect>
        </label>
      ) : null}

      <label className="block">
        <span className="mb-1.5 block text-[12px] font-bold text-slate-700">
          Sorunuz
        </span>
        <textarea
          value={body}
          onChange={event => setBody(event.target.value)}
          maxLength={QUESTION_BODY_MAX}
          rows={5}
          disabled={noQuota}
          placeholder="Sorunuzu kısaca yazın."
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] leading-relaxed disabled:bg-slate-50"
        />
        <span className="mt-1 block text-right text-[11px] text-slate-400">
          {body.trim().length}/{QUESTION_BODY_MAX}
        </span>
      </label>

      <p className="text-[11px] leading-relaxed text-slate-500">
        Sorunuza tek cevap yazılır; ek sorunuz varsa yeni soru gönderin. Soru ve
        cevap 30 gün sonra silinir. Sorunuzu yalnız siz ve cevaplayacak kişi
        görür.
      </p>

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-700"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={sending || noQuota || !chosenTarget}
        className="h-10 w-full rounded-xl bg-slate-900 text-[13px] font-bold text-white disabled:opacity-50"
      >
        {sending ? "Gönderiliyor…" : "Soruyu gönder"}
      </button>
    </form>
  );
}

function TargetButton({
  label,
  hint,
  active,
  disabled,
  onClick,
}: {
  label: string;
  hint: string;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-50 ${
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-800"
      }`}
    >
      <span className="block text-[13px] font-bold">{label}</span>
      <span
        className={`block text-[11px] ${active ? "text-slate-300" : "text-slate-500"}`}
      >
        {hint}
      </span>
    </button>
  );
}
