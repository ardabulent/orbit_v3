/**
 * Demo sitesinin kapısı (GH7, kurum sahibi 2026-12-07): "demo sitesine bir
 * login paneli yapalım, login şifresi ve adı olan demo'ya erişebilsin,
 * demonun login ekranı da dahil". Seçim: herkese tek ortak ad ve şifre.
 *
 * Cloudflare `orbit-demo` Worker'ı önce bu kapıyı çalıştırır
 * (`cloudflare/demo-kapisi.ts`); geçerli kapı çerezi olmayan istek hiçbir
 * dosyayı (uygulama paketi dahil) alamaz, kapı sayfasını görür.
 *
 * Ad, şifre ve imza anahtarı Worker sırrıdır (Cloudflare paneli, kurum
 * sahibi girer); depoda ve pakette yoktur. Sırlardan biri eksikse kapı
 * KAPALI kalır (fail-closed). Çerez imzası şifreye bağlıdır: şifre
 * değişince eski çerezlerin hepsi düşer.
 *
 * Yalnız Web Crypto kullanır; hem Worker'da hem testte (Node) çalışır.
 */

export const GATE_COOKIE = "orbit_demo_kapi";
export const GATE_PATH = "/demo-kapisi";
/** Kapı çerezi bir hafta geçerli. */
export const GATE_TTL_SECONDS = 7 * 24 * 60 * 60;
/** Kapı dışında kalan yollar: sağlık kontrolü sürümü okur. */
export const GATE_OPEN_PATHS = new Set(["/surum.json"]);

export type GateSecrets = {
  user?: string;
  password?: string;
  signingKey?: string;
};

export function gateConfigured(s: GateSecrets): s is Required<GateSecrets> {
  return Boolean(
    s.user && s.password && s.signingKey && s.signingKey.length >= 32
  );
}

const encoder = new TextEncoder();

