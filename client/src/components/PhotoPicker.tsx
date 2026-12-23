import { useId } from "react";
import { Camera, Images } from "lucide-react";
import { FileDropZone } from "./FileDropZone";
import { useCompactPicker } from "./picker/useCompactPicker";

/**
 * Fotoğraf seçici (2026-12-23). Önceki alan `capture="environment"` ile
 * telefonda doğrudan kamerayı açıyordu; galerideki bir fotoğraf
 * seçilemiyordu. Telefonda iki düğme: "Fotoğraf çek" (kamera) ve
 * "Galeriden seç". Bilgisayarda ortak dosya alanı (sürükle-bırak dahil).
 */
export function PhotoPicker({
  hasPhoto,
  hint,
  onFile,
}: {
  hasPhoto: boolean;
  hint?: string;
  onFile: (file: File) => void;
}) {
  const compact = useCompactPicker();
  const cameraId = useId();
  const galleryId = useId();

  if (!compact) {
    return (
      <FileDropZone
        size="sm"
        accept="image/*"
        title={hasPhoto ? "Fotoğrafı değiştir" : "Fotoğraf seçin"}
        hint={hint}
        onFiles={files => onFile(files[0])}
      />
    );
  }

  const button =
    "flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-bold text-slate-700 transition focus-within:ring-2 focus-within:ring-blue-100 active:scale-[.98]";
  const pick = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (file) onFile(file);
  };

  return (
    <div className="grid gap-1">
      <div className="flex gap-2">
        <label htmlFor={cameraId} className={button}>
          <Camera className="h-4 w-4 text-blue-600" aria-hidden />
          Fotoğraf çek
          <input
            id={cameraId}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={event => pick(event.target)}
          />
        </label>
        <label htmlFor={galleryId} className={button}>
          <Images className="h-4 w-4 text-blue-600" aria-hidden />
          Galeriden seç
          <input
            id={galleryId}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={event => pick(event.target)}
          />
        </label>
      </div>
      {hint ? (
        <span className="text-[10px] font-normal text-slate-400">{hint}</span>
      ) : null}
    </div>
  );
}
