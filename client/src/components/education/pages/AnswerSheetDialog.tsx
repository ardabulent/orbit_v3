import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  loadAnswerSheet,
  type QuestionStatus,
  type SheetSection,
} from "@/education/answerSheetService";
import { educationKeys } from "@/education/educationQueries";
import { OPTICAL_RULES } from "@/education/opticalDat";

/**
 * Soru soru cevap kâğıdı (ana plan 4.20 C, 2026-12-02). Optik okumadan
 * gelen kâğıt; öğretmen, yönetici, öğrenci ve velisi açar (RLS).
 */

const STATUS_STYLE: Record<QuestionStatus, string> = {
  correct: "border-emerald-200 bg-emerald-50 text-emerald-800",
  wrong: "border-rose-200 bg-rose-50 text-rose-700",
  blank: "border-slate-200 bg-white text-slate-400",
  invalid: "border-amber-200 bg-amber-50 text-amber-800",
  cancelled: "border-sky-200 bg-sky-50 text-sky-700",
};

const STATUS_LABEL: Record<QuestionStatus, string> = {
  correct: "Doğru",
  wrong: "Yanlış",
  blank: "Boş",
  invalid: "Çift işaret",
  cancelled: "İptal",
};

function countOf(section: SheetSection, status: QuestionStatus) {
  return section.questions.filter(q => q.status === status).length;
}

function SectionGrid({ section }: { section: SheetSection }) {
  const hasKey = section.questions.some(q => q.right !== null);
  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-extrabold text-slate-900">
          {section.name}
          {section.booklet ? (
            <span className="ml-2 text-[11px] font-semibold text-slate-500">
              {section.booklet} kitapçığı
            </span>
          ) : null}
        </h3>
        {hasKey ? (
          <p className="text-[11px] text-slate-600">
            {countOf(section, "correct") + countOf(section, "cancelled")} D ·{" "}
            {countOf(section, "wrong") + countOf(section, "invalid")} Y ·{" "}
            {countOf(section, "blank")} B
          </p>
        ) : (
          <p className="text-[11px] text-slate-500">
            Cevap anahtarı görünmüyor.
          </p>
        )}
      </div>
      <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1.5">
        {section.questions.map(q => (
          <li
            key={q.number}
            title={
              q.status
                ? `${q.number}. soru: ${STATUS_LABEL[q.status]}${
                    q.right && q.right !== "?"
                      ? ` · doğru cevap ${q.right}`
                      : ""
                  }`
                : `${q.number}. soru`
            }
            className={`rounded-lg border px-1 py-1 text-center ${
              q.status
                ? STATUS_STYLE[q.status]
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span className="block text-[9px] font-semibold opacity-70">
              {q.number}
            </span>
            <span className="block font-mono text-[13px] font-extrabold">
              {q.given === " " ? "–" : q.given === "?" ? "✕" : q.given}
            </span>
            {q.status === "wrong" ||
            q.status === "invalid" ||
            q.status === "blank" ? (
              <span className="block font-mono text-[10px] font-bold text-emerald-700">
                {q.right && q.right !== "?" ? q.right : ""}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function AnswerSheetDialog({
  open,
  onOpenChange,
  examId,
  examName,
  studentId,
  studentName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: string;
  examName: string;
  studentId: string;
  studentName: string;
}) {
  const query = useQuery({
    queryKey: educationKeys.answerSheet(examId, studentId),
    queryFn: () => loadAnswerSheet(examId, studentId),
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle>Cevap kâğıdı</DialogTitle>
          <DialogDescription>
            {studentName} · {examName}. Optik okuyucudan gelen cevaplar; yanlış
            ve boş soruların altında doğru cevap yeşil yazar.
          </DialogDescription>
        </DialogHeader>
        {query.isLoading ? (
          <p className="text-[12px] text-slate-500">Yükleniyor…</p>
        ) : query.isError ? (
          <p role="alert" className="text-[12px] font-bold text-red-700">
            {query.error.message || "Cevap kâğıdı yüklenemedi."}
          </p>
        ) : (query.data ?? []).length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Bu sınav için cevap kâğıdı yok (sonuç elle ya da Excel'den girilmiş
            olabilir).
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2 text-[10px] font-bold">
              {(Object.keys(STATUS_LABEL) as QuestionStatus[]).map(status => (
                <span
                  key={status}
                  className={`rounded border px-1.5 py-0.5 ${STATUS_STYLE[status]}`}
                >
                  {STATUS_LABEL[status]}
                </span>
              ))}
            </div>
            {(query.data ?? []).map(section => (
              <SectionGrid key={section.sectionId} section={section} />
            ))}
            <ul className="space-y-0.5 text-[10px] text-slate-400">
              {OPTICAL_RULES.slice(0, 3).map(rule => (
                <li key={rule}>• {rule}</li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
