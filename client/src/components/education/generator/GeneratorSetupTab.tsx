import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import {
  loadGeneratorLessons,
  setClassDefaultRoom,
  setClassWeeklyHours,
  type GeneratorLesson,
} from "@/education/generatorSetupService";
import { useRooms } from "@/education/queries/rosterQueries";
import { educationKeys } from "@/education/queries/educationKeys";
import { timetablePeriods, weeklyCapacity } from "@/education/timetable";
import { Badge, CardSkeleton, EmptyState, ErrorState } from "../shared";
import type { ScheduleItem } from "../types";
import { GeneratorScenarios } from "./GeneratorScenarios";
import { useLessonTimetable } from "./useLessonTimetable";
import { ChoiceSelect } from "@/components/ChoiceSelect";

const DAY_NAMES = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const HOURS = Array.from({ length: 21 }, (_, i) => i);
const SELECT =
  "h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-semibold text-slate-800 outline-none focus:border-blue-500 disabled:opacity-50";

type ClassGroup = {
  classId: string;
  className: string;
  defaultRoomId: string | null;
  lessons: GeneratorLesson[];
};

function groupByClass(lessons: GeneratorLesson[]): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();
  for (const lesson of lessons) {
    const group = groups.get(lesson.classId) ?? {
      classId: lesson.classId,
      className: lesson.className,
      defaultRoomId: lesson.defaultRoomId,
      lessons: [],
    };
    group.lessons.push(lesson);
    groups.set(lesson.classId, group);
  }
  return [...groups.values()];
}

/**
 * Ders Programı → Oluşturucu, hazırlık adımı (U3a, karar 2026-12-06):
 * her sınıfın her dersten haftada kaç saat alacağı ve sınıfın varsayılan
 * dersliği; 3. adımda program önerileri (U3b). Yalnız yönetici;
 * sunucu da denetler.
 */
