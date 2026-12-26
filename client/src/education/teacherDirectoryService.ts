import { supabase } from "@/lib/supabaseClient";
import { formatLoginNumber } from "@/organization/memberService";

/**
 * Öğretmenler sekmesinin listesi (2026-12-26, kurum sahibi). Tek okuma:
 * `teacher_directory` her öğretmen için branş, sınıf, haftalık yük,
 * uygunluk, oda, görev ve bugünkü vekillik durumunu verir. Yalnız tam
 * yönetici okur (sunucu kuralı).
 */
export type TeacherDirectoryRow = {
  membershipId: string;
  displayName: string | null;
  loginNumber: string | null;
  phone: string | null;
  status: "active" | "invited";
  firstLoginPending: boolean;
  branchName: string | null;
  subjects: string[];
  classes: string[];
  weeklyLessons: number;
  weeklyMinutes: number;
  unavailableSlots: number;
  hasOnlineRoom: boolean;
  duties: string[];
  onLeaveToday: boolean;
  substitutingToday: boolean;
};

export const teacherDirectoryKey = (organizationId: string) =>
  ["education", "teacherDirectory", { organizationId }] as const;

export async function loadTeacherDirectory(
  organizationId: string,
  organizationCode: number | null
): Promise<TeacherDirectoryRow[]> {
  const { data, error } = await supabase.rpc("teacher_directory", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Öğretmen listesi okunamadı. Sayfayı yenileyin.", {
      cause: error,
    });
  }
  return (
    (data ?? []) as {
      membership_id: string;
      display_name: string | null;
      person_code: number | null;
      phone: string | null;
      status: string;
      first_login_pending: boolean;
      branch_name: string | null;
      subject_names: string[] | null;
      class_names: string[] | null;
      weekly_lessons: number;
      weekly_minutes: number;
      unavailable_slots: number;
      has_online_room: boolean;
      duties: string[] | null;
      on_leave_today: boolean;
      substituting_today: boolean;
    }[]
  ).map(row => ({
    membershipId: row.membership_id,
    displayName: row.display_name,
    loginNumber: formatLoginNumber(organizationCode, row.person_code),
    phone: row.phone,
    status: row.status === "invited" ? "invited" : "active",
    firstLoginPending: row.first_login_pending,
    branchName: row.branch_name,
    subjects: row.subject_names ?? [],
    classes: row.class_names ?? [],
    weeklyLessons: row.weekly_lessons,
    weeklyMinutes: row.weekly_minutes,
    unavailableSlots: row.unavailable_slots,
    hasOnlineRoom: row.has_online_room,
    duties: row.duties ?? [],
    onLeaveToday: row.on_leave_today,
    substitutingToday: row.substituting_today,
  }));
}
