import { describe, expect, it } from "vitest";
import {
  formatCalls,
  formatLatency,
  latencyTone,
  operationKindLabel,
} from "./latencyView";

describe("Hız sekmesi yardımcıları (A3d)", () => {
  it("süreyi aralık sınırıyla yazar", () => {
    expect(formatLatency(200)).toBe("≤0,2 sn");
    expect(formatLatency(3000)).toBe("≤3 sn");
    expect(formatLatency(null)).toBe("8 sn+");
    expect(formatLatency(null, 0)).toBe("—");
  });

  it("yavaş uca göre renk: 1 sn iyi, 3 sn orta, üstü yavaş", () => {
    expect(latencyTone(1000)).toBe("iyi");
    expect(latencyTone(3000)).toBe("orta");
    expect(latencyTone(8000)).toBe("yavas");
    expect(latencyTone(null)).toBe("yavas");
  });

  it("işlemin türünü okunur söyler", () => {
    expect(operationKindLabel("tablo/students (GET)")).toBe("Tablo · okuma");
    expect(operationKindLabel("depo/defter (POST)")).toBe("Dosya · yazma");
    expect(operationKindLabel("rpc/save_homework")).toBe("Veritabanı işlemi");
    expect(operationKindLabel("sayfa/acilis")).toBe("Sayfanın açılışı");
  });

  it("çağrı sayısını binlik ayırıcıyla yazar", () => {
    expect(formatCalls(1234)).toBe("1.234");
  });
});
