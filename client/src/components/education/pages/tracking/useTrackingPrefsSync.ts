import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import { educationKeys } from "@/education/queries/educationKeys";
import { usePersonalTrackingPrefs } from "@/education/queries/trackingQueries";
import {
  parseTrackingPrefs,
  trackingPrefsKey,
  type TrackingPrefs,
} from "@/education/tracking/trackingPrefs";
import { savePersonalTrackingPrefs } from "@/education/trackingService";

/**
 * Takip seçimini hesapla eşitler (2026-12-23).
 *
 * 1. Açılışta hesaptaki seçim bir kez okunur ve `onLoaded` ile ekrana
 *    uygulanır. Hesapta satır yoksa ekran tarayıcıdaki seçimle kalır ve o
 *    seçim ilk yazıda hesaba taşınır.
 * 2. Okuma bitmeden hiçbir şey yazılmaz: yoksa tarayıcıdaki eski seçim
 *    hesaptaki yenisini ezerdi.
 * 3. Okuma başarısızsa hesaba hiç yazılmaz (aynı sebep); ekran tarayıcıdaki
 *    seçimle çalışır, uyarı konsola düşer.
 * 4. Değişiklik bir saniye durulunca yazılır; sınır kutusuna yazarken her
 *    tuş bir istek olmasın. Yazılamazsa kişiye bir kez söylenir.
 */
export function useTrackingPrefsSync({
  enabled,
  current,
  onLoaded,
}: {
  enabled: boolean;
  current: TrackingPrefs;
  onLoaded: (prefs: TrackingPrefs) => void;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const membershipId = identity?.membership?.membershipId ?? "";
  const queryClient = useQueryClient();
  const query = usePersonalTrackingPrefs({ enabled });
  // Okuma bir kez uygulanır; durum ref'te, çünkü değişimi yeni çizim
  // gerektirmez (uygulanan seçim zaten ekranın state'ini değiştirir).
  const applied = useRef(false);
  const lastSaved = useRef<string | null>(null);
  const warned = useRef(false);

  useEffect(() => {
    if (applied.current) return;
    if (query.isSuccess) {
      applied.current = true;
      if (query.data) {
        onLoaded(query.data);
        lastSaved.current = trackingPrefsKey(query.data);
      }
    } else if (query.isError) {
      applied.current = true;
      console.warn(
        "[takip] Hesaptaki seçim okunamadı; bu cihazdaki seçimle devam ediliyor.",
        query.error
      );
    }
  }, [query.isSuccess, query.isError, query.data, query.error, onLoaded]);

  const currentKey = trackingPrefsKey(current);
  useEffect(() => {
    // Okuma başarıyla bitmeden yazılmaz (bkz. 2 ve 3).
    if (!enabled || !query.isSuccess || !applied.current) return;
    if (currentKey === lastSaved.current) return;
    const timer = window.setTimeout(() => {
      const prefs = parseTrackingPrefs(JSON.parse(currentKey));
      if (!prefs) return;
      savePersonalTrackingPrefs(organizationId, membershipId, prefs).then(
        () => {
          lastSaved.current = currentKey;
          // Sekme yeniden açılınca en son yazılan seçim gelsin.
          queryClient.setQueryData(
            educationKeys.trackingPersonalPrefs(organizationId, membershipId),
            prefs
          );
        },
        (error: unknown) => {
          console.warn("[takip] Seçim hesaba kaydedilemedi.", error);
          if (!warned.current) {
            warned.current = true;
            toast.error(
              "Takip seçiminiz hesabınıza kaydedilemedi; şimdilik yalnız bu cihazda hatırlanacak."
            );
          }
        }
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    enabled,
    query.isSuccess,
    currentKey,
    organizationId,
    membershipId,
    queryClient,
  ]);
}
