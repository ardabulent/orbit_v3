import { LogOut, Mail, Phone, Settings } from "lucide-react";
import { useState } from "react";
import { isDemoMode } from "@/auth/runtime";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useProfileContact } from "@/settings/settingsQueries";
import { roleMeta } from "./roleMeta";
import type { Role, Section } from "./types";

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map(word => word[0])
    .join("")
    .slice(0, 3) || "O";

/**
 * Sağ üstteki profil penceresi (ana plan 4.15, 2026-12-01).
 *
 * Baş harfli yuvarlak tıklanabilir oldu: ad, rol, kurum/şube ve profildeki
 * iletişim bilgisi; Ayarlar'a geçiş ve çıkış. Bağlı hesaplar arasında geçiş
 * kendi menüsünde (`AccountSwitchMenu`) kalır.
 *
 * Giriş numarası bilerek yok: kimlikte tutulmuyor, göstermek için oturum
 * çözümlemesine yeni alan eklemek gerekirdi.
 */
export function ProfileMenu({
  role,
  displayName,
  organizationName,
  branchName,
  onNavigate,
  onLogout,
}: {
  role: Role;
  displayName: string;
  organizationName?: string;
  branchName?: string | null;
  onNavigate: (section: Section) => void;
  onLogout?: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const contact = useProfileContact({ enabled: open && !isDemoMode });
  const place = [branchName, organizationName].filter(Boolean).join(" · ");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Profil"
          className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-[11px] font-extrabold text-white ring-offset-2 transition hover:ring-2 hover:ring-slate-300"
        >
          {initialsOf(displayName)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-72 rounded-2xl p-0"
      >
        <div className="flex items-center gap-3 border-b border-slate-100 p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-50 text-[13px] font-extrabold text-blue-700">
            {initialsOf(displayName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-extrabold text-slate-900">
              {displayName || "—"}
            </p>
            <p className="text-[11px] font-bold text-blue-600">
              {roleMeta[role].label}
            </p>
            {place ? (
              <p className="truncate text-[11px] text-slate-500">{place}</p>
            ) : null}
          </div>
        </div>
        {!isDemoMode ? (
          <div className="space-y-1.5 border-b border-slate-100 px-4 py-3 text-[12px]">
            {contact.isLoading ? (
              <p className="text-slate-400">İletişim bilgisi yükleniyor…</p>
            ) : contact.error ? (
              <p className="text-slate-400">İletişim bilgisi okunamadı.</p>
            ) : (
              <>
                <p className="flex items-center gap-2 text-slate-600">
                  <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {contact.data?.phone || (
                    <span className="text-slate-400">Telefon eklenmemiş</span>
                  )}
                </p>
                <p className="flex items-center gap-2 text-slate-600">
                  <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {contact.data?.recoveryEmail || (
                    <span className="text-slate-400">
                      Kurtarma e-postası yok
                    </span>
                  )}
                </p>
              </>
            )}
          </div>
        ) : null}
        <div className="p-2">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onNavigate("Ayarlar");
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 text-slate-400" aria-hidden />
            Profil ve ayarlar
          </button>
          {onLogout ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void onLogout();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-bold text-rose-600 transition hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Çıkış yap
            </button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
