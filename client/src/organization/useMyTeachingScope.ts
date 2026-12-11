import { useQuery } from "@tanstack/react-query";
import {
  EMPTY_TEACHING_SCOPE,
  loadMyTeachingScope,
  myTeachingScopeKey,
  type TeachingScope,
} from "./teachingScope";

/**
 * Y2: yalnız "tüm sınıflar" görevli öğretmende okunur; diğer herkeste `null`
 * (sınır yok). Okunurken ya da okunamazsa boş kapsam — yazma düğmeleri kapalı.
 */
export function useMyTeachingScope(options: {
  organizationId: string;
  enabled: boolean;
}): TeachingScope {
  const enabled = options.enabled && Boolean(options.organizationId);
  const query = useQuery({
    queryKey: myTeachingScopeKey(options.organizationId),
    queryFn: () => loadMyTeachingScope(options.organizationId),
    enabled,
    staleTime: 60_000,
  });
  if (!enabled) return null;
  return query.data ?? EMPTY_TEACHING_SCOPE;
}
