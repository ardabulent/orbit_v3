import { createClient } from "../_shared/deps.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";

/**
 * Sağlık adresi (A3, 2026-12-05).
 *
 * Dışarıdaki bekçi (UptimeRobot, beş dakikada bir) bu adresi açar:
 * veritabanı cevap veriyorsa 200, vermiyorsa 503. Sitenin ve API ağ
 * geçidinin ayakta olması yetmez; ücretsiz planda proje duraklatılabilir ya
 * da veritabanı düşebilir ve ağ geçidi yine cevap verir. Bu adres
 * veritabanına gerçekten bir sorgu gönderir.
 *
 * OTURUMSUZ çağrılır (`verify_jwt = false`): bekçi jeton taşıyamaz. Bu yüzden:
 *   - Hiçbir veri döndürmez; yalnız `{ "ok": true|false }`.
 *   - Hiçbir şey yazmaz. Sorgu, satır okumadan tek bir sayım başlığı ister.
 *   - Hata ayrıntısı dışarı sızmaz; yalnız sunucu kaydına hata kodu düşer
 *     (kişisel veri değil).
 * Oturumsuz olduğu için ortak hız kapısından geçmez (kapı çağıranın
 * kimliğine göre sayar); çağrı başına maliyeti tek bir hafif sorgu
 * (`functionRateLimits.test.ts` muafiyeti).
 *
 * Veritabanında oturumsuz kullanıcıya açık bir fonksiyon yazmak yerine bu yol
 * seçildi: `public` şemasında hiçbir fonksiyon `anon`'a açılmaz
 * (`function_grants.test.sql`).
 */

const SORGU_SURESI_MS = 5000;

function yanit(ok: boolean, durum: number): Response {
  return new Response(JSON.stringify({ ok }), {
    status: durum,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async request => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = pickApiKey(
    Deno.env.get("SUPABASE_SECRET_KEYS"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  );
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[saglik] ortam değişkenleri eksik");
    return yanit(false, 503);
  }

  const istemci = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { error } = await istemci
      .from("organizations")
      .select("id", { head: true })
      .limit(1)
      .abortSignal(AbortSignal.timeout(SORGU_SURESI_MS));
    if (error) {
      // Zaman aşımında kod boş gelir (yerelde ölçüldü); boşsa adını yaz.
      console.error(
        `[saglik] veritabanı hatası: ${error.code || error.name || "kodsuz"}`
      );
      return yanit(false, 503);
    }
    return yanit(true, 200);
  } catch (hata) {
    // Zaman aşımı ya da ağ hatası: veritabanına ulaşılamıyor.
    console.error(
      `[saglik] veritabanına ulaşılamadı: ${hata instanceof Error ? hata.name : "bilinmeyen"}`
    );
    return yanit(false, 503);
  }
});
