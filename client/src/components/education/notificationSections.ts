import type { Section } from "./types";

/**
 * Bildirime tıklanınca açılabilecek sekmeler — zil ve Gelişmeler penceresi
 * aynı listeyi kullanır.
 *
 * 2026-12-06 (U7): liste iki dosyada ayrı tutuluyordu ve "Haftalık Rapor"
 * hiç yoktu; pazartesi "Haftalık raporunuz hazır" bildirimine tıklayınca
 * hiçbir yere gidilmiyordu. Ödeme hatırlatması da aynı duruma düşecekti.
 */
export const NOTIFICATION_SECTIONS: readonly Section[] = [
  "İletişim",
  "Ödevler",
  "Sınavlar",
  "Yoklama",
  "Haftalık Rapor",
  "Kayıt ve Ödemeler",
  // U2 (2026-12-06): öğretmenin uygunluk değişikliği yöneticide burayı açar.
  "Ders Programı",
  // D1 (2026-12-13): ayın 1'indeki saklama uyarısı yöneticide Ayarlar →
  // Veri ve Saklama'yı açar (kategori `EducationPlatform`'da seçilir).
  "Ayarlar",
  // C2 (2026-12-24): hatalı bildirilen havuz sorusu yönetici ve öğretmende
  // Yapay Zekâ → Bildirilen sorular'ı açar.
  "Yapay Zekâ",
];

export function notificationSection(section: string | null): Section | null {
  return NOTIFICATION_SECTIONS.find(item => item === section) ?? null;
}

/**
 * Ödeme hatırlatması hangi çocuğun (U7)? Gövde veritabanında
 * "<öğrenci adı> · <n>. taksit …" diye yazılır; veli tıklayınca üst
 * çubuktaki çocuk seçici o çocuğa geçer, yoksa sayfa başka çocuğun planını
 * gösterirdi. Ad bulunamazsa seçim değişmez (yalnız görünüm kararı).
 */
export function paymentNotificationChildId(
  kind: string,
  body: string | null,
  children: readonly { id: string; name: string }[]
): string | null {
  if (kind !== "payment" || !body) return null;
  const name = body.split(" · ")[0]?.trim();
  return children.find(child => child.name === name)?.id ?? null;
}
