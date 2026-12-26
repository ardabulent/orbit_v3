import { describe, expect, it } from "vitest";
import type { TeacherDirectoryRow } from "@/education/teacherDirectoryService";
import {
  describeLoad,
  directoryOptions,
  directorySummary,
  filterTeachers,
} from "./teacherDirectory";

function teacher(patch: Partial<TeacherDirectoryRow>): TeacherDirectoryRow {
  return {
    membershipId: crypto.randomUUID(),
    displayName: "Öğretmen",
    loginNumber: null,
    phone: null,
    status: "active",
    firstLoginPending: false,
    branchName: null,
    subjects: [],
    classes: [],
    weeklyLessons: 0,
    weeklyMinutes: 0,
    unavailableSlots: 0,
    hasOnlineRoom: false,
    duties: [],
    onLeaveToday: false,
    substitutingToday: false,
    ...patch,
  };
}

const rows = [
  teacher({
    displayName: "Gül Çelik",
    loginNumber: "10011002",
    phone: "+90 555 123 45 67",
    subjects: ["Matematik", "Geometri"],
    classes: ["12-A", "12-B"],
    weeklyLessons: 6,
    weeklyMinutes: 240,
  }),
  teacher({
    displayName: "İsmail Şahin",
    subjects: ["Fizik"],
    classes: ["12-A"],
    weeklyLessons: 3,
    weeklyMinutes: 135,
    onLeaveToday: true,
  }),
  teacher({ displayName: "Yeni Hoca", status: "invited" }),
];

const all = { query: "", subject: "", className: "", status: "all" as const };

describe("öğretmen süzgeci", () => {
  it("ad, giriş no, telefon ve branşla arar", () => {
    expect(filterTeachers(rows, { ...all, query: "gul" }).length).toBe(1);
    expect(filterTeachers(rows, { ...all, query: "ismail sah" }).length).toBe(
      1
    );
    expect(filterTeachers(rows, { ...all, query: "10011002" }).length).toBe(1);
    expect(filterTeachers(rows, { ...all, query: "5551234567" }).length).toBe(
      1
    );
    expect(filterTeachers(rows, { ...all, query: "fizik" }).length).toBe(1);
  });

  it("branş, sınıf ve durumla süzer", () => {
    expect(filterTeachers(rows, { ...all, subject: "Matematik" }).length).toBe(
      1
    );
    expect(filterTeachers(rows, { ...all, className: "12-A" }).length).toBe(2);
    expect(
      filterTeachers(rows, { ...all, status: "no_classes" }).map(
        r => r.displayName
      )
    ).toEqual(["Yeni Hoca"]);
    expect(filterTeachers(rows, { ...all, status: "first_login" }).length).toBe(
      1
    );
    expect(filterTeachers(rows, { ...all, status: "on_leave" }).length).toBe(1);
  });

  it("seçenekleri ve özeti çıkarır", () => {
    expect(directoryOptions(rows)).toEqual({
      subjects: ["Fizik", "Geometri", "Matematik"],
      classes: ["12-A", "12-B"],
    });
    expect(directorySummary(rows)).toEqual({
      total: 3,
      noClasses: 1,
      noSubjects: 1,
      firstLogin: 1,
      onLeave: 1,
    });
  });

  it("haftalık yükü yazar", () => {
    expect(describeLoad(rows[0])).toBe("6 ders · 4 sa");
    expect(describeLoad(rows[1])).toBe("3 ders · 2,3 sa");
    expect(describeLoad(rows[2])).toBe("Programda dersi yok");
  });
});
