import { describe, expect, it } from "vitest";
import {
  markRemainingAbsent,
  mergeServerStatuses,
  qrMatrix,
} from "./qrAttendance";
import {
  CODE_LIFETIME_MS,
  readQrCode,
  settlePending,
  withoutQrCode,
} from "@/education/qrCheckIn";
import { qrAttendanceUrl } from "@/education/qrAttendanceService";

describe("QR yoklama", () => {
  it("kodun karesi kare bir matristir ve köşelerde konum işaretleri var", () => {
    const m = qrMatrix(
      qrAttendanceUrl(
        "q.0123456789abcdef0123456789abcdef.178123456.AbCdEfGhIjKlMnOpQrStUv",
        "https://orbit.example"
      )
    );
    expect(m.length).toBeGreaterThan(20);
    expect(m.every(row => row.length === m.length)).toBe(true);
    // Sol üst konum işaretinin köşesi ve iç halkası
    expect(m[0][0]).toBe(true);
    expect(m[1][1]).toBe(false);
    expect(m[3][3]).toBe(true);
  });

  it("canlı liste öğretmenin değiştirdiği satıra dokunmaz", () => {
    const ids = ["a", "b", "c"];
    const merged = mergeServerStatuses(
      ids,
      { a: null, b: "Gelmedi", c: null },
      { a: null, b: null, c: null },
      { a: "Katıldı", b: "Katıldı", c: null }
    );
    expect(merged.statuses).toEqual({ a: "Katıldı", b: "Gelmedi", c: null });
    expect(merged.initial).toEqual({ a: "Katıldı", b: null, c: null });
  });

  it("bitirince yalnız işaretlenmemişler Gelmedi olur", () => {
    const result = markRemainingAbsent(["a", "b", "c"], {
      a: "Katıldı",
      b: null,
      c: "İzinli",
    });
    expect(result.statuses).toEqual({
      a: "Katıldı",
      b: "Gelmedi",
      c: "İzinli",
    });
    expect(result.marked).toBe(1);
  });

  it("adresteki kod okunur ve diğer parametreler korunarak silinir", () => {
    expect(readQrCode("?yoklama=q.abc&x=1")).toBe("q.abc");
    expect(readQrCode("?x=1")).toBeNull();
    expect(readQrCode(`?yoklama=${"a".repeat(121)}`)).toBeNull();
    expect(withoutQrCode("?yoklama=q.abc&x=1")).toBe("?x=1");
    expect(withoutQrCode("?yoklama=q.abc")).toBe("");
  });

  it("2 dakikadan eski bekleyen kod hata olarak döner", () => {
    const pending = { kind: "code" as const, code: "q.x", savedAt: 1000 };
    expect(settlePending(pending, 1000 + CODE_LIFETIME_MS)).toEqual(pending);
    expect(settlePending(pending, 1001 + CODE_LIFETIME_MS)?.kind).toBe("error");
    expect(settlePending(null, 0)).toBeNull();
  });
});
