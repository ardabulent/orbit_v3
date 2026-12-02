import { addDaysIso, orbitLocalDate } from "@/education/trDate";

/**
 * Haftanın raporu — saf hesaplar (ana plan 4.18, karar 2026-12-02).
 *
 * Rapor açılınca o anki veriden hesaplanır (zamanlanmış iş ve tablo yok).
 * Hafta Pazartesi–Pazar; varsayılan geçen hafta, «» ile 10 hafta geriye
 * gidilir. Personel serileri (`report_*_weeks`) 12 haftalık istenir ve
 * seçilen hafta içinden alınır; göç gerekmez.
 */

/** Rapor serisinin uzunluğu (`ReportWeeks` en çok 12). */
export const REPORT_SERIES_WEEKS = 12;
/** Geçen haftadan geriye gidilebilecek en çok hafta (12'lik seride önceki hafta da gerekir). */
export const MAX_WEEKS_BACK = REPORT_SERIES_WEEKS - 2;

const dayIndex = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  // 0 = Pazartesi … 6 = Pazar
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};

export function mondayOf(iso: string): string {
  return addDaysIso(iso, -dayIndex(iso));
}

export type WeekRange = { start: string; end: string };

/** `offset` 0 = bu hafta, -1 = geçen hafta … */
export function weekRange(today: string, offset: number): WeekRange {
  const start = addDaysIso(mondayOf(today), offset * 7);
  return { start, end: addDaysIso(start, 6) };
}

export const inWeek = (iso: string | null | undefined, week: WeekRange) =>
  Boolean(iso) && (iso as string) >= week.start && (iso as string) <= week.end;

/** Haftalık seriden bir haftanın değeri ve bir önceki haftaya göre farkı. */
export function pickWeek<T extends { weekStart: string }>(
  series: T[] | null | undefined,
  week: WeekRange,
  value: (row: T) => number | undefined
): { value: number | undefined; previous: number | undefined } {
  const rows = series ?? [];
  const current = rows.find(row => row.weekStart === week.start);
  const prev = rows.find(row => row.weekStart === addDaysIso(week.start, -7));
  return {
    value: current ? value(current) : undefined,
    previous: prev ? value(prev) : undefined,
  };
}

export type Trend = "up" | "down" | "same" | null;

export function trendOf(
  value: number | undefined,
  previous: number | undefined
): Trend {
  if (value === undefined || previous === undefined) return null;
  if (Math.abs(value - previous) < 0.05) return "same";
  return value > previous ? "up" : "down";
}

// --- Öğrenci / veli -------------------------------------------------------

export type AttendanceCounts = {
  present: number;
  late: number;
  absent: number;
  excused: number;
};

export function attendanceInWeek(
  records: { sessionDate: string; status: keyof AttendanceCounts }[],
  week: WeekRange
): AttendanceCounts {
  const counts: AttendanceCounts = {
    present: 0,
    late: 0,
    absent: 0,
    excused: 0,
  };
  for (const record of records)
    if (inWeek(record.sessionDate, week)) counts[record.status] += 1;
  return counts;
}

export type HomeworkWeekCounts = {
  delivered: number;
  missed: number;
  /** Öğretmen henüz işaretlemedi. */
  pending: number;
};

export function homeworkInWeek(
  homework: {
    id: string;
    classId?: string;
    rawDueDate: string;
    submissionsRecordedAt?: string | null;
  }[],
  context: { classIds: Set<string>; deliveredIds: Set<string> },
  week: WeekRange
): HomeworkWeekCounts {
  const counts: HomeworkWeekCounts = { delivered: 0, missed: 0, pending: 0 };
  for (const item of homework) {
    if (!item.classId || !context.classIds.has(item.classId)) continue;
    if (!inWeek(item.rawDueDate, week)) continue;
    if (context.deliveredIds.has(item.id)) counts.delivered += 1;
    else if (item.submissionsRecordedAt) counts.missed += 1;
    else counts.pending += 1;
  }
  return counts;
}

