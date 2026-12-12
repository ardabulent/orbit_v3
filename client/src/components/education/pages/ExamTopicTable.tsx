import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import { loadExamTopicSummary } from "@/education/examTopicService";
import { educationKeys } from "@/education/queries/educationKeys";

/**
 * Denemenin konu tablosu (konu bazlı başarı KB3, 2026-12-12). Sonuç
 * tablosunun altında; en çok hata yapılan konu üstte. Toplama sunucuda ve
 * çağıranın yetkisiyle (`exam_topic_success`): öğretmen okuttuğu
 * öğrencileri, yönetici herkesi görür. Kurum/şube geneli denemede ekrandaki
 * sınıf süzgeci `studentIds` olarak gelir.
 *
 * Denemede hiç optik kâğıt yoksa tablo görünmez. Kâğıt var ama dağılım
 * yoksa "Konu dağılımı" düğmesine yönlendiren kısa bir not çıkar.
 */
export function ExamTopicTable({
  examId,
  studentIds,
  canEdit,
}: {
  examId: string;
  studentIds: readonly string[] | null;
  /** Dağılımı girebilen (sonuç girişi yetkisi) — not ona göre yazılır. */
  canEdit: boolean;
}) {
  const query = useQuery({
    queryKey: educationKeys.examTopicSuccess(examId, studentIds),
    queryFn: () => loadExamTopicSummary(examId, studentIds),
    enabled: !isDemoMode,
  });

  if (query.isPending) return null;
  if (query.isError) {
    return (
      <p role="alert" className="px-5 py-3 text-[12px] text-rose-600">
        Konu tablosu alınamadı: {query.error.message}
      </p>
    );
  }

  const { topics, studentsCounted, sheetsWithoutMap } = query.data;
  if (topics.length === 0 && sheetsWithoutMap === 0) return null;

  const rate = (correct: number, answers: number) =>
    answers > 0 ? Math.round((correct / answers) * 100) : 0;
  const sorted = [...topics].sort(
    (a, b) =>
      a.correct / Math.max(a.answers, 1) - b.correct / Math.max(b.answers, 1) ||
      b.answers - a.answers
  );

  return (
    <section
      aria-labelledby={`konu-tablosu-${examId}`}
      className="border-t border-slate-100 px-5 py-4"
    >
      <h3
        id={`konu-tablosu-${examId}`}
        className="text-[13px] font-extrabold text-slate-800"
      >
        Konu tablosu
      </h3>
      {topics.length > 0 ? (
        <>
          <p className="mt-0.5 text-[11px] text-slate-500">
            En çok hata yapılan konu üstte · {studentsCounted} öğrencinin optik
            kâğıdından
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-500">
                  <th className="py-2 pr-3">Konu</th>
                  <th className="hidden py-2 pr-3 sm:table-cell">Ders</th>
                  <th className="w-[45%] py-2 sm:w-[38%] sm:pr-3">
                    Doğru oranı
                  </th>
                  <th className="hidden py-2 text-right sm:table-cell">
                    Doğru · Yanlış · Boş
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(topic => {
                  const value = rate(topic.correct, topic.answers);
                  return (
                    <tr
                      key={`${topic.subject}|${topic.topic}`}
                      className="border-b border-slate-50 last:border-0"
                    >
                      <td className="py-2 pr-3 text-[12px] font-bold text-slate-800">
                        {topic.topic}
                        {/* Dar ekranda ders ve D·Y·B konunun altında. */}
                        <span className="block text-[11px] font-medium tabular-nums text-slate-500 sm:hidden">
                          {topic.subject} · {topic.correct} D · {topic.wrong} Y
                          · {topic.blank} B
                        </span>
                      </td>
                      <td className="hidden py-2 pr-3 text-[11px] text-slate-500 sm:table-cell">
                        {topic.subject}
                      </td>
                      <td className="py-2 sm:pr-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"
                            role="meter"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={value}
                            aria-label={`${topic.topic} doğru oranı`}
                          >
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${value}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-[12px] font-extrabold tabular-nums text-slate-800">
                            %{value}
                          </span>
                        </div>
                      </td>
                      <td className="hidden py-2 text-right text-[11px] tabular-nums text-slate-600 sm:table-cell">
                        {topic.correct} · {topic.wrong} · {topic.blank}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      {sheetsWithoutMap > 0 ? (
        <p className="mt-2 text-[11px] text-slate-500">
          {topics.length > 0
            ? `${sheetsWithoutMap} kâğıt, kitapçığının konu dağılımı girilmediği için sayılmadı.`
            : canEdit
              ? "Bu denemenin optik kâğıtları var ama konu dağılımı girilmemiş. “Konu dağılımı” düğmesinden girin."
              : "Bu denemenin konu dağılımı henüz girilmemiş."}
        </p>
      ) : null}
    </section>
  );
}
