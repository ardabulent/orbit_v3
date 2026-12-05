import { createClient, z } from "../_shared/deps.ts";
import { digestMail, sameSecret } from "../_shared/errorDigestMail.ts";
import { isSafeAddress } from "../_shared/mailMessage.ts";
import { sendMail, smtpConfig } from "../_shared/mailer.ts";

/**
 * Saatlik hata özeti (A3c, 2026-12-05).
 *
 * Yalnız veritabanının zamanlanmış işi çağırır (`orbit-hata-ozeti` →
 * `internal_trigger_error_digest` → pg_net). Oturum yoktur (`verify_jwt =
 * false`); kimlik, şifre kasasında (Vault) ve bu fonksiyonun ortam
 * değişkeninde duran ortak parolayla kanıtlanır. Parola yanlışsa hiçbir şey
 * okunmaz.
 *
 * A3d (2026-12-05): özet, yavaşlayan işlemleri de taşır (p95 > 3 sn).
 *
 * Yaptığı: gruplu özeti alır, kurum sahibine e-posta gönderir, e-posta
 * gittiyse "son özet" saatini ilerletir. Gitmezse saat ilerlemez; bir sonraki
 * saat aynı hatalar yeniden denenir.
 *
 * Ortam değişkenleri (Supabase → Edge Functions → Secrets), kurum sahibi
 * girer (PLATFORM_SETTINGS.md §3.8):
 *   HATA_OZETI_PAROLASI  — en az 32 karakter; Vault'taki `hata_ozeti_parolasi`
 *                          ile aynı
 *   HATA_OZETI_ALICI     — özetin gideceği e-posta adresi
 * E-posta, diğer fonksiyonların SMTP ayarlarıyla gider (`_shared/mailer.ts`).
 *
 * Ortak hız kapısından geçmez: kapı çağıranın kimliğine göre sayar, burada
 * kimlik yok (`functionRateLimits.test.ts` muafiyeti). Parolasız çağrı tek bir
 * karşılaştırmada reddedilir.
 */

const LOG = "[hata-ozeti]";

const grupSemasi = z.object({
  fingerprint: z.string(),
  kind: z.string(),
  sample: z.string(),
  occurrences: z.number().int(),
  people: z.number().int(),
  paths: z.array(z.string()),
  organizations: z.array(z.string()),
  app_version: z.string().nullable(),
  severity: z.enum(["kritik", "orta", "dusuk"]),
  is_new: z.boolean(),
});

const yavasSemasi = z.object({
  operation: z.string(),
  calls: z.number().int(),
  p50_ms: z.number().int().nullable(),
  p95_ms: z.number().int().nullable(),
  slow_calls: z.number().int(),
});

const ozetSemasi = z.object({
  since: z.string(),
  until: z.string(),
  groups: z.array(grupSemasi),
  // A3d: eksikse boş sayılır.
  slow: z.array(yavasSemasi).default([]),
});

function yanit(durum: number): Response {
  return new Response(null, {
    status: durum,
    headers: { "Cache-Control": "no-store" },
  });
}

Deno.serve(async request => {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }

  const parola = Deno.env.get("HATA_OZETI_PAROLASI")?.trim() ?? "";
  if (parola.length < 32) {
    console.error(`${LOG} HATA_OZETI_PAROLASI ayarlı değil ya da kısa`);
    return yanit(503);
  }
  if (!sameSecret(request.headers.get("x-orbit-ozet-parolasi") ?? "", parola)) {
    return yanit(401);
  }

  const alici = Deno.env.get("HATA_OZETI_ALICI")?.trim() ?? "";
  const mail = smtpConfig();
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!isSafeAddress(alici) || !mail || !supabaseUrl || !serviceRoleKey) {
    console.error(`${LOG} alıcı, SMTP ya da Supabase ayarı eksik`);
    return yanit(503);
  }

  const istemci = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await istemci.rpc("internal_error_digest_pending");
  if (error) {
    console.error(`${LOG} özet okunamadı: ${error.code || "kodsuz"}`);
    return yanit(500);
  }
  const ozet = ozetSemasi.safeParse(data);
  if (!ozet.success) {
    console.error(`${LOG} özet beklenen biçimde değil`);
    return yanit(500);
  }
  if (ozet.data.groups.length === 0 && ozet.data.slow.length === 0) {
    return yanit(204);
  }

  try {
    await sendMail(mail, digestMail(alici, ozet.data));
  } catch (hata) {
    // Saat ilerlemez: bir sonraki saat yeniden denenir.
    console.error(
      `${LOG} e-posta gönderilemedi: ${hata instanceof Error ? hata.message : "bilinmeyen"}`
    );
    return yanit(502);
  }

  const { error: isaretHatasi } = await istemci.rpc(
    "internal_error_digest_mark_sent",
    { sent_until: ozet.data.until }
  );
  if (isaretHatasi) {
    // E-posta gitti ama saat ilerlemedi: bir sonraki özet aynı grupları
    // yeniden gönderir. Kayıp yok, yalnız tekrar.
    console.error(
      `${LOG} saat ilerletilemedi: ${isaretHatasi.code || "kodsuz"}`
    );
    return yanit(500);
  }

  console.log(
    `${LOG} gönderildi: ${ozet.data.groups.length} grup, ${ozet.data.slow.length} yavaşlayan`
  );
  return yanit(200);
});
