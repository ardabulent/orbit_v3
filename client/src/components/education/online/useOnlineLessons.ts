import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import { educationKeys } from "@/education/queries/educationKeys";
import { loadOnlineLessons } from "@/education/onlineLessonService";

/**
 * Ekrandaki program satırlarının çevrim içi bilgisi (U1). Tek istek; satır
 * kimlikleri sıralanıp anahtar yapılır, aynı liste yeniden sorulmaz.
 * Demo modunda veritabanı yok, hiç sorulmaz.
 */
export function useOnlineLessons(
  entryIds: readonly (string | null | undefined)[]
) {
  const key = Array.from(
    new Set(entryIds.filter((id): id is string => Boolean(id)))
  )
    .sort()
    .join(",");
  const ids = useMemo(() => (key ? key.split(",") : []), [key]);

  return useQuery({
    queryKey: educationKeys.onlineLessons(ids),
    queryFn: () => loadOnlineLessons(ids),
    enabled: !isDemoMode && ids.length > 0,
    staleTime: 60_000,
  });
}
