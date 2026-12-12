import { Archive, CheckCircle2, Pencil, RotateCcw } from "lucide-react";
import type { MistakeEntry } from "@/education/mistakeNotebookService";
import { formatTrDate, orbitLocalDate } from "@/education/trDate";
import { entrySourceLabel } from "./mistakeLabels";
import { MistakePhotoThumb } from "./MistakePhotoThumb";
import { AiSimilarQuestions } from "../ai/AiSimilarQuestions";

/** Defterdeki tek kayıt (4.21 A). Düğmeler yalnız öğrencinin kendisine. */
export function MistakeEntryCard({
  entry,
  subjectName,
  canEdit,
  busy,
  onEdit,
  onToggleStatus,
  onArchive,
}: {
  entry: MistakeEntry;
  subjectName: string | null;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggleStatus: () => void;
  onArchive: () => void;
}) {
  const source = entrySourceLabel(entry);
  const learned = entry.status === "learned";
  return (
    <article
      className={`rounded-2xl border bg-white p-4 ${
        learned ? "border-emerald-200" : "border-slate-200"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold text-slate-900">
            {subjectName ?? "Ders seçilmedi"}
            {entry.topic ? (
              <span className="font-semibold text-slate-500">
                {" "}
                · {entry.topic}
              </span>
            ) : null}
          </p>
          {source ? (
            <p className="mt-0.5 text-[11px] text-slate-600">{source}</p>
          ) : null}
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            learned
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          {learned ? "Öğrendim" : "Tekrar edilecek"}
        </span>
      </div>
      {entry.photoPath ? (
        <div className="mt-3">
          <MistakePhotoThumb path={entry.photoPath} />
        </div>
      ) : null}
      {entry.note ? (
        <p className="mt-2 whitespace-pre-line text-[12px] leading-5 text-slate-700">
          {entry.note}
        </p>
      ) : null}
      {/* 6.6 / YZ3: yapay zekâyla benzer soru; üretmek yalnız sahibine. */}
      <AiSimilarQuestions
        entryId={entry.id}
        hasPhoto={entry.photoPath !== null}
        canGenerate={canEdit}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] text-slate-400">
          {formatTrDate(orbitLocalDate(entry.createdAt))}
        </span>
        {canEdit ? (
          <div className="flex gap-1">
            <button
              type="button"
              disabled={busy}
              onClick={onToggleStatus}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              {learned ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Tekrar et
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Öğrendim
                </>
              )}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onEdit}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden /> Düzenle
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onArchive}
              aria-label="Kaydı arşivle"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden /> Arşivle
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
