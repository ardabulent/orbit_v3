import { describe, expect, it } from "vitest";
import { toMyGuardians } from "./myGuardiansService";

describe("toMyGuardians (profil kartı, öğrencinin velisi)", () => {
  it("adı kırpar, boş adlı ya da kimliksiz satırı atar", () => {
    expect(
      toMyGuardians([
        { guardian_id: "g1", full_name: " Anne Bir " },
        { guardian_id: "g2", full_name: "  " },
        { guardian_id: "", full_name: "Kimliksiz" },
      ])
    ).toEqual([{ id: "g1", name: "Anne Bir" }]);
  });
});
