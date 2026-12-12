import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ListTree } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import {
  loadStudentTopicSuccess,
  successRate,
  weakestFirst,
} from "@/education/examTopicService";
import { educationKeys } from "@/education/queries/educationKeys";

/**
 * "Konu başarısı" kartı (konu bazlı başarı KB2, 2026-12-12). Öğrenci ve
 * velinin sınav ekranında, öğretmenin Takip'teki öğrenci profilinde aynı
 * kart. Görünürlük sunucuda (`student_topic_success`, cevap kâğıdının
 * kuralı); burada yalnız gösterilir.
 *
 * En zayıf konu önce. Yalnız optik okuyucudan aktarılmış ve konu dağılımı
 * girilmiş denemeler sayılır; kart bunu açıkça söyler. Hiç sayılacak
 * deneme yoksa kart görünmez (dağılımsız deneme varsa yalnız o not).
 */

const SHOWN = 5;

export function TopicSuccessCard({
  studentId,
  className = "",
}: {
  studentId: string;
  className?: string;
}) {
  const [all, setAll] = useState(false);
  const query = useQuery({
    queryKey: educationKeys.studentTopicSuccess(studentId),
    queryFn: () => loadStudentTopicSuccess(studentId),
    enabled: !isDemoMode,
  });

  if (query.isPending) return null;
  if (query.isError) {
    return (
      <p role="alert" className={`text-[12px] text-rose-600 ${className}`}>
        Konu başarısı alınamadı: {query.error.message}
      </p>
    );
  }

  const { topics, examsCounted, examsWithoutMap } = query.data;
  if (topics.length === 0 && examsWithoutMap === 0) return null;

  const sorted = weakestFirst(topics);
  const shown = all ? sorted : sorted.slice(0, SHOWN);

  return (
    <section
      aria-labelledby={`konu-basarisi-${studentId}`}
      className={`rounded-xl border border-slate-200 bg-white p-4 ${className}`}
    >
      <h2
        id={`konu-basarisi-${studentId}`}
        className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-800"
      >
        <ListTree className="h-4 w-4 text-blue-600" aria-hidden />
        Konu başarısı
      </h2>

      {topics.length > 0 ? (
        <>
          <p className="mt-1 text-[11px] text-slate-500">
            En zayıf konu üstte · {examsCounted} denemeden
          </p>
          <ul className="mt-3 space-y-2.5">
            {shown.map(topic => {
              const rate = successRate(topic);
              return (
                <li key={`${topic.subject}|${topic.topic}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[12px] font-bold text-slate-800">
                      {topic.topic}
                      <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                        {topic.subject}
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-slate-800">
                      %{rate}
                    </span>
                  </div>
                  <div
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={rate}
                    aria-label={`${topic.topic} doğru oranı`}
                  >
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                    {topic.questions} soruda {topic.correct} doğru,{" "}
                    {topic.wrong} yanlış, {topic.blank} boş
                  </p>
                </li>
              );
            })}
          </ul>
          {sorted.length > SHOWN ? (
            <button
              type="button"
              onClick={() => setAll(value => !value)}
              className="mt-3 text-[12px] font-bold text-blue-700 hover:underline"
            >
              {all ? "Daha az göster" : `Bütün konular (${sorted.length})`}
            </button>
          ) : null}
        </>
      ) : null}

      <p className="mt-3 text-[11px] text-slate-500">
        Yalnız optik okuyucudan aktarılan ve konu dağılımı girilen denemeler
        sayılır; iptal soru doğru, çift işaret yanlış sayılır.
        {examsWithoutMap > 0
          ? ` ${examsWithoutMap} denemenin konu dağılımı henüz girilmedi.`
          : ""}
      </p>
    </section>
  );
}
