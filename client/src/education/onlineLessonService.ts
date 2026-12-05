import { supabase } from "@/lib/supabaseClient";
import { userFacingErrorText } from "@/lib/userFacingError";

/**
 * Çevrim içi ders — "Derse katıl" (U1, karar 2026-12-06).
 *
 * Bağlantı her ders programı satırına ayrıdır ve kilitli bir tabloda durur
 * (`20261221000000`). İstemci adresi yalnız `joinOnlineLesson` ile, ders
 * saatinde ve yetkisi varsa alır; listeler adres döndürmez. Yetki, ders
 * saati ve adresin hangi siteye gittiği sunucuda denetlenir — buradaki
 * kontroller yalnız kullanıcı deneyimidir, güvenlik sınırı değildir.
 */

function fail(error: unknown, fallback: string): never {
  throw new Error(userFacingErrorText(error) || fallback, { cause: error });
}

export type OnlineLesson = {
  /** Bugün açılacak bir adres var (derse özel ya da öğretmenin odası). */
  hasLink: boolean;
  /** Dersin kendi bağlantısı var; yoksa adres öğretmenin odasından (U1b). */
  hasOwnLink: boolean;
  /** Çağıran bu derse girebilir (kayıtlı öğrenci, öğretmen ya da vekil). */
  canJoin: boolean;
  /** Çağıran bağlantıyı girebilir (yönetici ya da dersin öğretmeni). */
  canEdit: boolean;
};

/**
 * Verilen program satırlarından bağlantısı olan ya da çağıranın bağlantı
 * girebildikleri. Listede olmayan satırın çevrim içi bir yanı yoktur.
 */
export async function loadOnlineLessons(
  entryIds: string[]
): Promise<Map<string, OnlineLesson>> {
  const result = new Map<string, OnlineLesson>();
  if (entryIds.length === 0) return result;
  const { data, error } = await supabase.rpc("online_lessons", {
    target_entry_ids: entryIds,
  });
  if (error) fail(error, "Çevrim içi ders bilgisi alınamadı.");
  for (const row of (data ?? []) as {
    entry_id: string;
    has_link: boolean;
    has_own_link: boolean;
    can_join: boolean;
    can_edit: boolean;
  }[]) {
    result.set(row.entry_id, {
      hasLink: row.has_link === true,
      hasOwnLink: row.has_own_link === true,
      canJoin: row.can_join === true,
      canEdit: row.can_edit === true,
    });
  }
  return result;
}

/** `url` boşsa bağlantı kaldırılır. */
export async function setOnlineLessonLink(
  entryId: string,
  url: string | null
): Promise<void> {
  const { error } = await supabase.rpc("set_online_lesson_link", {
    target_entry_id: entryId,
    url: url?.trim() ? url.trim() : null,
  });
  if (error) fail(error, "Bağlantı kaydedilemedi.");
}

export type OnlineTeacherRoom = {
  membershipId: string;
  displayName: string;
  hasRoom: boolean;
};

/**
 * Ayarlar → Çevrim içi ders (U1b): yönetici kurumun öğretmenlerini,
 * öğretmen yalnız kendisini alır. Adres dönmez.
 */
export async function loadOnlineTeacherRooms(
  organizationId: string
): Promise<OnlineTeacherRoom[]> {
  const { data, error } = await supabase.rpc("online_teacher_rooms", {
    target_organization_id: organizationId,
  });
  if (error) fail(error, "Öğretmen odaları alınamadı.");
  return (
    (data ?? []) as {
      membership_id: string;
      display_name: string;
      has_room: boolean;
    }[]
  ).map(row => ({
    membershipId: row.membership_id,
    displayName: row.display_name,
    hasRoom: row.has_room === true,
  }));
}

/** `url` boşsa oda kaldırılır. */
export async function setOnlineTeacherRoom(
  membershipId: string,
  url: string | null
): Promise<void> {
  const { error } = await supabase.rpc("set_online_teacher_room", {
    target_membership_id: membershipId,
    url: url?.trim() ? url.trim() : null,
  });
  if (error) fail(error, "Oda kaydedilemedi.");
}

/** Denetimi geçerse dersin adresini döndürür ve girişi kaydeder. */
export async function joinOnlineLesson(entryId: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_online_lesson", {
    target_entry_id: entryId,
  });
  if (error) fail(error, "Derse katılınamadı.");
  if (typeof data !== "string" || !data) {
    throw new Error("Derse katılınamadı.");
  }
  return data;
}

/** Yoklama ekranındaki ipucu: öğrenci → ilk giriş anı (ISO). */
export async function loadOnlineJoinsForSession(
  sessionId: string
): Promise<Map<string, string>> {
  const { data, error } = await supabase.rpc(
    "online_lesson_joins_for_session",
    { target_session_id: sessionId }
  );
  if (error) fail(error, "Derse girenler alınamadı.");
  return new Map(
    ((data ?? []) as { student_id: string; joined_at: string }[]).map(row => [
      row.student_id,
      row.joined_at,
    ])
  );
}

const ALLOWED_HOST =
  /^([a-z0-9-]+\.)*(zoom\.us|zoom\.com|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com)$/;

/**
 * Sunucudaki `internal_online_url_is_allowed` ile aynı kural; formda erken
 * uyarı içindir. Asıl karar sunucuda.
 */
export function isAllowedOnlineUrl(raw: string): boolean {
  const url = raw.trim();
  if (!url || url.length > 500 || /[\s@\\]/.test(url)) return false;
  if (!/^https:\/\//i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.port === "" && ALLOWED_HOST.test(parsed.hostname);
  } catch (err: unknown) {
    // `new URL` ayrıştıramadığında TypeError atar: adres geçersizdir.
    if (err instanceof TypeError) return false;
    throw err;
  }
}
