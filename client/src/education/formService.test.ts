import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  buildResponsesCsv,
  conversionDefaults,
  fieldIdFor,
  formPublicUrl,
  MAX_FORM_FIELDS,
  TEMPLATES,
  type FormTemplate,
} from "./formService";

describe("form şablonları", () => {
  it("her şablon sunucunun kurallarına uyar", () => {
    for (const name of Object.keys(TEMPLATES) as FormTemplate[]) {
      const { fields } = TEMPLATES[name];
      expect(fields.length).toBeGreaterThan(0);
      expect(fields.length).toBeLessThanOrEqual(MAX_FORM_FIELDS);
      const ids = fields.map(f => f.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const field of fields) {
        expect(field.id).toMatch(/^[a-z0-9_]{1,40}$/);
        expect(field.label.length).toBeLessThanOrEqual(120);
        if (field.type === "choice") {
          expect(field.options?.length).toBeGreaterThanOrEqual(2);
          expect(field.options?.length).toBeLessThanOrEqual(20);
        }
      }
    }
  });

  it("memnuniyet anketi isim sormaz", () => {
    expect(
      TEMPLATES.survey.fields.some(f => /ad|soyad|telefon/i.test(f.label))
    ).toBe(false);
  });
});

describe("form yardımcıları", () => {
  it("alan adından Türkçe harfsiz, tekrar etmeyen kimlik üretir", () => {
    expect(fieldIdFor("Öğrencinin Okulu", [])).toBe("ogrencinin_okulu");
    expect(fieldIdFor("Okul", ["okul"])).toBe("okul_2");
    expect(fieldIdFor("???", [])).toBe("alan");
  });

  it("paylaşım bağlantısı /form?k= biçiminde", () => {
    expect(formPublicUrl("a".repeat(24), "https://orbit.example")).toBe(
      `https://orbit.example/form?k=${"a".repeat(24)}`
    );
  });

  it("yanıtların CSV'si alan sırasıyla, durum Türkçe", () => {
    const csv = buildResponsesCsv(
      [
        { id: "ogrenci", label: "Öğrenci", type: "short_text", required: true },
        { id: "tel", label: "Telefon", type: "phone", required: true },
      ],
      [
        {
          id: "1",
          code: "B7K29QXA",
          answers: { ogrenci: "Ada Bir", tel: "5321112233" },
          status: "accepted",
          createdAt: "2026-12-07T10:00:00Z",
        },
      ],
      () => "7 Aralık 2026"
    );
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("Başvuru kodu;Tarih;Durum;Öğrenci;Telefon");
    expect(lines[1]).toBe("B7K29QXA;7 Aralık 2026;Kabul;Ada Bir;5321112233");
  });
});

describe("U5b: öğrenciye çevirme önerisi", () => {
  it("şablon alanlarından öğrenci ve veli değerlerini önerir", () => {
    expect(
      conversionDefaults(TEMPLATES.pre_registration.fields, {
        ogrenci: "Deniz Başvuru",
        veli: "Ayten Başvuru",
        veli_tel: "5334445566",
      })
    ).toEqual({
      studentName: "Deniz Başvuru",
      guardianName: "Ayten Başvuru",
      guardianPhone: "5334445566",
    });
  });

  it("özel formda ilk kısa yazıyı ve ilk telefonu kullanır", () => {
    expect(
      conversionDefaults(
        [
          { id: "ad", label: "Ad", type: "short_text", required: true },
          { id: "tel", label: "Tel", type: "phone", required: true },
        ],
        { ad: "Ece", tel: "5321112233" }
      )
    ).toEqual({
      studentName: "Ece",
      guardianName: "",
      guardianPhone: "5321112233",
    });
  });
});
