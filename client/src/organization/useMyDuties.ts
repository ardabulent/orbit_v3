import { useQuery } from "@tanstack/react-query";
import { loadMyDuties, myDutiesKey, type MyDuty } from "./staffDutyService";

const NO_DUTIES: MyDuty[] = [];

/**
 * Y1 (2026-12-11): öğretmenin kendi geçerli görevleri. Okunamazsa boş liste —
 * görev menüsü açılmaz (kilitli tarafta kalınır). Yalnız deneyim; yetki SQL'de.
 */
export function useMyDuties(options: {
  organizationId: string;
  enabled: boolean;
}): MyDuty[] {
  const query = useQuery({
    queryKey: myDutiesKey(options.organizationId),
    queryFn: () => loadMyDuties(options.organizationId),
    enabled: options.enabled && Boolean(options.organizationId),
    staleTime: 60_000,
  });
  return query.data ?? NO_DUTIES;
}
