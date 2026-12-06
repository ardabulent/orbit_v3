import type { GeneratorLesson } from "./generatorSetupService";
import type { LessonPeriod } from "./timetable";
import type { IsoWeekDay } from "./weekDays";

/**
 * Ders programı oluşturucu (U3b, karar 2026-12-06). Tarayıcıda çalışan saf
 * hesap; hiçbir şey yazmaz. Programı yazmak ayrı bir sunucu adımıdır (U3c)
 * ve kuralları orada baştan denetlenir.
 *
 * Kesin kurallar: bir sınıf, bir öğretmen ve bir derslik aynı saatte iki
 * derste olamaz (oluşturulmayan sınıfların var olan dersleri de sayılır).
 * Öğretmenin "uygun değilim" saati yumuşak tercihtir: kaçınılır, başka yer
 * yoksa ders yine konur ve `outsideAvailability` işaretlenir.
 *
 * Bir sınıf bir günde aynı dersten en çok iki saat alır (yer yoksa aşılır).
 *
 * Üç senaryo aynı kuralları farklı tercihlerle tartar:
 *   dengeli        — aynı ders güne yayılır;
 *   öğretmen dostu — öğretmenin okula geldiği gün sayısı azalır;
 *   sabah ağırlıklı — haftada çok saati olan dersler sabaha alınır.
 */

export type ScenarioKind = "balanced" | "teacher" | "morning";

export const SCENARIOS: {
  kind: ScenarioKind;
  title: string;
  description: string;
}[] = [
  {
    kind: "balanced",
    title: "Dengeli",
    description: "Aynı ders haftaya yayılır; bir günde aynı dersten az olur.",
  },
  {
    kind: "teacher",
    title: "Öğretmen dostu",
    description: "Öğretmenin okula geldiği gün sayısı azalır.",
  },
  {
    kind: "morning",
    title: "Sabah ağırlıklı",
    description: "Haftada 4 saat ve üstü dersler sabah saatlerine alınır.",
  },
];

/** Oluşturulmayan sınıfların var olan bir dersi: öğretmeni ve dersliği meşgul eder. */
export type FixedLesson = {
  day: IsoWeekDay;
  startsAt: string;
  endsAt: string | null;
  membershipId: string | null;
  roomId: string | null;
};

export type UnavailableSlot = {
  membershipId: string;
  day: IsoWeekDay;
  startsAt: string;
  endsAt: string;
};

export type GeneratorInput = {
  days: readonly IsoWeekDay[];
  periods: readonly LessonPeriod[];
  /** Yalnız programı oluşturulacak sınıfların dersleri. */
  lessons: readonly GeneratorLesson[];
  fixed: readonly FixedLesson[];
  unavailable: readonly UnavailableSlot[];
};

export type Placement = {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  membershipId: string | null;
  teacherName: string | null;
  roomId: string | null;
  day: IsoWeekDay;
  /** Ders saatinin sırası (1'den). */
  period: number;
  startsAt: string;
  endsAt: string;
  outsideAvailability: boolean;
};

export type Unplaced = {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherName: string | null;
  /** Yerleşemeyen saat sayısı. */
  missing: number;
};

export type ScenarioResult = {
  kind: ScenarioKind;
  placements: Placement[];
  unplaced: Unplaced[];
  /** Yerleşen ve yerleşemeyen toplam saat. */
  requested: number;
  outsideCount: number;
  /** Her öğretmenin ders verdiği gün sayısının toplamı. */
  teacherDays: number;
  /** Bir sınıfın aynı gün aynı dersi ikinci kez alması (her fazla saat 1). */
  repeatedSameDay: number;
};

// --- yardımcılar ------------------------------------------------------------

