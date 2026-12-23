import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ForwardedRef,
} from "react";
import { addMonths, format, isSameMonth, subMonths } from "date-fns";
import { tr } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { PickerDialog } from "./picker/PickerDialog";
import {
  isDayAllowed,
  isoDay,
  monthGridDays,
  parseIsoDay,
} from "./picker/dateTimeParts";
import { labelTextOf, writeNativeValue } from "./picker/nativeField";
import { useCompactPicker } from "./picker/useCompactPicker";

/**
 * Tarih alanı (2026-12-23, kurum sahibi: telefonda tarih seçerken açılan
 * çubuk tasarıma uymuyor).
 *
 * Bilgisayarda düz `<input type="date">`. Telefonda alanın yerinde aynı
 * sınıfları taşıyan bir düğme ve ortada açılan kendi ay takvimimiz.
 * Gerçek alan gizli kalır; seçilen gün ona yazılıp gerçek olay atılır, bu
 * yüzden çağıranın `onChange`/`ref` kodu değişmez (`ChoiceSelect` ile aynı
 * yöntem). `min`, `max`, `required` ve `disabled` tarayıcıdaki gibi işler.
 */

type DateFieldProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & {
  /** Pencerenin başlığı; yoksa bağlı `<label>` ya da `aria-label`. */
  sheetTitle?: string;
};

export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(
  function DateField({ sheetTitle, ...props }, ref) {
    const compact = useCompactPicker();
    if (!compact) return <input ref={ref} type="date" {...props} />;
    return (
      <CompactDate props={props} sheetTitle={sheetTitle} forwardedRef={ref} />
    );
  }
);

const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function CompactDate({
  props,
  sheetTitle,
  forwardedRef,
}: {
  props: Omit<ComponentPropsWithoutRef<"input">, "type">;
  sheetTitle?: string;
  forwardedRef: ForwardedRef<HTMLInputElement>;
}) {
  const nativeRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const {
    id,
    className,
    disabled,
    required,
    value,
    defaultValue,
    min,
    max,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    title: nativeTitle,
    placeholder,
    ...rest
  } = props;
  const [uncontrolled, setUncontrolled] = useState<string>(
    defaultValue === undefined ? "" : String(defaultValue)
  );
  const current = value !== undefined ? String(value) : uncontrolled;
  const selectedDay = parseIsoDay(current);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Tarih seçin");
  const [month, setMonth] = useState(() => selectedDay ?? new Date());
  const minText = min === undefined ? undefined : String(min);
  const maxText = max === undefined ? undefined : String(max);
  const today = isoDay(new Date());

  useImperativeHandle(
    forwardedRef,
    () => nativeRef.current as HTMLInputElement,
    []
  );

  const openSheet = () => {
    if (disabled) return;
    const labelText = triggerRef.current
      ? labelTextOf(triggerRef.current)
      : undefined;
    setTitle(
      sheetTitle ?? labelText ?? ariaLabel ?? nativeTitle ?? "Tarih seçin"
    );
    setMonth(selectedDay ?? parseIsoDay(minText) ?? new Date());
    setOpen(true);
  };

  const choose = (next: string) => {
    setOpen(false);
    const element = nativeRef.current;
    if (!element || next === current) return;
    writeNativeValue(element, next);
    if (value === undefined) setUncontrolled(next);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        data-date-field=""
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        title={nativeTitle}
        onClick={openSheet}
        className={`${className ?? ""} inline-flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className="min-w-0 truncate">
          {selectedDay ? (
            format(selectedDay, "d MMMM yyyy, EEE", { locale: tr })
          ) : (
            <span className="text-slate-400">
              {placeholder ?? "Tarih seçin"}
            </span>
          )}
        </span>
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      </button>
      {/* Gerçek alan: değer, `ref` ve `onChange` burada yaşar. */}
      <input
        ref={nativeRef}
        type="date"
        {...rest}
        value={value}
        defaultValue={defaultValue}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="sr-only"
      />
      <PickerDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        footer={
          <>
            {!required && current ? (
              <button
                type="button"
                onClick={() => choose("")}
                className="mr-auto h-10 rounded-xl px-3 text-[13px] font-bold text-slate-500 hover:bg-slate-100"
              >
                Temizle
              </button>
            ) : null}
            <button
              type="button"
              disabled={!isDayAllowed(today, minText, maxText)}
              onClick={() => choose(today)}
              className="h-10 rounded-xl border border-slate-200 px-4 text-[13px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Bugün
            </button>
          </>
        }
      >
        <div className="px-4 pb-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonth(m => subMonths(m, 1))}
              aria-label="Önceki ay"
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-[15px] font-extrabold capitalize text-slate-900">
              {format(month, "LLLL yyyy", { locale: tr })}
            </p>
            <button
              type="button"
              onClick={() => setMonth(m => addMonths(m, 1))}
              aria-label="Sonraki ay"
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-bold text-slate-400">
            {WEEKDAYS.map(day => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
          </div>
          <div role="grid" className="grid grid-cols-7 gap-1">
            {monthGridDays(month).map(day => {
              const dayText = isoDay(day);
              const allowed = isDayAllowed(dayText, minText, maxText);
              const isSelected = dayText === current;
              const inMonth = isSameMonth(day, month);
              return (
                <button
                  key={dayText}
                  type="button"
                  disabled={!allowed}
                  aria-pressed={isSelected}
                  aria-label={format(day, "d MMMM yyyy, EEEE", { locale: tr })}
                  onClick={() => choose(dayText)}
                  className={`grid h-11 place-items-center rounded-xl text-[14px] font-bold tabular-nums transition active:scale-95 disabled:opacity-25 ${
                    isSelected
                      ? "bg-blue-600 text-white"
                      : dayText === today
                        ? "text-blue-700 ring-1 ring-inset ring-blue-200"
                        : inMonth
                          ? "text-slate-800 hover:bg-slate-100"
                          : "text-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      </PickerDialog>
    </>
  );
}
