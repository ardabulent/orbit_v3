import { useState } from "react";
import { Video } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  setOnlineLessonLink,
  type OnlineLesson,
} from "@/education/onlineLessonService";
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

  const description = online.hasOwnLink
    ? `${lessonLabel}. Bu dersin kendi bağlantısı kayıtlı. Güvenlik için gösterilmez; değiştirmek için yenisini yapıştırın.`
    : online.hasLink
      ? `${lessonLabel}. Bu ders öğretmenin çevrim içi odasını kullanıyor (Ayarlar → Çevrim içi ders). Derse özel bir bağlantı girerseniz o açılır.`
      : `${lessonLabel}. Zoom, Google Meet ya da Teams bağlantısını yapıştırın. Öğrenciler ders saatinde "Derse katıl" ile girer; bağlantı sayfada görünmez. Öğretmenin kalıcı odası Ayarlar → Çevrim içi ders'ten de girilebilir.`;

  const join = online.hasLink && online.canJoin && isToday;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {join ? <JoinLessonButton entryId={entryId} /> : null}
      {online.canEdit && !online.hasLink ? (
        // Bağlantısı olmayan derste yalnız simge (GH3, 2026-12-07): her dersin
        // altında yazılı düğme program tablosunu kalabalıklaştırıyordu.
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`${lessonLabel} için çevrim içi ders bağlantısı ekle`}
          title="Çevrim içi ders bağlantısı ekle"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
        >
          <Video className="h-3.5 w-3.5" aria-hidden />
        </button>
      ) : online.canEdit ? (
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
        <LessonLinkDialog
          entryId={entryId}
          description={description}
          hasOwnLink={online.hasOwnLink}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </div>
  );
}

/** Yalnız pencere açıkken çizilir; sorgu istemcisini o zaman ister. */
function LessonLinkDialog({
  entryId,
  description,
  hasOwnLink,
  onClose,
}: {
  entryId: string;
  description: string;
  hasOwnLink: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  return (
    <OnlineLinkDialog
      title="Çevrim içi ders"
      description={description}
      hasLink={hasOwnLink}
      onSave={async url => {
        await setOnlineLessonLink(entryId, url);
        await queryClient.invalidateQueries({
          queryKey: ["education", "onlineLessons"],
        });
      }}
      onClose={onClose}
    />
  );
}
