import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  assuranceLevelOfToken,
  normalizeSecondFactorCode,
  secondFactorErrorMessage,
  sessionNeedsSecondFactor,
} from "./secondFactorService";

function jeton(claims: Record<string, unknown>): string {
  const parca = (nesne: unknown) =>
    Buffer.from(JSON.stringify(nesne)).toString("base64url");
  return `${parca({ alg: "HS256" })}.${parca(claims)}.imza`;
}

type Oturum = Parameters<typeof sessionNeedsSecondFactor>[0];

function oturum(aal: string, durumlar: ("verified" | "unverified")[]): Oturum {
  return {
    access_token: jeton({ aal }),
    user: {
      factors: durumlar.map((status, i) => ({
        id: `f${i}`,
        status,
        factor_type: "totp",
        created_at: "",
        updated_at: "",
      })),
    },
  } as unknown as Oturum;
}

describe("sessionNeedsSecondFactor (C2a)", () => {
  it("never asks a user without a verified factor (optional feature)", () => {
    expect(sessionNeedsSecondFactor(oturum("aal1", []))).toBe(false);
    expect(sessionNeedsSecondFactor(oturum("aal1", ["unverified"]))).toBe(
      false
    );
  });

  it("asks for the code when a verified factor exists and the session is aal1", () => {
    expect(sessionNeedsSecondFactor(oturum("aal1", ["verified"]))).toBe(true);
  });

  it("lets an aal2 session through", () => {
    expect(sessionNeedsSecondFactor(oturum("aal2", ["verified"]))).toBe(false);
  });

  it("treats an unreadable token as not aal2 (stays locked)", () => {
    const s = oturum("aal2", ["verified"]);
    expect(
      sessionNeedsSecondFactor({ ...s, access_token: "bozuk" } as Oturum)
    ).toBe(true);
    expect(assuranceLevelOfToken("a.%%%.c")).toBeNull();
  });
});

describe("normalizeSecondFactorCode", () => {
  it("accepts six digits, ignoring spaces", () => {
    expect(normalizeSecondFactorCode("123 456")).toBe("123456");
  });
  it("rejects anything else", () => {
    expect(normalizeSecondFactorCode("12345")).toBeNull();
    expect(normalizeSecondFactorCode("12345a")).toBeNull();
  });
});

describe("secondFactorErrorMessage", () => {
  it("says the code is wrong for a failed verification", () => {
    expect(secondFactorErrorMessage({ code: "mfa_verification_failed" })).toBe(
      "Kod hatalı ya da süresi geçti. Uygulamadaki güncel kodu girin."
    );
  });
  it("says to wait on rate limit", () => {
    expect(secondFactorErrorMessage({ status: 429 })).toMatch(/birkaç dakika/);
  });
  it("says the feature is off when the server has it disabled", () => {
    expect(
      secondFactorErrorMessage({ code: "mfa_totp_enroll_not_enabled" })
    ).toMatch(/kullanılamıyor/);
  });
});
