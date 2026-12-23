import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ForwardedRef,
} from "react";
import { Clock } from "lucide-react";
import { PickerDialog } from "./picker/PickerDialog";
import { formatTime, minuteOptions, parseTime } from "./picker/dateTimeParts";
import { labelTextOf, writeNativeValue } from "./picker/nativeField";
import { useCompactPicker } from "./picker/useCompactPicker";

/**
 * Saat alanı (2026-12-23). Bilgisayarda düz `<input type="time">`.
 * Telefonda ortada açılan pencerede saat ve dakika düğmeleri; dakikalar
 * 5'er (alanın `step`'i verilmişse ona göre). Gerçek alan gizli kalır ve
 * değeri o taşır (`DateField`, `ChoiceSelect` ile aynı yöntem).
 */

type TimeFieldProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & {
  sheetTitle?: string;
};

export const TimeField = forwardRef<HTMLInputElement, TimeFieldProps>(
  function TimeField({ sheetTitle, ...props }, ref) {
    const compact = useCompactPicker();
    if (!compact) return <input ref={ref} type="time" {...props} />;
    return (
      <CompactTime props={props} sheetTitle={sheetTitle} forwardedRef={ref} />
    );
  }
);

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function CompactTime({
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
    step,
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
  const parts = parseTime(current);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Saat seçin");
  const [draftHour, setDraftHour] = useState<number | null>(null);
  const [draftMinute, setDraftMinute] = useState<number>(0);
  const minutes = minuteOptions(step, parts?.minute ?? null);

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
      sheetTitle ?? labelText ?? ariaLabel ?? nativeTitle ?? "Saat seçin"
    );
    setDraftHour(parts?.hour ?? null);
    setDraftMinute(parts?.minute ?? 0);
    setOpen(true);
  };

  const apply = (next: string) => {
    setOpen(false);
    const element = nativeRef.current;
    if (!element || next === current) return;
    writeNativeValue(element, next);
    if (value === undefined) setUncontrolled(next);
  };

  const chip = (selected: boolean) =>
    `grid h-11 place-items-center rounded-xl text-[14px] font-bold tabular-nums transition active:scale-95 ${
      selected ? "bg-blue-600 text-white" : "text-slate-800 hover:bg-slate-100"
    }`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        data-time-field=""
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        title={nativeTitle}
        onClick={openSheet}
        className={`${className ?? ""} inline-flex items-center justify-between gap-2 text-left tabular-nums disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className="min-w-0 truncate">
          {parts ? (
            formatTime(parts)
          ) : (
            <span className="text-slate-400">{placeholder ?? "--:--"}</span>
          )}
        </span>
        <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      </button>
      <input
        ref={nativeRef}
        type="time"
        {...rest}
        value={value}
        defaultValue={defaultValue}
        step={step}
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
                onClick={() => apply("")}
                className="mr-auto h-10 rounded-xl px-3 text-[13px] font-bold text-slate-500 hover:bg-slate-100"
              >
                Temizle
              </button>
            ) : null}
            <button
              type="button"
              disabled={draftHour === null}
              onClick={() =>
                draftHour !== null &&
                apply(formatTime({ hour: draftHour, minute: draftMinute }))
              }
              className="h-10 rounded-xl bg-blue-600 px-5 text-[13px] font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Tamam
            </button>
          </>
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3">
          <p className="text-center text-[28px] font-extrabold tabular-nums text-slate-900">
            {draftHour === null ? "--" : String(draftHour).padStart(2, "0")}:
            {String(draftMinute).padStart(2, "0")}
          </p>
          <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Saat
          </p>
          <div className="mt-1 grid grid-cols-6 gap-1">
            {HOURS.map(hour => (
              <button
                key={hour}
                type="button"
                aria-pressed={draftHour === hour}
                onClick={() => setDraftHour(hour)}
                className={chip(draftHour === hour)}
              >
                {String(hour).padStart(2, "0")}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Dakika
          </p>
          <div className="mt-1 grid grid-cols-6 gap-1">
            {minutes.map(minute => (
              <button
                key={minute}
                type="button"
                aria-pressed={draftMinute === minute}
                onClick={() => setDraftMinute(minute)}
                className={chip(draftMinute === minute)}
              >
                {String(minute).padStart(2, "0")}
              </button>
            ))}
          </div>
        </div>
      </PickerDialog>
    </>
  );
}
