import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  DIFFICULTY_LABEL,
  readPoolContent,
} from "./questionPoolFeedbackService";

describe("havuz sorusu içeriği", () => {
  const content = {
    basamak: "zor",
    soru: "2^x = 8 ise x kaçtır?",
    secenekler: ["1", "2", "3", "4", "5"],
    dogru: "C",
    cozum: "2^3 = 8",
    sonuc: "3",
  };

  it("sunucunun yazdığı biçimi okur, fazla alanı atar", () => {
    expect(readPoolContent(content)).toEqual({
      basamak: "zor",
      soru: "2^x = 8 ise x kaçtır?",
      secenekler: ["1", "2", "3", "4", "5"],
      dogru: "C",
      cozum: "2^3 = 8",
    });
  });

  it("bilinmeyen basamak düşer, soru kalır", () => {
    expect(readPoolContent({ ...content, basamak: "x" })).not.toHaveProperty(
      "basamak"
    );
  });

  it("seçenek sayısı eksikse ya da biçim bozuksa okunmaz", () => {
    expect(readPoolContent({ ...content, secenekler: ["1"] })).toBeNull();
    expect(readPoolContent(null)).toBeNull();
  });

  it("zorluk seçenekleri SQL'deki üç değer", () => {
    expect(Object.keys(DIFFICULTY_LABEL)).toEqual(["kolay", "uygun", "zor"]);
  });
});
