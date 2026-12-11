import { useQuery } from "@tanstack/react-query";
import {
  EMPTY_TEACHING_SCOPE,
  loadMyScheduleScope,
  loadMyTeachingScope,
  myScheduleScopeKey,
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

/**
 * Y3b: ders programı görevli öğretmende programını yazabildiği sınıflar;
 * görevsiz herkeste boş küme. Okunurken ya da okunamazsa boş — düğmeler kapalı.
 */
export function useMyScheduleScope(options: {
  organizationId: string;
  enabled: boolean;
}): ReadonlySet<string> {
  const enabled = options.enabled && Boolean(options.organizationId);
  const query = useQuery({
    queryKey: myScheduleScopeKey(options.organizationId),
    queryFn: () => loadMyScheduleScope(options.organizationId),
    enabled,
    staleTime: 60_000,
  });
  return (enabled && query.data) || EMPTY_SET;
}

const EMPTY_SET: ReadonlySet<string> = new Set();
