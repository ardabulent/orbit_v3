import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Öğretmenin branşı (karar 2026-12-06).
 *
 * Branş, kurumun ders kataloğundan seçilir; bir öğretmenin birden çok branşı
 * olabilir. Branş bir öneridir: öğretmen branşı dışındaki bir derse de
 * atanabilir. Kim okur ve kim değiştirir sunucu karar verir
 * (`20261228000000`): yönetici herkesinkini okur ve değiştirir, öğretmen
 * yalnız kendisininkini okur. Buradaki rol ayrımları yalnız kullanıcı
 * deneyimidir.
 */

export type TeacherSubject = { subjectId: string; subjectName: string };

/** Üyelik kimliği → branşları (ada göre sıralı). Branşı olmayan anahtar yok. */
export type TeacherSubjectMap = ReadonlyMap<string, readonly TeacherSubject[]>;

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

type Row = { membership_id: string; subject_id: string; subject_name: string };

export function toTeacherSubjectMap(rows: readonly Row[]): TeacherSubjectMap {
  const map = new Map<string, TeacherSubject[]>();
  for (const row of rows) {
    const list = map.get(row.membership_id) ?? [];
    list.push({ subjectId: row.subject_id, subjectName: row.subject_name });
    map.set(row.membership_id, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.subjectName.localeCompare(b.subjectName, "tr"));
  }
  return map;
}

export async function loadTeacherSubjects(
  organizationId: string
): Promise<TeacherSubjectMap> {
  const { data, error } = await supabase.rpc(
    "teacher_subjects_of_organization",
    { target_organization_id: organizationId }
  );
  if (error) fail(error, "Branşlar alınamadı.");
  return toTeacherSubjectMap((data ?? []) as Row[]);
}

/** Öğretmenin branşlarını verilen listeyle değiştirir; boş liste hepsini kaldırır. */
export async function setTeacherSubjects(
  membershipId: string,
  subjectIds: readonly string[]
): Promise<{ added: number; removed: number }> {
  const { data, error } = await supabase.rpc("set_teacher_subjects", {
    target_membership_id: membershipId,
    target_subject_ids: [...new Set(subjectIds)],
  });
  if (error) fail(error, "Branşlar kaydedilemedi.");
  const row = ((data ?? []) as { added: number; removed: number }[])[0];
  return { added: row?.added ?? 0, removed: row?.removed ?? 0 };
}
