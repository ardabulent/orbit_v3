import { describe, expect, it } from "vitest";
import {
  resolveDemoBuild,
  resolveDeploymentEnvironment,
} from "./deploymentEnvironment";

describe("resolveDeploymentEnvironment", () => {
  it("keeps Vercel preview in demo mode", () => {
    expect(resolveDeploymentEnvironment("preview", false)).toBe("preview");
  });

  it("locks an explicit production build", () => {
    expect(resolveDeploymentEnvironment("production", true)).toBe("production");
  });

  it("fails closed for an unknown production value", () => {
    expect(resolveDeploymentEnvironment("unexpected", false)).toBe(
      "production"
    );
  });

  it("uses development only for a real Vite development build", () => {
    expect(resolveDeploymentEnvironment(undefined, true)).toBe("development");
  });
});

describe("resolveDemoBuild (A2 demo sitesi)", () => {
  it("demo sitesi, ortam production olsa da demo derlemesidir", () => {
    expect(
      resolveDemoBuild({
        environment: "production",
        demoSite: true,
        hasSupabaseConfig: false,
      })
    ).toBe(true);
  });

  it("demo sitesinde veritabanı ayarı varsa derleme durur", () => {
    expect(() =>
      resolveDemoBuild({
        environment: "production",
        demoSite: true,
        hasSupabaseConfig: true,
      })
    ).toThrow(/Demo sitesi/);
  });

  it("demo sitesi değilse eski kural: üretim gerçek, diğerleri demo", () => {
    expect(
      resolveDemoBuild({
        environment: "production",
        demoSite: false,
        hasSupabaseConfig: true,
      })
    ).toBe(false);
    expect(
      resolveDemoBuild({
        environment: "preview",
        demoSite: false,
        hasSupabaseConfig: true,
      })
    ).toBe(true);
  });
});
