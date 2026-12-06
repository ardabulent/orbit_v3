import { describe, expect, it } from "vitest";
import { toTeacherSubjectMap } from "./teacherSubjectService";

describe("toTeacherSubjectMap", () => {
  it("satırları öğretmene göre toplar ve branşları Türkçe sıraya dizer", () => {
    const map = toTeacherSubjectMap([
      { membership_id: "t1", subject_id: "s3", subject_name: "Türkçe" },
      { membership_id: "t2", subject_id: "s2", subject_name: "Fizik" },
      { membership_id: "t1", subject_id: "s1", subject_name: "Çizim" },
      { membership_id: "t1", subject_id: "s4", subject_name: "Coğrafya" },
    ]);
    expect(map.get("t1")?.map(s => s.subjectName)).toEqual([
      "Coğrafya",
      "Çizim",
      "Türkçe",
    ]);
    expect(map.get("t2")).toEqual([{ subjectId: "s2", subjectName: "Fizik" }]);
  });

  it("branşı olmayan öğretmen için anahtar açmaz", () => {
    expect(toTeacherSubjectMap([]).size).toBe(0);
  });
});
