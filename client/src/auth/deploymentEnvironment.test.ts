import { describe, expect, it } from "vitest";
import {
  DEMO_SUPABASE_REF,
  LIVE_SUPABASE_REF,
  resolveBuildFlavor,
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

describe("resolveBuildFlavor (A2 demo sitesi)", () => {
  const DEMO_URL = `https://${DEMO_SUPABASE_REF}.supabase.co`;
  const demo = (supabaseUrl: string | undefined, hasAnonKey = true) =>
    resolveBuildFlavor({
      environment: "production",
      demoSite: true,
      supabaseUrl,
      hasAnonKey,
    });

  it("demo sitesi gerçek kiptir ve demo veritabanına bağlanır", () => {
    expect(demo(DEMO_URL)).toEqual({ demoMode: false, demoSite: true });
  });

  it("canlı veritabanını gösterirse derleme durur", () => {
    expect(() => demo(`https://${LIVE_SUPABASE_REF}.supabase.co`)).toThrow(
      /CANLI/
    );
  });

  it("başka bir adres ya da eksik ayar derlemeyi durdurur", () => {
    expect(() => demo("https://baska.supabase.co")).toThrow(/yalnız demo/);
    expect(() => demo(undefined)).toThrow(/eksik/);
    expect(() => demo(DEMO_URL, false)).toThrow(/eksik/);
    expect(() => demo("adres-degil")).toThrow(/geçerli/);
  });

  it("demo sitesi değilse eski kural: üretim gerçek, diğerleri sahte veri", () => {
    const flavor = (environment: "production" | "preview") =>
      resolveBuildFlavor({
        environment,
        demoSite: false,
        supabaseUrl: undefined,
        hasAnonKey: false,
      });
    expect(flavor("production")).toEqual({ demoMode: false, demoSite: false });
    expect(flavor("preview")).toEqual({ demoMode: true, demoSite: false });
  });
});
