import { useMemo } from "react";
import {
  useCalendarNotices,
  useExams,
  useHomework,
  usePayments,
  usePlansInstallments,
  useReportAttendanceWeeks,
  useReportAttentionStudents,
  useReportClassComparison,
  useReportExamAverages,
  useReportHomeworkWeeks,
} from "@/education/educationQueries";
import { formatCurrency } from "@/education/paymentService";
import type { ExamAverage } from "@/education/reportService";
import { formatTrDate } from "@/education/trDate";
import { CardSkeleton } from "../shared";
import { AttentionList } from "../pages/AttentionList";
import { ClassComparisonTable } from "../pages/ClassComparisonTable";
import type { Role, Section } from "../types";
import { MetricCard, PlanList, QueryNote, ReportSection } from "./WeeklyParts";
import {
  REPORT_SERIES_WEEKS,
  inWeek,
  paymentsInWeek,
  pickWeek,
  weekPlan,
  weekRange,
  type WeekRange,
} from "./weeklyReport";

const RANGE = { weeks: REPORT_SERIES_WEEKS, classId: null } as const;

const meanNet = (exams: ExamAverage[]) => {
  const values = exams
    .filter(exam => exam.isNet && exam.averageNet !== undefined)
    .map(exam => exam.averageNet as number);
  return values.length > 0
    ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
    : undefined;
};

/**
 * Yönetici ve öğretmenin haftalık raporu (ana plan 4.18).
 *
 * Öğretmende sayılar okuttuğu sınıflarla sınırlıdır (rapor fonksiyonları
 * kapsamı veritabanında daraltır); yöneticide kurumun tamamı, sınıf
 * karşılaştırması ve ödemeler.
 */
