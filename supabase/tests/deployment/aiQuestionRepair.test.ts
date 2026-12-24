import { describe, expect, it } from "vitest";
import {
  type Ask,
  type AskRequest,
  draftsFrom,
  verifyAndRepair,
} from "../../functions/_shared/aiQuestionRepair";
import type {
  SimilarPayload,
  SimilarQuestion,
  SimilarStep,
} from "../../functions/_shared/aiSimilarQuestions";

/**
 * Doğrulama ve düzeltme (2026-12-24). Kurum sahibi: öğrenciye uyarıyla soru
 * gösterilmez; tutmayan soru düzeltilir, düzelmezse o basamak baştan üretilir.
 * Sahte model, isteğin türüne (kör çözüm / düzeltme / tek basamak) göre
 * sıradaki cevabı verir.
 */

const payload: SimilarPayload = {
  ders: "Matematik",
  konu: "Üslü denklemler",
  not: "",
  sinav: null,
  soruNo: null,
  verilen: null,
  dogru: null,
};

function q(
  basamak: SimilarStep,
  dogru: "A" | "B" | "C",
  cevap: string
): SimilarQuestion {
  const secenekler = ["1", "2", "3", "4", "5"];
  return {
    basamak,
    soru: `${basamak}: 2^x = ${2 ** Number(cevap)} ise x kaçtır?`,
    secenekler,
    dogru,
    cozum: `2^x = ${2 ** Number(cevap)} olduğundan x = ${cevap}`,
  };
}

/** Modelin yazdığı biçim (`sonuc` dahil). */
function modelForm(question: SimilarQuestion) {
  return {
    ...question,
    sonuc: question.secenekler["ABCDE".indexOf(question.dogru)],
  };
}

type Script = {
  verify: string[][];
  repair: SimilarQuestion[];
  single: SimilarQuestion[];
};

function fakeAsk(script: Script): { ask: Ask; calls: AskRequest[] } {
  const calls: AskRequest[] = [];
  const ask: Ask = async request => {
    calls.push(request);
    if (request.feature === "question_verify") {
      const harfler = script.verify.shift();
      if (!harfler) throw new Error("beklenmeyen kör çözüm");
      return { cevaplar: harfler.map(harf => ({ cozum: "kısa", harf })) };
    }
    const list =
      request.feature === "question_repair" ? script.repair : script.single;
    const next = list.shift();
    if (!next) throw new Error("beklenmeyen çağrı");
    return { konu: "", sorular: [modelForm(next)] };
  };
  return { ask, calls };
}

const options = { deadline: Number.POSITIVE_INFINITY, now: () => 0 };

const ikiz = q("ikiz", "B", "2");
const baglam = q("baglam", "C", "3");
// Anahtar yanlış: çözüm x = 1 diyor ama anahtar "B" (2).
const zorHatali = { ...q("zor", "B", "2"), cozum: "2^x = 4 olduğundan x = 2" };
const zorDuzgun = q("zor", "B", "2");

