import { supabase } from "@/lib/supabaseClient";

/**
 * Öğrencinin aktif sınıfları ve şubesi, tek istekte (T3 son test, 2026-12-19).
 * Öğrenci/veli girişinde sınav ve ödev görünümleri bunu ayrı ayrı ve sırayla
 * okuyordu (sınıf kaydı ×2 + şube ayrıca); şimdi ikisi aynı sonucu paylaşır
 * (`queries/studentClassScopeQuery.ts`).
 *
 * Kapsam RLS'tedir: gömülü `class_enrollments` doğrudan okumayla aynı kurala
 * tabidir. Öğrenci satırı görünmezse (çağıran öğrenciyi göremiyor) sınıflar
 * eski yoldan, kayıt tablosundan okunur; şube o zaman bilinmez.
 */
export type StudentClassScope = {
  classIds: string[];
  branchId: string | null;
};

type ScopeRow = {
  branch_id: string | null;
  class_enrollments: { class_id: string; archived_at: string | null }[] | null;
};

const unique = (ids: string[]) => [...new Set(ids)];

export async function loadStudentClassScope(
  organizationId: string,
  studentId: string
): Promise<StudentClassScope> {
  const { data, error } = await supabase
    .from("students")
    .select("branch_id, class_enrollments(class_id, archived_at)")
    .eq("organization_id", organizationId)
    .eq("id", studentId)
    .maybeSingle<ScopeRow>();
  if (error) throw error;
  if (data) {
    return {
      classIds: unique(
        (data.class_enrollments ?? [])
          .filter(e => e.archived_at === null)
          .map(e => e.class_id)
      ),
      branchId: data.branch_id ?? null,
    };
  }

  const enrollments = await supabase
    .from("class_enrollments")
    .select("class_id")
    .eq("organization_id", organizationId)
    .eq("student_id", studentId)
    .is("archived_at", null);
  if (enrollments.error) throw enrollments.error;
  return {
    classIds: unique(
      ((enrollments.data ?? []) as { class_id: string }[]).map(e => e.class_id)
    ),
    branchId: null,
  };
}
