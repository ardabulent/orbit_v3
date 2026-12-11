import { supabase } from "@/lib/supabaseClient";

/**
 * Y2 (2026-12-11): öğretmenin YAZABİLDİĞİ kapsam — okuttuğu sınıflar ve
 * öğrenciler (vekillik dahil). "Tüm sınıflar" görevli öğretmen daha fazlasını
 * görür; ekran yoklama, ödev, sınav sonucu ve takip notu düğmelerini yalnız
 * bu kapsamda gösterir. Yalnız deneyim — yazma kararı veritabanı kurallarında.
 *
 * `null` = sınır yok: yönetici ya da görevsiz öğretmen (gördüğü her sınıf zaten
 * kendi sınıfı). Kapsam okunurken ya da okunamadığında boş küme verilir —
 * düğmeler kapalı kalır (kilitli taraf).
 */
export type TeachingScope = {
  classIds: ReadonlySet<string>;
  studentIds: ReadonlySet<string>;
} | null;

export const EMPTY_TEACHING_SCOPE: NonNullable<TeachingScope> = {
  classIds: new Set(),
  studentIds: new Set(),
};

/** Sınıfa yazabilir mi. Sınıfsız kayıt (kurum geneli sınav) kapsamla sınırlanmaz. */
export function canWriteClass(
  scope: TeachingScope,
  classId: string | null | undefined
): boolean {
  if (!scope || !classId) return true;
  return scope.classIds.has(classId);
}

export function canWriteStudent(
  scope: TeachingScope,
  studentId: string | null | undefined
): boolean {
  if (!scope || !studentId) return true;
  return scope.studentIds.has(studentId);
}

export const myTeachingScopeKey = (organizationId: string) =>
  ["organization", "myTeachingScope", { organizationId }] as const;

export async function loadMyTeachingScope(
  organizationId: string
): Promise<NonNullable<TeachingScope>> {
  const { data, error } = await supabase.rpc("my_teaching_scope", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Sınıflarınız okunamadı.", { cause: error });
  }
  const row = (
    (data ?? []) as {
      class_ids: string[] | null;
      student_ids: string[] | null;
    }[]
  )[0];
  return {
    classIds: new Set(row?.class_ids ?? []),
    studentIds: new Set(row?.student_ids ?? []),
  };
}

/**
 * Y3b (2026-12-11): ders programı görevlisinin programını yazabildiği sınıflar
 * (bütün kurum ya da şube + şubesiz sınıflar). Yalnız deneyim; karar
 * kurallarda. Görevsiz öğretmende okunmaz.
 */
export const myScheduleScopeKey = (organizationId: string) =>
  ["organization", "myScheduleScope", { organizationId }] as const;

export async function loadMyScheduleScope(
  organizationId: string
): Promise<ReadonlySet<string>> {
  const { data, error } = await supabase.rpc("my_schedule_scope", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Programını düzenleyebildiğiniz sınıflar okunamadı.", {
      cause: error,
    });
  }
  return new Set((data ?? []) as string[]);
}

/** Program formunun öğretmen listesi (görevli öğretmen başka üyelikleri okuyamaz). */
export type ScheduleTeacherOption = {
  membershipId: string;
  displayName: string | null;
  role: "admin" | "teacher";
};

export const scheduleTeacherOptionsKey = (organizationId: string) =>
  ["organization", "scheduleTeacherOptions", { organizationId }] as const;

export async function loadScheduleTeacherOptions(
  organizationId: string
): Promise<ScheduleTeacherOption[]> {
  const { data, error } = await supabase.rpc("schedule_teacher_options", {
    target_organization_id: organizationId,
  });
  if (error) {
    throw new Error("Öğretmen listesi okunamadı.", { cause: error });
  }
  return (
    (data ?? []) as {
      membership_id: string;
      display_name: string | null;
      role: "admin" | "teacher";
    }[]
  ).map(row => ({
    membershipId: row.membership_id,
    displayName: row.display_name,
    role: row.role,
  }));
}
