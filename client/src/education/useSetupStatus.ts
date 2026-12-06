import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { loadSetupStatus } from "./setupWizard";

/** Sihirbaz ve Genel Bakış kartı aynı sorguyu paylaşır. */
export function useSetupStatus(enabled = true) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? null;
  return useQuery({
    queryKey: ["setup-status", organizationId],
    queryFn: () => loadSetupStatus(organizationId as string),
    enabled: enabled && Boolean(organizationId),
    // Kullanıcı başka sayfada bir şey ekleyip dönünce güncel olsun.
    refetchOnMount: "always",
  });
}
