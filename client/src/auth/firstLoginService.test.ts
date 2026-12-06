import { describe, expect, it } from "vitest";
import { looksLikeFirstLoginCode, looksLikePhone } from "./firstLoginService";
import { loginFailureMessage, validateLoginForm } from "./loginErrors";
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

describe("G1b: veli girişi", () => {
  it("telefon yazımlarını şifreden ayırır", () => {
    expect(looksLikePhone("0532 111 22 33")).toBe(true);
    expect(looksLikePhone("+90 (532) 111-22-33")).toBe(true);
    expect(looksLikePhone("5321112233")).toBe(true);
    // Şifre harf ister; harfli değer telefon sayılmaz.
    expect(looksLikePhone("Gizli2026")).toBe(false);
    expect(looksLikePhone("12345")).toBe(false);
    expect(findPasswordProblem("05321112233", "05321112233")).not.toBeNull();
  });

  it("veli yalnız öğrencinin 8 haneli numarasıyla girer", () => {
    expect(validateLoginForm("7917 1002", "x", true)).toEqual({});
    expect(
      validateLoginForm("veli@ornek.com", "x", true).identifier
    ).toBeTruthy();
    expect(validateLoginForm("791710", "x", true).identifier).toBeTruthy();
    expect(validateLoginForm("79171002", "", true).password).toBeTruthy();
  });

  it("veli hataları numara, telefon ve şifreyi ayırmaz", () => {
    expect(loginFailureMessage("guardian_no_match").title).toBe(
      "Öğrenci numarası, telefon ya da şifre hatalı."
    );
  });
});
