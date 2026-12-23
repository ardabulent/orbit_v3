import { describe, expect, it } from "vitest";
import type { TaskItem } from "@/education/dayPlanService";
import type { DayPlanEvent, DayPlanTask } from "../types";
import {
  buildMonthDisplayEvents,
  getEventsForDay,
  getMonthGridDays,
  getTaskCompletionPercent,
  getTodayTaskCount,
} from "./dayPlanHelpers";

const task = (status: DayPlanTask["status"], id: string): DayPlanTask => ({
  id,
  title: "Test görevi",
  detail: "Test detayı",
  status,
  priority: "Orta",
  category: "Rapor",
  duration: "10 dk",
  dueLabel: "Bugün",
});

const event = (date: string, id: string): DayPlanEvent => ({
  id,
  date,
  startTime: "10:00",
  endTime: "10:30",
  mode: "Google Meet",
  type: "Veli Görüşmesi",
  title: "Test görüşmesi",
  subtitle: "Test",
});

describe("getMonthGridDays", () => {
  it("starts the grid on a Monday and covers the full month", () => {
    const days = getMonthGridDays(new Date("2026-08-15"));
    expect(days[0].getDay()).toBe(1);
    expect(days.some(day => day.getDate() === 1 && day.getMonth() === 7)).toBe(
      true
    );
    expect(days.some(day => day.getDate() === 31 && day.getMonth() === 7)).toBe(
      true
    );
  });
});

describe("getEventsForDay", () => {
  it("filters events matching the given day", () => {
    const events = [
      event("2026-08-21", "e1"),
      event("2026-08-22", "e2"),
      event("2026-08-21", "e3"),
    ];
    expect(getEventsForDay(events, new Date("2026-08-21"))).toHaveLength(2);
    expect(getEventsForDay(events, new Date("2026-08-23"))).toHaveLength(0);
  });
});

describe("getTodayTaskCount", () => {
  it("counts only Bugün and Odaklan tasks", () => {
    const tasks = [
      task("Planla", "t1"),
      task("Bugün", "t2"),
      task("Odaklan", "t3"),
      task("Tamamlandı", "t4"),
    ];
    expect(getTodayTaskCount(tasks)).toBe(2);
  });

  it("returns 0 for an empty list", () => {
    expect(getTodayTaskCount([])).toBe(0);
  });
});

describe("getTaskCompletionPercent", () => {
  it("returns 0 for an empty list", () => {
    expect(getTaskCompletionPercent([])).toBe(0);
  });

  it("rounds the completed ratio to a whole percent", () => {
    const tasks = [
      task("Tamamlandı", "t1"),
      task("Bugün", "t2"),
      task("Planla", "t3"),
    ];
    expect(getTaskCompletionPercent(tasks)).toBe(33);
  });
});

describe("buildMonthDisplayEvents — ders saatleri", () => {
  it("veritabanının '09:00:00' saatini takvimde saniyesiz yazar", () => {
    // 27 Eylül 2026 Pazar (ISO 7).
    const events = buildMonthDisplayEvents(
      new Date(2026, 8, 1),
      [],
      [
        {
          id: "s1",
          day: "Pazar",
          time: "09:00",
          title: "Matematik",
          startsAt: "09:00:00",
          endsAt: "09:40:00",
          dayOfWeek: 7,
        },
      ]
    );

    const lesson = events.find(event => event.date === "2026-09-27");
    expect(lesson?.startTime).toBe("09:00");
    expect(lesson?.endTime).toBe("09:40");
  });
});

describe("buildMonthDisplayEvents — sınavlar (C-07)", () => {
  it("ayın ızgarasına düşen sınav salt okunur 'sınav' satırı olur, dışındaki düşmez", () => {
    const events = buildMonthDisplayEvents(
      new Date(2026, 8, 1),
      [],
      [],
      [
        {
          id: "e1",
          name: "TYT Deneme 2",
          examDate: "2026-09-29",
          className: "12-A",
        },
        { id: "e2", name: "Uzak", examDate: "2026-12-01", className: null },
      ]
    );
    const exams = events.filter(e => e.isExam);
    expect(exams).toHaveLength(1);
    expect(exams[0]).toMatchObject({
      date: "2026-09-29",
      title: "TYT Deneme 2",
      subtitle: "12-A",
      isLesson: false,
      isExam: true,
    });
    expect(exams[0].rawEvent).toBeUndefined();
  });
});

describe("buildMonthDisplayEvents — görevler takvimde (2026-12-23)", () => {
  const gorev = (id: string, fields: Partial<TaskItem> = {}): TaskItem => ({
    id,
    organizationId: "org",
    ownerMembershipId: "uye",
    title: `Görev ${id}`,
    detail: null,
    dueOn: "2026-12-15",
    dueTime: null,
    status: "planned",
    priority: "normal",
    label: null,
    estimatedMinutes: null,
    completedAt: null,
    archivedAt: null,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...fields,
  });

  it("teslim günü olan görev o güne düşer; saatsiz, arşivli ve ay dışı olan düşmez", () => {
    const events = buildMonthDisplayEvents(
      new Date(2026, 11, 1),
      [],
      [],
      [],
      [],
      [
        gorev("a"),
        gorev("b", { dueTime: "14:30" }),
        gorev("c", { dueOn: null }),
        gorev("d", { archivedAt: "2026-12-10T00:00:00Z" }),
        gorev("e", { dueOn: "2027-03-01" }),
        gorev("f", { status: "done" }),
      ]
    );
    const gorevler = events.filter(e => e.rawTask);
    expect(gorevler.map(e => e.id)).toEqual(["task-a", "task-b", "task-f"]);
    expect(gorevler.every(e => e.date === "2026-12-15")).toBe(true);
    expect(gorevler.find(e => e.id === "task-b")?.startTime).toBe("14:30");
    expect(gorevler.find(e => e.id === "task-a")?.startTime).toBe("");
    expect(gorevler.find(e => e.id === "task-f")?.subtitle).toBe("Tamamlandı");
  });
});
