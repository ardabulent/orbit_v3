import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import {
  resolveBuildFlavor,
  resolveDeploymentEnvironment,
} from "./client/src/auth/deploymentEnvironment.ts";
import {
  checkCspAllowsSupabase,
  extractCspFromVercelConfig,
} from "./client/src/lib/cspConnectSrc.ts";
import {
  contentSecurityPolicy,
  renderHeadersFile,
  renderRedirectsFile,
  renderCaddyfile,
  renderVersionFile,
  VERSION_FILE,
  type SiteVariant,
} from "./client/src/lib/hostingConfig.ts";

/**
 * Yayın derlemesi mi, hangi ortam (C1b, 2026-12-05).
 *
 * Vercel bunu `VERCEL_ENV` ile söyler. Cloudflare'in karşılığına güvenilmez
 * (belgeleri hangi değişkenin verildiği konusunda tutarsız, 2026-12-05):
 * Cloudflare panelinde kendi değişkenimiz `ORBIT_YAYIN` girilir
 * ("production" / "preview"). İkisi de yoksa paket servis edilmeyecek bir
 * derlemedir (yerel, CI).
 */
function yayinOrtami(): string | undefined {
  return process.env.VERCEL_ENV || process.env.ORBIT_YAYIN || undefined;
}

/**
 * Hata kayıtlarındaki sürüm damgası (2026-10-05): commit kimliğinin ilk 7
 * hanesi. Vercel kimliği verir; Cloudflare'de derleme sırasında git'ten
 * okunur. Yayın derlemesi değilse "yerel".
 */
function surumDamgasi(): string {
  const vercel = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7);
  if (vercel) return vercel;
  if (!process.env.ORBIT_YAYIN) return "yerel";
  try {
    const kimlik = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], {
      cwd: import.meta.dirname,
      encoding: "utf8",
    }).trim();
    return kimlik || "yerel";
  } catch (error) {
    // Sürüm damgası olmadan da paket çalışır; derleme durdurulmaz.
    console.warn(
      "[vite.config.ts] commit kimliği okunamadı, sürüm 'yerel' yazılıyor:",
      error instanceof Error ? error.message : String(error)
    );
    return "yerel";
  }
}

/**
 * Cloudflare'in `_headers` ve `_redirects` dosyalarını `hostingConfig.ts`'ten
 * üretir. Vercel derlemesinde (`VERCEL_ENV`) üretilmez: Vercel onları
 * okumaz, düz dosya olarak herkese sunardı; Vercel'in çıktısı geçiş boyunca
 * aynı kalır.
 */
function barindirmaDosyalari(variant: SiteVariant): Plugin {
  return {
    name: "orbit-barindirma-dosyalari",
    apply: "build",
    generateBundle() {
      if (process.env.VERCEL_ENV) return;
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: renderHeadersFile(variant),
      });
      this.emitFile({
        type: "asset",
        fileName: "_redirects",
        source: renderRedirectsFile(),
      });
      // Prova ortamı kendi sunucusunda Caddy ile yayınlanır (H1).
      if (variant === "prova") {
        this.emitFile({
          type: "asset",
          fileName: "Caddyfile",
          source: renderCaddyfile(variant),
        });
      }
    },
  };
}

/**
 * `surum.json`: yayındaki sürüm (`hostingConfig.ts`). Her barındırmada
 * üretilir; sağlık kontrolü canlının `main`'in gerisinde kalıp kalmadığına
 * bakar.
 */
function surumDosyasi(surum: string): Plugin {
  return {
    name: "orbit-surum-dosyasi",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: VERSION_FILE,
        source: renderVersionFile(surum),
      });
    },
  };
}

/**
 * Supabase'e önden bağlantı (2026-12-07, demo açılışı): ilk Supabase isteği
 * giriş düğmesine basılınca atılıyordu ve bağlantı kurulumu (DNS + TCP + TLS,
 * mobilde 300–450 ms) tam o anda bekletiyordu. `preconnect` bu işi giriş
 * ekranı okunurken yapar. `crossorigin`: supabase-js istekleri kimlik bilgisi
 * taşımayan CORS istekleridir; eşleşmeyen bağlantıyı tarayıcı kullanmaz.
 * Adres yoksa ya da geçersizse etiket eklenmez (demo kipi, test).
 */
