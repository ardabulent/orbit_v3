import { createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import { checkHuman, humanCheckFailure } from "../_shared/humanCheck.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";

/**
 * Girişsiz form (U5a, 2026-12-07; DECISION_LOG "Formlar: girişsiz başvuru").
 *
 * OTURUMSUZ çağrılır (`verify_jwt = false`). Aday/veli kurumun paylaştığı
 * bağlantıdan (`/form?k=<anahtar>`) formu açar ve gönderir.
 *
 *   `get`    — açık formun adı, açıklaması, alanları ve kurumun adı.
 *   `submit` — robot doğrulaması (Turnstile, işlem adı "form") geçerse
 *              yanıt `internal_submit_form`'a gider: KVKK onayı, alan
 *              doğrulaması, kaynak başına saatte 20, form başına günde 500.
 *              Başarıda başvuru kodu döner.
 *   `status` — U5b: başvuru kodu + telefonun son 4 hanesiyle durum
 *              (`internal_lookup_form_response`; robot doğrulaması, kaynak
 *              başına saatte 20, kod başına saatte 10). Yalnız durum, formun
 *              adı, kurum ve tarih döner.
 *
 * Kural ve sınırlar SQL'de; bu dosyadaki kontroller güvenlik sınırı
 * değildir. Kaynak, Cloudflare'in yazdığı `cf-connecting-ip`'nin anahtarlı
 * özetidir; IP'nin kendisi veritabanına gitmez. Yanıtların içeriği (telefon,
 * ad) loga yazılmaz.
 */

const keySchema = z.string().regex(/^[0-9a-f]{24}$/);
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), key: keySchema }),
  z.object({
    action: z.literal("submit"),
    key: keySchema,
    answers: z.record(z.string().max(40), z.string().max(2000)),
    consent: z.boolean(),
    captchaToken: z.string().max(2048).optional(),
  }),
  // U5b: başvuru kodu + telefonun son 4 hanesiyle durum (`/basvuru`).
  z.object({
    action: z.literal("status"),
    code: z.string().trim().min(8).max(12),
    last4: z.string().trim().min(4).max(4),
    captchaToken: z.string().max(2048).optional(),
  }),
]);

async function sourceKey(address: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`form-public:${address}`)
  );
  return [...new Uint8Array(mac)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async request => {
  const origin = request.headers.get("origin");
  if (!isAllowedOrigin(origin)) {
    return jsonResponse({ error: "origin_not_allowed" }, 403, null);
  }
  if (request.method === "OPTIONS") {
    return preflightResponse(origin);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = pickApiKey(
    Deno.env.get("SUPABASE_SECRET_KEYS"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  );
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }

  let input: z.infer<typeof requestSchema>;
  try {
    input = requestSchema.parse(await request.json());
  } catch {
    return jsonResponse({ error: "invalid_input" }, 400, origin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (input.action === "get") {
    const { data, error } = await adminClient
      .rpc("internal_public_form", { form_key: input.key })
      .maybeSingle<{
        title: string;
        description: string | null;
        fields: unknown;
        organization_name: string;
        template: string;
      }>();
    if (error) {
      console.error("[form-public] form read failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }
    if (!data) return jsonResponse({ error: "not_found" }, 404, origin);
    return jsonResponse({ data }, 200, origin);
  }

  const insanMi = await checkHuman({
    secret: Deno.env.get("TURNSTILE_SECRET_KEY"),
    token: input.captchaToken,
    action: "form",
    remoteIp: request.headers.get("cf-connecting-ip"),
  });
  const robotHatasi = humanCheckFailure(insanMi);
  if (robotHatasi) {
    console.warn(`[form-public] robot doğrulaması: ${insanMi}`);
    return jsonResponse(
      { error: robotHatasi.error },
      robotHatasi.status,
      origin
    );
  }

  const clientAddress = request.headers.get("cf-connecting-ip")?.trim() || null;
  if (!clientAddress) console.warn("[form-public] source header missing");

  if (input.action === "status") {
    // Yalnız durum, formun adı, kurum ve tarih döner; ad ya da telefon dönmez.
    const { data: found, error: lookupError } = await adminClient
      .rpc("internal_lookup_form_response", {
        response_code: input.code,
        last4: input.last4,
        request_source: await sourceKey(
          clientAddress ?? "bilinmiyor",
          serviceRoleKey
        ),
        request_source_known: clientAddress !== null,
      })
      .maybeSingle<{
        status: "ok" | "not_found" | "rate_limited";
        response_status: string | null;
        form_title: string | null;
        organization_name: string | null;
        created_at: string | null;
      }>();
    if (lookupError || !found) {
      console.error("[form-public] lookup failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }
    if (found.status === "rate_limited") {
      return jsonResponse({ error: "rate_limited" }, 429, origin);
    }
    if (found.status !== "ok") {
      return jsonResponse({ error: "not_found" }, 404, origin);
    }
    return jsonResponse(
      {
        data: {
          status: found.response_status,
          formTitle: found.form_title,
          organizationName: found.organization_name,
          createdAt: found.created_at,
        },
      },
      200,
      origin
    );
  }

  const { data: result, error: submitError } = await adminClient
    .rpc("internal_submit_form", {
      form_key: input.key,
      form_answers: input.answers,
      consent: input.consent,
      request_source: await sourceKey(
        clientAddress ?? "bilinmiyor",
        serviceRoleKey
      ),
      request_source_known: clientAddress !== null,
    })
    .maybeSingle<{
      status:
        "ok" | "not_found" | "rate_limited" | "invalid" | "consent_required";
      code: string | null;
      message: string | null;
    }>();

  if (submitError || !result) {
    console.error("[form-public] submit failed");
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }
  switch (result.status) {
    case "ok":
      return jsonResponse({ data: { code: result.code } }, 200, origin);
    case "not_found":
      return jsonResponse({ error: "not_found" }, 404, origin);
    case "rate_limited":
      return jsonResponse({ error: "rate_limited" }, 429, origin);
    case "consent_required":
      return jsonResponse({ error: "consent_required" }, 400, origin);
    default:
      // Kural cümlesi alan adını söyler, değeri tekrar etmez.
      return jsonResponse(
        { error: "invalid", message: result.message },
        400,
        origin
      );
  }
});
