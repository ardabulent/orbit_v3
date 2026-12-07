import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/useAuth";
import {
  communicationKeys,
  useUnreadNotifications,
  useUpdatesOnLogin,
} from "@/communication/communicationQueries";
import {
  markNotificationsRead,
  type AppNotification,
} from "@/communication/notificationService";
import {
  groupUpdates,
  markUpdatesShown,
  shouldOpenUpdates,
  wasUpdatesShown,
} from "@/communication/updates";
// Çıkışta "gösterildi" işaretini silen dinleyici (2026-12-07).
import "@/communication/updatesSession";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Section } from "./types";
import { isQrCheckInBusy, subscribeQrCheckIn } from "@/education/qrCheckIn";
import { mascotTabForNotification, openMascot } from "./mascot/mascotEvents";
import { useGuardianChild } from "./guardianChild/guardianChildState";
import {
  notificationSection,
  paymentNotificationChildId,
} from "./notificationSections";

const tabStorage = () =>
  typeof window !== "undefined" ? window.sessionStorage : undefined;

/**
 * "Gelişmeler" (ana plan 4.11, karar 2026-11-30): girişte, okunmamış
 * bildirim varsa bu sekmenin oturumunda bir kez açılır; çıkıp yeniden
 * girince yine açılır (2026-12-07). Bütün roller.
 * Kullanıcı Ayarlar → Bildirimler'den kapatabilir (4.16); kapalıyken
 * bildirimler zilde kırmızı sayıyla bekler.
 * "Gördüm" gösterilenleri okundu sayar; pencereyi başka yoldan kapatmak
 * hiçbir şeyi okundu saymaz (çanda okunmamış kalır). Bir kayda tıklamak
 * onu okundu sayar ve sekmesini açar.
 */
export function UpdatesDialog({
  onNavigate,
}: {
  onNavigate: (section: Section) => void;
}) {
  const queryClient = useQueryClient();
  const { identity } = useAuth();
  const userId = identity?.userId ?? "";
  const notifications = useUnreadNotifications();
  // Ayarlar → Bildirimler'deki tek anahtar (4.16). Okunamazsa açık sayılır:
  // pencereyi bir kez fazladan açmak, hiç göstermemekten yeğdir.
  const preference = useUpdatesOnLogin();
  const preferenceSettled = preference.isSuccess || preference.isError;
  const windowEnabled = preference.data ?? true;
  const [decided, setDecided] = useState(false);
  // QR yoklama sonucu ekrandayken bekle (U8): iki pencere üst üste binmesin.
  const qrBusy = useSyncExternalStore(subscribeQrCheckIn, isQrCheckInBusy);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const guardianChild = useGuardianChild();

  // İlk veri geldiğinde bir kez karar verilir (render sırasında eşitleme;
  // effect içinde durum yazmak zincirleme render demek).
  if (
    !decided &&
    !qrBusy &&
    userId &&
    notifications.data &&
    preferenceSettled
  ) {
    setDecided(true);
    if (
      shouldOpenUpdates({
        unreadCount: notifications.data.unreadCount,
        windowEnabled,
        alreadyShown: wasUpdatesShown(tabStorage(), userId),
      })
    ) {
      setOpen(true);
    }
  }

  useEffect(() => {
    if (open && userId) markUpdatesShown(tabStorage(), userId);
  }, [open, userId]);

  if (!open || !notifications.data) return null;
  const view = groupUpdates(
    notifications.data.rows,
    notifications.data.unreadCount
  );

  const markRead = async (ids: string[]) => {
    await markNotificationsRead(ids);
    await queryClient.invalidateQueries({ queryKey: communicationKeys.all });
  };

  const acknowledge = async () => {
    setSaving(true);
    try {
      if (view.shownIds.length > 0) await markRead(view.shownIds);
      setOpen(false);
    } catch (err: unknown) {
      toast.error("Bildirimler güncellenemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const openItem = (item: AppNotification) => {
    setOpen(false);
    markRead([item.id]).catch((err: unknown) => {
      toast.error("Bildirim güncellenemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    });
    // Soru ve cevap bir sekmeye değil maskota götürür (U6).
    const mascotTab = mascotTabForNotification(item.kind);
    if (mascotTab) {
      openMascot(mascotTab);
      return;
    }
    const childId = paymentNotificationChildId(
      item.kind,
      item.body,
      guardianChild.children
    );
    if (childId) guardianChild.select(childId);
    const section = notificationSection(item.section);
    if (section) onNavigate(section);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Gelişmeler</DialogTitle>
          <DialogDescription>
            Son girişinizden bu yana sizi ilgilendiren yenilikler.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-4 overflow-y-auto">
          {view.groups.map(group => (
            <section key={group.kind}>
              <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                {group.label}
                <span className="ml-1.5 font-semibold text-slate-400">
                  {group.items.length}
                </span>
              </h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {group.items.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      className="block w-full px-3 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      <span className="block text-[12px] font-bold text-slate-800">
                        {item.title}
                      </span>
                      {item.body ? (
                        <span className="mt-0.5 line-clamp-2 block text-[11px] text-slate-500">
                          {item.body}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {view.hiddenCount > 0 ? (
            <p className="text-[11px] text-slate-500">
              {view.hiddenCount} bildirim daha var; sağ üstteki zilde.
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <button
            type="button"
            onClick={() => void acknowledge()}
            disabled={saving}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-[12px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : "Gördüm"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
