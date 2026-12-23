import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithoutRef,
  type ForwardedRef,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  collectChoiceOptions,
  matchesChoiceSearch,
  type ChoiceOption,
} from "./choiceOptions";

/**
 * Seçim kutusu (2026-12-23, kurum sahibi: "mobilde seçim yapılan yerlerde
 * kötü bir bar açılıyor").
 *
 * Bilgisayarda düz `<select>`: tarayıcının listesi orada sorun değil, uçtan
 * uca testler de onu kullanır. Telefonda (dar ekran ya da dokunmatik)
 * kutunun yerinde aynı sınıfları taşıyan bir düğme çizilir ve alttan
 * uygulamanın kendi listesi açılır; telefonun kendi seçicisi hiç açılmaz.
 *
 * Gerçek `<select>` telefonda da DOM'da kalır (gizli): seçim ona yazılır ve
 * gerçek bir `change` olayı atılır, böylece çağıran tarafın `onChange`'i
 * ve `ref`'i hiç değişmeden çalışır. Sayfadaki 87 kullanımda yalnız etiket
 * adı değişti.
 */

const COMPACT_QUERY = "(max-width: 639px), (pointer: coarse)";

// `matchMedia` olmayan ortamda (eski tarayıcı, test ortamı) düz kutu kalır:
// bilinmeyen durumda bugünkü davranış korunur.
function compactQuery(): MediaQueryList | null {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia(COMPACT_QUERY)
    : null;
}

function subscribeCompact(onChange: () => void) {
  const query = compactQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function useCompactPicker(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => compactQuery()?.matches ?? false,
    () => false
  );
}

/**
 * Listenin başlığı için kutunun etiketi: `for` ile bağlı ya da kutuyu saran
 * `<label>`. Saran etiketin içindeki düğme ve kutu metni çıkarılır.
 */
function labelTextOf(trigger: HTMLButtonElement): string | undefined {
  const label = trigger.labels?.[0];
  if (!label) return undefined;
  const copy = label.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll("button, select, input, textarea")
    .forEach(node => node.remove());
  return copy.textContent?.replace(/\s+/g, " ").trim() || undefined;
}

/** Aramayı göstermek için en az seçenek sayısı. */
const SEARCH_FROM = 10;

type ChoiceSelectProps = ComponentPropsWithoutRef<"select"> & {
  /** Alttan açılan listenin başlığı; yoksa bağlı `<label>` ya da `aria-label`. */
  sheetTitle?: string;
};

export const ChoiceSelect = forwardRef<HTMLSelectElement, ChoiceSelectProps>(
  function ChoiceSelect({ sheetTitle, children, ...props }, ref) {
    const compact = useCompactPicker();
    if (!compact) {
      return (
        <select ref={ref} {...props}>
          {children}
        </select>
      );
    }
    return (
      <CompactChoice props={props} sheetTitle={sheetTitle} forwardedRef={ref}>
        {children}
      </CompactChoice>
    );
  }
);

function CompactChoice({
  props,
  children,
  sheetTitle,
  forwardedRef,
}: {
  props: ComponentPropsWithoutRef<"select">;
  children: ChoiceSelectProps["children"];
  sheetTitle?: string;
  forwardedRef: ForwardedRef<HTMLSelectElement>;
}) {
  const nativeRef = useRef<HTMLSelectElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("Seçin");
  const {
    id,
    className,
    disabled,
    value,
    defaultValue,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    title: nativeTitle,
    ...rest
  } = props;
  // Değeri verilmemiş (kontrolsüz) kutuda son seçim burada izlenir.
  const [uncontrolled, setUncontrolled] = useState<string | undefined>(
    defaultValue === undefined ? undefined : String(defaultValue)
  );

  // Çağıranın `ref`'i gizli gerçek kutuyu gösterir (bilgisayardaki gibi).
  useImperativeHandle(
    forwardedRef,
    () => nativeRef.current as HTMLSelectElement,
    []
  );

  const options = useMemo(() => collectChoiceOptions(children), [children]);
  const current =
    value !== undefined
      ? String(value)
      : (uncontrolled ?? options.find(option => !option.disabled)?.value);
  const selected = options.find(option => option.value === current);
  const visible = options.filter(option => matchesChoiceSearch(option, query));
  // Grup başlığı, grubun ilk görünen satırının üstüne bir kez yazılır.
  const rows = visible.map((option, index) => ({
    option,
    heading:
      option.group && option.group !== visible[index - 1]?.group
        ? option.group
        : null,
  }));

  const openSheet = () => {
    if (disabled) return;
    const labelText = triggerRef.current
      ? labelTextOf(triggerRef.current)
      : undefined;
    setTitle(sheetTitle ?? labelText ?? ariaLabel ?? nativeTitle ?? "Seçin");
    setQuery("");
    setOpen(true);
  };

  const choose = (option: ChoiceOption) => {
    if (option.disabled) return;
    setOpen(false);
    const element = nativeRef.current;
    if (!element || option.value === current) return;
    // Gerçek kutuya yazılır ve gerçek olay atılır: React `onChange`'i bu
    // olayla, `event.target.value` yeni değerken çağırır.
    const setter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value"
    )?.set;
    setter?.call(element, option.value);
    element.dispatchEvent(new Event("change", { bubbles: true }));
    if (value === undefined) setUncontrolled(option.value);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        data-choice-select=""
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
          {selected?.label || <span className="text-slate-400">Seçin</span>}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      </button>
      {/* Gerçek kutu: değer, `ref` ve `onChange` burada yaşar. */}
      <select
        ref={nativeRef}
        {...rest}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="sr-only"
      >
        {children}
      </select>
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-slate-900/40" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // Telefonda klavye kendiliğinden açılmasın; odak listede kalır.
            onOpenAutoFocus={event => event.preventDefault()}
            className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[75dvh] flex-col rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none"
          >
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
              <DialogPrimitive.Title className="truncate text-[15px] font-extrabold text-slate-900">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label="Kapat"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>
            {options.length > SEARCH_FROM ? (
              <div className="mx-4 mb-2 flex h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-slate-400 focus-within:border-blue-500">
                <Search className="h-4 w-4 shrink-0" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Ara"
                  aria-label="Seçeneklerde ara"
                  className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-slate-800 outline-none"
                />
              </div>
            ) : null}
            <div
              role="listbox"
              aria-label={title}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3"
            >
              {visible.length === 0 ? (
                <p className="px-3 py-6 text-center text-[13px] text-slate-400">
                  Eşleşen seçenek yok.
                </p>
              ) : null}
              {rows.map(({ option, heading }, index) => {
                const isSelected = option.value === current;
                return (
                  <div key={`${option.group ?? ""}-${option.value}-${index}`}>
                    {heading ? (
                      <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        {heading}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={option.disabled}
                      onClick={() => choose(option)}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition active:scale-[.99] disabled:opacity-40 ${
                        isSelected
                          ? "bg-blue-50 font-bold text-blue-700"
                          : "text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <span className="min-w-0 break-words">
                        {option.label || "—"}
                      </span>
                      {isSelected ? (
                        <Check className="h-4 w-4 shrink-0" aria-hidden />
                      ) : null}
                    </button>
                  </div>
                );
              })}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
