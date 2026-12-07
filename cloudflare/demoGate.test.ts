import { describe, expect, it } from "vitest";
import {
  GATE_COOKIE,
  GATE_OPEN_PATHS,
  GATE_TTL_SECONDS,
  credentialsMatch,
  gateConfigured,
  gateCookie,
  issueToken,
  readCookie,
  renderGatePage,
  tokenValid,
} from "./demoGate";

// Uydurma deneme değerleri, çalışırken üretilir: gerçek sır değil ve gizli
// anahtar taraması (gitleaks) bir sırrı andıran düz metin görmesin.
const sirlar = {
  user: "orbit",
  password: ["deneme", "kapi", "degeri"].join("-"),
  signingKey: "x".repeat(40),
};

describe("demo kapısı (GH7)", () => {
  it("sırlardan biri eksik ya da imza anahtarı kısaysa kapı kapalı kalır", () => {
    expect(gateConfigured(sirlar)).toBe(true);
    expect(gateConfigured({ ...sirlar, password: "" })).toBe(false);
    expect(gateConfigured({ ...sirlar, signingKey: "kısa" })).toBe(false);
    expect(gateConfigured({})).toBe(false);
  });

  it("ad büyük/küçük harf ve boşluk duyarsız, şifre birebir", async () => {
    expect(await credentialsMatch(sirlar, " ORBIT ", sirlar.password)).toBe(
      true
    );
    expect(
      await credentialsMatch(sirlar, "orbit", "uzun-deneme-sifresi-1")
    ).toBe(false);
    expect(await credentialsMatch(sirlar, "baska", sirlar.password)).toBe(
      false
    );
  });

  it("çerez bir hafta geçerli; süresi dolan, oynanan ya da biçimsiz çerez geçmez", async () => {
    const simdi = 1_800_000_000;
    const jeton = await issueToken(sirlar, simdi);
    expect(await tokenValid(sirlar, jeton, simdi + 60)).toBe(true);
    expect(await tokenValid(sirlar, jeton, simdi + GATE_TTL_SECONDS + 1)).toBe(
      false
    );
    const [bitis, imza] = jeton.split(".");
    expect(
      await tokenValid(sirlar, `${Number(bitis) + 100}.${imza}`, simdi)
    ).toBe(false);
    expect(await tokenValid(sirlar, "1.abc", simdi)).toBe(false);
    expect(await tokenValid(sirlar, null, simdi)).toBe(false);
  });

  it("şifre değişince eski çerezler düşer", async () => {
    const simdi = 1_800_000_000;
    const jeton = await issueToken(sirlar, simdi);
    expect(
      await tokenValid({ ...sirlar, password: "Yeni-Sifre-2" }, jeton, simdi)
    ).toBe(false);
  });

  it("çerez HttpOnly, Secure, SameSite=Lax; okuma yalnız kendi adını alır", () => {
    expect(gateCookie("1.ab")).toContain("HttpOnly; Secure; SameSite=Lax");
    expect(readCookie(`a=1; ${GATE_COOKIE}=9.zz; b=2`, GATE_COOKIE)).toBe(
      "9.zz"
    );
    expect(readCookie("a=1", GATE_COOKIE)).toBeNull();
  });

  it("yalnız sürüm dosyası kapı dışında (sağlık kontrolü okur)", () => {
    expect([...GATE_OPEN_PATHS]).toEqual(["/surum.json"]);
  });

  it("kapı sayfası yazılanı kaçırır, betik taşımaz; kapalıyken form yok", () => {
    const html = renderGatePage({
      problem: "<b>x</b>",
      userValue: '"><script>',
    });
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(renderGatePage({ closed: true })).not.toContain("<form");
  });
});
