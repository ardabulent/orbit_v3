import { createClient, z } from "../_shared/deps.ts";
import { digestMail, sameSecret } from "../_shared/errorDigestMail.ts";
import { weeklyQueryMail } from "../_shared/weeklyQueryMail.ts";
import { isSafeAddress } from "../_shared/mailMessage.ts";
import { sendMail, smtpConfig } from "../_shared/mailer.ts";
import { pickApiKey } from "../_shared/apiKeys.ts";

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
 * A3e (2026-12-05): `{"rapor":"haftalik-sorgu"}` gövdesiyle haftalık yavaş
 * sorgu özeti (`orbit-haftalik-sorgu`, pazartesi 09:07). Aynı parola ve alıcı.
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
  // D1: sistem sağlığı; eksikse boş sayılır.
  health: z.array(z.string()).default([]),
});

function istemciKur(url: string, anahtar: string) {
  return createClient(url, anahtar, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Istemci = ReturnType<typeof istemciKur>;

const govdeSemasi = z.object({
  rapor: z.enum(["haftalik-sorgu"]).optional(),
});

const sorguSemasi = z.object({
  query: z.string(),
  role: z.string(),
  calls: z.number().int(),
  mean_ms: z.number(),
  total_ms: z.number(),
  share: z.number(),
});

const haftalikSemasi = z.object({
  since: z.string(),
  until: z.string(),
  first: z.boolean(),
  total_ms: z.number(),
  queries: z.array(sorguSemasi),
});

/**
 * Haftalık yavaş sorgu özeti (A3e): listeyi alır, e-postayı gönderir, sonra
 * fotoğrafı yeniler. E-posta gitmezse fotoğraf yenilenmez; ertesi hafta iki
 * haftalık fark gelir.
 */
async function haftalikSorguOzeti(
  istemci: Istemci,
  mail: NonNullable<ReturnType<typeof smtpConfig>>,
  alici: string
): Promise<Response> {
  const { data, error } = await istemci.rpc("internal_weekly_query_report");
  if (error) {
    console.error(`${LOG} haftalık rapor okunamadı: ${error.code || "kodsuz"}`);
    return yanit(500);
  }
  const rapor = haftalikSemasi.safeParse(data);
  if (!rapor.success) {
    console.error(`${LOG} haftalık rapor beklenen biçimde değil`);
    return yanit(500);
  }

  try {
    await sendMail(mail, weeklyQueryMail(alici, rapor.data));
  } catch (hata) {
    console.error(
      `${LOG} haftalık e-posta gönderilemedi: ${hata instanceof Error ? hata.message : "bilinmeyen"}`
    );
    return yanit(502);
  }

  const { error: fotoHatasi } = await istemci.rpc(
    "internal_weekly_query_snapshot_save"
  );
  if (fotoHatasi) {
    // E-posta gitti ama fotoğraf yenilenmedi: ertesi hafta iki haftalık fark.
    console.error(
      `${LOG} fotoğraf yenilenemedi: ${fotoHatasi.code || "kodsuz"}`
    );
    return yanit(500);
  }

  console.log(`${LOG} haftalık gönderildi: ${rapor.data.queries.length} sorgu`);
  return yanit(200);
}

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
  const serviceRoleKey = pickApiKey(
    Deno.env.get("SUPABASE_SECRET_KEYS"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  );
  if (!isSafeAddress(alici) || !mail || !supabaseUrl || !serviceRoleKey) {
    console.error(`${LOG} alıcı, SMTP ya da Supabase ayarı eksik`);
    return yanit(503);
  }

  const istemci = istemciKur(supabaseUrl, serviceRoleKey);

  // Hangi rapor: boş gövde saatlik hata özeti, `{"rapor":"haftalik-sorgu"}`
  // haftalık yavaş sorgu özeti (A3e). Gövdeyi yalnız veritabanının
  // zamanlanmış işi yazar; yine de şemayla doğrulanır.
  const govde = govdeSemasi.safeParse(await request.json().catch(() => ({})));
  if (!govde.success) return yanit(400);
  if (govde.data.rapor === "haftalik-sorgu") {
    return await haftalikSorguOzeti(istemci, mail, alici);
  }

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
  if (
    ozet.data.groups.length === 0 &&
    ozet.data.slow.length === 0 &&
    ozet.data.health.length === 0
  ) {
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
    { sent_until: ozet.data.until, health_sent: ozet.data.health.length > 0 }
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
    `${LOG} gönderildi: ${ozet.data.groups.length} grup, ${ozet.data.slow.length} yavaşlayan, ${ozet.data.health.length} sağlık`
  );
  return yanit(200);
});
