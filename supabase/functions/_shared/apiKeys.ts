/**
 * Sunucu fonksiyonlarının Supabase anahtarları (C2c, 2026-12-12).
 *
 * Supabase fonksiyon ortamına iki kuşak anahtar koyar:
 *
 * - yeni tip: `SUPABASE_SECRET_KEYS` / `SUPABASE_PUBLISHABLE_KEYS` — ada göre
 *   anahtar taşıyan JSON (`{"default":"sb_secret_…"}`); tek başına, kimseyi
 *   oturumdan düşürmeden yenilenir ve iptal edilir;
 * - eski tip: `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` — projenin JWT
 *   gizli anahtarından türeyen uzun ömürlü jetonlar.
 *
 * Yeni tip varsa o kullanılır, yoksa eskisi. Böylece eski anahtarlar panelden
 * kapatılabilir hâle gelir (`ops/anahtar-yenileme.md` §3). Bu dosya Deno'ya
 * dokunmaz; ortam değerlerini çağıran verir (vitest de sınar).
 */

export const DEFAULT_KEY_NAME = "default";

/**
 * `keysJson` içindeki `default` anahtarı; JSON yoksa, bozuksa ya da o ad yoksa
 * eski tip anahtar. İkisi de yoksa `undefined` — çağıran 503 döner.
 */
export function pickApiKey(
  keysJson: string | undefined | null,
  legacyKey: string | undefined | null
): string | undefined {
  const fromJson = keyFromJson(keysJson);
  if (fromJson) return fromJson;
  return legacyKey?.trim() ? legacyKey.trim() : undefined;
}

function keyFromJson(keysJson: string | undefined | null): string | undefined {
  if (!keysJson?.trim()) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(keysJson);
  } catch {
    // Bozuk değer eski anahtara düşer; eski anahtar da geçerli bir sunucu
    // anahtarıdır, yetki genişlemez. Değer loga yazılmaz (gizli).
    return undefined;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return undefined;
  }
  const value = (parsed as Record<string, unknown>)[DEFAULT_KEY_NAME];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