async function hmacHex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(message)
  );
  return [...new Uint8Array(mac)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Uzunluktan bağımsız, sabit süreli karşılaştırma (iki HMAC üzerinden). */
async function sameSecret(
  key: string,
  given: string,
  expected: string
): Promise<boolean> {
  const [a, b] = await Promise.all([
    hmacHex(key, `karsilastir:${given}`),
    hmacHex(key, `karsilastir:${expected}`),
  ]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Ad büyük/küçük harf ve baş/son boşluk duyarsız. Türkçe küçültmede "I"
 * noktasız "ı" olur ("ORBIT" → "orbıt"); ı ile i aynı sayılır ki telefon
 * klavyesinin büyük harfi girişi bozmasın. Şifre birebir karşılaştırılır.
 */
const normalizeUser = (value: string) =>
  value.trim().toLocaleLowerCase("tr").replace(/ı/g, "i");

export async function credentialsMatch(
  s: Required<GateSecrets>,
  user: string,
  password: string
): Promise<boolean> {
  const [okUser, okPassword] = await Promise.all([
    sameSecret(s.signingKey, normalizeUser(user), normalizeUser(s.user)),
    sameSecret(s.signingKey, password, s.password),
  ]);
  return okUser && okPassword;
}

/** Çerez değeri: `<bitiş saniyesi>.<imza>`; imza ad + şifreye bağlı. */
export async function issueToken(
  s: Required<GateSecrets>,
  nowSeconds: number
): Promise<string> {
  const exp = nowSeconds + GATE_TTL_SECONDS;
  const sig = await hmacHex(s.signingKey, `${exp}|${s.user}|${s.password}`);
  return `${exp}.${sig}`;
}

export async function tokenValid(
  s: Required<GateSecrets>,
  token: string | null,
  nowSeconds: number
): Promise<boolean> {
  if (!token) return false;
  const match = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const exp = Number(match[1]);
  if (!(exp > nowSeconds) || exp > nowSeconds + GATE_TTL_SECONDS + 60) {
    return false;
  }
  const expected = await hmacHex(
    s.signingKey,
    `${exp}|${s.user}|${s.password}`
  );
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ match[2].charCodeAt(i);
  }
  return diff === 0;
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export function gateCookie(token: string): string {
  return `${GATE_COOKIE}=${token}; Max-Age=${GATE_TTL_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

/** Kapı sayfasının güvenlik başlıkları: hiçbir dış kaynak, çerçeve yok. */
export const GATE_PAGE_HEADERS: Record<string, string> = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string
  );

/** ORBIT sembolü (`client/public/orbit-icon.svg` ile aynı yol; satır içi, CSP gerektirmez). */
const ORBIT_ICON_PATH =
  "M 241 51 L 215 51 L 188 58 L 169 69 L 152 85 L 152 87 L 159 84 L 178 79 L 201 80 L 227 88 L 249 101 L 262 112 L 281 137 L 291 159 L 298 184 L 301 215 L 299 243 L 294 266 L 284 291 L 270 313 L 248 336 L 227 351 L 205 361 L 205 363 L 228 360 L 257 350 L 282 335 L 302 317 L 317 298 L 332 270 L 339 250 L 345 219 L 346 186 L 343 161 L 334 129 L 323 107 L 311 90 L 285 67 L 262 56 Z M 146 5 L 119 9 L 92 19 L 64 37 L 45 56 L 28 80 L 18 101 L 12 119 L 6 149 L 5 178 L 10 216 L 17 238 L 30 263 L 41 278 L 52 289 L 68 301 L 89 311 L 110 316 L 137 316 L 163 309 L 184 297 L 200 282 L 200 280 L 197 280 L 190 284 L 175 288 L 157 288 L 132 282 L 105 268 L 82 247 L 71 231 L 59 205 L 53 181 L 51 166 L 52 126 L 57 103 L 70 72 L 85 50 L 103 32 L 126 16 L 146 7 Z M 240 110 L 223 100 L 215 98 L 228 119 L 236 143 L 240 171 L 240 204 L 236 234 L 230 255 L 223 270 L 209 290 L 187 310 L 159 324 L 136 329 L 106 328 L 78 320 L 64 313 L 47 301 L 30 284 L 17 266 L 11 254 L 9 254 L 12 265 L 24 290 L 40 312 L 54 326 L 75 341 L 104 354 L 134 360 L 158 360 L 182 356 L 206 348 L 232 333 L 255 312 L 272 287 L 282 262 L 287 238 L 288 207 L 282 171 L 272 146 L 258 126 Z M 273 24 L 247 13 L 224 8 L 196 7 L 171 11 L 139 23 L 119 35 L 98 54 L 87 68 L 75 90 L 66 119 L 63 146 L 64 169 L 70 198 L 79 220 L 90 237 L 111 257 L 136 269 L 121 242 L 113 211 L 111 185 L 112 158 L 119 119 L 130 94 L 138 82 L 155 64 L 172 52 L 196 42 L 217 38 L 240 38 L 269 45 L 284 52 L 303 65 L 328 92 L 340 114 L 342 114 L 333 88 L 318 63 L 295 39 Z";

const TANITIM_URL = "https://orbitk12.com/";

/**
 * Kapı sayfası: tek dosya, satır içi stil, betik yok. `problem` verildiyse
 * formun üstünde yazar. `closed` ise (sırlar eksik) form gösterilmez.
 * Görünüm tanıtım sayfasıyla aynı aile (2026-12-07): gökyüzü zemini, gerçek
 * logo, koyu yuvarlak düğme. Yazı tipi sistemin (CSP dış kaynağa kapalı).
 */
export function renderGatePage(options: {
  problem?: string | null;
  closed?: boolean;
  userValue?: string;
}): string {
  const problem = options.problem
    ? `<p class="hata" role="alert">${escapeHtml(options.problem)}</p>`
    : "";
  const form = options.closed
    ? `<p class="hata" role="alert">Demo şu anda kapalı. Erişim için <a href="mailto:destek@orbitk12.com">destek@orbitk12.com</a> adresine yazın.</p>`
    : `<form method="post" action="${GATE_PATH}" autocomplete="on">
        ${problem}
        <label>Kullanıcı adı<input name="ad" autocomplete="username" required maxlength="80" value="${escapeHtml(options.userValue ?? "")}"></label>
        <label>Şifre<input name="sifre" type="password" autocomplete="current-password" required maxlength="200"></label>
        <button type="submit">Demoya gir</button>
      </form>`;
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#9cc1e7">
<title>ORBIT Demo · Giriş</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#172033;background:#f4e6da linear-gradient(180deg,#9cc1e7 0%,#b7d5f1 38%,#dde3ec 70%,#f4e6da 100%) no-repeat fixed}
main{width:100%;max-width:420px}
.kart{background:#fff;border-radius:24px;padding:32px 28px 28px;border:1px solid rgba(255,255,255,.8);box-shadow:0 30px 70px -30px rgba(23,32,51,.45)}
.marka{display:flex;align-items:center;gap:12px}
.marka svg{width:34px;height:36px;flex:none}
.ad{font-weight:800;font-size:21px;letter-spacing:-.04em;line-height:1}
.alt{font-size:10px;font-weight:700;letter-spacing:.18em;color:#2563eb;margin-top:4px}
h1{font-size:24px;letter-spacing:-.03em;margin:26px 0 6px;line-height:1.2}
p.aciklama{margin:0 0 20px;color:#4b5263;font-size:14.5px;line-height:1.55}
label{display:block;font-size:13px;font-weight:700;color:#2f3a4f;margin-bottom:14px}
input{display:block;width:100%;margin-top:6px;height:48px;border:1px solid #d8d0c6;border-radius:12px;padding:0 14px;font-size:16px;color:#172033;background:#fff}
input:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 4px rgba(37,99,235,.14)}
button{width:100%;height:50px;border:0;border-radius:999px;background:#172033;color:#fff;font-size:15px;font-weight:700;cursor:pointer;margin-top:6px;box-shadow:0 10px 24px -12px rgba(23,32,51,.6)}
button:hover{background:#24324f}
button:focus-visible{outline:2px solid #2563eb;outline-offset:3px}
.hata{background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:600;margin:0 0 14px}
.not{margin:18px 0 0;font-size:12px;color:#747b8a;text-align:center}
.not a,.hata a{color:#1d4ed8;font-weight:600}
.geri{display:block;margin-top:18px;text-align:center;font-size:14px;font-weight:600;color:#2f3a4f;text-decoration:none}
.geri:hover{color:#172033;text-decoration:underline}
</style>
</head>
<body>
<main>
  <div class="kart">
    <div class="marka"><svg viewBox="0 0 352 372" aria-hidden="true"><path fill="#172033" fill-rule="evenodd" d="${ORBIT_ICON_PATH}"/></svg><div><div class="ad">ORBIT</div><div class="alt">EDUCATION · DEMO</div></div></div>
    <h1>Demo girişi</h1>
    <p class="aciklama">Size verilen kullanıcı adı ve şifreyle demoya girin. Demo örnek veriyle çalışır ve her gece sıfırlanır.</p>
    ${form}
    <p class="not">Gerçek kişi bilgisi girmeyin. Erişim için: <a href="mailto:destek@orbitk12.com">destek@orbitk12.com</a></p>
  </div>
  <a class="geri" href="${TANITIM_URL}">← ORBIT'i tanıyın</a>
</main>
</body>
</html>`;
}