function toMinutes(time: string): number {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

/** Sunucudaki `internal_lesson_minutes` ile aynı: bitişsiz ders tek dakika. */
function span(startsAt: string, endsAt: string | null): [number, number] {
  const start = toMinutes(startsAt);
  return [start, endsAt ? toMinutes(endsAt) : start + 1];
}

function overlaps([a, b]: [number, number], [c, d]: [number, number]) {
  return a < d && c < b;
}

/** mulberry32: aynı tohum aynı programı verir (test ve tekrar için). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Slot = {
  key: number;
  day: IsoWeekDay;
  period: number;
  startsAt: string;
  endsAt: string;
  busyTeachers: Set<string>;
  busyRooms: Set<string>;
  unavailableTeachers: Set<string>;
};

type Unit = {
  lessonIndex: number;
  lesson: GeneratorLesson;
};

type State = {
  /** slot → sınıf → birim */
  classAt: Map<number, Map<string, Unit>>;
  teacherAt: Map<number, Map<string, Unit>>;
  roomAt: Map<number, Map<string, Unit>>;
  slotOf: Map<Unit, Slot>;
  /** `${classId}|${subjectId}|${day}` → saat */
  subjectDay: Map<string, number>;
  /** `${classId}|${day}` → saat */
  classDay: Map<string, number>;
  /** `${membershipId}|${day}` → saat (var olan dersler dahil) */
  teacherDay: Map<string, number>;
  /** `${membershipId}|${day}|${period}` */
  teacherPeriod: Set<string>;
};

function buildSlots(input: GeneratorInput): Slot[] {
  const slots: Slot[] = [];
  for (const day of input.days) {
    for (const period of input.periods) {
      const range = span(period.startsAt, period.endsAt);
      const slot: Slot = {
        key: slots.length,
        day,
        period: period.index,
        startsAt: period.startsAt,
        endsAt: period.endsAt,
        busyTeachers: new Set(),
        busyRooms: new Set(),
        unavailableTeachers: new Set(),
      };
      for (const fixed of input.fixed) {
        if (fixed.day !== day) continue;
        if (!overlaps(range, span(fixed.startsAt, fixed.endsAt))) continue;
        if (fixed.membershipId) slot.busyTeachers.add(fixed.membershipId);
        if (fixed.roomId) slot.busyRooms.add(fixed.roomId);
      }
      for (const block of input.unavailable) {
        if (block.day !== day) continue;
        if (overlaps(range, span(block.startsAt, block.endsAt))) {
          slot.unavailableTeachers.add(block.membershipId);
        }
      }
      slots.push(slot);
    }
  }
  return slots;
}

function emptyState(slots: Slot[]): State {
  const state: State = {
    classAt: new Map(),
    teacherAt: new Map(),
    roomAt: new Map(),
    slotOf: new Map(),
    subjectDay: new Map(),
    classDay: new Map(),
    teacherDay: new Map(),
    teacherPeriod: new Set(),
  };
  for (const slot of slots) {
    state.classAt.set(slot.key, new Map());
    state.teacherAt.set(slot.key, new Map());
    state.roomAt.set(slot.key, new Map());
    for (const teacher of slot.busyTeachers) {
      bump(state.teacherDay, `${teacher}|${slot.day}`, 1);
      state.teacherPeriod.add(`${teacher}|${slot.day}|${slot.period}`);
    }
  }
  return state;
}

function bump(map: Map<string, number>, key: string, by: number) {
  const next = (map.get(key) ?? 0) + by;
  if (next === 0) map.delete(key);
  else map.set(key, next);
}

function free(state: State, unit: Unit, slot: Slot): boolean {
  const { lesson } = unit;
  if (state.classAt.get(slot.key)!.has(lesson.classId)) return false;
  if (lesson.membershipId) {
    if (slot.busyTeachers.has(lesson.membershipId)) return false;
    if (state.teacherAt.get(slot.key)!.has(lesson.membershipId)) return false;
  }
  if (lesson.defaultRoomId) {
    if (slot.busyRooms.has(lesson.defaultRoomId)) return false;
    if (state.roomAt.get(slot.key)!.has(lesson.defaultRoomId)) return false;
  }
  return true;
}

