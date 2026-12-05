import { useQuery } from "@tanstack/react-query";
import { isDemoMode } from "@/auth/runtime";
import { educationKeys } from "@/education/queries/educationKeys";
import { loadOnlineJoinsForSession } from "@/education/onlineLessonService";

/**
 * Yoklama ekranındaki ipucu (U1): bu derse "Derse katıl" ile giren
 * öğrenciler. Bugünün dersinde yarım dakikada bir tazelenir; öğretmen
 * işaretini yine kendisi koyar. Alınamazsa ipucu çizilmez — yoklama
 * bundan bağımsız çalışır.
 */
export function useOnlineJoins(sessionId: string | null, live: boolean) {
  return useQuery({
    queryKey: educationKeys.onlineJoins(sessionId ?? ""),
    queryFn: () => loadOnlineJoinsForSession(sessionId ?? ""),
    enabled: !isDemoMode && Boolean(sessionId),
    refetchInterval: live ? 30_000 : false,
  });
}

/** "19:02" — Türkiye saati. */
export function formatJoinTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}
