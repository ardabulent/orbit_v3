import {
  useCalendarNotices,
  useHomework,
  useStudentAttendanceWeeks,
  useStudentExams,
  useStudentHomeworkContext,
} from "@/education/educationQueries";
import type { StudentAttendanceWeek } from "@/education/studentAttendanceWeeks";
import { formatTrDate } from "@/education/trDate";
import { CardSkeleton } from "../shared";
import { MetricCard, PlanList, QueryNote, ReportSection } from "./WeeklyParts";
import {
  examResultsInWeek,
  homeworkInWeek,
  weekPlan,
  weekRange,
  type AttendanceCounts,
  type WeekRange,
} from "./weeklyReport";

const countsOf = (
  weeks: StudentAttendanceWeek[] | undefined,
  weekStart: string
): AttendanceCounts => {
  const row = weeks?.find(w => w.weekStart === weekStart);
  return {
    present: row?.present ?? 0,
    late: row?.late ?? 0,
    absent: row?.absent ?? 0,
    excused: row?.excused ?? 0,
  };
};

const rateOf = (counts: AttendanceCounts) => {
  const counted = counts.present + counts.late + counts.absent;
  return counted > 0
    ? Math.round(((counts.present + counts.late) / counted) * 100)
    : undefined;
};

const fmt = (value: number) =>
  value.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

/**
 * Öğrenci ve velinin haftalık raporu (ana plan 4.18): devam, ödevler ve
 * sınav sonuçları; en son haftada bu haftanın planı.
 */
export function StudentWeeklyReport({
  studentId,
  studentName,
  week,
  today,
  isLatest,
}: {
  studentId: string;
  /** Velide hangi çocuğun raporu olduğu başlıkta yazılır. */
  studentName?: string | null;
  week: WeekRange;
  today: string;
  isLatest: boolean;
}) {
  const previousWeek = weekRange(week.start, -1);
  // Yalnız gösterilen iki hafta, haftalık sayaçtan (T3 sorgu turu 5).
  const attendance = useStudentAttendanceWeeks({
    studentId,
    weekStarts: [previousWeek.start, week.start],
  });
  const homework = useHomework();
  const context = useStudentHomeworkContext({ studentId });
  const exams = useStudentExams({ studentId, today });

  const counts = countsOf(attendance.data, week.start);
  const previousCounts = countsOf(attendance.data, previousWeek.start);
  const hw = context.data
    ? homeworkInWeek(homework.data?.rows ?? [], context.data, week)
    : null;
  const results = exams.data ? examResultsInWeek(exams.data.results, week) : [];
  const who = studentName ? `${studentName} · ` : "";

  return (
    <>
      <ReportSection
        title="Devam"
        description={`${who}${formatTrDate(week.start)} – ${formatTrDate(week.end)}`}
      >
        {attendance.isPending ? (
          <CardSkeleton />
        ) : attendance.isError ? (
          <QueryNote>Devam bilgisi alınamadı.</QueryNote>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4">
            <MetricCard
              label="Devam oranı"
              value={rateOf(counts)}
              previous={rateOf(previousCounts)}
              unit="%"
            />
            <MetricCard label="Geldi" value={counts.present} unit="ders" />
            <MetricCard
              label="Geç kaldı"
              value={counts.late}
              unit="ders"
              higherIsBetter={false}
            />
            <MetricCard
              label="Gelmedi"
              value={counts.absent}
              unit="ders"
              higherIsBetter={false}
              hint={
                counts.excused > 0 ? `${counts.excused} ders izinli` : undefined
              }
            />
          </div>
        )}
      </ReportSection>

      <ReportSection
        title="Ödevler"
        description="Teslim günü bu haftaya düşen ödevler."
      >
        {homework.isPending || context.isPending ? (
          <CardSkeleton />
        ) : !hw ? (
          <QueryNote>Ödev bilgisi alınamadı.</QueryNote>
        ) : hw.delivered + hw.missed + hw.pending === 0 ? (
          <p className="text-[12px] text-slate-500">
            Bu hafta teslimi olan ödev yoktu.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricCard
              label="Teslim edildi"
              value={hw.delivered}
              unit="ödev"
            />
            <MetricCard
              label="Getirilmedi"
              value={hw.missed}
              unit="ödev"
              higherIsBetter={false}
            />
            <MetricCard
              label="Kontrol bekliyor"
              value={hw.pending}
              unit="ödev"
              hint="Öğretmen henüz işaretlemedi"
            />
          </div>
        )}
      </ReportSection>

      <ReportSection
        title="Sınav sonuçları"
        description="Değişim, aynı türdeki bir önceki sınava göre."
      >
        {exams.isPending ? (
          <CardSkeleton />
        ) : exams.isError ? (
          <QueryNote>Sınav bilgisi alınamadı.</QueryNote>
        ) : results.length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Bu hafta sonuçlanan sınav yok.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {results.map(exam => {
              const isNet = exam.netPenalty !== null;
              const unit = isNet ? " net" : "";
              return (
                <li key={exam.id} className="flex items-center gap-3 py-2">
                  <span className="w-24 shrink-0 text-[11px] font-bold text-slate-500">
                    {formatTrDate(exam.examDate)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-800">
                    {exam.name}
                  </span>
                  <span className="shrink-0 text-[12px] font-bold text-slate-800">
                    {fmt(exam.score as number)}
                    {unit}
                    {!isNet && exam.maxScore ? ` / ${fmt(exam.maxScore)}` : ""}
                  </span>
                  <span
                    className={`w-20 shrink-0 text-right text-[11px] font-bold ${
                      exam.change === null
                        ? "text-slate-400"
                        : exam.change >= 0
                          ? "text-emerald-700"
                          : "text-rose-600"
                    }`}
                  >
                    {exam.change === null
                      ? "—"
                      : `${exam.change >= 0 ? "+" : ""}${fmt(exam.change)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </ReportSection>

      {isLatest ? <StudentPlan studentId={studentId} today={today} /> : null}
    </>
  );
}

function StudentPlan({
  studentId,
  today,
}: {
  studentId: string;
  today: string;
}) {
  const thisWeek = weekRange(today, 0);
  const exams = useStudentExams({ studentId, today });
  const homework = useHomework();
  const context = useStudentHomeworkContext({ studentId });
  const notices = useCalendarNotices();
  const classIds = context.data?.classIds ?? new Set<string>();
  const items = weekPlan({
    week: thisWeek,
    exams: exams.data?.upcoming ?? [],
    homework: (homework.data?.rows ?? []).filter(
      hw => hw.classId && classIds.has(hw.classId)
    ),
    notices: notices.data ?? [],
  });
  return (
    <ReportSection
      title="Bu haftanın planı"
      description={`${formatTrDate(thisWeek.start)} – ${formatTrDate(thisWeek.end)}`}
    >
      {exams.isPending || context.isPending ? (
        <CardSkeleton />
      ) : (
        <PlanList items={items} />
      )}
    </ReportSection>
  );
}
