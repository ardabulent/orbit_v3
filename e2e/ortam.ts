/**
 * Uçtan uca testlerin bağlandığı yerel Supabase (T1, 2026-12-11).
 *
 * Testler YALNIZ yerel yığına bağlanır: boş veritabanı + `pnpm yerel:tohum`.
 * Adres yerel değilse burada durulur. Gerekçe: depodaki `.env` canlı
 * Supabase adresini taşıyor; vitest'in 2026-09-30'da yaşadığı "test canlıya
 * istek attı" olayının (bkz. vitest.config.ts) uçtan uca karşılığı burada
 * kapanır. Tarayıcı tarafındaki ikinci kapı `nobetci.ts`'te: yerel olmayan
 * her istek engellenir ve testi düşürür.
 */
import { execSync } from "node:child_process";

export const UYGULAMA_ADRESI = "http://127.0.0.1:5173";

/** Tohumun bütün hesaplara verdiği şifre (README → Yerel kurulum). */
export const SIFRE = process.env.ORBIT_YEREL_SIFRE || "Yerel-Orbit-2026";

export function yerelMi(adres: string): boolean {
  try {
    const { protocol, hostname } = new URL(adres);
    return (
      protocol === "http:" &&
      (hostname === "127.0.0.1" || hostname === "localhost")
    );
  } catch {
    return false;
  }
}

function statusOku(): Record<string, string> {
  const cli = process.env.SUPABASE_CLI || "npx --yes supabase";
  let cikti: string;
  try {
    cikti = execSync(`${cli} status -o env`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (hata) {
    throw new Error(
      "[e2e] `supabase status` çalışmadı. Yerel yığın ayakta mı (`supabase start`)? " +
        "CLI başka bir yoldaysa SUPABASE_CLI ile verin. Ayrıntı: " +
        String((hata as Error).message).slice(0, 300),
      { cause: hata }
    );
  }
  return Object.fromEntries(
    cikti
      .split(/\r?\n/)
      .map(satir => satir.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter((e): e is RegExpMatchArray => e !== null)
      .map(e => [e[1], e[2]])
  );
}

let onbellek: { apiUrl: string; anonKey: string } | null = null;

/** Yerel API adresi ve yayımlanabilir anahtar; ortamdan ya da CLI'dan. */
export function yerelSupabase(): { apiUrl: string; anonKey: string } {
  if (onbellek) return onbellek;
  let apiUrl = process.env.E2E_SUPABASE_URL;
  let anonKey = process.env.E2E_SUPABASE_ANON_KEY;
  if (!apiUrl || !anonKey) {
    const degerler = statusOku();
    apiUrl = degerler.API_URL;
    anonKey = degerler.ANON_KEY || degerler.PUBLISHABLE_KEY;
  }
  if (!apiUrl || !anonKey) {
    throw new Error("[e2e] Yerel API adresi ya da anahtar okunamadı.");
  }
  if (!yerelMi(apiUrl)) {
    throw new Error(
      `[e2e] ${apiUrl} yerel bir adres değil. Uçtan uca testler yalnız yerel veritabanına bağlanır.`
    );
  }
  onbellek = { apiUrl, anonKey };
  return onbellek;
}
