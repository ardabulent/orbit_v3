import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import { parseTeacherSheets, suggestSubject } from "./teacherImport";

const sheet = (table: string[][]) => [{ name: "Sayfa1", table }];

describe("parseTeacherSheets", () => {
  it("başlığı ilk satırlarda bulur, boş satırları atlar, dosya satırını korur", () => {
    const parsed = parseTeacherSheets(
      sheet([
        ["Atlas Dershanesi öğretmen listesi"],
        ["ADI SOYADI", "Branşlar"],
        ["Ayşe Yılmaz", "Matematik, Geometri"],
        ["", ""],
        ["Mehmet Kaya", "Fizik"],
      ])
    );
    expect(parsed).toEqual({
      ok: true,
      sheet: "Sayfa1",
      rows: [
        {
          fileRow: 3,
          full_name: "Ayşe Yılmaz",
          subjects: "Matematik, Geometri",
        },
        { fileRow: 5, full_name: "Mehmet Kaya", subjects: "Fizik" },
      ],
    });
  });

  it("ayrı Ad ve Soyad sütunlarını birleştirir; branş sütunu isteğe bağlı", () => {
    const parsed = parseTeacherSheets(
      sheet([
        ["Ad", "Soyad"],
        ["Ece", "Demir"],
      ])
    );
    expect(parsed.ok && parsed.rows[0]).toMatchObject({
      full_name: "Ece Demir",
      subjects: "",
    });
  });

  it("ad sütunu yoksa ne yazılacağını söyler", () => {
    const parsed = parseTeacherSheets(sheet([["Telefon"], ["0532"]]));
    expect(parsed.ok).toBe(false);
  });

  it("100'den fazla öğretmeni reddeder", () => {
    const rows = Array.from({ length: 101 }, (_, i) => [`Ö ${i}`, ""]);
    const parsed = parseTeacherSheets(sheet([["Ad Soyad", "Branş"], ...rows]));
    expect(parsed.ok).toBe(false);
  });
});

describe("suggestSubject", () => {
  const subjects = [
    { id: "m", name: "Matematik" },
    { id: "f", name: "Fizik" },
    { id: "t", name: "Türkçe" },
  ];

  it("yazım hatasına en yakın dersi önerir", () => {
    expect(suggestSubject("Matematk", subjects)?.id).toBe("m");
    expect(suggestSubject("turkce", subjects)?.id).toBe("t");
  });

  it("uzak bir ad için öneri yapmaz", () => {
    expect(suggestSubject("Biyoloji", subjects)).toBeNull();
    expect(suggestSubject("Fen", subjects)).toBeNull();
  });
});
