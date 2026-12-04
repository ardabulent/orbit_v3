import { describe, expect, it } from "vitest";
import {
  LoginFailedError,
  hasFieldErrors,
  loginFailureKind,
  loginFailureMessage,
  validateLoginForm,
} from "./loginErrors";

describe("loginFailureKind (giriş ekranı, Y5)", () => {
  it("yanlış bilgi: 400 invalid_credentials", () => {
    expect(
      loginFailureKind({
        name: "AuthApiError",
        status: 400,
        code: "invalid_credentials",
      })
    ).toBe("invalid_credentials");
  });

  it("deneme sınırı: 429 ya da over_request_rate_limit", () => {
    expect(loginFailureKind({ status: 429 })).toBe("rate_limited");
    expect(
      loginFailureKind({ status: 400, code: "over_request_rate_limit" })
    ).toBe("rate_limited");
  });

  it("bağlantı: yeniden denenebilir fetch hatası, durum 0, TypeError ya da çevrim dışı", () => {
    expect(
      loginFailureKind({ name: "AuthRetryableFetchError", status: 0 })
    ).toBe("network");
    expect(loginFailureKind(new TypeError("Failed to fetch"))).toBe("network");
    expect(loginFailureKind({ status: 400 }, false)).toBe("network");
  });

  it("sunucu kesintisi: 5xx (yeniden denenebilir olsa da)", () => {
    expect(
      loginFailureKind({ name: "AuthRetryableFetchError", status: 503 })
    ).toBe("unavailable");
    expect(loginFailureKind({ status: 500 })).toBe("unavailable");
  });

  it("bilinmeyen her şey yanlış bilgi sayılır — kayıtlı olmayan numara ayrı mesaj almaz", () => {
    expect(loginFailureKind(null)).toBe("invalid_credentials");
    expect(loginFailureKind({ status: 400, code: "user_not_found" })).toBe(
      "invalid_credentials"
    );
  });
});

describe("loginFailureMessage", () => {
  it("yanlış bilgi mesajı e-posta demez ve şifre sıfırlamayı önerir", () => {
    const message = loginFailureMessage("invalid_credentials");
    expect(message.title).not.toMatch(/e-posta/i);
    expect(message.suggestReset).toBe(true);
  });

  it("LoginFailedError mesajı başlıktır ve türü taşır", () => {
    const error = new LoginFailedError("rate_limited");
    expect(error.message).toBe(loginFailureMessage("rate_limited").title);
    expect(error.kind).toBe("rate_limited");
  });
});

describe("validateLoginForm", () => {
  it("boş alanlar gönderilmeden yakalanır", () => {
    expect(validateLoginForm("", "")).toEqual({
      identifier: "Giriş numaranızı yazın.",
      password: "Şifrenizi yazın.",
    });
  });

  it("8 hane olmayan numara uyarılır; 8 hane ve e-posta geçer", () => {
    expect(validateLoginForm("1001100", "x").identifier).toMatch(/8 hane/);
    expect(hasFieldErrors(validateLoginForm("10011000", "x"))).toBe(false);
    expect(hasFieldErrors(validateLoginForm(" ali@okul.com ", "x"))).toBe(
      false
    );
  });

  it("numara da e-posta da olmayan girdi uyarılır", () => {
    expect(validateLoginForm("ali veli", "x").identifier).toMatch(
      /e-posta adresinizi/
    );
  });

  it("demo kipinde yalnız boşluk denetlenir", () => {
    expect(
      hasFieldErrors(validateLoginForm("demo", "x", { demoMode: true }))
    ).toBe(false);
    expect(validateLoginForm("", "x", { demoMode: true }).identifier).toBe(
      "E-posta adresinizi yazın."
    );
  });
});
