import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { loadLessonTimetable } from "@/education/generatorSetupService";
import { educationKeys } from "@/education/queries/educationKeys";

/** Kurumun ders saatleri çizelgesi (U3a); yalnız yönetici için sorulur. */
export function useLessonTimetable(enabled = true) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  return useQuery({
    queryKey: educationKeys.lessonTimetable(organizationId),
    queryFn: () => loadLessonTimetable(organizationId),
    enabled: enabled && !isDemoMode && Boolean(organizationId),
    staleTime: 60_000,
  });
}
