import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { checkInWithQr } from "@/education/qrAttendanceService";
import { releaseQrCheckIn, takePendingCheckIn } from "@/education/qrCheckIn";
import type { Role } from "../types";

type Outcome = { ok: boolean; title: string; detail: string };

/**
 * Sayfa ömründe bir kez çalışır: kod tek kullanımlıktır ve React geliştirme
 * kipinde efekti iki kez kurar — ikinci kurulum aynı sonucu bekler.
 */
let once: Promise<Outcome | null> | null = null;

function resolvePendingCheckIn(role: Role): Promise<Outcome | null> {
  once ??= (async (): Promise<Outcome | null> => {
    const pending = takePendingCheckIn();
    if (!pending) return null;
    if (pending.kind === "error") {
      return {
        ok: false,
        title: "Yoklamaya katılınamadı",
        detail: pending.message,
      };
    }
    if (role !== "student") {
      return {
        ok: false,
        title: "Bu kod öğrenciler için",
        detail: "QR yoklamaya yalnız öğrenci hesabıyla katılınır.",
      };
    }
    try {
      const result = await checkInWithQr(pending.code);
      return {
        ok: true,
        title: result.already
          ? "Bu derste zaten işaretlisiniz"
          : "Yoklamaya katıldınız",
        detail: `${result.lesson} · ${result.className}`,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        title: "Yoklamaya katılınamadı",
        detail:
          err instanceof Error ? err.message : "Bilinmeyen bir hata oluştu.",
      };
    }
  })();
  return once;
}

/**
 * Okutulan QR'ın sonucu (U8). Uygulama açılırken yakalanan kod varsa,
 * girişten sonra bir kez yoklamaya katılır ve sonucu gösterir. Öğrenci
 * olmayan biri okuttuysa kod gönderilmez. Yetki sunucuda
 * (`check_in_with_qr`).
 */
export function QrCheckInDialog({ role }: { role: Role }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    let ignore = false;
    void resolvePendingCheckIn(role).then(result => {
      if (ignore) return;
      if (result) setOutcome(result);
      else releaseQrCheckIn();
    });
    return () => {
      ignore = true;
    };
  }, [role]);

  const close = () => {
    setOutcome(null);
    releaseQrCheckIn();
  };

  if (!outcome) return null;
  const Icon = outcome.ok ? CheckCircle2 : XCircle;
  return (
    <Dialog open onOpenChange={open => (!open ? close() : undefined)}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Icon
              className={`h-6 w-6 ${outcome.ok ? "text-emerald-600" : "text-rose-600"}`}
              aria-hidden
            />
            {outcome.title}
          </DialogTitle>
          <DialogDescription>{outcome.detail}</DialogDescription>
        </DialogHeader>
        <button
          type="button"
          onClick={close}
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-bold text-white"
        >
          Tamam
        </button>
      </DialogContent>
    </Dialog>
  );
}
