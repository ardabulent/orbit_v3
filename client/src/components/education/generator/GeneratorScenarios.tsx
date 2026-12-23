import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import {
  loadGeneratorUnavailability,
  type GeneratorLesson,
} from "@/education/generatorSetupService";
import { educationKeys } from "@/education/queries/educationKeys";
import type { Room } from "@/education/roomService";
import {
  SCENARIOS,
  generateScenario,
  type FixedLesson,
  type ScenarioKind,
  type ScenarioResult,
} from "@/education/scheduleGenerator";
import { timetablePeriods, type LessonTimetable } from "@/education/timetable";
import {
  getTodayWeekDay,
  isoToWeekDay,
  weekDayToIso,
} from "@/education/weekDays";
import { PRIMARY_BUTTON } from "../FormLayout";
import { ScheduleDayList } from "../pages/ScheduleDayList";
import { ScheduleWeekGrid } from "../pages/ScheduleWeekGrid";
import { Badge, ErrorState } from "../shared";
import { GeneratorApplyDialog } from "./GeneratorApplyDialog";
import { LastGeneratorRun } from "./LastGeneratorRun";
import type { ScheduleItem } from "../types";
import { ChoiceSelect } from "@/components/ChoiceSelect";

const DAY_NAMES = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
];

type ClassOption = { classId: string; className: string; hours: number };

function classOptions(lessons: readonly GeneratorLesson[]): ClassOption[] {
  const map = new Map<string, ClassOption>();
  for (const lesson of lessons) {
    const option = map.get(lesson.classId) ?? {
      classId: lesson.classId,
      className: lesson.className,
      hours: 0,
    };
    option.hours += lesson.weeklyHours;
    map.set(lesson.classId, option);
  }
  return [...map.values()].filter(option => option.hours > 0);
}

/** Oluşturulmayan sınıfların var olan dersleri öğretmeni ve dersliği meşgul eder. */
function fixedLessons(
  schedule: readonly ScheduleItem[],
  selected: ReadonlySet<string>
): FixedLesson[] {
  return schedule
    .filter(item => item.classId && !selected.has(item.classId))
    .map(item => ({
      day: weekDayToIso(item.day),
      startsAt: (item.startsAt ?? item.time).slice(0, 5),
      endsAt: item.endsAt ? item.endsAt.slice(0, 5) : null,
      membershipId: item.membershipId ?? null,
      roomId: item.roomId ?? null,
    }));
}

/**
 * Oluşturucu, 3. adım (U3b, karar 2026-12-06): seçilen sınıflar için üç
 * senaryo hesaplanır ve önizlenir. Hesap tarayıcıdadır ve hiçbir şey yazmaz;
 * "Programa yaz" (U3c) kuralları sunucuda baştan denetler.
 */
