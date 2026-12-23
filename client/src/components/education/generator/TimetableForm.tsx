import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { saveLessonTimetable } from "@/education/generatorSetupService";
import {
  timetablePeriods,
  timetableProblem,
  weeklyCapacity,
  type LessonTimetable,
} from "@/education/timetable";
import type { IsoWeekDay } from "@/education/weekDays";
import { FORM_INPUT, FormField, PRIMARY_BUTTON } from "../FormLayout";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { TimeField } from "@/components/TimeField";

const DAY_SHORT: [IsoWeekDay, string][] = [
  [1, "Pzt"],
  [2, "Sal"],
  [3, "Çar"],
  [4, "Per"],
  [5, "Cum"],
  [6, "Cmt"],
  [7, "Paz"],
];

function numberValue(value: string): number {
  return value === "" ? Number.NaN : Number(value);
}

/**
 * Ders saatleri çizelgesinin formu (U3a). Önizleme kaydetmeden önce günün
 * ders saatlerini gösterir; kurallar sunucuda yine denetlenir.
 */
export function TimetableForm({
  organizationId,
  initial,
}: {
  organizationId: string;
  initial: LessonTimetable;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<LessonTimetable>(initial);
  const [busy, setBusy] = useState(false);
  const problem = timetableProblem(draft);
  const periods = timetablePeriods(draft);

  function patch(next: Partial<LessonTimetable>) {
    setDraft(current => ({ ...current, ...next }));
  }

  function toggleDay(day: IsoWeekDay) {
    patch({
      days: draft.days.includes(day)
        ? draft.days.filter(item => item !== day)
        : [...draft.days, day].sort((a, b) => a - b),
    });
  }

  async function save() {
    setBusy(true);
    try {
      await saveLessonTimetable(organizationId, draft);
      await queryClient.invalidateQueries({
        queryKey: ["education", "generator"],
      });
      toast.success("Ders saatleri kaydedildi");
    } catch (err: unknown) {
      toast.error("Ders saatleri kaydedilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        if (!problem) void save();
      }}
      className="space-y-4"
    >
      <fieldset>
        <legend className="text-[12px] font-bold text-slate-700">
          Ders olan günler
        </legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DAY_SHORT.map(([day, label]) => {
            const on = draft.days.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDay(day)}
                className={`h-9 min-w-[3rem] rounded-lg border px-3 text-[12px] font-bold transition ${
                  on
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 text-slate-500 hover:border-slate-300"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="İlk ders">
          <TimeField
            value={draft.firstStartsAt}
            onChange={e => patch({ firstStartsAt: e.target.value })}
            className={FORM_INPUT}
          />
        </FormField>
        <FormField label="Ders süresi (dk)">
          <input
            type="number"
            min={20}
            max={120}
            value={Number.isNaN(draft.lessonMinutes) ? "" : draft.lessonMinutes}
            onChange={e =>
              patch({ lessonMinutes: numberValue(e.target.value) })
            }
            className={FORM_INPUT}
          />
        </FormField>
        <FormField label="Teneffüs (dk)">
          <input
            type="number"
            min={0}
            max={60}
            value={Number.isNaN(draft.breakMinutes) ? "" : draft.breakMinutes}
            onChange={e => patch({ breakMinutes: numberValue(e.target.value) })}
            className={FORM_INPUT}
          />
        </FormField>
        <FormField label="Günde kaç ders">
          <input
            type="number"
            min={1}
            max={14}
            value={Number.isNaN(draft.lessonsPerDay) ? "" : draft.lessonsPerDay}
            onChange={e => {
              const lessonsPerDay = numberValue(e.target.value);
              patch({
                lessonsPerDay,
                lunchAfter:
                  draft.lunchAfter !== null && draft.lunchAfter >= lessonsPerDay
                    ? null
                    : draft.lunchAfter,
              });
            }}
            className={FORM_INPUT}
          />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Öğle arası">
          <ChoiceSelect
            value={draft.lunchAfter ?? ""}
            onChange={e =>
              patch({
                lunchAfter: e.target.value ? Number(e.target.value) : null,
                lunchMinutes:
                  e.target.value && draft.lunchMinutes < draft.breakMinutes
                    ? 45
                    : draft.lunchMinutes,
              })
            }
            className={FORM_INPUT}
          >
            <option value="">Yok</option>
            {Array.from(
              { length: Math.max(0, (draft.lessonsPerDay || 0) - 1) },
              (_, i) => i + 1
            ).map(n => (
              <option key={n} value={n}>
                {n}. dersten sonra
              </option>
            ))}
          </ChoiceSelect>
        </FormField>
        {draft.lunchAfter !== null ? (
          <FormField label="Öğle arası süresi (dk)">
            <input
              type="number"
              min={draft.breakMinutes}
              max={180}
              value={Number.isNaN(draft.lunchMinutes) ? "" : draft.lunchMinutes}
              onChange={e =>
                patch({ lunchMinutes: numberValue(e.target.value) })
              }
              className={FORM_INPUT}
            />
          </FormField>
        ) : null}
      </div>

      {problem ? (
        <p className="text-[12px] font-bold text-rose-600">{problem}</p>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <p className="text-[12px] font-bold text-slate-700">
            Haftada {weeklyCapacity(draft)} ders saati
          </p>
          <ol className="mt-2 grid gap-1 text-[12px] tabular-nums text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
            {periods.map(period => (
              <li key={period.index}>
                <span className="font-bold text-slate-800">
                  {period.index}. ders
                </span>{" "}
                {period.startsAt}–{period.endsAt}
                {draft.lunchAfter === period.index ? (
                  <span className="block text-[11px] text-amber-700">
                    ardından öğle arası
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy || Boolean(problem)}
          className={PRIMARY_BUTTON}
        >
          Kaydet
        </button>
      </div>
    </form>
  );
}
