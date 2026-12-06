import { describe, expect, it } from "vitest";
import type { GeneratorLesson } from "./generatorSetupService";
import {
  generateScenario,
  type GeneratorInput,
  type Placement,
} from "./scheduleGenerator";
import { DEFAULT_TIMETABLE, timetablePeriods } from "./timetable";
import type { IsoWeekDay } from "./weekDays";

function lesson(
  classId: string,
  subjectId: string,
  membershipId: string | null,
  weeklyHours: number,
  defaultRoomId: string | null = null
): GeneratorLesson {
  return {
    classId,
    className: classId,
    defaultRoomId,
    subjectId,
    subjectName: subjectId,
    membershipId,
    teacherName: membershipId,
    weeklyHours,
  };
}

function input(
  lessons: GeneratorLesson[],
  extra: Partial<GeneratorInput> = {}
): GeneratorInput {
  return {
    days: [1, 2, 3, 4, 5] as IsoWeekDay[],
    periods: timetablePeriods({ ...DEFAULT_TIMETABLE, lessonsPerDay: 6 }),
    lessons,
    fixed: [],
    unavailable: [],
    ...extra,
  };
}

function noDoubleBooking(placements: Placement[]) {
  const seen = new Set<string>();
  for (const item of placements) {
    for (const key of [
      `c|${item.classId}|${item.day}|${item.period}`,
      item.membershipId
        ? `t|${item.membershipId}|${item.day}|${item.period}`
        : null,
      item.roomId ? `r|${item.roomId}|${item.day}|${item.period}` : null,
    ]) {
      if (!key) continue;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  }
}

// İki sınıf, ortak öğretmenler ve ortak derslik: sıkı ama çözülebilir.
const SAMPLE = [
  lesson("11-A", "Mat", "t1", 6, "r1"),
  lesson("11-A", "Fiz", "t2", 4, "r1"),
  lesson("11-A", "Kim", "t3", 4, "r1"),
  lesson("11-A", "Edb", "t4", 5, "r1"),
  lesson("12-A", "Mat", "t1", 6, "r2"),
  lesson("12-A", "Fiz", "t2", 4, "r2"),
  lesson("12-A", "Bio", "t3", 3, "r2"),
  lesson("12-A", "Edb", "t4", 5, "r2"),
];

describe("generateScenario", () => {
  for (const kind of ["balanced", "teacher", "morning"] as const) {
    it(`${kind}: her saati yerleştirir, hiçbir sınıf/öğretmen/derslik çakışmaz`, () => {
      const result = generateScenario(input(SAMPLE), kind);
      expect(result.unplaced).toEqual([]);
      expect(result.placements).toHaveLength(37);
      noDoubleBooking(result.placements);
    });
  }

  it("var olan derslerin öğretmenini ve dersliğini meşgul sayar", () => {
    const periods = timetablePeriods({
      ...DEFAULT_TIMETABLE,
      lessonsPerDay: 2,
    });
    const result = generateScenario(
      input([lesson("11-A", "Mat", "t1", 2, "r1")], {
        days: [1],
        periods,
        fixed: [
          {
            day: 1,
            startsAt: periods[0].startsAt,
            endsAt: periods[0].endsAt,
            membershipId: "t1",
            roomId: null,
          },
        ],
      }),
      "balanced"
    );
    expect(result.placements.map(item => item.period)).toEqual([2]);
    expect(result.unplaced).toEqual([
      expect.objectContaining({ subjectId: "Mat", missing: 1 }),
    ]);
  });

  it("uygun olmadığı saatten kaçınır, yer yoksa koyup işaretler", () => {
    const periods = timetablePeriods({
      ...DEFAULT_TIMETABLE,
      lessonsPerDay: 3,
    });
    const avoid = generateScenario(
      input([lesson("11-A", "Mat", "t1", 2)], {
        days: [1],
        periods,
        unavailable: [
          { membershipId: "t1", day: 1, startsAt: "09:00", endsAt: "09:40" },
        ],
      }),
      "balanced"
    );
    expect(avoid.outsideCount).toBe(0);
    expect(avoid.placements.map(item => item.period).sort()).toEqual([2, 3]);

    const forced = generateScenario(
      input([lesson("11-A", "Mat", "t1", 3)], {
        days: [1],
        periods,
        unavailable: [
          { membershipId: "t1", day: 1, startsAt: "09:00", endsAt: "09:40" },
        ],
      }),
      "balanced"
    );
    expect(forced.unplaced).toEqual([]);
    expect(forced.outsideCount).toBe(1);
  });

  it("sığmayan saatleri yerleşemeyen olarak bildirir", () => {
    const periods = timetablePeriods({
      ...DEFAULT_TIMETABLE,
      lessonsPerDay: 2,
    });
    const result = generateScenario(
      input([lesson("11-A", "Mat", "t1", 3), lesson("11-A", "Fiz", "t2", 1)], {
        days: [1],
        periods,
      }),
      "balanced"
    );
    const missing = result.unplaced.reduce(
      (sum, item) => sum + item.missing,
      0
    );
    expect(missing).toBe(2);
    expect(result.requested).toBe(4);
  });

  it("dengeli senaryo aynı dersi güne yayar, öğretmen dostu daha az gün kullanır", () => {
    const lessons = [
      lesson("11-A", "Mat", "t1", 5),
      lesson("12-A", "Mat", "t1", 5),
      lesson("11-A", "Fiz", "t2", 5),
      lesson("12-A", "Fiz", "t2", 5),
    ];
    const balanced = generateScenario(input(lessons), "balanced");
    const teacher = generateScenario(input(lessons), "teacher");
    expect(balanced.repeatedSameDay).toBe(0);
    expect(teacher.teacherDays).toBeLessThan(balanced.teacherDays);
  });

  it("sabah ağırlıklı senaryo çok saatli dersi erken saatlere alır", () => {
    const lessons = [
      lesson("11-A", "Mat", "t1", 5),
      lesson("11-A", "Müz", "t2", 1),
      lesson("11-A", "Res", "t3", 1),
    ];
    const morning = generateScenario(input(lessons), "morning");
    const mathPeriods = morning.placements
      .filter(item => item.subjectId === "Mat")
      .map(item => item.period);
    expect(Math.max(...mathPeriods)).toBe(1);
  });

  it("aynı girdiyle aynı programı üretir", () => {
    const first = generateScenario(input(SAMPLE), "balanced");
    const second = generateScenario(input(SAMPLE), "balanced");
    expect(second.placements).toEqual(first.placements);
  });
});
