import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Uygulama içi bildirimler (2026-10-12, göç 20261031000000).
 *
 * Bildirimi veritabanı yazar (mesaj, duyuru, ödev, yeni sınav, sınav sonucu,
 * devamsızlık, pazartesi haftalık rapor); kullanıcı yalnız kendininkini görür ve okundu işaretler.
 * Okunmuş bildirim 90 gün sonra silinir.
 */

export type NotificationKind =
  | "message"
  | "announcement"
  | "homework"
  | "exam_result"
  | "attendance"
  | "exam"
  | "weekly_report"
  // U6 (2026-12-05): maskottan soru ve cevabı; tıklanınca maskot açılır.
  | "question"
  | "answer"
  // U7 (2026-12-06): veliye taksit hatırlatması; Kayıt ve Ödemeler açılır.
  | "payment"
  // U2 (2026-12-06): öğretmen uygunluğunu dersleriyle çakışacak biçimde
  // değiştirdi; yöneticiye gider, Ders Programı açılır.
  | "schedule";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  /** Tıklanınca açılacak sekme. */
  section: string | null;
  entityId: string | null;
  createdAt: string;
  readAt: string | null;
};

export const NOTIFICATION_PAGE = 30;

export async function loadNotifications(): Promise<{
  rows: AppNotification[];
  unreadCount: number;
}> {
  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, kind, title, body, section, entity_id, created_at, read_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(NOTIFICATION_PAGE),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);
  const error = list.error ?? unread.error;
  if (error) {
    throw new Error(userFacingErrorText(error) ?? "Bildirimler alınamadı.", {
      cause: error,
    });
  }
  return {
    rows: (
      (list.data ?? []) as {
        id: string;
        kind: NotificationKind;
        title: string;
        body: string | null;
        section: string | null;
        entity_id: string | null;
        created_at: string;
        read_at: string | null;
      }[]
    ).map(row => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      section: row.section,
      entityId: row.entity_id,
      createdAt: row.created_at,
      readAt: row.read_at,
    })),
    unreadCount: unread.count ?? 0,
  };
}

/** "Gelişmeler" penceresinin okuması: yalnız okunmamışlar, en çok 100 (4.11). */
export const UNREAD_PAGE = 100;

export async function loadUnreadNotifications(): Promise<{
  rows: AppNotification[];
  unreadCount: number;
}> {
  const { data, error, count } = await supabase
    .from("notifications")
    .select("id, kind, title, body, section, entity_id, created_at, read_at", {
      count: "exact",
    })
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(UNREAD_PAGE);
  if (error) {
    throw new Error(userFacingErrorText(error) ?? "Bildirimler alınamadı.", {
      cause: error,
    });
  }
  return {
    rows: (
      (data ?? []) as {
        id: string;
        kind: NotificationKind;
        title: string;
        body: string | null;
        section: string | null;
        entity_id: string | null;
        created_at: string;
        read_at: string | null;
      }[]
    ).map(row => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      section: row.section,
      entityId: row.entity_id,
      createdAt: row.created_at,
      readAt: row.read_at,
    })),
    unreadCount: count ?? data?.length ?? 0,
  };
}

/** Verilen bildirimleri ya da (boşsa) hepsini okundu işaretler. */
export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const { error } = await supabase.rpc("mark_notifications_read", {
    target_ids: ids && ids.length > 0 ? ids : null,
  });
  if (error) {
    throw new Error(
      userFacingErrorText(error) ?? "Bildirimler güncellenemedi.",
      { cause: error }
    );
  }
}

/**
 * Girişte "Gelişmeler" penceresi açılsın mı (4.16, 2026-12-01). Tercih
 * `profiles` satırında, yalnız sahibi değiştirir. Satır okunamazsa ya da yoksa
 * `true` döner: pencereyi bir kez fazladan açmak, bildirimi hiç göstermemekten
 * yeğdir — ve okuma hatası çağırana yine de fırlatılır.
 */
export async function loadUpdatesOnLogin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("profiles")
    .select("show_updates_on_login")
    .eq("id", userId)
    .maybeSingle<{ show_updates_on_login: boolean | null }>();
  if (error) {
    throw new Error(
      userFacingErrorText(error) ?? "Bildirim tercihi okunamadı.",
      { cause: error }
    );
  }
  return data?.show_updates_on_login ?? true;
}

export async function saveUpdatesOnLogin(
  userId: string,
  enabled: boolean
): Promise<void> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ show_updates_on_login: enabled })
    .eq("id", userId)
    .select("id");
  if (error) {
    throw new Error(
      userFacingErrorText(error) ?? "Bildirim tercihi kaydedilemedi.",
      { cause: error }
    );
  }
  // Sıfır satır etkileyen yazma başarı sayılmaz (K-14).
  if (!data || data.length === 0) {
    throw new Error("Bildirim tercihi kaydedilemedi.");
  }
}
