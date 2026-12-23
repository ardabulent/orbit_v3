import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import { loadAiInsightsEnabled } from "@/education/aiInsightService";
import { educationKeys } from "@/education/queries/educationKeys";
import { aiPreviewVisible } from "./aiUnavailable";

/**
 * Yapay Zekâ sekmesi (2026-12-23, kurum sahibi: "sol tarafta Yapay Zeka
 * diye bir sekme"). Analizler eskiden dört ayrı yerdeydi; artık bu sekmede
 * toplanır, eski yerlerde sekmeye götüren bağlantı kalır.
 *
 * Sekme yalnız kurumda yapay zekâ açıkken (özellik anahtarı `ai_insights`)
 * ya da demo tanıtımında görünür: gerçek kurumda "varmış gibi" görünmesin
 * (2026-12-11 envanteri). Bu yalnız deneyimdir; kim neyi görür, sunucuda.
 */
export function useAiInsightsEnabled(organizationId: string): boolean {
  const enabled = useQuery({
    queryKey: educationKeys.aiInsightsEnabled(organizationId),
    queryFn: () => loadAiInsightsEnabled(organizationId),
    enabled: !isDemoMode && organizationId !== "",
    staleTime: 5 * 60 * 1000,
  });
  return aiPreviewVisible() || enabled.data === true;
}

export type AiTab = {
  /** Menüde Yapay Zekâ sekmesi var mı. */
  visible: boolean;
  /** Sekmeyi açar; öğrenci verilirse o öğrenci seçili gelir. */
  open: (studentId?: string) => void;
};

export const AiTabContext = createContext<AiTab>({
  visible: false,
  open: () => undefined,
});

export function useAiTab(): AiTab {
  return useContext(AiTabContext);
}
