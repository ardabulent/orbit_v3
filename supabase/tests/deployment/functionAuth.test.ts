import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pickApiKey } from "../../functions/_shared/apiKeys";
import { tokenRejection } from "../../functions/_shared/tokenCheck";

/**
 * C2c (2026-12-12): sunucu fonksiyonları yeni tip anahtarı tercih eder ve
 * platformun jeton denetimine (`verify_jwt`) yaslanmaz.
 *
 * `verify_jwt` yalnız eski JWT gizli anahtarını tanıdığı için imza anahtarı
 * yenilenince fonksiyonları kırar; bu yüzden hepsinde kapalı. Güvenlik sınırı
 * fonksiyonun içindedir ve buradaki testler onu zorlar: oturumla çağrılan her
 * fonksiyon jetonu, yönetici (service) istemcisini kurmadan önce doğrular.
 */

const kok = path.resolve(import.meta.dirname, "..", "..", "functions");
const config = readFileSync(
  path.resolve(import.meta.dirname, "..", "..", "config.toml"),
  "utf8"
);

/** Oturumsuz çağrılması tasarım gereği olanlar ve kendi kapıları. */
const OTURUMSUZ: Record<string, string> = {
  "form-public": "girişsiz form: robot doğrulaması + hız sınırı",
  "request-password-reset":
    "şifremi unuttum: robot doğrulaması + SQL hız sınırı",
  "first-login": "ilk giriş: robot doğrulaması + hız sınırı",
  saglik: "sağlık adresi: veri döndürmez, yazmaz",
  "hata-ozeti": "zamanlanmış iş: Vault'taki ortak parola",
};

const fonksiyonlar = readdirSync(kok)
  .filter(ad => !ad.startsWith("_") && !ad.startsWith("."))
  .filter(ad => existsSync(path.join(kok, ad, "index.ts")));

describe("pickApiKey", () => {
  it("prefers the new default secret key", () => {
    expect(
      pickApiKey(
        '{"default":"sb_secret_yeni","yedek":"sb_secret_x"}',
        "eyJ-eski"
      )
    ).toBe("sb_secret_yeni");
  });

  it("falls back to the legacy key when the new one is missing or broken", () => {
    expect(pickApiKey(undefined, "eyJ-eski")).toBe("eyJ-eski");
    expect(pickApiKey("", "eyJ-eski")).toBe("eyJ-eski");
    expect(pickApiKey("{bozuk", "eyJ-eski")).toBe("eyJ-eski");
    expect(pickApiKey('["sb_secret_x"]', "eyJ-eski")).toBe("eyJ-eski");
    expect(pickApiKey('{"baska":"sb_secret_x"}', "eyJ-eski")).toBe("eyJ-eski");
    expect(pickApiKey('{"default":"  "}', "eyJ-eski")).toBe("eyJ-eski");
  });

  it("returns undefined when there is no key at all (the function answers 503)", () => {
    expect(pickApiKey(null, null)).toBeUndefined();
    expect(pickApiKey("{}", "  ")).toBeUndefined();
  });
});

describe("every function reads its keys through pickApiKey", () => {
  it.each(fonksiyonlar)("%s", ad => {
    const kaynak = readFileSync(path.join(kok, ad, "index.ts"), "utf8");
    const ciplak = kaynak.match(
      /(?<!\(\n\s*Deno\.env\.get\("SUPABASE_(?:SECRET|PUBLISHABLE)_KEYS"\),\n\s*)Deno\.env\.get\("SUPABASE_(?:SERVICE_ROLE|ANON)_KEY"\)/g
    );
    expect(ciplak ?? []).toEqual([]);
  });
});

describe("no function leans on the platform's verify_jwt", () => {
  it.each(fonksiyonlar)("%s has verify_jwt = false", ad => {
    const bolum = config.match(
      new RegExp(`\\[functions\\.${ad}\\]\\s*\\nverify_jwt = (true|false)`)
    );
    expect(bolum?.[1]).toBe("false");
  });
});

describe("every signed-in function checks the token before the service client", () => {
  const oturumlu = fonksiyonlar.filter(ad => !(ad in OTURUMSUZ));

  it("the public list only names existing functions", () => {
    for (const ad of Object.keys(OTURUMSUZ)) expect(fonksiyonlar).toContain(ad);
    expect(oturumlu.length).toBeGreaterThanOrEqual(12);
  });

  it.each(oturumlu)("%s", ad => {
    const kaynak = readFileSync(path.join(kok, ad, "index.ts"), "utf8");
    const jetonYok = kaynak.indexOf('{ error: "unauthorized" }, 401');
    const dogrulama = kaynak.indexOf(".auth.getUser(");
    const servis = kaynak.search(
      /createClient\(\s*supabaseUrl,\s*serviceRoleKey/
    );
    expect(jetonYok, "jetonsuz istek 401 almalı").toBeGreaterThan(-1);
    expect(dogrulama, "jeton auth.getUser ile doğrulanmalı").toBeGreaterThan(
      jetonYok
    );
    expect(servis, "service istemcisi doğrulamadan sonra").toBeGreaterThan(
      dogrulama
    );
  });
});

/**
 * 2026-12-26: jetonu reddedilen istek 401 alır (eskiden 403). Kimlik servisi
 * yanıt vermiyorsa 503; ikisinde de istek geri çevrilir.
 */
describe("tokenRejection", () => {
  it("answers 401 for a rejected or missing user", () => {
    const yetkisiz = { status: 401, error: "unauthorized" };
    expect(tokenRejection(null)).toEqual(yetkisiz);
    expect(tokenRejection({ status: 401, name: "AuthApiError" })).toEqual(
      yetkisiz
    );
    expect(tokenRejection({ status: 403, code: "bad_jwt" })).toEqual(yetkisiz);
    expect(
      tokenRejection({ status: 400, name: "AuthSessionMissingError" })
    ).toEqual(yetkisiz);
  });

  it("answers 503 when the auth service itself fails", () => {
    const servis = { status: 503, error: "service_unavailable" };
    expect(tokenRejection({ status: 500 })).toEqual(servis);
    expect(
      tokenRejection({ status: 0, name: "AuthRetryableFetchError" })
    ).toEqual(servis);
    expect(tokenRejection(new Error("fetch failed"))).toEqual(servis);
    expect(tokenRejection("tuhaf")).toEqual(servis);
  });
});

describe("every signed-in function answers a rejected token through tokenRejection", () => {
  const oturumlu = fonksiyonlar.filter(ad => !(ad in OTURUMSUZ));
  it.each(oturumlu)("%s", ad => {
    const kaynak = readFileSync(path.join(kok, ad, "index.ts"), "utf8");
    const dogrulama = kaynak.indexOf(".auth.getUser(");
    const sonrasi = kaynak.slice(dogrulama, dogrulama + 400);
    expect(sonrasi).toContain("tokenRejection(userError)");
    expect(sonrasi).not.toContain('{ error: "forbidden" }, 403');
  });
});
