// Ödevler ve öğrencinin ödev bağlamı.
// `educationQueries.ts`ten bölündü (2026-10-25, ana plan 5.3).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import {
  HOMEWORK_TOTAL_CAP,
  loadHomework,
  type HomeworkListResult,
} from "../homeworkService";
import {
  loadStudentHomeworkContext,
  type StudentHomeworkContext,
} from "../studentHomeworkService";
import { educationKeys } from "./educationKeys";
import { fetchStudentClassScope } from "./studentClassScopeQuery";
import {
  loadHomeworkAttachments,
  type HomeworkAttachment,
} from "../homeworkAttachmentService";
import { isDemoMode } from "@/auth/runtime";

export type UseHomeworkOptions = {
  organizationId?: string;
  limit?: number;
  enabled?: boolean;
};

/**
 * Aktif kurumun ödevlerini getiren React Query hook'u (v1.4-05 · #273).
 */
export function useHomework(options?: UseHomeworkOptions) {
  const { identity } = useAuth();
  const organizationId =
    options?.organizationId ?? identity?.membership?.organizationId;
  const limit = options?.limit ?? HOMEWORK_TOTAL_CAP;
  const isEnabled = (options?.enabled ?? true) && Boolean(organizationId);

  return useQuery<HomeworkListResult, Error>({
    queryKey: organizationId
      ? educationKeys.homework(organizationId)
      : (["education", "homework", { organizationId: "" }] as const),
    queryFn: () => loadHomework(organizationId!, { limit }),
    enabled: isEnabled,
  });
}

/** Öğrencinin sınıfları ve teslim aldığı ödevler (öğrenci/veli görünümü). */
export function useStudentHomeworkContext(options: {
  studentId: string | null;
  organizationId?: string;
  enabled?: boolean;
}) {
  const { identity } = useAuth();
  const organizationId =
    options.organizationId ?? identity?.membership?.organizationId;
  const isEnabled =
    (options.enabled ?? true) &&
    Boolean(organizationId) &&
    Boolean(options.studentId);
  const queryClient = useQueryClient();

  return useQuery<StudentHomeworkContext, Error>({
    queryKey: educationKeys.studentHomework(
      organizationId ?? "",
      options.studentId ?? ""
    ),
    queryFn: async () =>
      loadStudentHomeworkContext(
        organizationId as string,
        options.studentId as string,
        await fetchStudentClassScope(
          queryClient,
          organizationId as string,
          options.studentId as string
        )
      ),
    enabled: isEnabled,
  });
}

/** Kurumun görünür ödev ekleri (4.19); ödev satırları kendi eklerini süzer. */
export function useHomeworkAttachments(options?: { enabled?: boolean }) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId;
  return useQuery<HomeworkAttachment[], Error>({
    queryKey: educationKeys.homeworkAttachments(organizationId ?? ""),
    queryFn: () => loadHomeworkAttachments(organizationId as string),
    enabled:
      (options?.enabled ?? true) && !isDemoMode && Boolean(organizationId),
  });
}
