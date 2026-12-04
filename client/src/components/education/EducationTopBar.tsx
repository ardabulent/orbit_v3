import { Menu } from "lucide-react";
import { AccountSwitchMenu } from "@/components/auth/AccountSwitchMenu";
import { isDemoMode } from "@/auth/runtime";
import { ChildSwitcher } from "./guardianChild/ChildSwitcher";
import { NotificationBell } from "./NotificationBell";
import { initialsOf } from "./profile/initials";
import { roleMeta } from "./roleMeta";
import type { Role, Section } from "./types";

/**
 * Kurum panelinin yapışkan üst çubuğu: telefonda menü düğmesi, kurum/şube adı, zil,
 * çocuk seçici, hesap menüsü ve (yalnız demoda) rol değiştirici.
 * `EducationPlatform`'dan bölündü (2026-10-25, ana plan 5.3).
 */
export function EducationTopBar({
  role,
  displayName,
  organizationName,
  branchName,
  onOpenMobileNav,
  onNavigate,
  canSwitchRole,
  onChangeRole,
  onOpenProfile,
}: {
  role: Role;
  displayName: string;
  organizationName?: string;
  branchName?: string | null;
  onOpenMobileNav: () => void;
  onNavigate: (section: Section) => void;
  canSwitchRole: boolean;
  onChangeRole: (role: Role) => void;
  onOpenProfile: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-[68px] print:hidden items-center justify-between border-b border-slate-200/80 bg-[#f6f8fc]/90 dark:bg-[#0b1120]/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onOpenMobileNav}
          aria-label="Menüyü aç"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        {/* Y1 (2026-12-03): daraltma düğmesi kenar çubuğunun başlığına
          taşındı; rol açıklaması ("Kurum genelini yönetin") kaldırıldı —
          rol zaten kenar çubuğundaki kartta yazıyor. Burada yalnız kurum
          adı okunur boyda, şube yanında etiket. Akademik dönem eskiden
          burada yazılıydı ve hiçbir yerden gelmiyordu; kurum adı
          çözülemezse başlık boş kalır. */}
        {/* Telefonda şube etiketi adın altına iner; yan yana iken sabit
          genişlikli etiket kurum adını tamamen kesiyordu (2026-12-04). */}
        <div className="flex min-w-0 flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
          {organizationName ? (
            <p className="max-w-full truncate text-[14px] font-bold leading-tight text-slate-800">
              {organizationName}
            </p>
          ) : null}
          {branchName ? (
            <span className="max-w-full shrink-0 truncate rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              {branchName}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        {/* Zil (2026-10-12): v1.5-22'de sahte olduğu için kaldırılmıştı;
          artık gerçek bildirimleri sayıyor. Demoda yok. */}
        {!isDemoMode ? <NotificationBell onNavigate={onNavigate} /> : null}
        <div className="hidden sm:block">
          <ChildSwitcher />
        </div>
        <AccountSwitchMenu />
        {canSwitchRole ? (
          <div className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:flex">
            {(Object.keys(roleMeta) as Role[]).map(itemRole => (
              <button
                key={itemRole}
                onClick={() => onChangeRole(itemRole)}
                className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${role === itemRole ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100"}`}
              >
                {roleMeta[itemRole].short}
              </button>
            ))}
          </div>
        ) : null}
        {canSwitchRole ? (
          <button
            onClick={() => {
              const next =
                role === "parent"
                  ? "admin"
                  : (Object.keys(roleMeta) as Role[])[
                      (Object.keys(roleMeta) as Role[]).indexOf(role) + 1
                    ];
              onChangeRole(next);
            }}
            aria-label="Demo rolünü değiştir"
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-[11px] font-extrabold text-white sm:hidden"
          >
            {displayName
              ? displayName
                  .split(" ")
                  .filter(Boolean)
                  .map(word => word[0])
                  .join("")
              : "O"}
          </button>
        ) : (
          // Profil kartı (Y2, 2026-12-04): ortada açılır, `EducationPlatform` çizer.
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Profil"
            aria-haspopup="dialog"
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-[11px] font-extrabold text-white ring-offset-2 transition hover:ring-2 hover:ring-slate-300"
          >
            {initialsOf(displayName)}
          </button>
        )}
      </div>
    </header>
  );
}
