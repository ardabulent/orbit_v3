import { useEffect, useMemo, useState } from "react";
import { QrCode } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  loadQrAttendanceCode,
  qrAttendanceUrl,
} from "@/education/qrAttendanceService";
import { qrMatrix } from "./qrAttendance";

/** Kod sunucuda 10 sn'lik pencerelerle değişir; yarı sürede bir sorulur. */
const REFRESH_MS = 5_000;

/**
 * Tahtaya yansıtılan QR (U8). Öğretmen ekranı açık tutar; öğrenciler
 * telefon kamerasıyla okutur. Okutanlar arkadaki listeye canlı düşer.
 *
 * "Yoklamayı bitir": tur kapanır, okutmayanlar "Gelmedi" işaretlenir ama
 * KAYDEDİLMEZ — öğretmen listeye bakar, düzeltir, sonra kaydeder.
 * Kapatma düğmesi (X) turu kapatır, kimseyi işaretlemez.
 */
export function QrAttendancePanel({
  sessionId,
  title,
  scanned,
  total,
  onFinish,
  onClose,
}: {
  sessionId: string;
  title: string;
  /** Katıldı sayısı (okutan + öğretmenin işaretledikleri). */
  scanned: number;
  total: number;
  onFinish: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const next = await loadQrAttendanceCode(sessionId);
        if (stopped) return;
        setCode(next);
        setError(null);
        timer = window.setTimeout(() => void tick(), REFRESH_MS);
      } catch (err: unknown) {
        // Ders bitti ya da tur kapandı: kod artık geçersiz, eskisini
        // göstermeye devam etmek öğrenciyi yanıltır.
        if (stopped) return;
        setCode(null);
        setError(err instanceof Error ? err.message : "QR kodu alınamadı.");
      }
    };
    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [sessionId]);

  const matrix = useMemo(
    () =>
      code ? qrMatrix(qrAttendanceUrl(code, window.location.origin)) : null,
    [code]
  );

  return (
    <Dialog open onOpenChange={open => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-slate-500" aria-hidden />
            QR ile yoklama
          </DialogTitle>
          <DialogDescription>
            {title}. Öğrenciler telefon kamerasıyla okutsun; kod 10 saniyede bir
            değişir.
          </DialogDescription>
        </DialogHeader>

        <div className="grid place-items-center">
          {matrix ? (
            <svg
              role="img"
              aria-label="Yoklama QR kodu"
              viewBox={`-2 -2 ${matrix.length + 4} ${matrix.length + 4}`}
              shapeRendering="crispEdges"
              className="aspect-square w-full max-w-[min(560px,58vh)] rounded-xl bg-white p-2"
            >
              <rect
                x={-2}
                y={-2}
                width={matrix.length + 4}
                height={matrix.length + 4}
                fill="#fff"
              />
              {matrix.flatMap((row, y) =>
                row.map((dark, x) =>
                  dark ? (
                    <rect
                      key={`${x}-${y}`}
                      x={x}
                      y={y}
                      width={1}
                      height={1}
                      fill="#0f172a"
                    />
                  ) : null
                )
              )}
            </svg>
          ) : error ? (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-4 py-6 text-center text-[13px] font-bold text-rose-700"
            >
              {error}
            </p>
          ) : (
            <div className="aspect-square w-full max-w-[min(560px,58vh)] animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>

        <p
          className="text-center text-[15px] font-extrabold text-slate-800"
          aria-live="polite"
        >
          {scanned} / {total} öğrenci katıldı
        </p>
        <p className="text-center text-[11px] leading-5 text-slate-500">
          Sayıyı sınıftaki kişi sayısıyla karşılaştırın. Bitirince okutmayanlar
          "Gelmedi" işaretlenir; kaydetmeden önce listeyi düzeltebilirsiniz.
        </p>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-slate-50"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={onFinish}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-bold text-white hover:bg-slate-800"
          >
            Yoklamayı bitir
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