export function GeneratorScenarios({
  lessons,
  timetable,
  schedule,
  scheduleTruncated,
  rooms,
}: {
  lessons: readonly GeneratorLesson[];
  timetable: LessonTimetable;
  /** Kurumun var olan programı. */
  schedule: readonly ScheduleItem[];
  scheduleTruncated: boolean;
  rooms: readonly Room[];
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const unavailability = useQuery({
    queryKey: educationKeys.generatorUnavailability(organizationId),
    queryFn: () => loadGeneratorUnavailability(organizationId),
    enabled: Boolean(organizationId),
  });

  const options = useMemo(() => classOptions(lessons), [lessons]);
  // Dışarıda bırakılanlar tutulur; saat girilen yeni sınıf kendiliğinden seçilir.
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const selected = useMemo(
    () =>
      new Set(
        options
          .map(option => option.classId)
          .filter(classId => !excluded.has(classId))
      ),
    [options, excluded]
  );
  const [computed, setComputed] = useState<{
    key: string;
    results: ScenarioResult[];
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [chosen, setChosen] = useState<ScenarioKind>("balanced");
  const [previewClass, setPreviewClass] = useState<string>("");
  const [applying, setApplying] = useState(false);

  // Öneriler hesaplandıkları girdiyle saklanır; girdi (saatler, çizelge,
  // var olan program, uygunluk, seçilen sınıflar) değişince geçersiz sayılır.
  const inputKey = JSON.stringify([
    lessons.map(l => [
      l.classId,
      l.subjectId,
      l.membershipId,
      l.defaultRoomId,
      l.weeklyHours,
    ]),
    timetable,
    schedule.map(i => [
      i.id,
      i.day,
      i.time,
      i.endsAt,
      i.membershipId,
      i.roomId,
    ]),
    unavailability.data ?? null,
    [...selected].sort(),
  ]);
  const results = computed?.key === inputKey ? computed.results : null;
  // Öneri hazırlandıktan sonra girdi değişti (başka bir sekmede program
  // değişti, saat girildi ya da sınıf seçimi değişti): eski öneri yazılmasın.
  const stale = computed !== null && computed.key !== inputKey;

  const periods = timetablePeriods(timetable);
  const roomNames = new Map(rooms.map(room => [room.id, room.name]));

  function toggle(classId: string) {
    setExcluded(current => {
      const next = new Set(current);
      if (next.has(classId)) next.delete(classId);
      else next.add(classId);
      return next;
    });
  }

  function run() {
    if (!unavailability.data) return;
    setRunning(true);
    // Hesap ekranı birkaç yüz milisaniye tutabilir; önce "hazırlanıyor" görünsün.
    window.setTimeout(() => {
      const input = {
        days: timetable.days,
        periods,
        lessons: lessons.filter(
          lesson => selected.has(lesson.classId) && lesson.weeklyHours > 0
        ),
        fixed: fixedLessons(schedule, selected),
        unavailable: unavailability.data,
      };
      setComputed({
        key: inputKey,
        results: SCENARIOS.map(item => generateScenario(input, item.kind)),
      });
      setPreviewClass(
        options.find(option => selected.has(option.classId))?.classId ?? ""
      );
      setRunning(false);
    }, 30);
  }

  const result = results?.find(item => item.kind === chosen) ?? null;
  const previewItems: ScheduleItem[] = (result?.placements ?? [])
    .map((placement, index) => ({ placement, index }))
    .filter(({ placement }) => placement.classId === previewClass)
    .map(({ placement, index }) => ({
      id: `onizleme-${index}`,
      day: isoToWeekDay(placement.day) ?? "Pazartesi",
      time: placement.startsAt,
      startsAt: placement.startsAt,
      endsAt: placement.endsAt,
      title: placement.subjectName,
      group: placement.className,
      teacher: placement.teacherName,
      room: placement.roomId ? (roomNames.get(placement.roomId) ?? null) : null,
      roomId: placement.roomId,
      classId: placement.classId,
      subjectId: placement.subjectId,
      membershipId: placement.membershipId,
    }));
  const outsideIds = new Set(
    (result?.placements ?? [])
      .map((placement, index) => ({ placement, index }))
      .filter(({ placement }) => placement.outsideAvailability)
      .map(({ index }) => `onizleme-${index}`)
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-[13px] font-extrabold text-slate-900">
        3. Program önerileri
      </h3>
      <p className="mt-1 text-[12px] leading-5 text-slate-500">
        Programı oluşturulacak sınıfları seçin. Seçilmeyen sınıfların var olan
        dersleri yerinde kalır; o saatlerde öğretmen ve derslik dolu sayılır.
        Beğendiğiniz öneriyi programa yazabilirsiniz; son uygulama geri
        alınabilir.
      </p>

      {organizationId ? (
        <LastGeneratorRun organizationId={organizationId} />
      ) : null}

      {options.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-3 text-[12px] text-slate-500">
          Önce 2. adımda en az bir sınıfa haftalık ders saati girin.
        </p>
      ) : (
        <>
          <fieldset className="mt-3">
            <legend className="sr-only">Sınıflar</legend>
            <div className="flex flex-wrap gap-1.5">
              {options.map(option => {
                const on = selected.has(option.classId);
                return (
                  <button
                    key={option.classId}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(option.classId)}
                    className={`h-9 rounded-lg border px-3 text-[12px] font-bold transition ${
                      on
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {option.className} · {option.hours} saat
                  </button>
                );
              })}
            </div>
          </fieldset>

          {scheduleTruncated ? (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800">
              Var olan programın tamamı okunamadı; öneride bazı dolu saatler
              görünmeyebilir. Uygularken sunucu bütün çakışmaları yeniden
              denetler.
            </p>
          ) : null}

          {stale ? (
            <p
              role="status"
              className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800"
            >
              Öneriler hazırlandıktan sonra program, haftalık saatler ya da
              seçilen sınıflar değişti. Önerileri yeniden hazırlayın.
            </p>
          ) : null}

          {unavailability.isError ? (
            <div className="mt-3">
              <ErrorState
                message="Öğretmenlerin uygunluğu alınamadı."
                onRetry={() => void unavailability.refetch()}
              />
            </div>
          ) : (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={run}
                disabled={
                  running || selected.size === 0 || !unavailability.data
                }
                className={PRIMARY_BUTTON}
              >
                {running
                  ? "Hazırlanıyor…"
                  : results
                    ? "Yeniden hazırla"
                    : "Önerileri hazırla"}
              </button>
            </div>
          )}
        </>
      )}

      {results ? (
        <div className="mt-5 space-y-4">
          <div
            role="radiogroup"
            aria-label="Senaryolar"
            className="grid gap-2 md:grid-cols-3"
          >
            {SCENARIOS.map(scenario => {
              const item = results.find(r => r.kind === scenario.kind)!;
              const missing = item.unplaced.reduce(
                (sum, row) => sum + row.missing,
                0
              );
              const on = chosen === scenario.kind;
              return (
                <button
                  key={scenario.kind}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setChosen(scenario.kind)}
                  className={`rounded-xl border p-3 text-left transition ${
                    on
                      ? "border-blue-500 ring-2 ring-blue-100"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span className="block text-[13px] font-extrabold text-slate-900">
                    {scenario.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                    {scenario.description}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone={missing > 0 ? "rose" : "green"}>
                      {missing > 0
                        ? `${missing} saat yerleşemedi`
                        : `${item.requested} saatin hepsi yerleşti`}
                    </Badge>
                    {item.outsideCount > 0 ? (
                      <Badge tone="amber">
                        {item.outsideCount} uygunluk dışı
                      </Badge>
                    ) : null}
                    <Badge tone="slate">
                      Öğretmenler toplam {item.teacherDays} gün okulda
                    </Badge>
                  </span>
                </button>
              );
            })}
          </div>

          {result && result.unplaced.length > 0 ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              <p className="font-bold">Yerleşemeyen dersler</p>
              <ul className="mt-1 list-disc pl-5">
                {result.unplaced.map(row => (
                  <li key={`${row.classId}-${row.subjectId}`}>
                    {row.className} · {row.subjectName}
                    {row.teacherName ? ` (${row.teacherName})` : ""}:{" "}
                    {row.missing} saat
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px]">
                Sınıfın, öğretmenin ya da dersliğin boş saati kalmadı. Haftalık
                saati azaltın, ders saatlerini artırın ya da dersliği
                değiştirin.
              </p>
            </div>
          ) : null}

          {result && result.outsideCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
              <p className="font-bold">
                Öğretmenin uygun olmadığı saate konan dersler
              </p>
              <ul className="mt-1 list-disc pl-5">
                {result.placements
                  .filter(item => item.outsideAvailability)
                  .map(item => (
                    <li
                      key={`${item.classId}-${item.subjectId}-${item.day}-${item.period}`}
                    >
                      {item.className} · {item.subjectName} ({item.teacherName}
                      ): {DAY_NAMES[item.day - 1]} {item.startsAt}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}

          <div>
            <label className="flex flex-wrap items-center gap-2 text-[12px] font-bold text-slate-700">
              Önizlenen sınıf
              <ChoiceSelect
                value={previewClass}
                onChange={e => setPreviewClass(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-semibold text-slate-800"
              >
                {options
                  .filter(option => selected.has(option.classId))
                  .map(option => (
                    <option key={option.classId} value={option.classId}>
                      {option.className}
                    </option>
                  ))}
              </ChoiceSelect>
            </label>
            {/* Ana program sayfasıyla aynı: geniş ekranda tablo, telefonda gün listesi. */}
            <div className="mt-3 hidden md:block">
              <ScheduleWeekGrid
                items={previewItems}
                showClass={false}
                today={getTodayWeekDay()}
                outside={outsideIds}
              />
            </div>
            <div className="mt-3 md:hidden">
              <ScheduleDayList
                items={previewItems}
                initialDay={isoToWeekDay(timetable.days[0]) ?? undefined}
                today={getTodayWeekDay()}
                outside={outsideIds}
              />
            </div>
          </div>

          {result ? (
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12px] leading-5 text-slate-500">
                Seçilen sınıfların şu anki dersleri arşive alınır, bu öneri
                yazılır.
              </p>
              <button
                type="button"
                onClick={() => setApplying(true)}
                disabled={result.placements.length === 0}
                className={`${PRIMARY_BUTTON} shrink-0`}
              >
                Bu öneriyi programa yaz
              </button>
            </div>
          ) : null}
          {applying && result ? (
            <GeneratorApplyDialog
              organizationId={organizationId}
              scenarioTitle={
                SCENARIOS.find(item => item.kind === result.kind)?.title ?? ""
              }
              result={result}
              classIds={[...selected]}
              classNames={options
                .filter(option => selected.has(option.classId))
                .map(option => option.className)}
              currentLessonIds={schedule
                .filter(item => item.classId && selected.has(item.classId))
                .flatMap(item => (item.id ? [item.id] : []))}
              onClose={() => setApplying(false)}
              onApplied={() => setComputed(null)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
