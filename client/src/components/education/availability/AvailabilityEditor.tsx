import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  addTeacherUnavailability,
  removeTeacherUnavailability,
} from "@/education/availabilityService";
import { rangeLabel } from "@/education/availability";
import { WEEK_DAYS, weekDayToIso, type WeekDay } from "@/education/weekDays";
import { FORM_INPUT, FormField, PRIMARY_BUTTON } from "../FormLayout";
import { Badge, CardSkeleton, ErrorState } from "../shared";
import { useTeacherUnavailability } from "./useTeacherUnavailability";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { TimeField } from "@/components/TimeField";

/**
 * Bir öğretmenin "uygun değilim" aralıkları (U2): liste, kaldırma ve ekleme.
 * Var olan derslerle çakışan aralık eklenebilir; öğretmen eklediyse
 * yöneticiye bildirim gider (sunucuda). Kim değiştirebilir, sunucu karar
 * verir.
 */
export function AvailabilityEditor({
  membershipId,
  isSelf,
}: {
  membershipId: string;
  /** Öğretmen kendi uygunluğunu düzenliyor (yalnız metin içindir). */
  isSelf: boolean;
}) {
  const queryClient = useQueryClient();
  const ranges = useTeacherUnavailability(membershipId);
  const [day, setDay] = useState<WeekDay>("Pazartesi");
  const [startsAt, setStartsAt] = useState("09:00");
  const [endsAt, setEndsAt] = useState("12:00");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const invalid = !startsAt || !endsAt || endsAt <= startsAt;

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ["education", "availability"],
    });
  }

  async function add() {
    setBusy(true);
    try {
      await addTeacherUnavailability({
        membershipId,
        day: weekDayToIso(day),
        startsAt,
        endsAt,
        note,
      });
      await refresh();
      setNote("");
      toast.success("Aralık eklendi");
    } catch (err: unknown) {
      toast.error("Aralık eklenemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await removeTeacherUnavailability(id);
      await refresh();
      toast.success("Aralık kaldırıldı");
    } catch (err: unknown) {
      toast.error("Aralık kaldırılamadı", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {ranges.isPending ? (
        <CardSkeleton />
      ) : ranges.isError ? (
        <ErrorState
          title="Uygunluk alınamadı"
          message={ranges.error.message}
          onRetry={() => void ranges.refetch()}
        />
      ) : ranges.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-[12px] text-slate-500">
          {isSelf
            ? "Henüz bir aralık girmediniz; haftanın her saatinde uygun görünüyorsunuz."
            : "Bu öğretmen henüz bir aralık girmedi; haftanın her saatinde uygun görünüyor."}
        </p>
      ) : (
        <ul className="space-y-2">
          {ranges.data.map(range => (
            <li
              key={range.id}
              className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="whitespace-nowrap text-[13px] font-extrabold tabular-nums text-slate-800">
                  {rangeLabel(range)}
                </p>
                {range.note ? (
                  <p className="break-words text-[11px] text-slate-500">
                    {range.note}
                  </p>
                ) : null}
                {range.lessonCount > 0 ? (
                  <span className="mt-1.5 inline-block">
                    <Badge tone="amber">
                      {range.lessonCount} ders bu aralıkta
                    </Badge>
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove(range.id)}
                aria-label={`${rangeLabel(range)} aralığını kaldır`}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={event => {
          event.preventDefault();
          if (!invalid) void add();
        }}
        className="rounded-xl border border-slate-200 p-4"
      >
        <p className="text-[12px] font-extrabold text-slate-800">
          Uygun olmadığı aralık ekle
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1.2fr_1fr_1fr]">
          <FormField label="Gün">
            <ChoiceSelect
              value={day}
              onChange={e => setDay(e.target.value as WeekDay)}
              className={FORM_INPUT}
            >
              {WEEK_DAYS.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </ChoiceSelect>
          </FormField>
          <FormField label="Başlangıç">
            <TimeField
              value={startsAt}
              onChange={e => setStartsAt(e.target.value)}
              className={FORM_INPUT}
            />
          </FormField>
          <FormField label="Bitiş">
            <TimeField
              value={endsAt}
              onChange={e => setEndsAt(e.target.value)}
              className={FORM_INPUT}
            />
          </FormField>
        </div>
        <div className="mt-3">
          <FormField label="Not (isteğe bağlı)">
            <input
              value={note}
              maxLength={120}
              onChange={e => setNote(e.target.value)}
              placeholder="Örn. okulda dersim var"
              className={FORM_INPUT}
            />
          </FormField>
        </div>
        {invalid ? (
          <p className="mt-2 text-[11px] font-bold text-rose-600">
            Bitiş saati başlangıçtan sonra olmalı.
          </p>
        ) : null}
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            disabled={busy || invalid}
            className={PRIMARY_BUTTON}
          >
            Aralığı ekle
          </button>
        </div>
        {isSelf ? (
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Var olan bir dersinize denk gelen aralık eklerseniz kurum
            yöneticisine bildirim gider; program kendiliğinden değişmez.
          </p>
        ) : null}
      </form>
    </div>
  );
}
