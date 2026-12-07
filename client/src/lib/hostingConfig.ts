import {
  DEMO_SUPABASE_REF,
  LIVE_SUPABASE_REF,
} from "../auth/deploymentEnvironment.ts";

/**
 * Barındırma ayarının tek kaynağı (C1b, 2026-12-05).
 *
 * Güvenlik başlıkları ve bilinen yollar burada yazılır; barındırmanın kendi
 * dosyaları bundan üretilir:
 *
 *   - Cloudflare Workers: derleme `dist/_headers` ve `dist/_redirects`
 *     dosyalarını bu modülden üretir (`vite.config.ts`).
 *   - Vercel (geçiş bitene kadar): `vercel.json` elle yazılı kalır; ikisinin
 *     aynı olduğunu `supabase/tests/deployment/hostingConfig.test.ts` zorlar.
 *
 * Kendi sunucumuza geçilirse (Hetzner, `ALTYAPI.md`) aynı kaynaktan nginx
 * ayarı üretilir; başlıklar bir sağlayıcının dosya biçimine bağlı kalmaz
 * (`AGENTS.md` kısıt 6).
 *
 * `vite.config.ts` Node tarafında bu dosyayı import eder: `import.meta.env`'e
 * dokunan hiçbir şey buraya giremez.
 */

export type SiteVariant = "live" | "demo";

/**
 * Adres çubuğuna yazıldığında uygulamayı açması gereken yollar (kök hariç).
 * Geri kalan her yol gerçek 404 alır (#146: her yolu uygulamaya gönderen
 * kalıp olmayan sayfaya da 200 döndürüyordu). `App.tsx`'teki rota listesiyle
 * ikizdir; `compilerBlindTwins.test.ts` zorlar.
 */
export const SPA_ROUTES = [
  "sifre-sifirla",
  "sifre-belirle",
  "platform",
  // U5a (2026-12-07): girişsiz form, `/form?k=<anahtar>`.
  "form",
  // U5b (2026-12-07): başvuru durumu, `/basvuru`.
  "basvuru",
  "404",
] as const;

/**
 * Canlı ve demo sitesinin CSP'si. Fark yalnız Supabase adresidir: canlı
 * yalnız canlı veritabanına, demo yalnız demo veritabanına bağlanabilir
 * (A2, 2026-12-04; `cspConnectSrc.ts`).
 */
export function contentSecurityPolicy(variant: SiteVariant): string {
  const ref = variant === "demo" ? DEMO_SUPABASE_REF : LIVE_SUPABASE_REF;
  const host = `${ref}.supabase.co`;
  return [
    "default-src 'self'",
    // A4: Cloudflare Turnstile betiği ve çerçevesi.
    "script-src 'self' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' https://${host} wss://${host}`,
    // A4: Turnstile. U4a (2026-12-07): sınıf kaynakları — YouTube yalnız
    // gizlilik kipiyle, Drive ve Google dokümanlarının önizlemesi. Oynatma
    // adresini sunucu kurar (`internal_resource_embed_url`).
    "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://drive.google.com https://docs.google.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/** Her yanıtta gönderilen başlıklar (CSP hariç). */
export const SECURITY_HEADERS: readonly (readonly [string, string])[] = [
  ["X-Frame-Options", "DENY"],
  ["X-Content-Type-Options", "nosniff"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  [
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  ],
];

/**
 * Vercel bu başlığı kendiliğinden ekler (`vercel.json`'da yok); değer canlı
 * siteden okundu (2026-12-05). Cloudflare eklemez, `_headers`'a yazılır.
 */
export const HSTS_HEADER = [
  "Strict-Transport-Security",
  "max-age=63072000; includeSubDomains; preload",
] as const;

/** `/assets/` altındaki dosyaların adı içeriğinin özetini taşır: değişmez. */
export const ASSET_CACHE_CONTROL = "public, max-age=31536000, immutable";

const URETILDI =
  "# Üretildi: client/src/lib/hostingConfig.ts. Elle düzenlemeyin.";

/**
 * Yayındaki sürümü söyleyen dosya (C1b, 2026-12-05). Derleme her barındırmada
 * üretir; sağlık kontrolü her sabah okur ve `main`'deki son commit'le
 * karşılaştırır. Derleme kırılırsa site kapanmaz, eski sürümde kalır; bunu
 * başka hiçbir bekçi görmez (Vercel demosu haftalarca eski kaldı).
 * İçindeki commit kimliği zaten hata kayıtlarında ve pakette açık.
 */
export const VERSION_FILE = "surum.json";

export function renderVersionFile(surum: string): string {
  return `${JSON.stringify({ surum })}\n`;
}

/** Cloudflare `_headers` dosyası. */
export function renderHeadersFile(variant: SiteVariant): string {
  const herYanit = [
    ...SECURITY_HEADERS,
    HSTS_HEADER,
    ["Content-Security-Policy", contentSecurityPolicy(variant)] as const,
  ];
  return [
    URETILDI,
    "/*",
    ...herYanit.map(([ad, deger]) => `  ${ad}: ${deger}`),
    "",
    "/assets/*",
    `  Cache-Control: ${ASSET_CACHE_CONTROL}`,
    "",
  ].join("\n");
}

/**
 * Cloudflare `_redirects` dosyası: bilinen yollar uygulamayı açar.
 *
 * ⚠️ Hedef `/`, `/index.html` DEĞİL. Cloudflare `/index.html`'i `/`'a 307 ile
 * yönlendiriyor; hedef `/index.html` olunca `/sifre-belirle` adresi ana
 * sayfaya atılıyor ve şifre sıfırlama bağlantısı kırılıyordu (yerelde
 * ölçüldü, 2026-12-05).
 */
export function renderRedirectsFile(): string {
  return [URETILDI, ...SPA_ROUTES.map(yol => `/${yol} / 200`), ""].join("\n");
}
