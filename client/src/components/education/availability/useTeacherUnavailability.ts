import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import { loadTeacherUnavailability } from "@/education/availabilityService";
import { educationKeys } from "@/education/queries/educationKeys";

/** Bir öğretmenin "uygun değilim" aralıkları (U2); kimlik yoksa sorulmaz. */
export function useTeacherUnavailability(membershipId: string | null) {
  return useQuery({
    queryKey: educationKeys.teacherUnavailability(membershipId ?? ""),
    queryFn: () => loadTeacherUnavailability(membershipId as string),
    enabled: !isDemoMode && Boolean(membershipId),
    staleTime: 60_000,
  });
}
