import { useState } from "react";
import { Video } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isAllowedOnlineUrl } from "@/education/onlineLessonService";

/**
 * Çevrim içi bağlantı penceresi (U1): bir dersin bağlantısı ya da bir
 * öğretmenin kalıcı odası (U1b) girilir, değiştirilir, kaldırılır.
 * Kaydedilen adres bir daha gösterilmez (kilitli tablo); değiştirmek için
 * yenisi yapıştırılır. Kim değiştirebilir, sunucu karar verir.
 */
export function OnlineLinkDialog({
  title,
  description,
  hasLink,
  onSave,
  onClose,
}: {
  title: string;
  description: string;
  /** Kayıtlı bir adres var: "Yeni bağlantı" ve "Bağlantıyı kaldır" çıkar. */
  hasLink: boolean;
  /** `null`: kaldır. Hata fırlatırsa pencere açık kalır. */
  onSave: (url: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const invalid = url.trim() !== "" && !isAllowedOnlineUrl(url);

  async function save(next: string | null) {
    setBusy(true);
    try {
      await onSave(next);
      toast.success(next ? "Bağlantı kaydedildi" : "Bağlantı kaldırıldı");
      onClose();
    } catch (err: unknown) {
      toast.error("Bağlantı kaydedilemedi", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="h-5 w-5 text-slate-500" aria-hidden />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={event => {
            event.preventDefault();
            if (!invalid && url.trim()) void save(url);
          }}
          className="space-y-2"
        >
          <label
            htmlFor="online-lesson-url"
            className="text-[12px] font-bold text-slate-700"
          >
            {hasLink ? "Yeni bağlantı" : "Bağlantı"}
          </label>
          <Input
            id="online-lesson-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://zoom.us/j/…"
            value={url}
            onChange={event => setUrl(event.target.value)}
            aria-invalid={invalid}
            aria-describedby="online-lesson-url-help"
          />
          <p
            id="online-lesson-url-help"
            className={`text-[11px] leading-5 ${invalid ? "font-bold text-rose-600" : "text-slate-500"}`}
          >
            {invalid
              ? "Yalnız https:// ile başlayan Zoom, Google Meet ya da Teams bağlantısı."
              : "Zoom hesabınızda bekleme odası ve toplantı şifresi açık olsun: derse giren, toplantı numarasını Zoom içinde görebilir."}
          </p>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {hasLink ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void save(null)}
                className="mr-auto rounded-xl border border-rose-200 px-4 py-2.5 text-[13px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
              >
                Bağlantıyı kaldır
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-slate-50"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={busy || invalid || !url.trim()}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Kaydet
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
