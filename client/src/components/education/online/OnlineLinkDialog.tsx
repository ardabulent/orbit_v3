import { useState } from "react";
import { Video } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  isAllowedOnlineUrl,
  setOnlineLessonLink,
} from "@/education/onlineLessonService";

/**
 * Bir dersin çevrim içi bağlantısını girer, değiştirir ya da kaldırır (U1).
 * Kaydedilen adres bir daha gösterilmez (kilitli tablo); değiştirmek için
 * yenisi yapıştırılır. Kim değiştirebilir, sunucu karar verir.
 */
export function OnlineLinkDialog({
  entryId,
  lessonLabel,
  hasLink,
  onClose,
}: {
  entryId: string;
  lessonLabel: string;
  hasLink: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const invalid = url.trim() !== "" && !isAllowedOnlineUrl(url);

  async function save(next: string | null) {
    setBusy(true);
    try {
      await setOnlineLessonLink(entryId, next);
      await queryClient.invalidateQueries({
        queryKey: ["education", "onlineLessons"],
      });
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
            Çevrim içi ders
          </DialogTitle>
          <DialogDescription>
            {lessonLabel}.{" "}
            {hasLink
              ? "Bu dersin bağlantısı kayıtlı. Güvenlik için gösterilmez; değiştirmek için yenisini yapıştırın."
              : 'Zoom, Google Meet ya da Teams bağlantısını yapıştırın. Öğrenciler ders saatinde "Derse katıl" ile girer; bağlantı sayfada görünmez.'}
          </DialogDescription>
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