function supabaseOndenBaglanti(supabaseUrl: string | undefined): Plugin {
  return {
    name: "orbit-supabase-onden-baglanti",
    transformIndexHtml() {
      if (!supabaseUrl) return [];
      let origin: string;
      try {
        origin = new URL(supabaseUrl).origin;
      } catch {
        // Geçersiz adres: etiket eklenmez, uygulama kendi hatasını gösterir.
        return [];
      }
      return [
        {
          tag: "link",
          attrs: { rel: "preconnect", href: origin, crossorigin: "" },
          injectTo: "head",
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const localEnv = loadEnv(mode, import.meta.dirname, "VITE_");

  // `jsxLocPlugin` her JSX öğesine kaynak dosya yolunu ve satır numarasını
  // `data-loc` niteliği olarak ekliyor. Geliştirmede bir öğenin hangi dosyadan
  // geldiğini görmek için değerli; üretimde karşılığı yok.
  //
  // Eklenti eskiden KOŞULSUZ ekleniyordu çünkü `plugins` dizisi
  // `defineConfig`'in dışında, `mode`'a erişimin olmadığı yerde tanımlıydı.
  // Bedeli ölçüldü (2026-09-09 kapanış taraması): üretim paketinde **1436**
  // `data-loc` niteliği, **106 kB** — 990 kB'lik paketin ~%10'u. Ayrıca
  // `client\src\componentsuth\ForgotPasswordScreen.tsx:45` gibi kaynak
  // yolları yayınlanan uygulamanın DOM'una giriyordu. Depo public olduğu için
  // bu bir sır sızıntısı değil; ama üretime taşınmasının hiçbir sebebi de yok.
  const plugins = [
    react(),
    tailwindcss(),
    ...(mode !== "production" ? [jsxLocPlugin()] : []),
  ];

  // Ortam kararı BURADA, bir kez veriliyor ve define olarak gömülüyor.
  // Çalışma zamanında yeniden çözülseydi Rollup `isDemoMode`'u katlayamaz ve
  // demo verisi üretim paketinde kalırdı (#144). Aynı mantığın iki yerde
  // yazılmaması için `resolveDeploymentEnvironment` ortak modülden geliyor —
  // K-06.
  const deploymentEnvironment = resolveDeploymentEnvironment(
    yayinOrtami() ?? localEnv.VITE_DEPLOYMENT_ENV,
    mode !== "production"
  );

  const supabaseUrl =
    (process.env.VITE_SUPABASE_URL !== undefined
      ? process.env.VITE_SUPABASE_URL
      : localEnv.VITE_SUPABASE_URL) || undefined;
  const supabaseAnonKey =
    (process.env.VITE_SUPABASE_ANON_KEY !== undefined
      ? process.env.VITE_SUPABASE_ANON_KEY
      : localEnv.VITE_SUPABASE_ANON_KEY) || undefined;

  // Üretim derlemesinde (production build) Supabase URL ve anon anahtarı zorunludur.
  // Eksik veya boş yapılandırmayla sessizce yer tutucuya düşüp ölü bir uygulamanın
  // yayınlanmasını önlemek amacıyla derleme açık bir hatayla durdurulur (K-04, v1.3-00).
  // Demo sitesi (A2): ayrı Vercel projesi, yalnız o projede ORBIT_DEMO_SITE=1.
  // Gerçek uygulamadır ve yalnız demo veritabanına bağlanabilir; canlı adresi
  // görürse `resolveBuildFlavor` derlemeyi durdurur.
  const flavor = resolveBuildFlavor({
    environment: deploymentEnvironment,
    demoSite: process.env.ORBIT_DEMO_SITE === "1",
    supabaseUrl,
    hasAnonKey: Boolean(supabaseAnonKey),
  });

  if (deploymentEnvironment === "production") {
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error(
        "[vite.config.ts] Üretim derlemesi için VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY ortam değişkenleri tanımlı olmalıdır. " +
          "Eksik yapılandırmayla ölü bir uygulamanın yayınlanmasını önlemek için build durduruldu (K-04, v1.3-00)."
      );
    }
  }

  // CSP ↔ `VITE_SUPABASE_URL` ikizi (v1.5-09).
  //
  // `vercel.json`'daki `connect-src` Supabase adresini SABİT yazıyor;
  // uygulamanın gerçekte bağlandığı adres ise bu ortam değişkeninden geliyor.
  // Ayrıştıklarında yayınlanan uygulama Supabase'e hiçbir istek yapamaz —
  // açılır, giriş ekranı görünür ve hiçbir şey çalışmaz. `AGENTS.md` kısıt 6
  // bunu yasaklıyordu ama kapısı yoktu.
  //
  // ⚠️ Kapı `VERCEL_ENV`'e bağlı, `deploymentEnvironment`'a DEĞİL — ve bu
  // ayrım ölçülerek seçildi: CI `pnpm build` koşuyor, `VERCEL_ENV` tanımsız
  // olduğu için `deploymentEnvironment` orada da "production" çözülüyor, ama
  // `VITE_SUPABASE_URL` yer tutucu (`https://placeholder.supabase.co`). Kapıyı
  // oraya bağlamak CI'ı yer tutucu yüzünden kırmızıya döndürürdü.
  //
  // `VERCEL_ENV` ise tam doğru soruyu soruyor: "bu paket gerçekten servis
  // edilecek mi?" — `ci.yml`'nin kendi yorumunun çizdiği ayrım da bu ("CI
  // derlemesi bir dağıtım değil"). Yer tutucu adlarından oluşan bir kara
  // liste kullanılmadı; kara listeler çürür.
  //
  // Bedeli açıkça yazılı: gerçek karşılaştırma CI'da KOŞMUYOR ve koşamaz,
  // çünkü gerçek değer yalnız Vercel'de var. Karşılığı iki kapı:
  // `checkCspAllowsSupabase`'in birim testi (mantık) ve `vercel.json`'ı tek
  // başına ölçen tutarlılık testi (ortam değişkeni gerekmiyor). İkisi de
  // `supabase/tests/deployment/cspMatchesSupabaseUrl.test.ts` içinde.
  // Prova ortamı (H1, 2026-12-21): `ORBIT_PROVA=1` başlıkları prova API'sine
  // açar. Demo sitesi önce gelir; prova bayrağı canlıyı açamaz, çünkü aşağıdaki
  // kapı CSP ile VITE_SUPABASE_URL'nin aynı adrese baktığını denetler.
  const siteVariant: SiteVariant = flavor.demoSite
    ? "demo"
    : process.env.ORBIT_PROVA === "1"
      ? "prova"
      : "live";

  if (process.env.VERCEL_ENV && supabaseUrl) {
    const vercelConfig = JSON.parse(
      readFileSync(path.resolve(import.meta.dirname, "vercel.json"), "utf8")
    );
    const csp = extractCspFromVercelConfig(
      vercelConfig,
      // Prova Vercel'de yayınlanmaz; vercel.json yalnız canlı ve demoyu taşır.
      siteVariant === "demo" ? "demo" : "live"
    );

    if (!csp) {
      throw new Error(
        "[vite.config.ts] vercel.json içinde Content-Security-Policy başlığı bulunamadı. " +
          "Başlık kaldırılmışsa bu bir güvenlik gerilemesidir (v1.3-07); yeniden adlandırılmışsa bu kapı güncellenmelidir."
      );
    }

    const sorun = checkCspAllowsSupabase(csp, supabaseUrl);
    if (sorun) {
      throw new Error(`[vite.config.ts] ${sorun}`);
    }
  } else if (process.env.ORBIT_YAYIN && supabaseUrl) {
    // Cloudflare derlemesi (C1b): CSP `_headers`'a `hostingConfig.ts`'ten
    // yazılır; aynı kapı oraya bakar. `vercel.json` ile aynı olduğunu
    // `hostingConfig.test.ts` zorlar.
    const sorun = checkCspAllowsSupabase(
      contentSecurityPolicy(siteVariant),
      supabaseUrl
    );
    if (sorun) {
      throw new Error(`[vite.config.ts] ${sorun}`);
    }
  }

  const surum = surumDamgasi();

  return {
    plugins: [
      ...plugins,
      barindirmaDosyalari(siteVariant),
      supabaseOndenBaglanti(flavor.demoMode ? undefined : supabaseUrl),
      surumDosyasi(surum),
    ],
    define: {
      __ORBIT_DEPLOYMENT_ENV__: JSON.stringify(deploymentEnvironment),
      // Hata kayıtlarında hangi yayının çalıştığını söyler (2026-10-05).
      // `surum.json` ile aynı değer.
      __ORBIT_APP_VERSION__: JSON.stringify(surum),
      __ORBIT_DEMO_MODE__: JSON.stringify(flavor.demoMode),
      __ORBIT_DEMO_SITE__: JSON.stringify(flavor.demoSite),
    },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "client", "src"),
        "@assets": path.resolve(import.meta.dirname, "attached_assets"),
      },
    },
    envDir: path.resolve(import.meta.dirname),
    root: path.resolve(import.meta.dirname, "client"),
    publicDir: path.resolve(import.meta.dirname, "client", "public"),
    build: {
      outDir: path.resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
    },
    server: {
      host: true,
      fs: {
        strict: true,
        deny: ["**/.*"],
      },
    },
  };
});
