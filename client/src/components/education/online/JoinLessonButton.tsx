import { useState } from "react";
import { Video } from "lucide-react";
import { toast } from "sonner";
import { joinOnlineLesson } from "@/education/onlineLessonService";

/**
 * "Derse katıl" (U1). Adres sayfada hiç durmaz: basınca sunucu yetkiyi ve
 * ders saatini denetler, adresi verir, giriş kaydedilir; yeni sekme o anda
 * Zoom/Meet/Teams'e gider (telefonda uygulama açılır).
 *
 * Yeni sekme tıklama anında açılır, adres gelince yüklenir: sonradan açılan
 * pencereyi tarayıcının açılır pencere engelleyicisi durdurur. Açılamazsa
 * (engellendiyse) aynı sekmede gidilir.
 */
export function JoinLessonButton({
  entryId,
  label = "Derse katıl",
  className = "",
}: {
  entryId: string;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function join() {
    const win = window.open("", "_blank");
    setBusy(true);
    try {
      const url = await joinOnlineLesson(entryId);
      if (win) {
        win.opener = null;
        win.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (err: unknown) {
      win?.close();
      toast.error("Derse katılınamadı", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void join()}
      disabled={busy}
      className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-60 ${className}`}
    >
      <Video className="h-3.5 w-3.5" aria-hidden />
      {busy ? "Açılıyor…" : label}
    </button>
  );
}
