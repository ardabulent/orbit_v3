import { describe, expect, it } from "vitest";
import type { OpticalTemplate } from "./opticalDat";
import { applyTap, tapHint } from "./opticalTap";

const base: OpticalTemplate = {
  name: { start: 1, end: 20 },
  number: { start: 21, end: 28 },
  booklet: null,
  sections: [
    { name: "Türkçe", start: 30, questionCount: 10 },
    { name: "Matematik", start: 40, questionCount: 10 },
  ],
  keyRows: { kind: "none" },
};

describe("optik sihirbaz: dokunarak düzeltme", () => {
  it("numara iki dokunuşla, uçlar ters verilse de düzelir", () => {
    const first = applyTap(base, { kind: "number" }, 27, {
      pendingStart: null,
    });
    expect(first.done).toBe(false);
    expect(first.template).toBe(base);
    const second = applyTap(base, { kind: "number" }, 22, first.state);
    expect(second.done).toBe(true);
    expect(second.template.number).toEqual({ start: 22, end: 27 });
    expect(second.state.pendingStart).toBeNull();
  });

  it("kitapçık tek dokunuş", () => {
    const r = applyTap(base, { kind: "booklet" }, 29, { pendingStart: null });
    expect(r.template.booklet).toEqual({ start: 29, end: 29 });
  });

  it("dersin başı düzelince ardındaki dersler de aynı kadar kayar, öncekiler kalır", () => {
    const r = applyTap(base, { kind: "section", index: 0 }, 32, {
      pendingStart: null,
    });
    expect(r.template.sections.map(s => s.start)).toEqual([32, 42]);
    const r2 = applyTap(r.template, { kind: "section", index: 1 }, 45, {
      pendingStart: null,
    });
    expect(r2.template.sections.map(s => s.start)).toEqual([32, 45]);
  });

  it("yönerge ders adını ve soru sayısını söyler", () => {
    expect(tapHint({ kind: "section", index: 1 }, base, null)).toMatch(
      /Matematik.*10 soru/
    );
    expect(tapHint({ kind: "number" }, base, 21)).toMatch(/son rakamına/);
  });
});
