import { KeyRound, LogOut, Mail, Phone, Settings } from "lucide-react";
import { isDemoMode } from "@/auth/runtime";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProfileContact } from "@/settings/settingsQueries";
import { roleMeta } from "../roleMeta";
import type { Role } from "../types";
import { initialsOf } from "./initials";
import { ProfileRoleSummary } from "./ProfileRoleSummary";

/**
 * Ortada açılan büyük profil kartı (pilot planı Y2, 2026-12-04). Sağ üstteki
 * küçük profil penceresinin (4.15) yerini aldı; kenar çubuğundaki kullanıcı
 * kartından da açılır. Yalnız kişinin kendi profili — kurum sahibinin seçimi.
 *
 * Giriş numarası bilerek yok: kimlikte tutulmuyor (yalnız kurum kodu, ilk
 * dört hane). Göstermek için oturum çözümlemesine yeni alan gerekirdi.
 */
export function ProfileCard({
  open,
  onOpenChange,
  role,
  displayName,
  organizationName,
  branchName,
  organizationCode,
  onOpenSettings,
  onLogout,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role;
  displayName: string;
  organizationName?: string;
  branchName?: string | null;
  organizationCode: number | null;
  onOpenSettings: (category: "profil" | "guvenlik") => void;
  onLogout: () => void;
}) {
  const live = open && !isDemoMode;
  const contact = useProfileContact({ enabled: live });
  const place = [organizationName, branchName].filter(Boolean).join(" · ");
  const meta = roleMeta[role];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-[440px]">
        <div className="flex flex-col items-center gap-2 border-b border-slate-100 px-6 pb-5 pt-8 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-slate-900 text-[24px] font-extrabold text-white">
            {initialsOf(displayName)}
          </span>
          <DialogTitle className="mt-1 text-[20px] font-extrabold text-slate-900">
            {displayName || "—"}
          </DialogTitle>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.color}`}
          >
            <meta.icon className="h-3.5 w-3.5" aria-hidden />
            {meta.label}
          </span>
          <DialogDescription className="text-[12px] text-slate-500">
            {place || "Kurum bilgisi yok"}
          </DialogDescription>
        </div>

        {!isDemoMode ? (
          <div className="grid gap-2 border-b border-slate-100 px-6 py-4 text-[12px] sm:grid-cols-2">
            {contact.isLoading ? (
              <p className="text-slate-400">İletişim bilgisi yükleniyor…</p>
            ) : contact.error ? (
              <p className="text-slate-400">İletişim bilgisi okunamadı.</p>
            ) : (
              <>
                <p className="flex min-w-0 items-center gap-2 text-slate-600">
                  <Phone
                    className="h-3.5 w-3.5 shrink-0 text-slate-400"
                    aria-hidden
                  />
                  <span className="truncate">
                    {contact.data?.phone || (
                      <span className="text-slate-400">Telefon eklenmemiş</span>
                    )}
                  </span>
                </p>
                <p className="flex min-w-0 items-center gap-2 text-slate-600">
                  <Mail
                    className="h-3.5 w-3.5 shrink-0 text-slate-400"
                    aria-hidden
                  />
                  <span className="truncate">
                    {contact.data?.recoveryEmail || (
                      <span className="text-slate-400">
                        Kurtarma e-postası yok
                      </span>
                    )}
                  </span>
                </p>
              </>
            )}
          </div>
        ) : null}

        {!isDemoMode ? (
          <div className="space-y-4 border-b border-slate-100 px-6 py-4">
            <ProfileRoleSummary
              role={role}
              enabled={live}
              organizationCode={organizationCode}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2 p-4">
          <CardButton
            icon={<Settings className="h-4 w-4" aria-hidden />}
            label="Ayarlar"
            onClick={() => onOpenSettings("profil")}
          />
          <CardButton
            icon={<KeyRound className="h-4 w-4" aria-hidden />}
            label="Şifre değiştir"
            onClick={() => onOpenSettings("guvenlik")}
          />
          <CardButton
            icon={<LogOut className="h-4 w-4" aria-hidden />}
            label="Çıkış"
            danger
            onClick={onLogout}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CardButton({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // Çerçeve yalnız klavyeyle gezinirken: pencere açılınca odak ilk düğmeye
      // düşüyor ve fareyle açanda "seçili" gibi görünüyordu.
      className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
        danger
          ? "border-rose-100 text-rose-600 hover:bg-rose-50"
          : "border-slate-200 text-slate-700 hover:bg-slate-50"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
