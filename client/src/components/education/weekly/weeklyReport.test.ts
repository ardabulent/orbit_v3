import { describe, expect, it } from "vitest";
import {
  attendanceInWeek,
  examResultsInWeek,
  homeworkInWeek,
  mondayOf,
  paymentsInWeek,
  pickWeek,
  weekPlan,
  weekRange,
} from "./weeklyReport";
import { trendOf } from "../trend";

// 2026-12-02 Çarşamba
const TODAY = "2026-12-02";
const LAST = weekRange(TODAY, -1);
const THIS = weekRange(TODAY, 0);

describe("Haftanın raporu — hafta hesabı (4.18)", () => {
  it("hafta Pazartesi başlar; geçen hafta 23–29 Kasım", () => {
    expect(mondayOf(TODAY)).toBe("2026-11-30");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(LAST).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(THIS).toEqual({ start: "2026-11-30", end: "2026-12-06" });
  });

  it("seriden seçilen hafta ve önceki hafta okunur; eğilim çıkar", () => {
    const series = [
      { weekStart: "2026-11-16", attendancePercent: 90 },
      { weekStart: "2026-11-23", attendancePercent: 84 },
      { weekStart: "2026-11-30", attendancePercent: undefined },
    ];
    const picked = pickWeek(series, LAST, r => r.attendancePercent);
    expect(picked).toEqual({ value: 84, previous: 90 });
    expect(trendOf(picked.value, picked.previous)).toBe("down");
    expect(trendOf(80, undefined)).toBe(null);
    expect(trendOf(80, 80)).toBe("same");
  });
});

describe("Öğrenci haftası", () => {
  it("devam kayıtları haftaya göre sayılır", () => {
    expect(
      attendanceInWeek(
        [
          { sessionDate: "2026-11-23", status: "present" },
          { sessionDate: "2026-11-24", status: "late" },
          { sessionDate: "2026-11-29", status: "absent" },
          { sessionDate: "2026-11-30", status: "absent" },
        ],
        LAST
      )
    ).toEqual({ present: 1, late: 1, absent: 1, excused: 0 });
  });

  it("ödev: teslim, getirilmedi, kontrol bekliyor; başka sınıf sayılmaz", () => {
    const context = {
      classIds: new Set(["c1"]),
      deliveredIds: new Set(["h1"]),
    };
    const counts = homeworkInWeek(
      [
        {
          id: "h1",
          classId: "c1",
          rawDueDate: "2026-11-25",
          submissionsRecordedAt: "x",
        },
        {
          id: "h2",
          classId: "c1",
          rawDueDate: "2026-11-26",
          submissionsRecordedAt: "x",
        },
        {
          id: "h3",
          classId: "c1",
          rawDueDate: "2026-11-27",
          submissionsRecordedAt: null,
        },
        {
          id: "h4",
          classId: "c2",
          rawDueDate: "2026-11-27",
          submissionsRecordedAt: "x",
        },
        {
          id: "h5",
          classId: "c1",
          rawDueDate: "2026-12-01",
          submissionsRecordedAt: "x",
        },
      ],
      context,
      LAST
    );
    expect(counts).toEqual({ delivered: 1, missed: 1, pending: 1 });
  });

  it("sınav sonucu değişimi aynı türün bir önceki sonucuna göre", () => {
    const base = { maxScore: null, classAverage: null };
    const lines = examResultsInWeek(
      [
        {
          ...base,
          id: "d1",
          name: "TYT 5",
          examDate: "2026-11-21",
          netPenalty: 4,
          score: 60,
        },
        {
          ...base,
          id: "y1",
          name: "Mat Yazılı",
          examDate: "2026-11-19",
          netPenalty: null,
          score: 70,
        },
        {
          ...base,
          id: "d2",
          name: "TYT 6",
          examDate: "2026-11-28",
          netPenalty: 4,
          score: 63.5,
        },
        {
          ...base,
          id: "y2",
          name: "Fizik Yazılı",
          examDate: "2026-11-27",
          netPenalty: null,
          score: null,
        },
      ],
      LAST
    );
    expect(lines.map(l => [l.id, l.change])).toEqual([["d2", 3.5]]);
  });
});

describe("Yönetici ödemeleri", () => {
  it("geçen hafta tahsil edilen, şu an gecikmiş ve bu hafta vadesi gelen", () => {
    const result = paymentsInWeek(
      [
        {
          dueDate: "2026-11-20",
          amount: 1000,
          paidAt: "2026-11-24T10:00:00+03:00",
        },
        { dueDate: "2026-11-15", amount: 500, paidAt: null },
        { dueDate: "2026-12-04", amount: 750, paidAt: null },
        { dueDate: "2026-12-01", amount: 300, paidAt: null },
        { dueDate: "2026-11-10", amount: 999, paidAt: null, archivedAt: "x" },
      ],
      LAST,
      THIS,
      TODAY
    );
    expect(result).toEqual({
      collected: 1000,
      collectedCount: 1,
      overdueAmount: 800,
      overdueCount: 2,
      dueThisWeek: 750,
      dueThisWeekCount: 1,
    });
  });
});

describe("Bu haftanın planı", () => {
  it("haftadaki sınav, ödev ve duyurular tarih sırasıyla", () => {
    const plan = weekPlan({
      week: THIS,
      exams: [
        { id: "e1", name: "TYT 7", examDate: "2026-12-05", className: null },
        { id: "e2", name: "Eski", examDate: "2026-11-28", className: null },
      ],
      homework: [
        {
          id: "h1",
          title: "Set",
          rawDueDate: "2026-12-01",
          classGroup: "12-A",
        },
      ],
      notices: [
        {
          id: "n1",
          title: "Toplantı",
          eventDate: "2026-12-03",
          className: null,
        },
      ],
    });
    expect(plan.map(p => p.id)).toEqual(["hw-h1", "notice-n1", "exam-e1"]);
  });
});
