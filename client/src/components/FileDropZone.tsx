import { useId, useState, type DragEvent, type ReactNode } from "react";
import { FileCheck2, UploadCloud } from "lucide-react";
import { matchesAccept } from "./picker/fileAccept";
import { useCompactPicker } from "./picker/useCompactPicker";

/**
 * Dosya seçme alanı (2026-12-23, kurum sahibi: "içeri fotoğraf aktarmada
 * da öyle"). Uygulamadaki bütün dosya alanları aynı görünür: kesik çizgili
 * alan, simge, başlık, kısa açıklama; seçilen dosyanın adı alanda yazar.
 *
 * Dokununca ya da tıklayınca işletim sisteminin dosya penceresi açılır (o
 * pencereyi tarayıcı çizer, biçimlendirilemez). Bilgisayarda dosya alanın
 * üstüne sürüklenip bırakılabilir; bırakılan dosya `accept`'e uymuyorsa
 * alınmaz ve alanda söylenir. Aynı dosya art arda seçilebilsin diye alan
 * her seçimden sonra boşaltılır. Boyut ve içerik denetimi çağıranda kalır.
 */
export function FileDropZone({
  title,
  hint,
  accept,
  multiple = false,
  disabled = false,
  chosenName,
  size = "md",
  tooltip,
  onFiles,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Seçili dosyanın adı; verilirse başlığın yerinde yazar. */
  chosenName?: string | null;
  /** "sm": form içinde, tek satır. "md": pencerenin ana işi dosyaysa. */
  size?: "sm" | "md";
  tooltip?: string;
  onFiles: (files: File[]) => void;
  /** Alanın altında, tıklanabilir bölgenin dışında kalan ek içerik. */
  children?: ReactNode;
}) {
  const inputId = useId();
  // Telefonda sürükleme yok; "ya da sürükleyin" yalnız bilgisayarda yazar.
  const compact = useCompactPicker();
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);

  const take = (list: FileList | null) => {
    const all = Array.from(list ?? []);
    const files = all.filter(file => matchesAccept(file, accept));
    const picked = multiple ? files : files.slice(0, 1);
    setRejected(
      files.length < all.length ? "Bu dosya türü burada kabul edilmiyor." : null
    );
    if (picked.length > 0) onFiles(picked);
  };

  const onDragOver = (event: DragEvent) => {
    if (disabled) return;
    event.preventDefault();
    setDragging(true);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) take(event.dataTransfer.files);
  };

  const Icon = chosenName ? FileCheck2 : UploadCloud;
  const small = size === "sm";

  return (
    <div className="grid gap-1.5">
      <label
        htmlFor={inputId}
        title={tooltip}
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        data-file-drop-zone=""
        className={`flex items-center rounded-xl border-2 border-dashed text-center transition focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 ${
          small
            ? "min-h-12 gap-3 px-3 py-2.5 text-left"
            : "flex-col justify-center gap-2 px-5 py-8"
        } ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
            : dragging
              ? "cursor-copy border-blue-400 bg-blue-50"
              : chosenName
                ? "cursor-pointer border-blue-200 bg-blue-50/50 hover:border-blue-300"
                : "cursor-pointer border-slate-200 bg-slate-50/60 hover:border-blue-300 hover:bg-blue-50/40"
        }`}
      >
        <span
          className={`grid shrink-0 place-items-center rounded-xl bg-white text-blue-600 shadow-sm ${
            small ? "h-8 w-8" : "h-11 w-11"
          }`}
        >
          <Icon className={small ? "h-4 w-4" : "h-6 w-6"} aria-hidden />
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span
            className={`break-words font-bold text-slate-800 ${
              small ? "text-[12px]" : "text-[13px]"
            }`}
          >
            {chosenName ?? title}
            {!chosenName && !disabled && !compact ? " ya da sürükleyin" : null}
          </span>
          {hint ? (
            <span className="text-[11px] font-normal text-slate-500">
              {chosenName ? "Değiştirmek için yeniden seçin." : hint}
            </span>
          ) : null}
        </span>
        <input
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          onChange={event => {
            take(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {rejected ? (
        <p role="alert" className="text-[11px] font-bold text-rose-600">
          {rejected}
        </p>
      ) : null}
      {children}
    </div>
  );
}
