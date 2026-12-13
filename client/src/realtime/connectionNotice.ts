import type { OrganizationChannelStatus } from "./useOrganizationChannel";

/**
 * Bağlantı uyarısında ne yazacağı (2026-10-12, ROADMAP v1.5-12).
 *
 * Önceden kopma kullanıcıya hiç görünmüyordu: internet giderse kayıt
 * düğmeleri hata tostu veriyor, canlı kanal düşerse ekran sessizce
 * bayatlıyordu. Bağlantı geri gelince sorgular zaten kendiliğinden
 * tazeleniyor (`useOrganizationChannel`, K-22); eksik olan bunun
 * söylenmesiydi.
 *
 * Kısa kopmalar uyarı üretmez: çağıran, durum `GRACE_MS` boyunca sürmeden
 * göstermez — sekme değişiminde ya da ağ geçişinde yanıp sönmesin.
 */
export const CONNECTION_NOTICE_GRACE_MS = 5000;

/** "14:32"; gün farklıysa "12.12 14:32" (kopya 12 saate kadar eski olabilir). */
export function formatClock(at: number, now: number = Date.now()): string {
  const date = new Date(at);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  if (new Date(now).toDateString() === date.toDateString())
    return `${hh}:${mm}`;
  const dd = String(date.getDate()).padStart(2, "0");
  const mo = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mo} ${hh}:${mm}`;
}

export type ConnectionNotice = {
  kind: "offline" | "service-down" | "live-paused";
  title: string;
  detail: string;
};

export function connectionNotice(input: {
  online: boolean;
  channelStatus: OrganizationChannelStatus;
  /** Sunucu geçici olarak yanıt vermiyor (R1, `lib/serviceHealth.ts`). */
  serviceDown?: boolean;
  /**
   * Ekranda sunucuya ulaşılamadığı için eski veri gösteriliyorsa, gösterilen
   * en eski verinin zamanı (R1b-1, `lib/staleFallback.ts`).
   */
  staleSince?: number | null;
}): ConnectionNotice | null {
  const stale =
    typeof input.staleSince === "number"
      ? ` Gösterilen bilgiler ${formatClock(input.staleSince)} itibarıyla; şu an güncellenemiyor.`
      : "";
  if (!input.online) {
    return {
      kind: "offline",
      title: "İnternet bağlantısı yok.",
      detail: `Bu arada yaptığınız değişiklikler kaydedilemez. Bağlantı gelince ekran kendiliğinden yenilenir.${stale}`,
    };
  }
  // İnternet var ama sunucu yanıt vermiyor (R1, 2026-12-04). Canlı kanal
  // uyarısından önce gelir: sunucu yoksa kanalın durması onun sonucudur.
  if (input.serviceDown) {
    return {
      kind: "service-down",
      title: "Sistem şu an yanıt vermiyor.",
      detail: `Oturumunuz açık. Ekran yarım dakikada bir kendiliğinden yeniden deniyor; bu arada yaptığınız değişiklikler kaydedilemeyebilir.${stale}`,
    };
  }
  // Kanal hiç açılmadıysa (IDLE, CONNECTING) ya da açıksa uyarı yok: ilk
  // yükleme ekranın kendi iskeletiyle gösteriliyor.
  if (
    input.channelStatus === "TIMED_OUT" ||
    input.channelStatus === "CLOSED" ||
    input.channelStatus === "CHANNEL_ERROR"
  ) {
    return {
      kind: "live-paused",
      title: "Canlı güncellemeler durdu.",
      detail:
        "Başkalarının yaptığı değişiklikler şu an ekrana gelmiyor. Yeniden bağlanılıyor; bağlanınca ekran yenilenir.",
    };
  }
  return null;
}
