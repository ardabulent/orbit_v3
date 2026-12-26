/**
 * `auth.getUser` jetonu reddettiğinde ne cevap verilir (2026-12-26).
 *
 * Eskiden 19 fonksiyonun hepsi 403 `forbidden` dönüyordu. 403 "kim olduğunu
 * biliyorum, yetkin yok" demektir; süresi dolmuş ya da sahte jetonda doğru
 * cevap 401 `unauthorized`'dır ("kim olduğunu bilmiyorum, yeniden gir").
 * Ekran da buna göre "Oturumunuz düşmüş görünüyor" der; 403 ise "yalnız
 * yönetici yapabilir" gibi yanıltıcı bir mesaja düşüyordu (yapay zekâ prova
 * testi, 2026-12-24).
 *
 * Kimlik servisinin kendisi yanıt vermiyorsa (ağ hatası, 5xx, durum kodu yok)
 * kullanıcının oturumu suçlu değildir: 503 `service_unavailable`. Her iki
 * durumda da istek reddedilir; kilitli tarafta kalınır.
 */
export type TokenRejection =
  | { status: 401; error: "unauthorized" }
  | { status: 503; error: "service_unavailable" };

export function tokenRejection(error: unknown): TokenRejection {
  if (error === null || error === undefined) {
    // Hata yok ama kullanıcı da yok: jeton kimseye ait değil.
    return { status: 401, error: "unauthorized" };
  }
  const status =
    typeof error === "object" && "status" in error
      ? (error as { status?: unknown }).status
      : undefined;
  if (typeof status === "number" && status >= 400 && status < 500) {
    return { status: 401, error: "unauthorized" };
  }
  return { status: 503, error: "service_unavailable" };
}
