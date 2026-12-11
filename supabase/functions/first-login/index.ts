import { createClient, z } from "../_shared/deps.ts";
import {
  isAllowedOrigin,
  jsonResponse,
  preflightResponse,
} from "../_shared/http.ts";
import { checkHuman, humanCheckFailure } from "../_shared/humanCheck.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";

/**
 * İlk giriş: giriş numarası + kurumun ilk giriş kodu (G1a, 2026-12-06).
 *
 * Giriş ekranından OTURUMSUZ çağrılır (`verify_jwt = false`). Şifresini henüz
 * belirlememiş öğretmen ya da öğrenci numarasını ve kurumun kodunu yazar;
 * kural SQL'dedir (`internal_claim_first_login`: kod, kişi, hız sınırı, iz).
 * Tutarsa bu fonksiyon kişinin hesabı için tek kullanımlık bir oturum
 * bağlantısı üretir (`admin.generateLink`, posta göndermez) ve jeton özetini
 * döndürür; tarayıcı onu `verifyOtp` ile oturuma çevirir ve kişi var olan
 * zorunlu şifre belirleme ekranına düşer. **Şifre bu fonksiyondan hiç
 * geçmez**: yeni şifreyi kişi kendi oturumuyla yazar.
 *
 * Yanıtlar: `no_match` numara ya da kod tutmadı (ayrılmaz: hangi numaranın
 * var olduğu öğrenilmesin) · `already_set` kod doğru ama kişi şifresini
 * belirlemiş · `rate_limited` deneme sınırı.
 *
 * **Veli (G1b-1, 2026-12-06).** `kind: "guardian"`: öğrencinin numarası +
 * şifre yerine velinin kayıtlı telefonu (`internal_claim_guardian_first_login`);
 * gerisi aynı. `kind: "guardian_lookup"`: veli kendi şifresiyle girerken
 * tarayıcı, öğrencinin numarasından velinin giriş adresini sorar
 * (`internal_lookup_guardian_login`; aynı sınırlar). Adresle girişi tarayıcı
 * kendisi yapar — şifre buradan da geçmez. Bu sorgu robot doğrulaması
 * İSTEMEZ: Turnstile jetonu tek kullanımlıktır ve hemen ardından gelen
 * şifreyle girişte Supabase'in kendi doğrulaması onu harcar. Sorgu yalnız
 * sentetik adresi döndürür ve veritabanındaki hız sınırıyla korunur.
 *
 * Robot doğrulaması ve kaynak özeti `request-password-reset` ile aynı:
 * Turnstile jetonu hesap aranmadan ÖNCE doğrulanır; kaynak Cloudflare'in
 * yazdığı `cf-connecting-ip`'nin anahtarlı özetidir, IP'nin kendisi
 * veritabanına gitmez.
 */

const requestSchema = z.object({
  loginNumber: z.string().trim().min(8).max(20),
  kind: z.enum(["member", "guardian", "guardian_lookup"]).default("member"),
  // Üyede kurum kodu, velide telefon; adres sorgusunda kullanılmaz.
  code: z.string().trim().max(30).default(""),
  captchaToken: z.string().max(2048).optional(),
});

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
    encoder.encode(`first-login:${address}`)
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

  const insanMi =
    input.kind === "guardian_lookup"
      ? "kapali"
      : await checkHuman({
          secret: Deno.env.get("TURNSTILE_SECRET_KEY"),
          token: input.captchaToken,
          action: "giris",
          remoteIp: request.headers.get("cf-connecting-ip"),
        });
  const robotHatasi = humanCheckFailure(insanMi);
  if (robotHatasi) {
    console.warn(`[first-login] robot doğrulaması: ${insanMi}`);
    return jsonResponse(
      { error: robotHatasi.error },
      robotHatasi.status,
      origin
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const clientAddress = request.headers.get("cf-connecting-ip")?.trim() || null;
  if (!clientAddress) {
    console.warn("[first-login] source header missing");
  }

  const source = await sourceKey(clientAddress ?? "bilinmiyor", serviceRoleKey);

  if (input.kind === "guardian_lookup") {
    const { data: lookup, error: lookupError } = await adminClient
      .rpc("internal_lookup_guardian_login", {
        student_login_number: input.loginNumber,
        request_source: source,
        request_source_known: clientAddress !== null,
      })
      .maybeSingle<{ status: string; auth_email: string | null }>();
    if (lookupError || !lookup) {
      console.error("[first-login] guardian lookup failed");
      return jsonResponse({ error: "service_unavailable" }, 503, origin);
    }
    if (lookup.status === "rate_limited") {
      return jsonResponse({ error: "rate_limited" }, 429, origin);
    }
    if (lookup.status !== "ok" || !lookup.auth_email) {
      return jsonResponse({ error: "no_match" }, 401, origin);
    }
    return jsonResponse({ data: { email: lookup.auth_email } }, 200, origin);
  }

  if (!input.code) {
    return jsonResponse({ error: "invalid_input" }, 400, origin);
  }

  const { data: claim, error: claimError } = await (
    input.kind === "guardian"
      ? adminClient.rpc("internal_claim_guardian_first_login", {
          student_login_number: input.loginNumber,
          entered_phone: input.code,
          request_source: source,
          request_source_known: clientAddress !== null,
        })
      : adminClient.rpc("internal_claim_first_login", {
          target_login_number: input.loginNumber,
          entered_code: input.code,
          request_source: source,
          request_source_known: clientAddress !== null,
        })
  ).maybeSingle<{
    status: "ok" | "no_match" | "already_set" | "rate_limited";
    user_id: string | null;
    auth_email: string | null;
  }>();

  if (claimError || !claim) {
    console.error("[first-login] claim failed");
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }

  if (claim.status === "rate_limited") {
    return jsonResponse({ error: "rate_limited" }, 429, origin);
  }
  if (claim.status === "already_set") {
    return jsonResponse({ error: "already_set" }, 409, origin);
  }
  if (claim.status !== "ok" || !claim.auth_email) {
    return jsonResponse({ error: "no_match" }, 401, origin);
  }

  const { data: link, error: linkError } =
    await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email: claim.auth_email,
    });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("[first-login] link generation failed");
    return jsonResponse({ error: "service_unavailable" }, 503, origin);
  }

  return jsonResponse({ data: { tokenHash } }, 200, origin);
});
