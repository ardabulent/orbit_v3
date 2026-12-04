import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { educationKeys } from "@/education/educationQueries";
import { communicationKeys } from "@/communication/communicationQueries";
import {
  startFallbackPolling,
  watchHiddenRelease,
} from "./liveConnectionPolicy";
import {
  useOrganizationChannel,
  type OrganizationChannelState,
} from "./useOrganizationChannel";
import { useUserChannel } from "./useUserChannel";

/**
 * Panelin iki canlı kanalı ve hat tutumu tek yerde (R1, 2026-12-04).
 * Kurallar ve gerekçe: `liveConnectionPolicy.ts`.
 *
 * - 5 dk gizli kalan sekmede iki kanal da kapanır (kanal kalmayınca
 *   `realtime-js` soketi de kapatır, bağlantı sınırından düşülür). Soket
 *   kanal gittikten 50 sn sonra kapanıyor — realtime-js 2.119.2'nin boş
 *   kalınca bekleme süresi; tarayıcıda ölçüldü 2026-12-04: toplam ~5 dk 50 sn.
 *   Sekme dönünce kanallar açılır ve ekran bir kez tazelenir.
 * - Kurum kanalı 30 sn'den uzun koparsa yedek kontrol: sekme görünürken
 *   ekranda AÇIK olan sorgular (bildirim zili dahil) ~2 dk'da bir yeniden
 *   çekilir. Kapalı ekranların sorguları çekilmez.
 */
export function useLiveChannels(): OrganizationChannelState {
  const queryClient = useQueryClient();
  const [released, setReleased] = useState(false);

  useEffect(
    () =>
      watchHiddenRelease({
        source: document,
        onRelease: () => setReleased(true),
        onResume: () => {
          setReleased(false);
          // Hat kapalıyken kaçan değişiklikler: kullanıcı ekrana döndü,
          // gecikmesiz tazelenir (tek kişi, toplu dönüş değil).
          void queryClient.invalidateQueries({ queryKey: educationKeys.all });
          void queryClient.invalidateQueries({
            queryKey: communicationKeys.all,
          });
        },
      }),
    [queryClient]
  );

  const organizationChannel = useOrganizationChannel({ enabled: !released });
  useUserChannel({ enabled: !released });

  const down =
    organizationChannel.status === "TIMED_OUT" ||
    organizationChannel.status === "CLOSED" ||
    organizationChannel.status === "CHANNEL_ERROR";

  useEffect(() => {
    if (!down) return;
    return startFallbackPolling({
      isVisible: () => document.visibilityState === "visible",
      poll: () => {
        void queryClient.refetchQueries({
          queryKey: educationKeys.all,
          type: "active",
        });
        void queryClient.refetchQueries({
          queryKey: communicationKeys.all,
          type: "active",
        });
      },
    });
  }, [down, queryClient]);

  return organizationChannel;
}
