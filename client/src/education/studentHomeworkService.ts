import { supabase } from "@/lib/supabaseClient";
import { translateHomeworkError } from "./homeworkService";
import {
  loadStudentClassScope,
  type StudentClassScope,
} from "./studentClassScope";

/**
 * Öğrenci ve velinin ödev görünümü için öğrenciye özgü bağlam
 * (karar 2026-09-29): öğrencinin sınıfları ve öğretmenin teslim aldığı
 * ödevleri. Kapsam RLS'te: öğrenci kendi, veli çocuğunun satırını görür
 * (`homework_submissions_select`, göç 20261027000000).
 *
 * Ödev listesinin kendisi sayfaya zaten geliyor (`loadHomework`); bu modül
 * yalnız "bu öğrenci için" süzmeye ve durum yazmaya yetecek kadarını okur.
 */
export type StudentHomeworkContext = {
  classIds: Set<string>;
  deliveredIds: Set<string>;
};

export async function loadStudentHomeworkContext(
  organizationId: string,
  studentId: string,
  /** Kanca sınav görünümüyle paylaşılan okumayı verir; yoksa burada okunur. */
  scope?: StudentClassScope
): Promise<StudentHomeworkContext> {
  if (!organizationId || !studentId) {
    return { classIds: new Set(), deliveredIds: new Set() };
  }

  const [classScope, submissions] = await Promise.all([
    scope ??
      loadStudentClassScope(organizationId, studentId).catch(
        (error: unknown) => {
          throw new Error(translateHomeworkError(error), { cause: error });
        }
      ),
    supabase
      .from("homework_submissions")
      .select("homework_id")
      .eq("organization_id", organizationId)
      .eq("student_id", studentId)
      .is("archived_at", null),
  ]);
  if (submissions.error)
    throw new Error(translateHomeworkError(submissions.error));

  return {
    classIds: new Set(classScope.classIds),
    deliveredIds: new Set(
      ((submissions.data ?? []) as { homework_id: string }[]).map(
        r => r.homework_id
      )
    ),
  };
}
