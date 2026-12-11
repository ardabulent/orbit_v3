import { describe, expect, it } from "vitest";
import { aiPreviewVisible } from "./aiUnavailable";

describe("aiPreviewVisible", () => {
  it("gerçek kurumda yapay zekâ kartlarını gizler", () => {
    expect(aiPreviewVisible({ demoSite: false, demoMode: false })).toBe(false);
  });

  it("demo sitesinde ve veritabanısız yerel geliştirmede gösterir", () => {
    expect(aiPreviewVisible({ demoSite: true, demoMode: false })).toBe(true);
    expect(aiPreviewVisible({ demoSite: false, demoMode: true })).toBe(true);
  });
});
