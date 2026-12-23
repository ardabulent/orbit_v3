import { useState } from "react";
import {
  FAQ_ANSWER_MAX,
  FAQ_CATEGORIES,
  FAQ_CATEGORY_LABELS,
  FAQ_QUESTION_MAX,
  validateFaqInput,
  type FaqAudience,
  type FaqCategory,
  type FaqEntryInput,
} from "@/communication/faqService";
import { ChoiceSelect } from "@/components/ChoiceSelect";

const fieldClass =
  "h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-700";

const AUDIENCE_LABELS: { key: keyof FaqAudience; label: string }[] = [
  { key: "students", label: "Öğrenci" },
  { key: "guardians", label: "Veli" },
  { key: "teachers", label: "Öğretmen" },
];

/**
 * SSS kaydı ekleme ve düzeltme formu (U6). Doğrulama ekranda da yapılır ama
 * kural veritabanında (`faq_entries_published_complete_check`).
 */
export function FaqEntryForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: FaqEntryInput;
  submitLabel: string;
  onSubmit: (input: FaqEntryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<FaqCategory>(initial.category);
  const [question, setQuestion] = useState(initial.question);
  const [answer, setAnswer] = useState(initial.answer);
  const [audience, setAudience] = useState<FaqAudience>(initial.audience);
  const [isPublished, setIsPublished] = useState(initial.isPublished);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const input: FaqEntryInput = {
    category,
    question,
    answer,
    audience,
    isPublished,
    sortOrder: initial.sortOrder,
  };
  const problem = validateFaqInput(input);

  const submit = async () => {
    setTouched(true);
    if (problem) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(input);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <label className="grid gap-1 text-[11px] font-bold text-slate-500">
        Kategori
        <ChoiceSelect
          value={category}
          onChange={e => setCategory(e.target.value as FaqCategory)}
          className={fieldClass}
        >
          {FAQ_CATEGORIES.map(value => (
            <option key={value} value={value}>
              {FAQ_CATEGORY_LABELS[value]}
            </option>
          ))}
        </ChoiceSelect>
      </label>
      <label className="grid gap-1 text-[11px] font-bold text-slate-500">
        Soru
        <input
          value={question}
          onChange={e => setQuestion(e.target.value)}
          maxLength={FAQ_QUESTION_MAX}
          className={fieldClass}
        />
      </label>
      <label className="grid gap-1 text-[11px] font-bold text-slate-500">
        Cevap
        <textarea
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          maxLength={FAQ_ANSWER_MAX}
          rows={4}
          placeholder="Kurumunuza göre cevabı yazın."
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[12px] text-slate-700"
        />
      </label>
      <fieldset className="grid gap-1">
        <legend className="text-[11px] font-bold text-slate-500">
          Kimler görsün?
        </legend>
        <div className="flex flex-wrap gap-3">
          {AUDIENCE_LABELS.map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700"
            >
              <input
                type="checkbox"
                checked={audience[key]}
                onChange={e =>
                  setAudience({ ...audience, [key]: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={e => setIsPublished(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300"
        />
        Yayında (işaretli kişiler görür)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void submit()}
          disabled={saving}
          className="h-9 rounded-lg bg-slate-900 px-3 text-[12px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "Kaydediliyor…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-600 hover:bg-slate-50"
        >
          Vazgeç
        </button>
        <span className="ml-auto text-[11px] text-slate-400">
          {answer.trim().length} / {FAQ_ANSWER_MAX}
        </span>
      </div>
      {touched && problem ? (
        <p role="alert" className="text-[11px] font-bold text-rose-600">
          {problem}
        </p>
      ) : error ? (
        <p role="alert" className="text-[11px] font-bold text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
