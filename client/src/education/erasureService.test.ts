import { describe, expect, it } from "vitest";
import { sameName } from "./erasureService";

describe("sameName (onay penceresinde ad karşılaştırması)", () => {
  it("büyük/küçük harf ve fazla boşluk önemsiz", () => {
    expect(sameName("  deniz   kaya ", "Deniz Kaya")).toBe(true);
  });
  it("Türkçe büyük İ ve I doğru küçülür", () => {
    expect(sameName("ilker ışık", "İlker Işık")).toBe(true);
  });
  it("başka ad ya da boş giriş kabul edilmez", () => {
    expect(sameName("Deniz Kara", "Deniz Kaya")).toBe(false);
    expect(sameName("   ", "")).toBe(false);
  });
});