export type StudentExamLike = {
  id: string;
  name: string;
  examDate: string;
  netPenalty: number | null;
  maxScore: number | null;
  score: number | null;
  classAverage: number | null;
};

export type ExamResultLine = StudentExamLike & {
  /** Aynı türdeki (deneme/okul) bir önceki sonuca göre fark; yoksa `null`. */
  change: number | null;
};

/** Haftadaki sınav sonuçları; değişim aynı türün bir önceki sonucuna göre. */
export function examResultsInWeek(
  results: StudentExamLike[],
  week: WeekRange
): ExamResultLine[] {
  const scored = results
    .filter(exam => exam.score !== null)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  return scored
    .filter(exam => inWeek(exam.examDate, week))
    .map(exam => {
      const isNet = exam.netPenalty !== null;
      const before = scored
        .filter(
          other =>
            other.examDate < exam.examDate &&
            (other.netPenalty !== null) === isNet
        )
        .at(-1);
      return {
        ...exam,
        change:
          before && before.score !== null && exam.score !== null
            ? Math.round((exam.score - before.score) * 100) / 100
            : null,
      };
    });
}

// --- Yönetici: ödemeler ---------------------------------------------------

export type InstallmentLike = {
  dueDate: string;
  amount: number;
  paidAt?: string | null;
  archivedAt?: string | null;
};

export function paymentsInWeek(
  installments: InstallmentLike[],
  week: WeekRange,
  thisWeek: WeekRange,
  today: string
): {
  collected: number;
  collectedCount: number;
  overdueAmount: number;
  overdueCount: number;
  dueThisWeek: number;
  dueThisWeekCount: number;
} {
  const live = installments.filter(item => !item.archivedAt);
  const sum = (items: InstallmentLike[]) =>
    items.reduce((total, item) => total + item.amount, 0);
  const collected = live.filter(
    item => item.paidAt && inWeek(orbitLocalDate(item.paidAt), week)
  );
  const overdue = live.filter(item => !item.paidAt && item.dueDate < today);
  const due = live.filter(
    item =>
      !item.paidAt && item.dueDate >= today && inWeek(item.dueDate, thisWeek)
  );
  return {
    collected: sum(collected),
    collectedCount: collected.length,
    overdueAmount: sum(overdue),
    overdueCount: overdue.length,
    dueThisWeek: sum(due),
    dueThisWeekCount: due.length,
  };
}

// --- Bu haftanın planı ----------------------------------------------------

export type PlanItem = {
  id: string;
  date: string;
  kind: "exam" | "homework" | "notice";
  title: string;
  detail: string | null;
};

export function weekPlan({
  week,
  exams = [],
  homework = [],
  notices = [],
}: {
  week: WeekRange;
  exams?: {
    id: string;
    name: string;
    examDate: string;
    className?: string | null;
  }[];
  homework?: {
    id: string;
    title: string;
    rawDueDate: string;
    classGroup?: string;
  }[];
  notices?: {
    id: string;
    title: string;
    eventDate: string;
    className: string | null;
  }[];
}): PlanItem[] {
  const items: PlanItem[] = [
    ...exams
      .filter(exam => inWeek(exam.examDate, week))
      .map(exam => ({
        id: `exam-${exam.id}`,
        date: exam.examDate,
        kind: "exam" as const,
        title: exam.name,
        detail: exam.className ?? null,
      })),
    ...homework
      .filter(hw => inWeek(hw.rawDueDate, week))
      .map(hw => ({
        id: `hw-${hw.id}`,
        date: hw.rawDueDate,
        kind: "homework" as const,
        title: hw.title,
        detail: hw.classGroup ?? null,
      })),
    ...notices
      .filter(notice => inWeek(notice.eventDate, week))
      .map(notice => ({
        id: `notice-${notice.id}`,
        date: notice.eventDate,
        kind: "notice" as const,
        title: notice.title,
        detail: notice.className,
      })),
  ];
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