export function GeneratorSetupTab({
  schedule,
  scheduleTruncated,
  setupLocked = false,
}: {
  /** Kurumun var olan programı (oluşturulmayan sınıflar meşgul sayılır). */
  schedule: readonly ScheduleItem[];
  scheduleTruncated: boolean;
  /**
   * Y3c: bütün kurum ders programı görevlisi oluşturucuyu kullanır ama haftalık
   * ders sayısını ve sınıfın dersliğini yönetici girer (sunucu da reddeder).
   */
  setupLocked?: boolean;
}) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  const timetable = useLessonTimetable();
  const rooms = useRooms({ enabled: !isDemoMode });
  const lessons = useQuery({
    queryKey: educationKeys.generatorLessons(organizationId),
    queryFn: () => loadGeneratorLessons(organizationId),
    enabled: !isDemoMode && Boolean(organizationId),
  });
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (isDemoMode) {
    return (
      <div className="mt-6">
        <EmptyState
          title="Demo modunda kapalı"
          description="Ders programı oluşturucu gerçek kurum hesabında çalışır."
        />
      </div>
    );
  }

  async function run(key: string, action: () => Promise<void>) {
    setBusyKey(key);
    try {
      await action();
      await queryClient.invalidateQueries({
        queryKey: ["education", "generator"],
      });
    } catch (err: unknown) {
      toast.error("Kaydedilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyKey(null);
    }
  }

  const capacity = timetable.data ? weeklyCapacity(timetable.data) : null;
  const periods = timetable.data ? timetablePeriods(timetable.data) : [];
  const activeRooms = (rooms.data ?? []).filter(room => !room.archivedAt);

  return (
    <div className="mt-6 space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-[13px] font-extrabold text-slate-900">
          1. Ders saatleri
        </h3>
        {timetable.isPending ? (
          <CardSkeleton />
        ) : timetable.isError ? (
          <ErrorState
            message="Ders saatleri alınamadı."
            onRetry={() => void timetable.refetch()}
          />
        ) : (
          <div className="mt-2 text-[12px] leading-5 text-slate-600">
            <p>
              {timetable.data.days.map(day => DAY_NAMES[day - 1]).join(", ")} ·
              günde {timetable.data.lessonsPerDay} ders · {periods[0]?.startsAt}
              –{periods.at(-1)?.endsAt} · haftada{" "}
              <span className="font-bold text-slate-800">{capacity}</span> ders
              saati
            </p>
            {!timetable.data.isSaved ? (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-semibold text-amber-800">
                {setupLocked
                  ? "Varsayılan saatler gösteriliyor. Kurumun saatlerini kurum yöneticisi Ayarlar → Ders Saatleri'nden girer."
                  : "Varsayılan saatler gösteriliyor. Kurumunuzun saatlerini Ayarlar → Ders Saatleri'nden girin."}
              </p>
            ) : null}
            {timetable.data.isSaved && !setupLocked ? (
              <p className="mt-1 text-[11px] text-slate-500">
                Değiştirmek için: Ayarlar → Ders Saatleri.
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-[13px] font-extrabold text-slate-900">
          2. Sınıfların haftalık ders saatleri
        </h3>
        <p className="mt-1 text-[12px] leading-5 text-slate-500">
          {setupLocked
            ? "Haftalık ders saatlerini ve sınıfın dersliğini kurum yöneticisi girer; burada görürsünüz. Saati 0 olan ders programa konmaz."
            : "Listede sınıfa öğretmeni atanmış dersler görünür; yeni bir ders eklemek için önce Sınıflar'dan öğretmen atayın. Saati 0 olan ders programa konmaz."}
        </p>

        <div className="mt-4">
          {lessons.isPending ? (
            <CardSkeleton />
          ) : lessons.isError ? (
            <ErrorState
              message="Sınıfların dersleri alınamadı."
              onRetry={() => void lessons.refetch()}
            />
          ) : lessons.data.length === 0 ? (
            <EmptyState
              title="Henüz ders ataması yok"
              description="Sınıflar sayfasından sınıflara ders ve öğretmen atayın; burada haftalık saatlerini girersiniz."
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {groupByClass(lessons.data).map(group => {
                const total = group.lessons.reduce(
                  (sum, lesson) => sum + lesson.weeklyHours,
                  0
                );
                const over = capacity !== null && total > capacity;
                return (
                  <article
                    key={group.classId}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="break-words text-[13px] font-extrabold text-slate-900">
                        {group.className}
                      </h4>
                      <Badge tone={over ? "rose" : "slate"}>
                        {total}
                        {capacity !== null ? ` / ${capacity}` : ""} saat
                      </Badge>
                    </div>
                    {over ? (
                      <p className="mt-1 text-[11px] font-bold text-rose-600">
                        Haftalık saatler, haftadaki ders saatinden fazla.
                      </p>
                    ) : null}

                    <label className="mt-3 flex flex-wrap items-center gap-2 text-[12px] font-bold text-slate-700">
                      Derslik
                      <ChoiceSelect
                        value={group.defaultRoomId ?? ""}
                        disabled={setupLocked || busyKey !== null}
                        onChange={e =>
                          void run(`room:${group.classId}`, () =>
                            setClassDefaultRoom({
                              classId: group.classId,
                              roomId: e.target.value || null,
                            })
                          )
                        }
                        className={`${SELECT} min-w-0 flex-1`}
                      >
                        <option value="">Derslik yok</option>
                        {activeRooms.map(room => (
                          <option key={room.id} value={room.id}>
                            {room.name}
                          </option>
                        ))}
                      </ChoiceSelect>
                    </label>

                    <ul className="mt-3 divide-y divide-slate-100">
                      {group.lessons.map(lesson => {
                        const key = `${lesson.classId}:${lesson.subjectId}`;
                        return (
                          <li
                            key={key}
                            className="flex items-center gap-2 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-[12px] font-bold text-slate-800">
                                {lesson.subjectName}
                              </p>
                              {lesson.teacherName ? (
                                <p className="break-words text-[11px] text-slate-500">
                                  {lesson.teacherName}
                                </p>
                              ) : (
                                <p className="text-[11px] font-semibold text-amber-700">
                                  Öğretmen atanmamış
                                </p>
                              )}
                            </div>
                            <ChoiceSelect
                              aria-label={`${group.className} ${lesson.subjectName} haftalık saat`}
                              value={lesson.weeklyHours}
                              disabled={setupLocked || busyKey !== null}
                              onChange={e =>
                                void run(key, () =>
                                  setClassWeeklyHours({
                                    classId: lesson.classId,
                                    subjectId: lesson.subjectId,
                                    hours: Number(e.target.value),
                                  })
                                )
                              }
                              className={`${SELECT} w-[5.5rem] shrink-0`}
                            >
                              {HOURS.map(hour => (
                                <option key={hour} value={hour}>
                                  {hour} saat
                                </option>
                              ))}
                            </ChoiceSelect>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {timetable.data && lessons.data ? (
        <GeneratorScenarios
          lessons={lessons.data}
          timetable={timetable.data}
          schedule={schedule}
          scheduleTruncated={scheduleTruncated}
          rooms={activeRooms}
        />
      ) : null}
    </div>
  );
}
