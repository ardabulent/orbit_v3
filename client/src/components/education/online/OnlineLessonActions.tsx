import { useState } from "react";
import { Video } from "lucide-react";
import type { OnlineLesson } from "@/education/onlineLessonService";
import { JoinLessonButton } from "./JoinLessonButton";
import { OnlineLinkDialog } from "./OnlineLinkDialog";

/**
 * Ders programı kartının çevrim içi satırı (U1):
 *   - bağlantıyı girebilen (yönetici, dersin öğretmeni): "Bağlantı ekle" /
 *     "Çevrim içi" düğmesi → bağlantı penceresi;
 *   - bugün girebilen: "Derse katıl";
 *   - bağlantı var ama bugün değil: yalnız "Çevrim içi" etiketi.
 * Bilgi yoksa (dersin çevrim içi yanı yok) hiçbir şey çizilmez.
 */
export function OnlineLessonActions({
  entryId,
  lessonLabel,
  online,
  isToday,
  className = "",
}: {
  entryId: string;
  lessonLabel: string;
  online: OnlineLesson | undefined;
  isToday: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  if (!online) return null;

  const join = online.hasLink && online.canJoin && isToday;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {join ? <JoinLessonButton entryId={entryId} /> : null}
      {online.canEdit ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`${lessonLabel} çevrim içi ders bağlantısı`}
          className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-bold transition ${
            online.hasLink
              ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
              : "border-dashed border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700"
          }`}
        >
          <Video className="h-3 w-3" aria-hidden />
          {online.hasLink ? "Çevrim içi" : "Bağlantı ekle"}
        </button>
      ) : online.hasLink && !join ? (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700">
          <Video className="h-3 w-3" aria-hidden />
          Çevrim içi
        </span>
      ) : null}
      {editing ? (
        <OnlineLinkDialog
          entryId={entryId}
          lessonLabel={lessonLabel}
          hasLink={online.hasLink}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </div>
  );
}