function place(state: State, unit: Unit, slot: Slot) {
  const { lesson } = unit;
  state.classAt.get(slot.key)!.set(lesson.classId, unit);
  if (lesson.membershipId) {
    state.teacherAt.get(slot.key)!.set(lesson.membershipId, unit);
    bump(state.teacherDay, `${lesson.membershipId}|${slot.day}`, 1);
    state.teacherPeriod.add(
      `${lesson.membershipId}|${slot.day}|${slot.period}`
    );
  }
  if (lesson.defaultRoomId) {
    state.roomAt.get(slot.key)!.set(lesson.defaultRoomId, unit);
  }
  state.slotOf.set(unit, slot);
  bump(
    state.subjectDay,
    `${lesson.classId}|${lesson.subjectId}|${slot.day}`,
    1
  );
  bump(state.classDay, `${lesson.classId}|${slot.day}`, 1);
}

function unplace(state: State, unit: Unit) {
  const slot = state.slotOf.get(unit);
  if (!slot) return;
  const { lesson } = unit;
  state.classAt.get(slot.key)!.delete(lesson.classId);
  if (lesson.membershipId) {
    state.teacherAt.get(slot.key)!.delete(lesson.membershipId);
    bump(state.teacherDay, `${lesson.membershipId}|${slot.day}`, -1);
    state.teacherPeriod.delete(
      `${lesson.membershipId}|${slot.day}|${slot.period}`
    );
  }
  if (lesson.defaultRoomId) {
    state.roomAt.get(slot.key)!.delete(lesson.defaultRoomId);
  }
  state.slotOf.delete(unit);
  bump(
    state.subjectDay,
    `${lesson.classId}|${lesson.subjectId}|${slot.day}`,
    -1
  );
  bump(state.classDay, `${lesson.classId}|${slot.day}`, -1);
}

const UNAVAILABLE_COST = 1000;

function cost(
  kind: ScenarioKind,
  state: State,
  unit: Unit,
  slot: Slot,
  periodCount: number,
  dayCount: number
): number {
  const { lesson } = unit;
  const sameDay =
    state.subjectDay.get(`${lesson.classId}|${lesson.subjectId}|${slot.day}`) ??
    0;
  // Haftaya eşit yayıldığında bir güne düşen pay; üstü cezalanır.
  const fairShare = Math.ceil(lesson.weeklyHours / dayCount);
  const overShare = Math.max(0, sameDay + 1 - fairShare);
  const classLoad = state.classDay.get(`${lesson.classId}|${slot.day}`) ?? 0;
  const early = slot.period - 1;
  let total = 0;

  if (
    lesson.membershipId &&
    slot.unavailableTeachers.has(lesson.membershipId)
  ) {
    total += UNAVAILABLE_COST;
  }

  const teacherDayLoad = lesson.membershipId
    ? (state.teacherDay.get(`${lesson.membershipId}|${slot.day}`) ?? 0)
    : 0;
  const nextToOwn =
    lesson.membershipId &&
    (state.teacherPeriod.has(
      `${lesson.membershipId}|${slot.day}|${slot.period - 1}`
    ) ||
      state.teacherPeriod.has(
        `${lesson.membershipId}|${slot.day}|${slot.period + 1}`
      ));

  // Bir günde aynı dersten en çok iki saat (blok ders); üçüncüsü her
  // senaryoda ağır cezalı.
  if (sameDay >= 2) total += 300;

  switch (kind) {
    case "balanced":
      total += 40 * overShare + 6 * sameDay + 2 * classLoad + 0.3 * early;
      break;
    case "teacher":
      total +=
        (lesson.membershipId && teacherDayLoad === 0 ? 60 : 0) +
        (nextToOwn ? -4 : 0) +
        12 * overShare +
        2 * sameDay +
        classLoad +
        0.3 * early;
      break;
    case "morning": {
      const heavy = lesson.weeklyHours >= 4;
      total +=
        (heavy ? 4 * early : 1.5 * (periodCount - 1 - early)) +
        20 * overShare +
        3 * sameDay +
        classLoad;
      break;
    }
  }
  return total;
}

