import { useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Info, Sparkles } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import { loadStudentTopicSuccess } from "@/education/examTopicService";
import {
  hasNoProgressData,
  loadProgressFacts,
  progressSentences,
  type ProgressTone,
} from "@/education/progressSummary";
import { educationKeys } from "@/education/queries/educationKeys";

/**
 * "Gelişim özeti" kartı (4.8 R1, 2026-12-12). Kurala göre yazılmış kısa
 * cümleler; yapay zekâ yok. Öğrenci ve velinin "Akademik gelişim"
 * ekranının başında, personelin Takip'teki öğrenci profilinde aynı kart.
 * Kim görür sunucuda (`student_progress_facts`); burada yalnız gösterilir.
 *
 * Renk tek başına anlam taşımaz: her cümlenin simgesi ve ekran okuyucu
 * için yazılı türü var.
 */

const TONE: Record<
  ProgressTone,
  { icon: typeof Info; className: string; label: string }
> = {
  warning: { icon: CircleAlert, className: "text-amber-600", label: "Dikkat" },
  info: { icon: Info, className: "text-slate-500", label: "Bilgi" },
  positive: {
    icon: CircleCheck,
    className: "text-emerald-600",
    label: "Olumlu",
  },
};

export function ProgressSummaryCard({
  studentId,
  className = "",
}: {
  studentId: string;
  className?: string;
}) {
  const facts = useQuery({
    queryKey: educationKeys.studentProgressFacts(studentId),
    queryFn: () => loadProgressFacts(studentId),
    enabled: !isDemoMode,
  });
  // Konu başarısı kartıyla aynı anahtar: ekranda bir kez okunur.
  const topics = useQuery({
    queryKey: educationKeys.studentTopicSuccess(studentId),
    queryFn: () => loadStudentTopicSuccess(studentId),
    enabled: !isDemoMode,
  });

  if (facts.isPending) return null;
  if (facts.isError) {
    return (
      <p role="alert" className={`text-[12px] text-rose-600 ${className}`}>
        Gelişim özeti alınamadı: {facts.error.message}
      </p>
    );
  }
  if (!facts.data || hasNoProgressData(facts.data)) return null;

  const sentences = progressSentences(facts.data, topics.data?.topics ?? []);

  return (
    <section
      aria-labelledby={`gelisim-ozeti-${studentId}`}
      className={`rounded-xl border border-slate-200 bg-white p-4 ${className}`}
    >
      <h2
        id={`gelisim-ozeti-${studentId}`}
        className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-800"
      >
        <Sparkles className="h-4 w-4 text-blue-600" aria-hidden />
        Gelişim özeti
      </h2>
      {sentences.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {sentences.map(sentence => {
            const tone = TONE[sentence.tone];
            const Icon = tone.icon;
            return (
              <li
                key={sentence.text}
                className="flex items-start gap-2 text-[12.5px] leading-snug text-slate-700"
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${tone.className}`}
                  aria-hidden
                />
                <span>
                  <span className="sr-only">{tone.label}: </span>
                  {sentence.text}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[12px] text-slate-500">
          Son denemelerde ve son 4 haftada dikkat çeken bir değişiklik yok.
        </p>
      )}
      <p className="mt-3 text-[11px] text-slate-400">
        Son 6 deneme ile son 4 haftanın devam ve ödev kayıtlarından, belirli
        kurallarla yazılır.
      </p>
    </section>
  );
}
