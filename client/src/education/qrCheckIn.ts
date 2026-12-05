/**
 * Öğrencinin okuttuğu QR (U8). Telefon kamerası `/?yoklama=<kod>` açar.
 *
 * Oturum sekmeye özgü olduğu için (#132) kameranın açtığı sekmede öğrenci
 * çoğu zaman önce giriş yapar. Kod bu sırada sekme belleğinde bekler;
 * öğrenci girince sunucuya gider (`QrCheckInDialog`). Sunucu kodu ~20 sn
 * kabul eder; okuttuktan SONRA giriş yapana 2 dakika tanır (giriş
 * jetonunun açılış anı). Oturumsuz hiçbir şey çağrılmaz.
 *
 * Adresten kod hemen silinir: geri tuşu ya da yer imi eski kodu yeniden
 * göndermesin.
 */

const STORAGE_KEY = "orbit.yoklama.fis";
/** Sunucunun okuttuktan sonra giriş yapana tanıdığı süre (12 × 10 sn). */
export const CODE_LIFETIME_MS = 120_000;

export type PendingCheckIn =
  | { kind: "code"; code: string; savedAt: number }
  | { kind: "error"; message: string; savedAt: number };

export function readQrCode(search: string): string | null {
  const code = new URLSearchParams(search).get("yoklama");
  return code && code.length <= 120 ? code : null;
}

export function withoutQrCode(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("yoklama");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

/** Fiş süresi dolduysa hata olarak döner; hiç yoksa null. */
export function settlePending(
  pending: PendingCheckIn | null,
  now: number
): PendingCheckIn | null {
  if (!pending) return null;
  if (pending.kind === "code" && now - pending.savedAt > CODE_LIFETIME_MS) {
    return {
      kind: "error",
      message: "QR kodunun süresi doldu; tahtadaki güncel kodu yeniden okutun.",
      savedAt: pending.savedAt,
    };
  }
  return pending;
}

function write(pending: PendingCheckIn) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch (err: unknown) {
    // Depo kapalıysa (gizli pencere) kod yalnız bu sayfa ömründe yaşar.
    memory = pending;
    console.warn("[yoklama] kod sekme belleğine yazılamadı", err);
  }
}

let memory: PendingCheckIn | null = null;

/**
 * Okutmanın sonucu beklenirken ya da ekrandayken "Gelişmeler" penceresi
 * açılmaz: iki pencere üst üste binince öğrenci sonucu göremiyordu
 * (2026-12-06, tarayıcıda görüldü). Sonuç penceresi kapanınca serbest kalır.
 */
let busy = hasStoredPending();
const listeners = new Set<() => void>();

function hasStoredPending(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) !== null;
  } catch (err: unknown) {
    // Kapalı depo (gizli pencere): bekleyen kod yalnız bellekte olabilir.
    console.warn("[yoklama] sekme belleği okunamadı", err);
    return false;
  }
}

function setBusy(next: boolean) {
  if (busy === next) return;
  busy = next;
  for (const listener of listeners) listener();
}

export function isQrCheckInBusy(): boolean {
  return busy;
}

export function subscribeQrCheckIn(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Sonuç penceresi kapandı ya da gösterilecek bir şey yok. */
export function releaseQrCheckIn(): void {
  setBusy(false);
}

/** `main.tsx` uygulama açılırken bir kez çağırır. */
export function captureQrCheckIn(win: Window = window): void {
  const code = readQrCode(win.location.search);
  if (!code) return;
  setBusy(true);
  win.history.replaceState(
    win.history.state,
    "",
    `${win.location.pathname}${withoutQrCode(win.location.search)}${win.location.hash}`
  );
  write({ kind: "code", code, savedAt: Date.now() });
}

/** Bekleyen okutmayı bir kez verir ve siler. */
export function takePendingCheckIn(): PendingCheckIn | null {
  let pending: PendingCheckIn | null = memory;
  memory = null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    if (raw) pending = JSON.parse(raw) as PendingCheckIn;
  } catch (err: unknown) {
    console.warn("[yoklama] bekleyen kod okunamadı", err);
  }
  return settlePending(pending, Date.now());
}