describe("doğrulama ve düzeltme", () => {
  it("kör çözüm tutan soruları olduğu gibi kabul eder", async () => {
    const { ask, calls } = fakeAsk({
      verify: [["B", "C", "B"]],
      repair: [],
      single: [],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorDuzgun],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, baglam, zorDuzgun]);
    expect(result.dropped).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  it("tutmayan soruyu düzeltir; düzeltilen soru yeniden kör çözülür", async () => {
    const duzeltilmis = q("zor", "A", "1");
    const { ask, calls } = fakeAsk({
      verify: [["B", "C", "A"], ["A"]],
      repair: [duzeltilmis],
      single: [],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorHatali],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, baglam, duzeltilmis]);
    expect(calls.map(c => c.feature)).toEqual([
      "question_verify",
      "question_repair",
      "question_verify",
    ]);
    // Düzeltme turu kör çözümün cevabını görür.
    expect(calls[1].user).toContain('"ikinci_harf":"A"');
  });

  it("iki düzeltme turu da tutmazsa basamağı baştan üretir", async () => {
    const yeni = q("zor", "C", "3");
    const { ask, calls } = fakeAsk({
      verify: [["B", "C", "D"], ["D"], ["D"], ["C"]],
      repair: [zorDuzgun, zorDuzgun],
      single: [yeni],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorDuzgun],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, baglam, yeni]);
    expect(calls.map(c => c.feature)).toEqual([
      "question_verify",
      "question_repair",
      "question_verify",
      "question_repair",
      "question_verify",
      "similar_questions",
      "question_verify",
    ]);
    expect(calls[5].system).toContain('"basamak" alanı "zor"');
  });

  it("kalite denetimine takılan basamak düzeltmeye girmeden baştan üretilir", async () => {
    const yeni = q("baglam", "C", "3");
    const { ask, calls } = fakeAsk({
      verify: [["B", "B"], ["C"]],
      repair: [],
      single: [yeni],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, null, zorDuzgun],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, yeni, zorDuzgun]);
    expect(calls.filter(c => c.feature === "question_repair")).toHaveLength(0);
  });

  it("hiçbir yol tutmazsa o soru gösterilmez", async () => {
    const { ask } = fakeAsk({
      verify: [["B", "C", "D"], ["D"], ["D"], ["D"], ["D"]],
      repair: [zorDuzgun, zorDuzgun, zorDuzgun],
      single: [zorDuzgun],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorDuzgun],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, baglam]);
    expect(result.dropped).toEqual(["zor"]);
  });

  it("süre dolduysa yeni çağrı başlatmaz", async () => {
    const { ask, calls } = fakeAsk({
      verify: [["B", "C", "D"]],
      repair: [],
      single: [],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorDuzgun],
      payload,
      {
        deadline: 0,
        now: () => 1,
      }
    );
    expect(result.dropped).toEqual(["zor"]);
    expect(calls).toHaveLength(1);
  });

  it("kör çözüm çağrısı düşerse bir kez daha dener", async () => {
    let first = true;
    const { ask: inner } = fakeAsk({
      verify: [["B", "C", "B"]],
      repair: [],
      single: [],
    });
    const ask: Ask = async request => {
      if (request.feature === "question_verify" && first) {
        first = false;
        throw new Error("meşgul");
      }
      return inner(request);
    };
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, zorDuzgun],
      payload,
      options
    );
    expect(result.accepted).toHaveLength(3);
  });
});

describe("baştan üretim", () => {
  it("denetime takılan baştan üretim bir kez daha denenir", async () => {
    const yeni = q("zor", "C", "3");
    const bozuk = { ...yeni, secenekler: ["1", "1", "1", "1", "1"] };
    const { ask, calls } = fakeAsk({
      verify: [["B", "C"], ["C"]],
      repair: [],
      single: [bozuk, yeni],
    });
    const result = await verifyAndRepair(
      ask,
      [ikiz, baglam, null],
      payload,
      options
    );
    expect(result.accepted).toEqual([ikiz, baglam, yeni]);
    expect(calls.filter(c => c.feature === "similar_questions")).toHaveLength(
      2
    );
  });
});

describe("taslak denetimi", () => {
  it("geçen basamak kalır, takılan basamak boş döner", () => {
    const { drafts, reasons } = draftsFrom({
      sorular: [
        modelForm(ikiz),
        { ...modelForm(baglam), secenekler: ["1"] },
        modelForm(zorDuzgun),
      ],
    });
    expect(drafts.map(d => d?.basamak ?? null)).toEqual(["ikiz", null, "zor"]);
    expect(reasons).toEqual(["options"]);
  });

  it("biçim tümden bozuksa üç basamak da boş", () => {
    expect(draftsFrom(null).drafts).toEqual([null, null, null]);
  });
});
