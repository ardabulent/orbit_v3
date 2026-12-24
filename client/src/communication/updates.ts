import type { AppNotification, NotificationKind } from "./notificationService";

/**
 * Girişte açılan "Gelişmeler" penceresi (ana plan 4.11, karar 2026-11-30).
 *
 * Okunmamış bildirim varsa oturumda bir kez açılır; 10 kayıt seçilir ve
 * türüne göre gruplanır. Seçim önce türün önceliğine (yaklaşan sınav eski bir
 * ödevden önemlidir), sonra yeniliğe göredir. "Gördüm" gösterilenleri okundu sayar; geçmiş çanda kalır.
 * Bu modül saf: gruplama ve "bu oturumda gösterildi mi" bilgisi.
 */

export const UPDATES_LIMIT = 10;

/** Grupların sırası: önce yaklaşan şeyler, sonra olup bitenler. */
export const UPDATE_GROUPS: { kind: NotificationKind; label: string }[] = [
  // Pazartesi "Haftalık raporunuz hazır" (2026-12-02): haftanın açılışı, en üstte.
  { kind: "weekly_report", label: "Haftalık rapor" },
  { kind: "exam", label: "Yaklaşan sınavlar" },
  // U7: vadesi yaklaşan, bugün olan ya da geciken taksit.
  { kind: "payment", label: "Ödemeler" },
  { kind: "announcement", label: "Duyurular" },
  { kind: "homework", label: "Ödevler" },
  { kind: "exam_result", label: "Sınav sonuçları" },
  { kind: "attendance", label: "Devam" },
  { kind: "question", label: "Gelen sorular" },
  // U2: öğretmen uygunluğunu dersleriyle çakışacak biçimde değiştirdi.
  { kind: "schedule", label: "Ders programı" },
  // D1: önümüzdeki ay süresi dolacak kayıtlar (ayın 1'i, yöneticiye).
  { kind: "retention", label: "Saklama süresi dolacaklar" },
  // C2: hatalı bildirilip gizlenen havuz sorusu (yönetici, öğretmen).
  { kind: "pool_report", label: "Bildirilen sorular" },
  { kind: "answer", label: "Sorularınızın cevapları" },
  // Birebir mesajlaşma 2026-12-05'te kapandı (U6); eski mesaj bildirimleri
  // gece temizliğiyle en geç 30 günde gider, o zamana kadar burada görünür.
  { kind: "message", label: "Mesajlar" },
];

export type UpdateGroup = {
  kind: NotificationKind;
  label: string;
  items: AppNotification[];
};

export type UpdatesView = {
  groups: UpdateGroup[];
  /** Pencerede gösterilen bildirimler; "Gördüm" yalnız bunları okundu sayar. */
  shownIds: string[];
  /** Okunmamış olup pencereye sığmayanlar; çanda durur. */
  hiddenCount: number;
};

export function groupUpdates(
  rows: AppNotification[],
  unreadCount: number,
  limit = UPDATES_LIMIT
): UpdatesView {
  const priority = (kind: NotificationKind) => {
    const index = UPDATE_GROUPS.findIndex(group => group.kind === kind);
    return index === -1 ? UPDATE_GROUPS.length : index;
  };
  const shown = rows
    .filter(row => !row.readAt)
    .sort(
      (a, b) =>
        priority(a.kind) - priority(b.kind) ||
        b.createdAt.localeCompare(a.createdAt)
    )
    .slice(0, limit);
  const groups = UPDATE_GROUPS.map(group => ({
    ...group,
    items: shown.filter(row => row.kind === group.kind),
  })).filter(group => group.items.length > 0);
  return {
    groups,
    shownIds: shown.map(row => row.id),
    hiddenCount: Math.max(0, unreadCount - shown.length),
  };
}

const SHOWN_PREFIX = "orbit:gelismeler:";
const shownKey = (userId: string) => `${SHOWN_PREFIX}${userId}`;

/**
 * Bu sekmenin oturumunda pencere gösterildi mi. Sekme depolaması
 * okunamıyorsa (gizli pencere, kapalı depolama) "gösterildi" sayılır:
 * pencereyi her tazelemede yeniden açmaktansa bir kez kaçırmak yeğdir.
 */
export function wasUpdatesShown(
  storage: Storage | undefined,
  userId: string
): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(shownKey(userId)) === "1";
  } catch {
    return true;
  }
}

/** Gösterildi işaretini yazar; yazılamazsa pencere bu oturumda bir kez daha açılabilir. */
export function markUpdatesShown(
  storage: Storage | undefined,
  userId: string
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(shownKey(userId), "1");
    return true;
  } catch {
    return false;
  }
}

/**
 * Çıkışta bütün işaretleri siler (kurum sahibi, 2026-12-07): "Gördüm"
 * denmemiş (kırmızı) bildirimler bir sonraki girişte pencereyle yeniden
 * gösterilir. Sayfa yenilemek işareti silmez; yalnız oturumdan çıkış
 * (`updatesSession.ts`).
 */
export function clearUpdatesShown(storage: Storage | undefined): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(SHOWN_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Depolama okunamıyorsa işaret de yazılamamıştır; silinecek bir şey yok.
    return;
  }
}

/**
 * Pencere açılsın mı (4.11 + 4.16): okunmamış var, kullanıcı pencereyi
 * kapatmamış ve bu sekmede henüz gösterilmemiş. Tercih okunamadıysa çağıran
 * `true` verir (bir kez fazladan açmak, hiç göstermemekten yeğdir).
 */
export function shouldOpenUpdates({
  unreadCount,
  windowEnabled,
  alreadyShown,
}: {
  unreadCount: number;
  windowEnabled: boolean;
  alreadyShown: boolean;
}): boolean {
  return windowEnabled && unreadCount > 0 && !alreadyShown;
}
