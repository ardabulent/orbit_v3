import { useState } from "react";
import { Video } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { isDemoMode } from "@/auth/runtime";
import { educationKeys } from "@/education/queries/educationKeys";
import {
  loadOnlineTeacherRooms,
  setOnlineTeacherRoom,
  type OnlineTeacherRoom,
} from "@/education/onlineLessonService";
import { OnlineLinkDialog } from "../online/OnlineLinkDialog";
import { CardSkeleton, EmptyState, ErrorState } from "../shared";
import type { Role } from "../types";

/**
 * Ayarlar → Çevrim içi ders (U1b, karar 2026-12-06): her öğretmenin kalıcı
 * Zoom/Meet/Teams odası bir kez girilir; kendi bağlantısı olmayan dersler
 * öğretmenin odasına (vekil gününde vekilin odasına) gider. Yönetici
 * bütün öğretmenleri, öğretmen yalnız kendisini görür — listeyi sunucu
 * süzer; buradaki rol ayrımı yalnız metin içindir, güvenlik sınırı değildir.
 */
export function SettingsOnlineSection({ role }: { role: Role }) {
  const { identity } = useAuth();
  const organizationId = identity?.membership?.organizationId ?? "";
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<OnlineTeacherRoom | null>(null);
  const rooms = useQuery({
    queryKey: educationKeys.onlineTeacherRooms(organizationId),
    queryFn: () => loadOnlineTeacherRooms(organizationId),
    enabled: !isDemoMode && Boolean(organizationId),
  });

  return (
    <div>
      <h2 className="font-display text-[17px] font-extrabold tracking-[-.03em] text-slate-900">
        Çevrim içi ders odaları
      </h2>
      <p className="mt-1 text-[12px] leading-5 text-slate-500">
        {role === "admin"
          ? "Her öğretmenin kalıcı Zoom, Google Meet ya da Teams odasını bir kez girin. Kendi bağlantısı olmayan dersler öğretmenin odasına, vekil gününde vekilin odasına gider."
          : "Kalıcı Zoom, Google Meet ya da Teams odanızı bir kez girin. Kendi bağlantısı olmayan dersleriniz bu odaya gider."}{" "}
        Bağlantı kaydedildikten sonra gösterilmez; öğrenciler yalnız ders
        saatinde "Derse katıl" ile girer.
      </p>

      <div className="mt-4 space-y-2">
        {isDemoMode ? (
          <EmptyState
            title="Demo modunda kapalı"
            description="Çevrim içi ders odaları gerçek kurum hesabında girilir."
          />
        ) : rooms.isPending ? (
          <CardSkeleton />
        ) : rooms.isError ? (
          <ErrorState
            message="Öğretmen odaları alınamadı."
            onRetry={() => void rooms.refetch()}
          />
        ) : rooms.data.length === 0 ? (
          <EmptyState
            title="Öğretmen yok"
            description="Kuruma öğretmen eklendiğinde odaları burada girilir."
          />
        ) : (
          rooms.data.map(room => (
            <div
              key={room.membershipId}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-4 py-3"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                <Video className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-[13px] font-extrabold text-slate-800">
                  {room.displayName}
                </p>
                <p
                  className={`text-[11px] font-bold ${room.hasRoom ? "text-emerald-700" : "text-slate-400"}`}
                >
                  {room.hasRoom ? "Oda kayıtlı" : "Oda girilmedi"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(room)}
                aria-label={`${room.displayName} çevrim içi odası`}
                className="h-8 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                {room.hasRoom ? "Değiştir" : "Oda gir"}
              </button>
            </div>
          ))
        )}
      </div>

      {editing ? (
        <OnlineLinkDialog
          title="Çevrim içi ders odası"
          description={
            editing.hasRoom
              ? `${editing.displayName}. Oda kayıtlı. Güvenlik için gösterilmez; değiştirmek için yenisini yapıştırın.`
              : `${editing.displayName}. Kalıcı Zoom, Google Meet ya da Teams odasının bağlantısını yapıştırın.`
          }
          hasLink={editing.hasRoom}
          onSave={async url => {
            await setOnlineTeacherRoom(editing.membershipId, url);
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: educationKeys.onlineTeacherRooms(organizationId),
              }),
              queryClient.invalidateQueries({
                queryKey: ["education", "onlineLessons"],
              }),
            ]);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
