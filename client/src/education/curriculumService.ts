import { supabase } from "@/lib/supabaseClient";

/**
 * Müfredat ve kapsam (2026-12-24, kurum sahibi onayı).
 *
 * Ulusal konu listesi (YKS: TYT + AYT, LGS; alt konu) veritabanında bir kez
 * kayıtlıdır; yapay zekâ buraya bakar, internette aramaz. Yönetici listeyi
 * kurumuna uyarlar: kapsam dışı, dönem, kuruma özel konu. Yetki sunucuda
 * (`save_curriculum_settings` vb. yalnız yönetici); buradaki gizleme deneyimdir.
 */

export const CURRICULUM_EXAMS = [
  ["TYT", "TYT"],
  ["AYT", "AYT"],
  ["LGS", "LGS"],
  ["DIGER", "Diğer"],
] as const;
export type CurriculumExam = (typeof CURRICULUM_EXAMS)[number][0];
export type CurriculumTerm = 1 | 2 | null;

export type CurriculumTopic = {
  /** Ulusal konuda kod (TYT.MAT.08.02), kurum konusunda "K:<id>". */
  key: string;
  exam: CurriculumExam;
  subject: string;
  unit: string;
  topic: string;
  sort: number;
  inScope: boolean;
  term: CurriculumTerm;
  isCustom: boolean;
  retiredYear: number | null;
};

type Raw = {
  key: string;
  exam: CurriculumExam;
  subject: string;
  unit: string;
  topic: string;
  sort: number;
  in_scope: boolean;
  term: number | null;
  is_custom: boolean;
  retired_year: number | null;
};

export const curriculumKey = (organizationId: string) =>
  ["education", "curriculum", { organizationId }] as const;

export function mapCurriculum(rows: Raw[] | null): CurriculumTopic[] {
  return (rows ?? []).map(row => ({
    key: row.key,
    exam: row.exam,
    subject: row.subject,
    unit: row.unit,
    topic: row.topic,
    sort: row.sort,
    inScope: row.in_scope,
    term: row.term === 1 || row.term === 2 ? row.term : null,
    isCustom: row.is_custom,
    retiredYear: row.retired_year,
  }));
}

export async function loadCurriculum(
  organizationId: string
): Promise<CurriculumTopic[]> {
  const { data, error } = await supabase.rpc("organization_curriculum", {
    target_organization_id: organizationId,
  });
  if (error) throw new Error("Müfredat okunamadı.", { cause: error });
  return mapCurriculum(data as Raw[] | null);
}

export type CurriculumChange = {
  code: string;
  inScope: boolean;
  term: CurriculumTerm;
};

/** Değişmiş ulusal konular; kurum konuları ayrı kaydedilir. */
export function curriculumChanges(
  original: CurriculumTopic[],
  edited: Map<string, { inScope: boolean; term: CurriculumTerm }>
): CurriculumChange[] {
  const changes: CurriculumChange[] = [];
  for (const topic of original) {
    if (topic.isCustom) continue;
    const next = edited.get(topic.key);
    if (!next) continue;
    if (next.inScope !== topic.inScope || next.term !== topic.term) {
      changes.push({ code: topic.key, inScope: next.inScope, term: next.term });
    }
  }
  return changes;
}

function failure(error: { code?: string; message?: string }, fallback: string) {
  // 42501/22023/23505 sunucunun Türkçe iletisini taşır.
  return ["42501", "22023", "23505", "23503"].includes(error.code ?? "")
    ? (error.message ?? fallback)
    : fallback;
}

export async function saveCurriculumSettings(
  organizationId: string,
  changes: CurriculumChange[]
): Promise<number> {
  const { data, error } = await supabase.rpc("save_curriculum_settings", {
    target_organization_id: organizationId,
    changes: changes.map(change => ({
      code: change.code,
      in_scope: change.inScope,
      term: change.term,
    })),
  });
  if (error) {
    throw new Error(failure(error, "Müfredat kaydedilemedi."), {
      cause: error,
    });
  }
  return Number(data ?? 0);
}

export async function saveCustomTopic(
  organizationId: string,
  input: {
    id: string | null;
    exam: CurriculumExam;
    subject: string;
    unit: string;
    topic: string;
    term: CurriculumTerm;
  }
): Promise<string> {
  const { data, error } = await supabase.rpc("save_custom_curriculum_topic", {
    target_organization_id: organizationId,
    target_id: input.id,
    new_exam: input.exam,
    new_subject: input.subject,
    new_unit: input.unit,
    new_topic: input.topic,
    new_term: input.term,
  });
  if (error) {
    throw new Error(failure(error, "Konu kaydedilemedi."), { cause: error });
  }
  return String(data);
}

export async function archiveCustomTopic(key: string): Promise<void> {
  const id = key.startsWith("K:") ? key.slice(2) : key;
  const { error } = await supabase.rpc("archive_custom_curriculum_topic", {
    target_id: id,
  });
  if (error) {
    throw new Error(failure(error, "Konu arşivlenemedi."), { cause: error });
  }
}
