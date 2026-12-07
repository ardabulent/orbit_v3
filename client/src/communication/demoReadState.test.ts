import { describe, expect, it } from "vitest";
import {
  DEMO_READ_ID_LIMIT,
  isDemoRead,
  markDemoRead,
  readDemoState,
} from "./demoReadState";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

const id = (n: number) =>
  `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

describe("demo sitesinde okundu yalnız sekmede (GH1b, #574)", () => {
  it("tek tek okunanlar birikir, tekrar edenler bir kez sayılır", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    markDemoRead(storage, [id(1), id(2)], "2026-12-07T10:00:00Z");
    markDemoRead(storage, [id(2), id(3)], "2026-12-07T10:01:00Z");
    expect(readDemoState(storage)).toEqual({
      ids: [id(1), id(2), id(3)],
      allBefore: null,
    });
  });

  it("tümünü okundu: o andan önce gelenler okundu, sonra gelen okunmamış", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const state = markDemoRead(storage, undefined, "2026-12-07T10:00:00.000Z");
    expect(
      isDemoRead(state, { id: id(9), createdAt: "2026-12-07T09:59:59+00:00" })
    ).toBe(true);
    expect(
      isDemoRead(state, { id: id(9), createdAt: "2026-12-07T10:00:01+00:00" })
    ).toBe(false);
  });

  it("bozuk ya da yabancı kayıt hiçbir şeyi okundu saymaz; kimlik biçimi denetlenir", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    storage.setItem("orbit:demo:okundu", "{bozuk");
    expect(readDemoState(storage)).toEqual({ ids: [], allBefore: null });
    storage.setItem(
      "orbit:demo:okundu",
      JSON.stringify({ ids: [id(1), "1);drop"], allBefore: 5 })
    );
    expect(readDemoState(storage)).toEqual({ ids: [id(1)], allBefore: null });
    expect(readDemoState(undefined)).toEqual({ ids: [], allBefore: null });
  });

  it("tutulan kimlik sayısı sınırlıdır (sorgu adresi uzamasın)", () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const many = Array.from({ length: DEMO_READ_ID_LIMIT + 5 }, (_, i) =>
      id(i)
    );
    const state = markDemoRead(storage, many, "2026-12-07T10:00:00Z");
    expect(state.ids).toHaveLength(DEMO_READ_ID_LIMIT);
    expect(state.ids.at(-1)).toBe(id(DEMO_READ_ID_LIMIT + 4));
  });
});