/** Başka bir yere taşınabilecek engelleri taşıyarak `slot`u açmayı dener. */
function tryRelocate(
  state: State,
  unit: Unit,
  slot: Slot,
  slots: Slot[]
): boolean {
  const { lesson } = unit;
  if (lesson.membershipId && slot.busyTeachers.has(lesson.membershipId))
    return false;
  if (lesson.defaultRoomId && slot.busyRooms.has(lesson.defaultRoomId))
    return false;

  const blockers = new Set<Unit>();
  const byClass = state.classAt.get(slot.key)!.get(lesson.classId);
  if (byClass) blockers.add(byClass);
  if (lesson.membershipId) {
    const byTeacher = state.teacherAt.get(slot.key)!.get(lesson.membershipId);
    if (byTeacher) blockers.add(byTeacher);
  }
  if (lesson.defaultRoomId) {
    const byRoom = state.roomAt.get(slot.key)!.get(lesson.defaultRoomId);
    if (byRoom) blockers.add(byRoom);
  }
  if (blockers.size === 0 || blockers.size > 2) return false;

  const moved: [Unit, Slot][] = [];
  for (const blocker of blockers) {
    moved.push([blocker, state.slotOf.get(blocker)!]);
    unplace(state, blocker);
  }
  place(state, unit, slot);

  const relocated: Unit[] = [];
  let ok = true;
  for (const [blocker] of moved) {
    const target = slots.find(
      candidate =>
        candidate.key !== slot.key &&
        free(state, blocker, candidate) &&
        !(
          blocker.lesson.membershipId &&
          candidate.unavailableTeachers.has(blocker.lesson.membershipId)
        )
    );
    if (!target) {
      ok = false;
      break;
    }
    place(state, blocker, target);
    relocated.push(blocker);
  }
  if (ok) return true;

  for (const blocker of relocated) unplace(state, blocker);
  unplace(state, unit);
  for (const [blocker, original] of moved) place(state, blocker, original);
  return false;
}

type Attempt = { state: State; units: Unit[]; failed: Unit[]; score: number };

function attempt(
  input: GeneratorInput,
  kind: ScenarioKind,
  slots: Slot[],
  random: () => number
): Attempt {
  const state = emptyState(slots);
  const teacherLoad = new Map<string, number>();
  for (const lesson of input.lessons) {
    if (lesson.membershipId)
      bump(teacherLoad, lesson.membershipId, lesson.weeklyHours);
  }

  const units: Unit[] = [];
  input.lessons.forEach((lesson, lessonIndex) => {
    for (let i = 0; i < lesson.weeklyHours; i += 1) {
      units.push({ lessonIndex, lesson });
    }
  });
  const tie = new Map(units.map(unit => [unit, random()]));
  units.sort((a, b) => {
    const loadA = a.lesson.membershipId
      ? (teacherLoad.get(a.lesson.membershipId) ?? 0)
      : 0;
    const loadB = b.lesson.membershipId
      ? (teacherLoad.get(b.lesson.membershipId) ?? 0)
      : 0;
    return (
      loadB - loadA ||
      b.lesson.weeklyHours - a.lesson.weeklyHours ||
      tie.get(a)! - tie.get(b)!
    );
  });

  const periodCount = input.periods.length;
  const dayCount = Math.max(1, input.days.length);
  const failed: Unit[] = [];
  let score = 0;
  for (const unit of units) {
    let best: Slot | null = null;
    let bestCost = Number.POSITIVE_INFINITY;
    for (const slot of slots) {
      if (!free(state, unit, slot)) continue;
      const value =
        cost(kind, state, unit, slot, periodCount, dayCount) + random() * 0.5;
      if (value < bestCost) {
        bestCost = value;
        best = slot;
      }
    }
    if (best && bestCost < UNAVAILABLE_COST) {
      place(state, unit, best);
      score += bestCost;
      continue;
    }
    // Uygun bir yer yok: önce engelleri taşıyarak uygun saat açmayı dene.
    const relocatedTo = slots.find(
      slot =>
        !(
          unit.lesson.membershipId &&
          slot.unavailableTeachers.has(unit.lesson.membershipId)
        ) && tryRelocate(state, unit, slot, slots)
    );
    if (relocatedTo) {
      score += cost(kind, state, unit, relocatedTo, periodCount, dayCount);
      continue;
    }
    if (best) {
      // Yalnız uygunluk dışı saat kaldı: yumuşak tercih, yine de konur.
      place(state, unit, best);
      score += bestCost;
      continue;
    }
    failed.push(unit);
    score += 10_000;
  }
  return { state, units, failed, score };
}

