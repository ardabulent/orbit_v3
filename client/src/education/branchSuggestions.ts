import type { TeacherSubjectMap } from "./teacherSubjectService";

/**
 * Ders atamada branş önerisi (K1c, 2026-12-07; DECISION_LOG "K1a öğretmenin
 * branşı"). Branş ÖNERİDİR, kural değil: hiçbir seçenek kaldırılmaz, yalnız
 * sıralanır ve tek aday önceden seçilir. Atama kuralı sunucuda
 * (`enforce_class_teacher_is_eligible`).
 */

type Member = {
  membershipId: string;
  role: string;
  displayName?: string | null;
};

/** Bu dersin branşındaki öğretmenlerin üyelik kimlikleri (yalnız öğretmen). */
export function branchTeacherIds(
  members: readonly Member[],
  subjects: TeacherSubjectMap,
  subjectId: string
): string[] {
  if (!subjectId) return [];
  return members
    .filter(
      member =>
        member.role === "teacher" &&
        (subjects.get(member.membershipId) ?? []).some(
          subject => subject.subjectId === subjectId
        )
    )
    .map(member => member.membershipId);
}

/** Ders seçilince önceden seçilecek öğretmen: branşta tek kişi varsa o. */
export function preselectedTeacher(
  members: readonly Member[],
  subjects: TeacherSubjectMap,
  subjectId: string
): string {
  const ids = branchTeacherIds(members, subjects, subjectId);
  return ids.length === 1 ? ids[0] : "";
}

export type BranchPlanItem =
  | { subjectId: string; kind: "single"; membershipId: string }
  | { subjectId: string; kind: "many"; count: number }
  | { subjectId: string; kind: "none" };

/**
 * "Branştan ata": sınıfın ders programında olup henüz öğretmeni atanmamış
 * her ders için öneri. Tek branş öğretmeni varsa önerilir; birden çoksa ya
 * da hiç yoksa sebebiyle listelenir (elle atanır).
 */
export function branchAssignmentPlan(input: {
  scheduleSubjectIds: readonly (string | null)[];
  assignedSubjectIds: readonly string[];
  members: readonly Member[];
  subjects: TeacherSubjectMap;
}): BranchPlanItem[] {
  const assigned = new Set(input.assignedSubjectIds);
  const seen = new Set<string>();
  const plan: BranchPlanItem[] = [];
  for (const subjectId of input.scheduleSubjectIds) {
    if (!subjectId || assigned.has(subjectId) || seen.has(subjectId)) continue;
    seen.add(subjectId);
    const ids = branchTeacherIds(input.members, input.subjects, subjectId);
    plan.push(
      ids.length === 1
        ? { subjectId, kind: "single", membershipId: ids[0] }
        : ids.length > 1
          ? { subjectId, kind: "many", count: ids.length }
          : { subjectId, kind: "none" }
    );
  }
  return plan;
}
