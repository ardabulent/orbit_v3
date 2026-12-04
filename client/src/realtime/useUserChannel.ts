import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { supabase } from "@/lib/supabaseClient";
import { realtime } from "@/lib/realtimeClient";
import { reportError } from "@/errorReporting/installErrorReporting";
import { reconnectStaggerMs } from "@/lib/jitter";
import { communicationKeys } from "@/communication/communicationQueries";

/**
 * Kişiye özel `user:<kullanıcı>` kanalı (2026-10-12, göç 20261031000000).
 *
 * Bildirim ve mesaj kişiye özeldir; kurum kanalından yayınlansaydı her mesaj
 * bütün kurumun ekranını tazelerdi. Veritabanı bildirim yazınca bu kanala
 * veri taşımayan bir dürtme gönderir; burada yalnız mesaj ve bildirim
 * sorguları tazelenir (kurum kanalındaki kalıp: yükten önbelleğe yazılmaz).
 * Kanalı yalnız sahibi dinleyebilir (realtime.messages kuralı).
 */
export function useUserChannel(options?: { enabled?: boolean }): void {
  const queryClient = useQueryClient();
  const { identity } = useAuth();
  // `enabled: false` (R1): gizli sekmede hat bırakılır, `useLiveChannels`.
  const userId =
    (options?.enabled ?? true) && !isDemoMode && identity?.membership
      ? identity.userId
      : null;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let hadDisconnected = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const refresh = () =>
      queryClient.invalidateQueries({ queryKey: communicationKeys.all });

    // Kanal jeton verildikten SONRA açılır: `setAuth` asenkron ve özel kanal
    // jetonsuz katılırsa yetki kuralı onu reddeder (2026-10-12'de ölçüldü:
    // beklemeden abone olan istemciye dürtme hiç gelmedi).
    let channel: ReturnType<typeof realtime.channel> | null = null;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (data?.session?.access_token) {
          await realtime.setAuth(data.session.access_token);
        }
      } catch (err: unknown) {
        // Jeton verilemezse kanal açılmaz (fail-closed); sessiz kalmaz.
        reportError(
          "error",
          err instanceof Error ? err : new Error("Oturum okunamadı")
        );
        return;
      }
      if (!active) return;
      channel = realtime.channel(`user:${userId}`, {
        config: { private: true },
      });
      channel.on("broadcast", { event: "notify" }, () => {
        if (active) void refresh();
      });
      channel.subscribe(status => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          // Kopukken gelen dürtmeler kaçmış olabilir. Tazeleme 0–10 sn
          // yayılır (R1): kesinti dönüşünde herkes aynı anda bağlanır.
          if (hadDisconnected) {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              if (active) void refresh();
            }, reconnectStaggerMs());
          }
          hadDisconnected = false;
        } else if (
          status === "TIMED_OUT" ||
          status === "CLOSED" ||
          status === "CHANNEL_ERROR"
        ) {
          hadDisconnected = true;
        }
      });
    })();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (channel) void realtime.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