export function StaffWeeklyReport({
  role,
  week,
  today,
  isLatest,
  onNavigate,
  onOpenStudent,
}: {
  role: Role;
  week: WeekRange;
  today: string;
  isLatest: boolean;
  onNavigate: (section: Section) => void;
  onOpenStudent: (studentId: string) => void;
}) {
  const isAdmin = role === "admin";
  const attendance = useReportAttendanceWeeks({ range: RANGE });
  const homework = useReportHomeworkWeeks({ range: RANGE });
  const exams = useReportExamAverages({ range: RANGE });
  const attention = useReportAttentionStudents({ weeks: 4 });
  const comparison = useReportClassComparison({ weeks: 4, enabled: isAdmin });

  const att = pickWeek(attendance.data, week, row => row.attendancePercent);
  const hw = pickWeek(homework.data, week, row => row.completionPercent);
  const previousWeek = weekRange(week.start, -1);
  const examsThisWeek = (exams.data ?? []).filter(exam =>
    inWeek(exam.examDate, week)
  );
  const examsPreviousWeek = (exams.data ?? []).filter(exam =>
    inWeek(exam.examDate, previousWeek)
  );

  const scope = isAdmin ? "Kurum geneli" : "Sınıflarınız";

  return (
    <>
      <ReportSection
        title="Haftanın özeti"
        description={`${scope} · ${formatTrDate(week.start)} – ${formatTrDate(week.end)}`}
      >
        {attendance.isPending || homework.isPending || exams.isPending ? (
          <CardSkeleton />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricCard
              label="Devam"
              value={att.value}
              previous={att.previous}
              unit="%"
              hint="Yoklaması alınan derslerde gelenlerin oranı"
            />
            <MetricCard
              label="Ödev tamamlama"
              value={hw.value}
              previous={hw.previous}
              unit="%"
              hint="Teslimi bu haftaya düşen, işaretlenmiş ödevler"
            />
            <MetricCard
              label="Deneme ortalaması"
              value={meanNet(examsThisWeek)}
              previous={meanNet(examsPreviousWeek)}
              unit="net"
              hint="Bu haftaki denemelerin ortalama neti"
            />
          </div>
        )}
        {attendance.isError || homework.isError || exams.isError ? (
          <QueryNote>Bazı sayılar alınamadı; sayfayı yenileyin.</QueryNote>
        ) : null}
      </ReportSection>

      <ReportSection
        title="Haftanın sınavları"
        description="Ortalamalar en az üç sonuç olduğunda gösterilir."
      >
        {exams.isPending ? (
          <CardSkeleton />
        ) : examsThisWeek.length === 0 ? (
          <p className="text-[12px] text-slate-500">
            Bu hafta sınav yapılmadı.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {examsThisWeek.map(exam => (
              <li key={exam.examId} className="flex items-center gap-3 py-2">
                <span className="w-24 shrink-0 text-[11px] font-bold text-slate-500">
                  {formatTrDate(exam.examDate)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-800">
                  {exam.examName}
                </span>
                <span className="shrink-0 text-[12px] font-bold text-slate-700">
                  {exam.isNet
                    ? exam.averageNet !== undefined
                      ? `${exam.averageNet.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} net`
                      : "—"
                    : exam.averagePercent !== undefined
                      ? `%${exam.averagePercent.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`
                      : "—"}
                  <span className="ml-2 font-normal text-slate-400">
                    {exam.resultCount} sonuç
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </ReportSection>

      {isAdmin ? <PaymentsSection week={week} today={today} /> : null}

      {isAdmin ? (
        <ClassComparisonTable
          rows={comparison.data}
          isLoading={comparison.isPending}
          error={comparison.error}
          weeks={4}
          selectedClassId={null}
          onSelectClass={() => onNavigate("Raporlar")}
          today={today}
        />
      ) : null}

      <AttentionList
        rows={attention.data}
        isLoading={attention.isPending}
        error={attention.error}
        weeks={4}
        onOpenStudent={onOpenStudent}
      />

      {isLatest ? <StaffPlan role={role} today={today} /> : null}
    </>
  );
}

function PaymentsSection({ week, today }: { week: WeekRange; today: string }) {
  const payments = usePayments();
  const planIds = useMemo(
    () => (payments.data?.rows ?? []).map(row => row.id),
    [payments.data]
  );
  const installments = usePlansInstallments({ planIds });
  const all = useMemo(
    () => [...(installments.data?.values() ?? [])].flat(),
    [installments.data]
  );
  const summary = paymentsInWeek(all, week, weekRange(today, 0), today);
  const pending =
    payments.isPending || (planIds.length > 0 && installments.isPending);

  return (
    <ReportSection
      title="Ödemeler"
      description="Tahsilat seçilen haftanın; gecikme ve bu haftanın vadesi bugüne göre."
    >
      {pending ? (
        <CardSkeleton />
      ) : payments.isError || installments.isError ? (
        <QueryNote>Ödeme bilgisi alınamadı.</QueryNote>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <MetricCard
            label="Haftada tahsil edilen"
            value={summary.collected}
            unit="₺"
            hint={`${summary.collectedCount} taksit`}
          />
          <MetricCard
            label="Vadesi geçen (şu an)"
            value={summary.overdueCount}
            unit="taksit"
            higherIsBetter={false}
            hint={formatCurrency(summary.overdueAmount)}
          />
          <MetricCard
            label="Bu hafta vadesi gelecek"
            value={summary.dueThisWeekCount}
            unit="taksit"
            hint={formatCurrency(summary.dueThisWeek)}
          />
        </div>
      )}
    </ReportSection>
  );
}

function StaffPlan({ role, today }: { role: Role; today: string }) {
  const thisWeek = weekRange(today, 0);
  const exams = useExams();
  const homework = useHomework({ enabled: role === "teacher" });
  const notices = useCalendarNotices();
  const items = weekPlan({
    week: thisWeek,
    exams: (exams.data?.rows ?? []).map(exam => ({
      id: exam.id,
      name: exam.name,
      examDate: exam.examDate,
      className: exam.className,
    })),
    homework: role === "teacher" ? (homework.data?.rows ?? []) : [],
    notices: notices.data ?? [],
  });
  return (
    <ReportSection
      title="Bu haftanın planı"
      description={`${formatTrDate(thisWeek.start)} – ${formatTrDate(thisWeek.end)}`}
    >
      {exams.isPending || notices.isPending ? (
        <CardSkeleton />
      ) : (
        <PlanList items={items} />
      )}
    </ReportSection>
  );
}
