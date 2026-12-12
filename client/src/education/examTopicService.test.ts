import { describe, expect, it } from "vitest";
import {
  readTopicSuccess,
  successRate,
  weakestFirst,
  type TopicSuccess,
} from "./examTopicService";

const konu = (
  topic: string,
  questions: number,
  correct: number
): TopicSuccess => ({
  subject: "Matematik",
  topic,
  questions,
  correct,
  wrong: questions - correct,
  blank: 0,
  exams: 1,
});

describe("konu başarısı", () => {
  it("sunucu cevabını okur, eksik alanı sıfır sayar", () => {
    expect(
      readTopicSuccess({
        topics: [{ topic: "Sayılar", questions: 4, correct: 3 }],
        exams_counted: 1,
      })
    ).toEqual({
      topics: [
        {
          subject: "",
          topic: "Sayılar",
          questions: 4,
          correct: 3,
          wrong: 0,
          blank: 0,
          exams: 0,
        },
      ],
      examsCounted: 1,
      examsWithoutMap: 0,
    });
    expect(readTopicSuccess(null).topics).toEqual([]);
  });

  it("en zayıf konu önce; eşitlikte çok sorulu önce", () => {
    const sirali = weakestFirst([
      konu("Sayılar", 10, 9),
      konu("Geometri", 4, 2),
      konu("Fonksiyonlar", 10, 5),
    ]);
    expect(sirali.map(k => k.topic)).toEqual([
      "Fonksiyonlar",
      "Geometri",
      "Sayılar",
    ]);
  });

  it("yüzdeyi yuvarlar, sorusuz konuda sıfır", () => {
    expect(successRate(konu("A", 3, 2))).toBe(67);
    expect(successRate(konu("B", 0, 0))).toBe(0);
  });
});
