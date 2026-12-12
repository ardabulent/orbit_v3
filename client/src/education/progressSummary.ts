import { supabase } from "@/lib/supabaseClient";
import { calculateAttendancePercentage } from "./attendanceService";
import { translateExamError } from "./examService";
import {
  successRate,
  weakestFirst,
  type TopicSuccess,
} from "./examTopicService";

/**
 * Gelişim özeti (4.8 raporlama derinliği R1, 2026-12-12). Öğrencinin
 * verisinden kurala göre yazılan kısa cümleler; yapay zekâ yok. Sayıları
 * sunucu verir (`student_progress_facts`, sınav sonucunu görebilene),
 * cümleleri bu modül yazar. Öğrenci, veli ve personel aynı cümleleri görür.
 *
 * Eşikler dikkat listesiyle (`report_attention_students`) aynıdır; birini
 * değiştiren ikisini birlikte değiştirir:
 *   devam %80 (en az 5 ders) · ödev %60 (en az 3 ödev) · −5 net ·
 *   ortalamanın 10 net altı.
 */

export const PROGRESS_LIMITS = {
  attendancePercent: 80,
  attendanceMinLessons: 5,
  homeworkPercent: 60,
  homeworkMinExpected: 3,
  netChange: 5,
  belowAverage: 10,
  /** Ortalamanın bu kadar üstü olumlu cümle. */
  aboveAverage: 5,
  /** Hedefe bu kadar kalmışsa "yaklaştı". */
  nearTarget: 5,
  /** En zayıf konu cümlesi için en az soru. */
  topicMinQuestions: 5,
} as const;

export type ExamScope = "class" | "branch" | "organization";

export type ProgressNet = {
  name: string;
  date: string;
  net: number;
  /** Sınavın ortalaması; üçten az sonuçta yok. */
  average: number | null;
  scope: ExamScope;
};

export type ProgressFacts = {
  /** Eskiden yeniye, en çok 6 deneme. */
  nets: ProgressNet[];
  attendance: {
    lessons: number;
    present: number;
    late: number;
    absent: number;
  };
  homework: { expected: number; submitted: number };
  targetNet: number | null;
};

export type ProgressTone = "warning" | "positive" | "info";

export type ProgressSentence = { tone: ProgressTone; text: string };

const toNumber = (value: unknown) => Number(value ?? 0);

export function readProgressFacts(value: unknown): ProgressFacts | null {
  if (value === null || value === undefined) return null;
  const row = value as Record<string, unknown>;
  const nets = Array.isArray(row.nets) ? row.nets : [];
  const attendance = (row.attendance ?? {}) as Record<string, unknown>;
  const homework = (row.homework ?? {}) as Record<string, unknown>;
  return {
    nets: nets.map(item => {
      const n = (item ?? {}) as Record<string, unknown>;
      const scope = String(n.scope ?? "class");
      return {
        name: String(n.name ?? ""),
        date: String(n.date ?? ""),
        net: toNumber(n.net),
        average:
          n.average === null || n.average === undefined
            ? null
            : toNumber(n.average),
        scope: scope === "branch" || scope === "organization" ? scope : "class",
      };
    }),
    attendance: {
      lessons: toNumber(attendance.lessons),
      present: toNumber(attendance.present),
      late: toNumber(attendance.late),
      absent: toNumber(attendance.absent),
    },
    homework: {
      expected: toNumber(homework.expected),
      submitted: toNumber(homework.submitted),
    },
    targetNet:
      row.target_net === null || row.target_net === undefined
        ? null
        : toNumber(row.target_net),
  };
}

