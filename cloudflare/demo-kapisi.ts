/**
 * `orbit-demo` Worker'ının girişi (GH7, 2026-12-07): demo sitesinin önündeki
 * kapı. Mantık ve sayfa `demoGate.ts`'te (testli).
 *
 * Sırlar (Cloudflare → orbit-demo → Settings → Variables and secrets,
 * kurum sahibi girer): DEMO_KAPI_AD, DEMO_KAPI_SIFRE, DEMO_KAPI_IMZA (en az
 * 32 karakter rastgele). Biri eksikse kapı kapalı kalır.
 */
import {
  GATE_COOKIE,
  GATE_OPEN_PATHS,
  GATE_PAGE_HEADERS,
  GATE_PATH,
  credentialsMatch,
  gateConfigured,
  gateCookie,
  issueToken,
  readCookie,
  renderGatePage,
  tokenValid,
} from "./demoGate";

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  DEMO_KAPI_AD?: string;
  DEMO_KAPI_SIFRE?: string;
  DEMO_KAPI_IMZA?: string;
};

const page = (
  html: string,
  status: number,
  extra: Record<string, string> = {}
) =>
  new Response(html, { status, headers: { ...GATE_PAGE_HEADERS, ...extra } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (GATE_OPEN_PATHS.has(url.pathname)) return env.ASSETS.fetch(request);

    const secrets = {
      user: env.DEMO_KAPI_AD,
      password: env.DEMO_KAPI_SIFRE,
      signingKey: env.DEMO_KAPI_IMZA,
    };
    if (!gateConfigured(secrets)) {
      return page(renderGatePage({ closed: true }), 503);
    }
    const now = Math.floor(Date.now() / 1000);

    if (url.pathname === GATE_PATH && request.method === "POST") {
      const form = await request.formData().catch(() => null);
      const user = String(form?.get("ad") ?? "").slice(0, 80);
      const password = String(form?.get("sifre") ?? "").slice(0, 200);
      if (form && (await credentialsMatch(secrets, user, password))) {
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/",
            "Set-Cookie": gateCookie(await issueToken(secrets, now)),
            "Cache-Control": "no-store",
          },
        });
      }
      // Kaba deneme yavaşlasın; kim olduğu ya da ne yazdığı loga yazılmaz.
      await new Promise(resolve => setTimeout(resolve, 800));
      return page(
        renderGatePage({
          problem: "Kullanıcı adı ya da şifre hatalı.",
          userValue: user,
        }),
        401
      );
    }

    const token = readCookie(request.headers.get("cookie"), GATE_COOKIE);
    if (await tokenValid(secrets, token, now)) {
      if (url.pathname === GATE_PATH) {
        return Response.redirect(new URL("/", url).toString(), 303);
      }
      return env.ASSETS.fetch(request);
    }
    return page(renderGatePage({}), 401);
  },
};
