import { describe, expect, it } from "vitest";
import { looksLikeFirstLoginCode } from "./firstLoginService";
import { loginFailureMessage } from "./loginErrors";
import { findPasswordProblem } from "./passwordPolicy";

describe("looksLikeFirstLoginCode", () => {
  it("kurumun 6 karakterlik kodunu tanır (büyük-küçük harf fark etmez)", () => {
    expect(looksLikeFirstLoginCode("K7P4XM")).toBe(true);
    expect(looksLikeFirstLoginCode("k7p4xm")).toBe(true);
    expect(looksLikeFirstLoginCode(" K7P4XM ")).toBe(true);
  });

  it("karışan harfleri (O, 0, I, 1) ve başka uzunlukları kod saymaz", () => {
    expect(looksLikeFirstLoginCode("K7P4X0")).toBe(false);
    expect(looksLikeFirstLoginCode("KOP4XM")).toBe(false);
    expect(looksLikeFirstLoginCode("K1P4XM")).toBe(false);
    expect(looksLikeFirstLoginCode("K7P4X")).toBe(false);
    expect(looksLikeFirstLoginCode("K7P4XMA")).toBe(false);
  });

  it("geçerli hiçbir şifre kod gibi görünmez (şifre en az 8 karakter)", () => {
    for (const password of ["Abcdef12", "Orbit2026!", "WnYrsjxxW6RB"]) {
      expect(findPasswordProblem(password, password)).toBeNull();
      expect(looksLikeFirstLoginCode(password)).toBe(false);
    }
  });
});

describe("ilk giriş hata mesajları", () => {
  it("yanlış kod numaranın varlığını söylemez", () => {
    expect(loginFailureMessage("first_login_no_match").title).toBe(
      "Giriş numarası ya da kurum kodu hatalı."
    );
  });

  it("şifresini belirlemiş kişiye kendi şifresini hatırlatır", () => {
    const message = loginFailureMessage("first_login_already_set");
    expect(message.title).toBe("Bu hesabın şifresi zaten belirlenmiş.");
    expect(message.suggestReset).toBe(true);
  });
});
