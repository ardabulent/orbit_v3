/**
 * Oturum jetonunun güvence seviyesi (C2a, 2026-12-11).
 *
 * `aal1`: yalnız şifre. `aal2`: iki adımlı girişin kodu da girildi. Edge
 * fonksiyonları service_role ile çalıştığı için veritabanı çağıranın jetonunu
 * görmez; istek kapısı seviyeyi buradan okur.
 *
 * İmza burada DOĞRULANMAZ: çağıran jetonu önce `auth.getUser` ile doğrulamış
 * olmalı (bütün fonksiyonlar kapıdan önce bunu yapıyor). Okunamayan jeton
 * `null` döner ve kapı onu `aal2` saymaz — yani kilitli tarafta kalınır.
 */
export function assuranceLevelOf(authorization: string): string | null {
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : authorization;
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const claims = JSON.parse(atob(padded)) as { aal?: unknown };
    return typeof claims.aal === "string" ? claims.aal : null;
  } catch {
    return null;
  }
}
