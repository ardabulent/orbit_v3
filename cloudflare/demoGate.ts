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

/**
 * Kapı sayfası: tek dosya, satır içi stil, betik yok. `problem` verildiyse
 * formun üstünde yazar. `closed` ise (sırlar eksik) form gösterilmez.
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
    ? `<p class="hata" role="alert">Demo şu anda kapalı. Erişim için ORBIT ekibiyle iletişime geçin.</p>`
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
<title>ORBIT Demo · Giriş</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:#0f172a;color:#0f172a}
.kart{width:100%;max-width:400px;background:#fff;border-radius:24px;padding:28px;box-shadow:0 24px 60px rgba(2,6,23,.35)}
.marka{display:flex;align-items:center;gap:10px}
.kare{width:40px;height:40px;border-radius:12px;background:#020617;display:grid;place-items:center;color:#fff;font-weight:800;font-size:18px;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
.ad{font-weight:800;font-size:20px;letter-spacing:-.04em}
.alt{font-size:9px;font-weight:700;letter-spacing:.16em;color:#2563eb;text-transform:uppercase;margin-top:-2px}
h1{font-size:22px;letter-spacing:-.03em;margin:22px 0 6px}
p.aciklama{margin:0 0 18px;color:#64748b;font-size:14px;line-height:1.5}
label{display:block;font-size:13px;font-weight:700;color:#475569;margin-bottom:12px}
input{display:block;width:100%;margin-top:6px;height:46px;border:1px solid #e2e8f0;border-radius:12px;padding:0 12px;font-size:16px}
input:focus{outline:none;border-color:#60a5fa;box-shadow:0 0 0 4px #eff6ff}
button{width:100%;height:48px;border:0;border-radius:12px;background:#0f172a;color:#fff;font-size:15px;font-weight:700;cursor:pointer;margin-top:4px}
button:hover{background:#1e293b}
.hata{background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:600;margin:0 0 14px}
.not{margin-top:16px;font-size:12px;color:#94a3b8;text-align:center}
</style>
</head>
<body>
<main class="kart">
  <div class="marka"><div class="kare" aria-hidden="true">O</div><div><div class="ad">ORBIT</div><div class="alt">Education · Demo</div></div></div>
  <h1>Demo girişi</h1>
  <p class="aciklama">Size verilen kullanıcı adı ve şifreyle demoya girin. Demo örnek veriyle çalışır ve her gece sıfırlanır.</p>
  ${form}
  <p class="not">Gerçek kişi bilgisi girmeyin.</p>
</main>
</body>
</html>`;
}
