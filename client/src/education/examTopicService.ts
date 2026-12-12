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
