import { isDemoSite } from "@/auth/runtime";
import { supabase } from "@/lib/supabaseClient";
import {
  isDemoRead,
  markDemoRead,
  readDemoState,
  type DemoReadState,
} from "./demoReadState";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Uygulama içi bildirimler (2026-10-12, göç 20261031000000).
 *
 * Bildirimi veritabanı yazar (mesaj, duyuru, ödev, yeni sınav, sınav sonucu,
 * devamsızlık, pazartesi haftalık rapor); kullanıcı yalnız kendininkini görür ve okundu işaretler.
 * Okunmuş bildirim 90 gün, okunmamışı 1 yıl sonra silinir (D1; süreler
 * `retention_rules` tablosunda).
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
  | "schedule"
  // D1 (2026-12-13): ayın 1'i, önümüzdeki ay süresi dolacak kayıtlar;
  // kurum geneli yöneticiye gider, Ayarlar → Veri ve Saklama açılır.
  | "retention"
  // C2 (2026-12-24): iki öğrenci bir havuz sorusunu hatalı bildirdi, soru
  // gizlendi; yöneticiye ve dersin öğretmenine gider, Yapay Zekâ açılır.
  | "pool_report";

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

const tabStorage = () =>
  typeof window !== "undefined" ? window.sessionStorage : undefined;

/** Demo sitesinde bu sekmenin okundu bilgisi; canlıda hep boş (GH1b). */
const demoState = (): DemoReadState | null =>
  isDemoSite ? readDemoState(tabStorage()) : null;

/**
 * Okunmamış sorgusuna demo sekmesinin okundularını ekler: tek tek okunanlar
 * ve "tümünü okundu" anından önce gelenler okunmamış sayılmaz.
 */
function withoutDemoRead<
  Q extends {
    not: (column: string, operator: string, value: string) => Q;
    gt: (column: string, value: string) => Q;
  },
>(query: Q, state: DemoReadState | null): Q {
  if (!state) return query;
  let next = query;
  if (state.ids.length > 0) {
    next = next.not("id", "in", `(${state.ids.join(",")})`);
  }
  if (state.allBefore) next = next.gt("created_at", state.allBefore);
  return next;
}

const demoReadAt = (
  state: DemoReadState | null,
  row: { id: string; created_at: string; read_at: string | null }
): string | null =>
  row.read_at ??
  (state && isDemoRead(state, { id: row.id, createdAt: row.created_at })
    ? row.created_at
    : null);

/**
 * Zilin listesi: son bildirimler, okunmuş/okunmamış karışık. Okunmamış sayısı
 * burada sayılmaz; "Gelişmeler" okuması (`loadUnreadNotifications`) aynı sayıyı
 * zaten getiriyor ve girişte ikisi birlikte açılıyordu (T3 son test,
 * 2026-12-19: girişte üç bildirim isteği ikiye indi).
 */
export async function loadNotifications(): Promise<{
  rows: AppNotification[];
}> {
  const demo = demoState();
  const list = await supabase
    .from("notifications")
    .select("id, kind, title, body, section, entity_id, created_at, read_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(NOTIFICATION_PAGE);
  const error = list.error;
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
      readAt: demoReadAt(demo, row),
    })),
  };
}

/** "Gelişmeler" penceresinin okuması: yalnız okunmamışlar, en çok 100 (4.11). */
export const UNREAD_PAGE = 100;

export async function loadUnreadNotifications(): Promise<{
  rows: AppNotification[];
  unreadCount: number;
}> {
  const demo = demoState();
  const { data, error, count } = await withoutDemoRead(
    supabase
      .from("notifications")
      .select(
        "id, kind, title, body, section, entity_id, created_at, read_at",
        { count: "exact" }
      )
      .is("read_at", null),
    demo
  )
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
      readAt: demoReadAt(demo, row),
    })),
    unreadCount: count ?? data?.length ?? 0,
  };
}

/** Verilen bildirimleri ya da (boşsa) hepsini okundu işaretler. */
export async function markNotificationsRead(ids?: string[]): Promise<void> {
  // Demo sitesinde okundu bilgisi veritabanına yazılmaz: sonraki ziyaretçi
  // bildirimleri dolu görsün (GH1b, #574).
  if (isDemoSite) {
    markDemoRead(tabStorage(), ids, new Date().toISOString());
    return;
  }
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
