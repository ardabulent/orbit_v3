import { useState } from "react";
import { ChevronDown, Plus, ScanLine } from "lucide-react";
import type { MistakeSuggestion } from "@/education/mistakeNotebookService";

/**
 * Optikle okunan denemelerdeki yanlış ve boş sorular: "Deftere ekle"
 * önerisi (kurum sahibinin kararı, 2026-12-03 — defter kendiliğinden dolmaz).
 * Optikte sorunun kendisi yok; öğrenci kitapçıktan konusunu ve notunu ekler.
 */
export function MistakeSuggestions({
  suggestions,
  onAdd,
}: {
  suggestions: MistakeSuggestion[];
  onAdd: (suggestion: MistakeSuggestion) => void;
}) {
  const [open, setOpen] = useState(false);
  if (suggestions.length === 0) return null;

  const byExam = new Map<string, MistakeSuggestion[]>();
  for (const s of suggestions) {
    const list = byExam.get(s.examId) ?? [];
    list.push(s);
    byExam.set(s.examId, list);
  }

  return (
    <section className="rounded-2xl border border-blue-100 bg-blue-50/40">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-[13px] font-extrabold text-slate-900">
          <ScanLine className="h-4 w-4 text-blue-600" aria-hidden />
          Denemelerdeki yanlışların ({suggestions.length})
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-500 transition ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="space-y-3 border-t border-blue-100 px-4 py-3">
          <p className="text-[11px] text-slate-600">
            Optik okumada yanlış ya da boş çıkan sorular. Kitapçıktan soruya
            bakıp “Deftere ekle” ile konusunu ve notunu yaz.
          </p>
          {[...byExam.values()].map(list => (
            <div key={list[0].examId}>
              <p className="text-[12px] font-bold text-slate-800">
                {list[0].examName}
              </p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {list.map(s => (
                  <li key={`${s.sectionId}-${s.questionNumber}`}>
                    <button
                      type="button"
                      onClick={() => onAdd(s)}
                      title={`${s.sectionName} ${s.questionNumber}. soru — deftere ekle`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                    >
                      <Plus className="h-3 w-3" aria-hidden />
                      {s.sectionName} {s.questionNumber}
                      <span className="font-mono text-[10px] text-slate-400">
                        {s.givenAnswer === " "
                          ? "–"
                          : s.givenAnswer === "?"
                            ? "✕"
                            : s.givenAnswer}
                        →{s.correctAnswer}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
