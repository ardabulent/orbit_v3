import { addDaysIso, orbitLocalDate } from "@/education/trDate";
import type { FeedKind } from "@/education/feedService";

/**
 * Günün olayları (ana plan 4.17, karar 2026-12-01).
 *
 * İki saf hesap:
 * - `examAttention`: Genel Bakış "Dikkat isteyenler"e bugünkü sınav ve sonucu
 *   girilmemiş geçmiş sınav sayısı.
 * - `buildTodayStrip`: Gün Planı'ndaki salt okunur "Bugün" şeridi. Yapılacaklar
 *   panosuna karışmaz. Yöneticide sınav ve ödev yok (kurum sahibi: "sınava
 *   yönetici girmeyeceği için Gün planında olmasına gerek yok").
 */

/** Sonucu girilmemiş sınav için geriye bakılan gün sayısı. */
export const MISSING_RESULTS_LOOKBACK_DAYS = 30;

export type ExamForAttention = {
  examDate: string;
  /**
   * Sınava girilmiş sonuç sayısı (`exam_averages`, sınavın tamamı); hiç yoksa
   * ya da okunamadıysa `null`/0.
   */
  resultCount: number | null;
};

export function examAttention(
  exams: ExamForAttention[],
  today: string
): { today: number; missingResults: number } {
  const since = addDaysIso(today, -MISSING_RESULTS_LOOKBACK_DAYS);
  let todayCount = 0;
  let missing = 0;
  for (const exam of exams) {
    if (exam.examDate === today) todayCount += 1;
    else if (
      exam.examDate < today &&
      exam.examDate >= since &&
      !exam.resultCount
    )
      missing += 1;
  }
  return { today: todayCount, missingResults: missing };
}

export type TodayItemKind = "exam" | "homework" | "notice" | "event";

export type TodayItem = {
  id: string;
  kind: TodayItemKind;
  title: string;
  detail: string | null;
  /** "HH:MM"; saatsiz olaylar (sınav, ödev, duyuru) en sona dizilir. */
  time: string | null;
};

const NOTICE_LABELS: Record<FeedKind, string> = {
  general: "Duyuru",
  exam: "Sınav duyurusu",
  event: "Etkinlik",
  meeting: "Toplantı",
};

const timeOf = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export function buildTodayStrip({
  role,
  today,
  exams = [],
  homework = [],
  notices = [],
  events = [],
}: {
  role: string;
  today: string;
  exams?: {
    id: string;
    name: string;
    examDate: string;
    className: string | null;
  }[];
  homework?: {
    id: string;
    title: string;
    rawDueDate: string;
    classGroup: string;
    subject: string | null;
  }[];
  notices?: {
    id: string;
    title: string;
    kind: FeedKind;
    eventDate: string;
    className: string | null;
  }[];
  events?: {
    id: string;
    title: string;
    subtitle: string | null;
    startsAt: string;
    archivedAt: string | null;
  }[];
}): TodayItem[] {
  const isAdmin = role === "admin";
  const items: TodayItem[] = [];

  for (const event of events) {
    if (event.archivedAt || orbitLocalDate(event.startsAt) !== today) continue;
    items.push({
      id: `event-${event.id}`,
      kind: "event",
      title: event.title,
      detail: event.subtitle,
      time: timeOf(event.startsAt),
    });
  }
  if (!isAdmin) {
    for (const exam of exams) {
      if (exam.examDate !== today) continue;
      items.push({
        id: `exam-${exam.id}`,
        kind: "exam",
        title: exam.name,
        detail: exam.className ?? "Şube / kurum geneli",
        time: null,
      });
    }
    for (const hw of homework) {
      if (hw.rawDueDate !== today) continue;
      items.push({
        id: `hw-${hw.id}`,
        kind: "homework",
        title: hw.title,
        detail: [hw.classGroup, hw.subject].filter(Boolean).join(" · ") || null,
        time: null,
      });
    }
  }
  for (const notice of notices) {
    if (notice.eventDate !== today) continue;
    // Yöneticide sınav duyurusu da sınavdır; şeritte gösterilmez.
    if (isAdmin && notice.kind === "exam") continue;
    items.push({
      id: `notice-${notice.id}`,
      kind: "notice",
      title: notice.title,
      detail: [NOTICE_LABELS[notice.kind], notice.className]
        .filter(Boolean)
        .join(" · "),
      time: null,
    });
  }

  return items.sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return 0;
  });
}
