import { useEffect, useRef, useState } from "react";
import { scaledSize } from "@/education/mistakePhoto";

/**
 * Seçilen fotoğrafın önizlemesi (4.21 B). Dosya bir bağlantıya (`blob:`)
 * çevrilip `<img src>`e verilmez; doğrudan tuvale çizilir. Kod taraması
 * (CodeQL js/xss-through-dom) kullanıcının seçtiği dosyadan üretilen
 * bağlantıyı bir kaynak özniteliğine vermeyi işaretledi; tuval bu yolu
 * tamamen kaldırır (2026-12-03).
 */
export function PhotoPreview({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let bitmap: ImageBitmap | null = null;
    createImageBitmap(file, { imageOrientation: "from-image" })
      .then(image => {
        bitmap = image;
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const size = scaledSize(image.width, image.height, 256);
        canvas.width = size.width;
        canvas.height = size.height;
        canvas
          .getContext("2d")
          ?.drawImage(image, 0, 0, size.width, size.height);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      bitmap?.close();
    };
  }, [file]);

  if (failed)
    return (
      <div className="flex h-24 w-32 items-center justify-center rounded-xl border border-slate-200 px-2 text-center text-[10px] text-slate-500">
        Önizleme yok; kaydederken denenir.
      </div>
    );
  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Seçilen fotoğraf"
      className="h-24 w-32 rounded-xl border border-slate-200 object-contain"
    />
  );
}
