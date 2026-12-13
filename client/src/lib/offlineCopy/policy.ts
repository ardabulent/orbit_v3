/**
 * Tarayıcı kopyasının kuralları (R1b-1, kurum sahibi onayı 2026-12-13).
 *
 * Neden var: Supabase kısa süre düştüğünde ekranlar boş kalmasın, son görülen
 * veri "şu saatteki bilgi" notuyla gösterilsin. Dershanelerde ortak bilgisayar
 * çok olduğu için kopya sınırlı:
 *
 * - kişiye bağlı (anahtarda kullanıcı kimliği) ve en çok 12 saat;
 * - çıkışta, hareketsizlikte oturum kapanınca, hesap değiştirince silinir
 *   (`offlineCopy.ts`);
 * - yalnız aşağıdaki listede olan ekranların verisi; yeni bir ekran
 *   kendiliğinden kopyaya girmez;
 * - 5 MB'ı geçen kopya yazılmaz.
 *
 * Bu bir güvenlik sınırı DEĞİLDİR: kopya yalnız kişinin daha önce sunucudan
 * okuyabildiği veriyi tekrar gösterir; yetkiyi her zaman sunucu (RLS) verir.
 */
import type { Query, QueryKey } from "@tanstack/react-query";
import type { AuthIdentity } from "@/auth/types";

export const OFFLINE_COPY_MAX_AGE_MS = 12 * 60 * 60 * 1000;
export const OFFLINE_COPY_MAX_BYTES = 5 * 1024 * 1024;
export const OFFLINE_COPY_KEY_PREFIX = "orbit-kopya:";

/**
 * Kopyaya giren eğitim sorguları: `["education", <kaynak>, …]`.
 *
 * Bilerek dışarıda bırakılanlar: dosya ve fotoğraf adresi taşıyanlar (süreli
 * bağlantılar; yanlış defteri, ödev eki, kaynaklar), yapay zekâ sonuçları,
 * personel notları (`followupNotes`), arşiv ve silme önizlemesi, ders
 * programı oluşturucu, optik ve cevap kâğıtları, çevrim içi ders bağlantıları,
 * mesajlar (`communication`), ayarlar ve platform paneli.
 */
export const OFFLINE_COPY_EDUCATION_SOURCES: ReadonlySet<string> = new Set([
  // Ders programı ve bugünün dersleri
  "schedule",
  "lessonTimetable",
  "todayLessons",
  "myLessonsToday",
  "studentLessonsToday",
  // Kişiler ve sınıflar
  "students",
  "classes",
  "classEnrollments",
  "classTeachers",
  "subjects",
  "rooms",
  "guardians",
  "studentGuardians",
  "myTeaching",
  "myGuardians",
  // Ana sayfalar
  "adminOverview",
  "teacherOverview",
  "studentOverview",
  "studentUpcomingHomework",
  "studentOverdueInstallments",
  // Ödev, sınav, yoklama
  "homework",
  "studentHomework",
  "exams",
  "examList",
  "studentExams",
  "attendanceHistory",
  "studentAttendance",
  // Duyurular ve takvim
  "feed",
  "tasks",
  "calendarEvents",
  // Ödemeler
  "payments",
  "planInstallments",
  "paymentOverview",
  // Raporlar ve takip
  "reportAttendanceWeeks",
  "reportExamAverages",
  "reportInstitutionAverages",
  "reportAttentionStudents",
  "reportClassComparison",
  "reportHomeworkWeeks",
  "trackingMetrics",
  "studentTargets",
]);

export function isQueryKeyKept(queryKey: QueryKey): boolean {
  return (
    queryKey[0] === "education" &&
    typeof queryKey[1] === "string" &&
    OFFLINE_COPY_EDUCATION_SOURCES.has(queryKey[1])
  );
}

/** Yalnız başarıyla okunmuş, 12 saatten yeni ve listede olan sorgu kopyaya girer. */
export function shouldKeepQuery(
  query: Query,
  now: number = Date.now()
): boolean {
  return (
    query.state.status === "success" &&
    now - query.state.dataUpdatedAt <= OFFLINE_COPY_MAX_AGE_MS &&
    isQueryKeyKept(query.queryKey)
  );
}

export function offlineCopyKey(userId: string): string {
  return `${OFFLINE_COPY_KEY_PREFIX}veri:${userId}`;
}

export function offlineIdentityKey(userId: string): string {
  return `${OFFLINE_COPY_KEY_PREFIX}kimlik:${userId}`;
}

/** Oturum jetonundaki doğrulama seviyesi: iki adımlı girişte "aal2". */
export type AssuranceLevel = "aal1" | "aal2";

/**
 * Jetonun içindeki `aal` alanını okur. Jeton DOĞRULANMAZ: bu yalnız tarayıcı
 * kopyasının kullanılıp kullanılmayacağına karar verir, sunucuya yetki
 * taşımaz. Okunamazsa en düşük seviye sayılır (kopya kullanılmaz tarafı).
 */
export function assuranceLevelOf(accessToken: string): AssuranceLevel {
  const payload = accessToken.split(".")[1];
  if (!payload) return "aal1";
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(normalized)) as { aal?: unknown };
    return json.aal === "aal2" ? "aal2" : "aal1";
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof DOMException) {
      return "aal1";
    }
    throw error;
  }
}

/**
 * Kimlik kopyası yalnız şifre kilidi olmayan kurum üyeleri için tutulur.
 * Platform operatörüne kopya yok: panel kurum verisi değil, ama ortak
 * bilgisayarda en geniş yetkili ekran odur.
 */
export function isIdentityKept(identity: AuthIdentity): boolean {
  return (
    !identity.demo &&
    identity.passwordLock === "clear" &&
    identity.membership !== null &&
    identity.platformOperator === null
  );
}

export type StoredIdentity = {
  savedAt: number;
  assurance: AssuranceLevel;
  identity: AuthIdentity;
};

/**
 * Kesintide kimlik kopyası kullanılabilir mi: aynı kişi, 12 saati geçmemiş,
 * ve bugünkü oturum en az kopyanın kaydedildiği seviyede (iki adımlı girişi
 * açık biri ikinci kodu girmeden kopyayı göremez).
 */
export function canUseStoredIdentity(input: {
  stored: StoredIdentity;
  userId: string;
  accessToken: string;
  now: number;
}): boolean {
  const { stored, userId, accessToken, now } = input;
  if (stored.identity.userId !== userId) return false;
  if (now - stored.savedAt > OFFLINE_COPY_MAX_AGE_MS) return false;
  if (!isIdentityKept(stored.identity)) return false;
  if (stored.assurance === "aal2" && assuranceLevelOf(accessToken) !== "aal2") {
    return false;
  }
  return true;
}
