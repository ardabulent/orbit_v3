import { describe, expect, it } from "vitest";
import { FLEXIBLE_MIN_WIDTH, widgetSize } from "./useHumanCheck";

describe("widgetSize (A4b, telefonda dar kartlar)", () => {
  it("yer 300 px'ten darsa küçük kutu çizilir", () => {
    // Ayarlar'daki şifre kartı: 390 px ekranda 260, 360 px'te 230 px.
    expect(widgetSize(260)).toBe("compact");
    expect(widgetSize(230)).toBe("compact");
    // Gizli kapta genişlik 0 ölçülür: taşma riskine karşı küçük kutu.
    expect(widgetSize(0)).toBe("compact");
  });

  it("yer yetiyorsa esnek kutu formun genişliğine yayılır", () => {
    expect(widgetSize(FLEXIBLE_MIN_WIDTH)).toBe("flexible");
    // Giriş ekranı 360 px telefonda 312 px.
    expect(widgetSize(312)).toBe("flexible");
  });
});
