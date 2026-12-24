import { useState } from "react";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { Button } from "@/components/ui/button";
import {
  CURRICULUM_EXAMS,
  type CurriculumExam,
  type CurriculumTerm,
} from "@/education/curriculumService";

export type CustomTopicInput = {
  exam: CurriculumExam;
  subject: string;
  unit: string;
  topic: string;
  term: CurriculumTerm;
};

const field =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800";

/** Kuruma özel konu ekleme formu (Müfredat ve kapsam). */
export function CustomTopicForm({
  defaultExam,
  defaultSubject,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  defaultExam: CurriculumExam;
  defaultSubject: string;
  pending: boolean;
  error: string | null;
  onSubmit: (input: CustomTopicInput) => void;
  onCancel: () => void;
}) {
  const [exam, setExam] = useState<CurriculumExam>(defaultExam);
  const [subject, setSubject] = useState(defaultSubject);
  const [unit, setUnit] = useState("");
  const [topic, setTopic] = useState("");
  const [term, setTerm] = useState<CurriculumTerm>(null);
  const ready =
    subject.trim() !== "" && unit.trim() !== "" && topic.trim() !== "";

  return (
    <form
      className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
      onSubmit={event => {
        event.preventDefault();
        if (ready) onSubmit({ exam, subject, unit, topic, term });
      }}
    >
      <p className="text-[12px] font-bold text-slate-800">
        Kuruma özel konu ekle
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Sınav
          <ChoiceSelect
            value={exam}
            onChange={event => setExam(event.target.value as CurriculumExam)}
            className={field}
          >
            {CURRICULUM_EXAMS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </ChoiceSelect>
        </label>
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Ders
          <input
            value={subject}
            maxLength={60}
            onChange={event => setSubject(event.target.value)}
            className={field}
          />
        </label>
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Ünite
          <input
            value={unit}
            maxLength={80}
            onChange={event => setUnit(event.target.value)}
            className={field}
          />
        </label>
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Konu
          <input
            value={topic}
            maxLength={80}
            onChange={event => setTopic(event.target.value)}
            className={field}
          />
        </label>
        <label className="grid gap-1 text-[11px] font-bold text-slate-500">
          Dönem
          <ChoiceSelect
            value={term === null ? "" : String(term)}
            onChange={event =>
              setTerm(
                event.target.value === ""
                  ? null
                  : (Number(event.target.value) as 1 | 2)
              )
            }
            className={field}
          >
            <option value="">Dönemsiz</option>
            <option value="1">1. dönem</option>
            <option value="2">2. dönem</option>
          </ChoiceSelect>
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-[12px] font-semibold text-rose-700">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!ready || pending}>
          {pending ? "Kaydediliyor…" : "Konuyu ekle"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
