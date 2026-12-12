import { supabase } from "@/lib/supabaseClient";
import { translateExamError } from "./examService";
import type { TopicRange } from "./topicRanges";

/**
 * Sınavın soru → konu dağılımı (konu bazlı başarı KB1, 2026-12-12; göç
 * 20270123000000). Dağılım bölüm ve kitapçık başına tutulur. Yazma yalnız
 * `save_exam_topic_map` ile; yetki sonuç girişiyle aynı (sunucuda).
 */

export type TopicMap = {
  sectionId: string;
  booklet: string;
  ranges: TopicRange[];
};

export type TopicMapSource = {
  examName: string;
  examDate: string | null;
  sectionName: string;
  booklet: string;
  ranges: TopicRange[];
};

function toRanges(value: unknown): TopicRange[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        first: Number(row.first),
        last: Number(row.last),
        topic: String(row.topic ?? ""),
      };
    })
    .filter(
      range =>
        Number.isInteger(range.first) &&
        Number.isInteger(range.last) &&
        range.topic !== ""
    );
}

export type ExamTopicData = {
  maps: TopicMap[];
  /** Optik aktarımda gelen kitapçıklar; anahtar yoksa boş. */
  booklets: string[];
};

export async function loadExamTopicData(
  examId: string
): Promise<ExamTopicData> {
  const [maps, keys] = await Promise.all([
    supabase
      .from("exam_topic_maps")
      .select("section_id, booklet, ranges")
      .eq("exam_id", examId),
    supabase.from("exam_answer_keys").select("booklet").eq("exam_id", examId),
  ]);
  if (maps.error)
    throw new Error(translateExamError(maps.error), { cause: maps.error });
  if (keys.error)
    throw new Error(translateExamError(keys.error), { cause: keys.error });
  const booklets = Array.from(
    new Set((keys.data ?? []).map(row => String(row.booklet ?? "")))
  ).sort();
  return {
    maps: (maps.data ?? []).map(row => ({
      sectionId: String(row.section_id),
      booklet: String(row.booklet ?? ""),
      ranges: toRanges(row.ranges),
    })),
    booklets,
  };
}

export async function saveTopicMap(
  sectionId: string,
  booklet: string,
  ranges: readonly TopicRange[]
): Promise<number> {
  const { data, error } = await supabase.rpc("save_exam_topic_map", {
    target_section_id: sectionId,
    target_booklet: booklet,
    new_ranges: ranges.map(r => ({
      first: r.first,
      last: r.last,
      topic: r.topic,
    })),
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return Number(data) || 0;
}

export async function loadTopicMapSources(
  sectionId: string
): Promise<TopicMapSource[]> {
  const { data, error } = await supabase.rpc("exam_topic_map_sources", {
    target_section_id: sectionId,
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return ((data ?? []) as Record<string, unknown>[]).map(row => ({
    examName: String(row.exam_name ?? ""),
    examDate: row.exam_date ? String(row.exam_date) : null,
    sectionName: String(row.section_name ?? ""),
    booklet: String(row.booklet ?? ""),
    ranges: toRanges(row.ranges),
  }));
}

export async function loadTopicSuggestions(
  sectionId: string
): Promise<string[]> {
  const { data, error } = await supabase.rpc("exam_topic_suggestions", {
    target_section_id: sectionId,
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return ((data ?? []) as { topic?: unknown }[])
    .map(row => String(row.topic ?? ""))
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// KB2: öğrencinin konu konu başarısı (`student_topic_success`, invoker —
// görünürlük cevap kâğıdının kuralı).
// ---------------------------------------------------------------------------

export type TopicSuccess = {
  subject: string;
  topic: string;
  questions: number;
  correct: number;
  wrong: number;
  blank: number;
  exams: number;
};

export type StudentTopicSuccess = {
  topics: TopicSuccess[];
  /** Konu hesabına giren deneme sayısı. */
  examsCounted: number;
  /** Cevap kâğıdı olup konu dağılımı girilmemiş deneme sayısı. */
  examsWithoutMap: number;
};

export function readTopicSuccess(value: unknown): StudentTopicSuccess {
  const row = (value ?? {}) as Record<string, unknown>;
  const topics = Array.isArray(row.topics) ? row.topics : [];
  return {
    topics: topics.map(item => {
      const t = (item ?? {}) as Record<string, unknown>;
      return {
        subject: String(t.subject ?? ""),
        topic: String(t.topic ?? ""),
        questions: Number(t.questions ?? 0),
        correct: Number(t.correct ?? 0),
        wrong: Number(t.wrong ?? 0),
        blank: Number(t.blank ?? 0),
        exams: Number(t.exams ?? 0),
      };
    }),
    examsCounted: Number(row.exams_counted ?? 0),
    examsWithoutMap: Number(row.exams_without_map ?? 0),
  };
}

/** Doğru oranı, yüzde, tam sayı. Soru yoksa 0. */
export function successRate(topic: TopicSuccess): number {
  return topic.questions > 0
    ? Math.round((topic.correct / topic.questions) * 100)
    : 0;
}

/** En zayıf konu önce; eşitlikte daha çok soru soran (daha güvenilir) önce. */
export function weakestFirst(topics: readonly TopicSuccess[]): TopicSuccess[] {
  return [...topics].sort(
    (a, b) =>
      a.correct / Math.max(a.questions, 1) -
        b.correct / Math.max(b.questions, 1) ||
      b.questions - a.questions ||
      a.topic.localeCompare(b.topic, "tr")
  );
}

export async function loadStudentTopicSuccess(
  studentId: string
): Promise<StudentTopicSuccess> {
  const { data, error } = await supabase.rpc("student_topic_success", {
    target_student_id: studentId,
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return readTopicSuccess(data);
}

// ---------------------------------------------------------------------------
// KB3: bir denemede sınıfın konu konu toplamı (`exam_topic_success`,
// invoker — öğretmen yalnız okuttuğu öğrencileri toplar).
// ---------------------------------------------------------------------------

export type ExamTopicRow = {
  subject: string;
  topic: string;
  /** Toplam cevap (öğrenci × soru). */
  answers: number;
  correct: number;
  wrong: number;
  blank: number;
  students: number;
};

export type ExamTopicSummary = {
  topics: ExamTopicRow[];
  studentsCounted: number;
  /** Kitapçığının dağılımı girilmediği için toplanmayan kâğıt sayısı. */
  sheetsWithoutMap: number;
};

export function readExamTopicSummary(value: unknown): ExamTopicSummary {
  const row = (value ?? {}) as Record<string, unknown>;
  const topics = Array.isArray(row.topics) ? row.topics : [];
  return {
    topics: topics.map(item => {
      const t = (item ?? {}) as Record<string, unknown>;
      return {
        subject: String(t.subject ?? ""),
        topic: String(t.topic ?? ""),
        answers: Number(t.answers ?? 0),
        correct: Number(t.correct ?? 0),
        wrong: Number(t.wrong ?? 0),
        blank: Number(t.blank ?? 0),
        students: Number(t.students ?? 0),
      };
    }),
    studentsCounted: Number(row.students_counted ?? 0),
    sheetsWithoutMap: Number(row.sheets_without_map ?? 0),
  };
}

export async function loadExamTopicSummary(
  examId: string,
  studentIds: readonly string[] | null
): Promise<ExamTopicSummary> {
  const { data, error } = await supabase.rpc("exam_topic_success", {
    target_exam_id: examId,
    target_student_ids: studentIds ? [...studentIds] : null,
  });
  if (error) throw new Error(translateExamError(error), { cause: error });
  return readExamTopicSummary(data);
}
