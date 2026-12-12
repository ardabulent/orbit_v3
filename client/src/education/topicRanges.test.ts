import { describe, expect, it } from "vitest";
import {
  coveredQuestions,
  formatTopicText,
  parseTopicText,
} from "./topicRanges";

describe("parseTopicText", () => {
  it("aralıklı satırları okur ve sıralar", () => {
    const result = parseTopicText("5–8 Fonksiyonlar\n1-4 Sayılar", 10);
    expect(result.ranges).toEqual([
      { first: 1, last: 4, topic: "Sayılar" },
      { first: 5, last: 8, topic: "Fonksiyonlar" },
    ]);
    expect(result.problems).toEqual([]);
  });

  it("Excel'den sekmeli yapıştırmayı ve konu önce biçimini okur", () => {
    expect(
      parseTopicText("1 - 3\tSayılar\nÜslü İfadeler\t4-5", 5).ranges
    ).toEqual([
      { first: 1, last: 3, topic: "Sayılar" },
      { first: 4, last: 5, topic: "Üslü İfadeler" },
    ]);
  });

  it("soru başına satırları birleştirir, başlığı atlar", () => {
    const text =
      "Soru\tKonu\n1\tSayılar\n2\tsayılar\n3\tFonksiyonlar\n4\tSayılar";
    const result = parseTopicText(text, 4);
    expect(result.ranges).toEqual([
      { first: 1, last: 2, topic: "Sayılar" },
      { first: 3, last: 3, topic: "Fonksiyonlar" },
      { first: 4, last: 4, topic: "Sayılar" },
    ]);
    expect(result.skipped).toBe(1);
  });

  it("örtüşmeyi, soru sayısını aşmayı ve ters aralığı söyler", () => {
    expect(parseTopicText("1-4 A\n4-5 B", 5).problems).toHaveLength(1);
    expect(parseTopicText("1-6 A", 5).problems[0]).toContain("5 soru");
    expect(parseTopicText("4-2 A", 5).problems[0]).toContain("ters");
  });

  it("metne geri çevirir ve kapsanan soruyu sayar", () => {
    const ranges = [
      { first: 1, last: 4, topic: "Sayılar" },
      { first: 5, last: 5, topic: "Fonksiyonlar" },
    ];
    expect(formatTopicText(ranges)).toBe("1–4 Sayılar\n5 Fonksiyonlar");
    expect(parseTopicText(formatTopicText(ranges), 5).ranges).toEqual(ranges);
    expect(coveredQuestions(ranges)).toBe(5);
  });
});
