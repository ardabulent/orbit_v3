import { describe, expect, it } from "vitest";
import { matchesAccept } from "./fileAccept";

const file = (name: string, type = "") => ({ name, type });

describe("bırakılan dosyanın türü (2026-12-23)", () => {
  it("uzantı büyük-küçük harf gözetmeden eşleşir", () => {
    expect(matchesAccept(file("SONUC.DAT"), ".dat,.txt")).toBe(true);
    expect(matchesAccept(file("liste.pdf"), ".dat,.txt")).toBe(false);
  });

  it("tür ailesi ve tam tür eşleşir", () => {
    expect(matchesAccept(file("a.heic", "image/heic"), "image/*")).toBe(true);
    expect(matchesAccept(file("a.csv", "text/csv"), "text/csv")).toBe(true);
    expect(matchesAccept(file("a.pdf", "application/pdf"), "image/*")).toBe(
      false
    );
  });

  it("kural yoksa her dosya uyar", () => {
    expect(matchesAccept(file("x.bin"), undefined)).toBe(true);
    expect(matchesAccept(file("x.bin"), " ")).toBe(true);
  });
});
