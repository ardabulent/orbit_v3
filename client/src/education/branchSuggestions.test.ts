import { describe, expect, it } from "vitest";
import {
  branchAssignmentPlan,
  branchTeacherIds,
  preselectedTeacher,
} from "./branchSuggestions";
import type { TeacherSubjectMap } from "./teacherSubjectService";

const members = [
  { membershipId: "ayse", role: "teacher" },
  { membershipId: "can", role: "teacher" },
  { membershipId: "ece", role: "teacher" },
  { membershipId: "mudur", role: "admin" },
];
const subjects: TeacherSubjectMap = new Map([
  ["ayse", [{ subjectId: "mat", subjectName: "Matematik" }]],
  [
    "can",
    [
      { subjectId: "fiz", subjectName: "Fizik" },
      { subjectId: "kim", subjectName: "Kimya" },
    ],
  ],
  ["ece", [{ subjectId: "fiz", subjectName: "Fizik" }]],
  // Yöneticiye branş verilmez; verilmiş olsa da öneriye girmez.
  ["mudur", [{ subjectId: "mat", subjectName: "Matematik" }]],
]);

describe("branş önerisi", () => {
  it("dersin branşındaki öğretmenleri bulur, yöneticiyi katmaz", () => {
    expect(branchTeacherIds(members, subjects, "mat")).toEqual(["ayse"]);
    expect(branchTeacherIds(members, subjects, "fiz")).toEqual(["can", "ece"]);
    expect(branchTeacherIds(members, subjects, "")).toEqual([]);
  });

  it("yalnız tek aday varsa önceden seçer", () => {
    expect(preselectedTeacher(members, subjects, "mat")).toBe("ayse");
    expect(preselectedTeacher(members, subjects, "fiz")).toBe("");
    expect(preselectedTeacher(members, subjects, "tar")).toBe("");
  });

  it("Branştan ata: atanmamış dersleri tek kez, sebebiyle listeler", () => {
    expect(
      branchAssignmentPlan({
        scheduleSubjectIds: ["mat", "fiz", "mat", null, "tar", "kim", "bio"],
        assignedSubjectIds: ["bio"],
        members,
        subjects,
      })
    ).toEqual([
      { subjectId: "mat", kind: "single", membershipId: "ayse" },
      { subjectId: "fiz", kind: "many", count: 2 },
      { subjectId: "tar", kind: "none" },
      { subjectId: "kim", kind: "single", membershipId: "can" },
    ]);
  });
});