function summarize(
  kind: ScenarioKind,
  input: GeneratorInput,
  result: Attempt
): ScenarioResult {
  const placements: Placement[] = [];
  for (const unit of result.units) {
    const slot = result.state.slotOf.get(unit);
    if (!slot) continue;
    const { lesson } = unit;
    placements.push({
      classId: lesson.classId,
      className: lesson.className,
      subjectId: lesson.subjectId,
      subjectName: lesson.subjectName,
      membershipId: lesson.membershipId,
      teacherName: lesson.teacherName,
      roomId: lesson.defaultRoomId,
      day: slot.day,
      period: slot.period,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      outsideAvailability: Boolean(
        lesson.membershipId && slot.unavailableTeachers.has(lesson.membershipId)
      ),
    });
  }
  placements.sort(
    (a, b) =>
      a.className.localeCompare(b.className, "tr") ||
      a.day - b.day ||
      a.period - b.period
  );

  const missing = new Map<number, number>();
  for (const unit of result.failed) {
    missing.set(unit.lessonIndex, (missing.get(unit.lessonIndex) ?? 0) + 1);
  }
  const unplaced: Unplaced[] = [...missing.entries()].map(([index, count]) => {
    const lesson = input.lessons[index];
    return {
      classId: lesson.classId,
      className: lesson.className,
      subjectId: lesson.subjectId,
      subjectName: lesson.subjectName,
      teacherName: lesson.teacherName,
      missing: count,
    };
  });

  const teacherDays = new Set(
    placements
      .filter(item => item.membershipId)
      .map(item => `${item.membershipId}|${item.day}`)
  ).size;
  const perSubjectDay = new Map<string, number>();
  for (const item of placements) {
    bump(perSubjectDay, `${item.classId}|${item.subjectId}|${item.day}`, 1);
  }
  let repeatedSameDay = 0;
  for (const count of perSubjectDay.values()) repeatedSameDay += count - 1;

  return {
    kind,
    placements,
    unplaced,
    requested: result.units.length,
    outsideCount: placements.filter(item => item.outsideAvailability).length,
    teacherDays,
    repeatedSameDay,
  };
}

/**
 * Bir senaryoyu üretir: `restarts` kez farklı sırayla dener, en az ders
 * dışarıda bırakan, sonra en düşük tercih puanlı denemeyi seçer.
 */
export function generateScenario(
  input: GeneratorInput,
  kind: ScenarioKind,
  options: { seed?: number; restarts?: number } = {}
): ScenarioResult {
  const slots = buildSlots(input);
  const random = seeded(options.seed ?? 20261206);
  const restarts = Math.max(1, options.restarts ?? 8);
  let best: Attempt | null = null;
  for (let i = 0; i < restarts; i += 1) {
    const next = attempt(input, kind, slots, random);
    if (
      !best ||
      next.failed.length < best.failed.length ||
      (next.failed.length === best.failed.length && next.score < best.score)
    ) {
      best = next;
    }
    // Hepsi yerleştiyse beş deneme yeter; sayfa beklemesin.
    if (best.failed.length === 0 && i >= 4) break;
  }
  return summarize(kind, input, best!);
}
