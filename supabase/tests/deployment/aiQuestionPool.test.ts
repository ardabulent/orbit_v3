import { describe, expect, it } from "vitest";
import {
  isTopicKey,
  pickTopicKey,
  readCandidates,
  readPoolPick,
  readVerifyResult,
  topicColumns,
  verifyStatus,
  verifyUserMessage,
} from "../../functions/_shared/aiQuestionPool";
import {
  SIMILAR_JSON_SCHEMA,
  SIMILAR_SYSTEM_PROMPT,
  type SimilarQuestion,
  similarUserMessage,
} from "../../functions/_shared/aiSimilarQuestions";

/**
 * Kurum içi soru havuzu (2026-12-24): konu anahtarı yalnız adaylardan
 * seçilir, havuz seçimi biçimce denetlenir, çapraz çözümde cevap anahtarı
 * modele gitmez.
 */

const CUSTOM = "K:3d752835-ee83-4d8f-92c9-0e9854bfc507";

const sorular: SimilarQuestion[] = (["ikiz", "baglam", "zor"] as const).map(
  (basamak, index) => ({
    basamak,
    soru: `Soru ${index + 1}: 2^${index + 3} kaçtır?`,
    secenekler: ["4", "8", "16", "32", "64"],
    dogru: (["B", "C", "D"] as const)[index],
    cozum: `2^${index + 3} = ${2 ** (index + 3)}`,
  })
);

describe("konu anahtarı", () => {
  it("müfredat kodunu ve kuruma özel konuyu tanır, başkasını tanımaz", () => {
    expect(isTopicKey("TYT.MAT.08.02")).toBe(true);
    expect(isTopicKey(CUSTOM)).toBe(true);
    for (const bad of ["TYT.MAT.8.2", "tyt.mat.08.02", "K:abc", "", null, 5]) {
      expect(isTopicKey(bad)).toBe(false);
    }
  });

  it("sütunlara ayrılır", () => {
    expect(topicColumns("AYT.FIZ.03.01")).toEqual({
      topic_code: "AYT.FIZ.03.01",
      custom_topic_id: null,
    });
    expect(topicColumns(CUSTOM)).toEqual({
      topic_code: null,
      custom_topic_id: CUSTOM.slice(2),
    });
    expect(topicColumns(null)).toEqual({
      topic_code: null,
      custom_topic_id: null,
    });
  });

  it("yapay zekâ yalnız verilen adaylardan seçebilir", () => {
    const adaylar = readCandidates([
      {
        a: "TYT.MAT.08.02",
        k: "TYT Matematik / Üslü Sayılar / Üslü denklemler",
      },
      { a: "kötü anahtar", k: "x" },
      { a: CUSTOM, k: 7 },
    ]);
    expect(adaylar).toEqual([
      {
        a: "TYT.MAT.08.02",
        k: "TYT Matematik / Üslü Sayılar / Üslü denklemler",
      },
    ]);
    expect(pickTopicKey("TYT.MAT.08.02", adaylar)).toBe("TYT.MAT.08.02");
    expect(pickTopicKey(" TYT.MAT.08.02 ", adaylar)).toBe("TYT.MAT.08.02");
    // Biçimce doğru ama listede olmayan kod reddedilir.
    expect(pickTopicKey("TYT.MAT.08.03", adaylar)).toBeNull();
    expect(pickTopicKey("", adaylar)).toBeNull();
    expect(pickTopicKey(undefined, adaylar)).toBeNull();
    expect(readCandidates("değil")).toEqual([]);
  });

  it("benzer soru şeması ve talimatı konu alanını taşır", () => {
    expect(SIMILAR_JSON_SCHEMA.required).toContain("konu");
    expect(SIMILAR_SYSTEM_PROMPT).toContain('"adaylar"');
    const text = similarUserMessage(
      {
        ders: "Matematik",
        konu: "Üslü sayılar",
        not: "",
        sinav: null,
        soruNo: null,
        verilen: null,
        dogru: null,
      },
      [{ a: "TYT.MAT.08.02", k: "Üslü denklemler" }]
    );
    expect(text).toContain("TYT.MAT.08.02");
  });
});

describe("havuzdan seçim", () => {
  const picked = sorular.map((row, index) => ({
    id: `00000000-0000-4000-8000-00000000000${index}`,
    content: row,
  }));

  it("her basamaktan bir soruyu sırayla okur, havuz kimliğini ekler", () => {
    const result = readPoolPick(picked);
    expect(result?.map(row => row.basamak)).toEqual(["ikiz", "baglam", "zor"]);
    expect(result?.[1].havuz_id).toBe(picked[1].id);
    expect(result?.every(row => row.dogrulandi === true)).toBe(true);
  });

  it("eksik, sırası bozuk ya da biçimi bozuk seçimi kabul etmez", () => {
    expect(readPoolPick(null)).toBeNull();
    expect(readPoolPick(picked.slice(0, 2))).toBeNull();
    expect(readPoolPick([picked[1], picked[0], picked[2]])).toBeNull();
    expect(
      readPoolPick([picked[0], picked[1], { id: picked[2].id, content: {} }])
    ).toBeNull();
  });
});

describe("çapraz çözüm", () => {
  it("cevap anahtarı ve çözüm modele gitmez", () => {
    const text = verifyUserMessage(sorular);
    expect(text).toContain("2^3 kaçtır?");
    expect(text).not.toContain('"dogru"');
    expect(text).not.toContain("2^3 = 8");
  });

  it("harfleri soru başına karşılaştırır", () => {
    expect(
      readVerifyResult(
        {
          cevaplar: [
            { cozum: "8", harf: "B" },
            { cozum: "16", harf: "C" },
            { cozum: "?", harf: "-" },
          ],
        },
        sorular
      )
    ).toEqual([true, true, false]);
  });

  it("biçim bozuksa sonuç yok sayılır (soru dağıtılmaz)", () => {
    expect(readVerifyResult({ cevaplar: [] }, sorular)).toBeNull();
    expect(readVerifyResult(null, sorular)).toBeNull();
    expect(readVerifyResult({ cevaplar: [{}, {}, {}] }, sorular)).toBeNull();
  });

  it("durum: tuttu → passed, tutmadı → failed, yapılamadı → pending", () => {
    expect(verifyStatus(true)).toBe("passed");
    expect(verifyStatus(false)).toBe("failed");
    expect(verifyStatus(null)).toBe("pending");
  });
});
