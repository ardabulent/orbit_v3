import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { OrbitMark } from "@/components/OrbitMark";
import { LoginMobileHero, LoginShowcasePanel } from "./LoginShowcase";
import { demoRoleNames, roleMeta } from "./roleMeta";
import type { Role } from "./types";

/**
 * Demo sitesinin giriş ekranı (A2, kurum sahibinin tasarım onayı 2026-12-04).
 *
 * Herkese açık demo sitesinde form yok: dört rol kartından birine tıklayan
 * o rolle panele girer, şifre yazılmaz. Veri sahte ve ziyaretçinin kendi
 * tarayıcısında kalır (`lib/demoStorage.ts`); sunucuya hiçbir şey gitmez.
 *
 * Yalnız demo derlemesinde çizilir (`Home.tsx`). Canlı giriş ekranı
 * (`LoginScreen.tsx`) bundan etkilenmez ve demo dalı taşımaz.
 */
const ROLE_ORDER: Role[] = ["admin", "teacher", "student", "parent"];

export function DemoLoginScreen({
  onSelectRole,
}: {
  onSelectRole: (role: Role) => void;
}) {
  const enter = (role: Role) => {
    onSelectRole(role);
    toast.success(`Hoş geldiniz, ${demoRoleNames[role]}`);
  };

  return (
    <main className="flex min-h-screen flex-col overflow-hidden bg-white lg:block lg:bg-[#eef7ff] lg:px-10 lg:py-4 [@media(max-height:720px)]:lg:py-3">
      <LoginMobileHero />
      <div className="relative -mt-6 flex flex-1 flex-col lg:mx-auto lg:mt-0 lg:min-h-[calc(100vh-2rem)] lg:max-w-[1200px]">
        <header className="hidden items-center gap-2.5 lg:flex">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 p-2">
            <OrbitMark
              inverted
              priority
              className="h-full w-full object-contain"
            />
          </span>
          <div>
            <p className="font-orbit text-[20px] font-extrabold tracking-[-.06em] text-slate-900">
              ORBIT
            </p>
            <p
              lang="en"
              className="-mt-1 text-[9px] font-bold uppercase tracking-[.16em] text-blue-600"
            >
              Education
            </p>
          </div>
        </header>
        <section className="flex-1 rounded-t-[24px] bg-white lg:my-auto lg:grid lg:flex-none lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:overflow-hidden lg:rounded-[28px] lg:border lg:border-white/80 lg:shadow-[0_26px_80px_rgba(75,135,180,.18)]">
          <div className="px-6 pb-8 pt-7 sm:px-10 lg:p-12">
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-blue-600">
              Demo · Örnek kurum
            </p>
            <h1 className="mt-2 font-display text-[24px] font-extrabold tracking-[-.04em] text-slate-950 lg:mt-3 lg:text-[34px] lg:tracking-[-.06em]">
              ORBIT'i bir rolle deneyin
            </h1>
            <p className="mt-2 max-w-md text-[13px] leading-6 text-slate-500">
              Gerçek veri yok; yaptıklarınız yalnız bu tarayıcıda kalır.
            </p>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {ROLE_ORDER.map(role => {
                const Icon = roleMeta[role].icon;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => enter(role)}
                    className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-200 hover:bg-blue-50/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${roleMeta[role].color}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-extrabold text-slate-900">
                        {roleMeta[role].short}
                      </span>
                      <span className="block truncate text-[12px] text-slate-500">
                        {demoRoleNames[role]}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-blue-600"
                      aria-hidden
                    />
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[12px] leading-5 text-slate-400">
              Rolü değiştirmek için çıkış yapıp başka bir role tıklayın.
            </p>
          </div>
          <LoginShowcasePanel />
        </section>
      </div>
    </main>
  );
}