export async function loadProgressFacts(
  studentId: string
): Promise<ProgressFacts | null> {
  const { data, error } = await supabase.rpc("student_progress_facts", {
    target_student_id: studentId,
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return readProgressFacts(data);
}

const net = (value: number) =>
  value.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

const SCOPE_LABEL: Record<ExamScope, string> = {
  class: "sınıf",
  branch: "şube",
  organization: "kurum",
};

function trendSentence(nets: readonly ProgressNet[]): ProgressSentence | null {
  const values = nets.map(n => n.net);
  if (values.length >= 3) {
    const [a, b, c] = values.slice(-3);
    const chain = `${net(a)} → ${net(b)} → ${net(c)}`;
    if (a > b && b > c && a - c >= PROGRESS_LIMITS.netChange) {
      return { tone: "warning", text: `Son 3 denemede net düşüyor: ${chain}.` };
    }
    if (a < b && b < c && c - a >= PROGRESS_LIMITS.netChange) {
      return {
        tone: "positive",
        text: `Son 3 denemede net yükseliyor: ${chain}.`,
      };
    }
  }
  if (values.length >= 2) {
    const [previous, last] = values.slice(-2);
    const change = last - previous;
    const pair = `${net(previous)} → ${net(last)}`;
    if (change <= -PROGRESS_LIMITS.netChange) {
      return {
        tone: "warning",
        text: `Son denemede net ${net(-change)} düştü: ${pair}.`,
      };
    }
    if (change >= PROGRESS_LIMITS.netChange) {
      return {
        tone: "positive",
        text: `Son denemede net ${net(change)} arttı: ${pair}.`,
      };
    }
  }
  return null;
}

function averageSentence(last: ProgressNet): ProgressSentence | null {
  if (last.average === null) return null;
  const diff = last.net - last.average;
  const scope = SCOPE_LABEL[last.scope];
  const detail = `(${net(last.net)} · ortalama ${net(last.average)})`;
  if (diff <= -PROGRESS_LIMITS.belowAverage) {
    return {
      tone: "warning",
      text: `Son denemede ${scope} ortalamasının ${net(-diff)} net altında ${detail}.`,
    };
  }
  if (diff >= PROGRESS_LIMITS.aboveAverage) {
    return {
      tone: "positive",
      text: `Son denemede ${scope} ortalamasının ${net(diff)} net üstünde ${detail}.`,
    };
  }
  return null;
}

function bestSentence(nets: readonly ProgressNet[]): ProgressSentence | null {
  if (nets.length < 3) return null;
  const last = nets[nets.length - 1].net;
  const earlier = nets.slice(0, -1).map(n => n.net);
  if (last <= Math.max(...earlier)) return null;
  return {
    tone: "positive",
    text: `Son denemedeki ${net(last)} net, son ${nets.length} denemenin en iyisi.`,
  };
}

function targetSentence(
  last: ProgressNet,
  target: number | null
): ProgressSentence | null {
  if (target === null) return null;
  const gap = target - last.net;
  const detail = `(${net(last.net)} / hedef ${net(target)})`;
  if (gap <= 0) {
    return { tone: "positive", text: `Hedef nete ulaşıldı ${detail}.` };
  }
  if (gap <= PROGRESS_LIMITS.nearTarget) {
    return {
      tone: "positive",
      text: `Hedef nete ${net(gap)} net kaldı ${detail}.`,
    };
  }
  return { tone: "info", text: `Hedef nete ${net(gap)} net var ${detail}.` };
}

function attendanceSentence(
  attendance: ProgressFacts["attendance"]
): ProgressSentence | null {
  const percent = calculateAttendancePercentage(attendance);
  if (percent === undefined) return null;
  const attended = attendance.present + attendance.late;
  if (
    attendance.lessons >= PROGRESS_LIMITS.attendanceMinLessons &&
    percent < PROGRESS_LIMITS.attendancePercent
  ) {
    return {
      tone: "warning",
      text: `Son 4 haftada devam %${percent} (${attended}/${attendance.lessons} ders).`,
    };
  }
  if (
    attendance.lessons >= PROGRESS_LIMITS.attendanceMinLessons &&
    attendance.absent === 0
  ) {
    return {
      tone: "positive",
      text: `Son 4 haftada hiç devamsızlık yok (${attendance.lessons} ders).`,
    };
  }
  return null;
}

function homeworkSentence(
  homework: ProgressFacts["homework"]
): ProgressSentence | null {
  if (homework.expected < PROGRESS_LIMITS.homeworkMinExpected) return null;
  const percent = Math.round((homework.submitted / homework.expected) * 100);
  if (percent < PROGRESS_LIMITS.homeworkPercent) {
    return {
      tone: "warning",
      text: `Son 4 haftada ödevlerin ${homework.submitted}/${homework.expected} kadarı teslim edildi.`,
    };
  }
  if (homework.submitted === homework.expected) {
    return {
      tone: "positive",
      text: `Son 4 haftada bütün ödevler teslim edildi (${homework.expected} ödev).`,
    };
  }
  return null;
}

function topicSentence(
  topics: readonly TopicSuccess[]
): ProgressSentence | null {
  const weakest = weakestFirst(
    topics.filter(t => t.questions >= PROGRESS_LIMITS.topicMinQuestions)
  )[0];
  if (!weakest) return null;
  const rate = successRate(weakest);
  return {
    tone: rate < 50 ? "warning" : "info",
    text: `En zayıf konu ${weakest.topic} (${weakest.subject}): ${weakest.questions} soruda %${rate} doğru.`,
  };
}

const TONE_ORDER: Record<ProgressTone, number> = {
  warning: 0,
  info: 1,
  positive: 2,
};

/**
 * Bütün cümleler: önce dikkat isteyenler, sonra bilgi, en son olumlular.
 * Veri yoksa boş liste; kart "henüz veri yok" der.
 */
export function progressSentences(
  facts: ProgressFacts,
  topics: readonly TopicSuccess[] = []
): ProgressSentence[] {
  const last = facts.nets[facts.nets.length - 1];
  const sentences = [
    trendSentence(facts.nets),
    last ? averageSentence(last) : null,
    bestSentence(facts.nets),
    last ? targetSentence(last, facts.targetNet) : null,
    attendanceSentence(facts.attendance),
    homeworkSentence(facts.homework),
    topicSentence(topics),
  ].filter((s): s is ProgressSentence => s !== null);
  return sentences
    .map((sentence, index) => ({ sentence, index }))
    .sort(
      (a, b) =>
        TONE_ORDER[a.sentence.tone] - TONE_ORDER[b.sentence.tone] ||
        a.index - b.index
    )
    .map(item => item.sentence);
}

/** Özet çıkaracak hiçbir veri yoksa true (kart görünmez). */
export function hasNoProgressData(facts: ProgressFacts): boolean {
  return (
    facts.nets.length === 0 &&
    facts.attendance.lessons === 0 &&
    facts.homework.expected === 0
  );
}
