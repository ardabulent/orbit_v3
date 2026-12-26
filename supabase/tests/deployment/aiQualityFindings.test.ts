import { describe, expect, it } from "vitest";
import { lostTurkishLetters, tidyText } from "../../functions/_shared/aiSafety";
import {
  checkSimilarQuestions,
  danglingOperator,
} from "../../functions/_shared/aiSimilarQuestions";
import {
  checkReview,
  readReviewTopics,
  reasonSaysRemoved,
} from "../../functions/_shared/aiCurriculumReview";
import { checkExplanation } from "../../functions/_shared/aiQuestionExplain";

/**
 * 2026-12-26 prova testi bulguları (ops/prova/yz-testi-2026-12-26.md):
 * Gemini'nin Türkçe harfsiz yazdığı soru, değişkeni düşmüş soru kökü,
 * "çıkarıldı" gerekçeli "degisti" önerisi ve "netleriTYT" bitişikliği.
 * Örnek metinler provada gerçekten üretilen metinlerdir.
 */

const PROVA_ASCII_SORU =
  "2^(x+1) + 2^(x+2) = 96 olduguna gore, x degeri kactir?";
const PROVA_ASCII_COZUM =
  "Verilen ifadeyi 2^x ortak parantezine alalim. 2^x * (2^1 + 2^2) = 96 seklinde yazilir. Parantez ici 2 + 4 = 6 olur. 2^x * 6 = 96 esitliginden 2^x = 16 elde edilir. x = 4 bulunur.";

describe("Türkçe harf kaybı", () => {
  it("provadaki harfsiz soruyu yakalar", () => {
    expect(lostTurkishLetters(PROVA_ASCII_SORU)).toBe(true);
    expect(lostTurkishLetters(PROVA_ASCII_COZUM)).toBe(true);
  });

  it("doğru yazılmış Türkçeye ve formüllere dokunmaz", () => {
    expect(
      lostTurkishLetters(
        "2^x = 3 olduğuna göre, 8^(x+1) ifadesinin değeri kaçtır? Çözüm: (2^3)^(x+1) = 27 · 8 = 216."
      )
    ).toBe(false);
    expect(lostTurkishLetters("x^2 + 3x = 10, a = 4, b = 7")).toBe(false);
    // Tek bir benzer sözcük (ör. değişken adı) yetmez.
    expect(lostTurkishLetters("Kac adlı değişkenin değeri kaçtır?")).toBe(
      false
    );
  });

  it("uzun ama hiç Türkçe harf içermeyen metni yakalar", () => {
    const uzun =
      "Bu soruda verilen ifadeyi duzenleyerek tabanlari esitleriz ve ustleri karsilastiririz. Sonra bilinmeyen degeri yalniz birakir ve sonucu seceneklerle karsilastiririz.";
    expect(lostTurkishLetters(uzun)).toBe(true);
  });

  it("benzer soru denetimi harfsiz basamağı reddeder", () => {
    const bozuk = {
      basamak: "ikiz",
      soru: PROVA_ASCII_SORU,
      secenekler: ["3", "4", "5", "6", "7"],
      dogru: "B",
      sonuc: "4",
      cozum: PROVA_ASCII_COZUM + " Sonuç = 4",
    };
    const iyi = (basamak: string) => ({
      basamak,
      soru: "3 + 4 işleminin sonucu kaçtır?",
      secenekler: ["5", "6", "7", "8", "9"],
      dogru: "C",
      sonuc: "7",
      cozum: "3 + 4 = 7",
    });
    expect(
      checkSimilarQuestions({ sorular: [bozuk, iyi("baglam"), iyi("zor")] })
    ).toEqual({ ok: false, reason: "turkish_letters" });
  });

  it("Anlamadım açıklamasında da reddeder", () => {
    const soru = {
      soru: "3 + 4 kaçtır?",
      secenekler: ["5", "6", "7", "8", "9"],
      dogru: "C",
      cozum: "7",
    };
    expect(
      checkExplanation(
        {
          adimlar: [
            "Once iki sayiyi yan yana yazalim.",
            "Sonra toplama islemini yapalim, sonuc icin dikkat edelim.",
            "Sonuc = 7",
          ],
          ipucu: "Toplama isleminde sira onemli degildir.",
        },
        soru
      )
    ).toEqual({ ok: false, reason: "turkish_letters" });
  });
});

describe("değişkeni düşmüş soru kökü", () => {
  it("provadaki 'x * çarpımı' metnini yakalar", () => {
    expect(
      danglingOperator("3^x = 5 ve 5^y = 81 olduğuna göre, x * çarpımı kaçtır?")
    ).toBe(true);
  });

  it("tam yazılmış ifadeye dokunmaz", () => {
    expect(
      danglingOperator(
        "3^a = 5 ve 5^b = 81 olduğuna göre, a * b çarpımı kaçtır?"
      )
    ).toBe(false);
    expect(danglingOperator("x + y toplamı kaçtır?")).toBe(false);
  });
});

describe("müfredat önerisinde tür ve gerekçe", () => {
  const topics = readReviewTopics([
    {
      kod: "TYT.MAT.17.01",
      unite: "Polinomlar",
      konu: "Polinom kavramı",
      kapsamda: true,
    },
    {
      kod: "TYT.MAT.08.01",
      unite: "Üslü Sayılar",
      konu: "Üs kuralları",
      kapsamda: true,
    },
  ]);

  it("gerekçe 'çıkarıldı' diyorsa 'degisti' önerisi 'yok' olur", () => {
    expect(
      reasonSaysRemoved("Polinomlar konusu TYT kapsamından çıkarılmıştır.")
    ).toBe(true);
    expect(reasonSaysRemoved("Kapsamı genişletilmiştir.")).toBe(false);
    const check = checkReview(
      {
        oneriler: [
          {
            tur: "degisti",
            kod: "TYT.MAT.17.01",
            unite: "",
            konu: "",
            gerekce: "Polinomlar konusu TYT kapsamından çıkarılmıştır.",
          },
          {
            tur: "degisti",
            kod: "TYT.MAT.08.01",
            unite: "",
            konu: "",
            gerekce: "Köklü ifadelerle birlikte işlenmesi istenmiştir.",
          },
        ],
      },
      topics
    );
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.suggestions.map(s => [s.kod, s.tur])).toEqual([
      ["TYT.MAT.17.01", "yok"],
      ["TYT.MAT.08.01", "degisti"],
    ]);
  });

  it("harfsiz gerekçeli öneri atılır", () => {
    const check = checkReview(
      {
        oneriler: [
          {
            tur: "yok",
            kod: "TYT.MAT.17.01",
            unite: "",
            konu: "",
            gerekce: "Polinomlar icin artik gore bir kazanim yoktur.",
          },
        ],
      },
      topics
    );
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.suggestions).toHaveLength(0);
    expect(check.dropped).toBe(1);
  });
});

describe("metin düzeltme", () => {
  it("küçük harften sonra bitişen kısaltmayı ayırır", () => {
    expect(tidyText("Deneme ortalama netleriTYT Deneme 3'te 61.3 iken")).toBe(
      "Deneme ortalama netleri TYT Deneme 3'te 61.3 iken"
    );
  });

  it("normal metni ve tek büyük harfi değiştirmez", () => {
    expect(tidyText("  TYT Deneme 6'da  58.2 net. ")).toBe(
      "TYT Deneme 6'da 58.2 net."
    );
    expect(tidyText("Ödevlerin tamamı teslim edildi.")).toBe(
      "Ödevlerin tamamı teslim edildi."
    );
  });
});
