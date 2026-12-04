import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { OrbitMark } from "@/components/OrbitMark";

/**
 * Giriş dışındaki auth ekranları (şifre sıfırlama, şifre belirleme) için ortak
 * kabuk. `EducationLoginScreen` ile aynı görsel dili kullanır ancak o bileşeni
 * refactor etmez; çalışan giriş akışına dokunmadan tutarlı bir görünüm sağlar.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#eef7ff] px-5 py-6 sm:px-8 lg:px-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-[1200px] flex-col">
        <header className="flex items-center gap-2.5">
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

        <section className="my-auto w-full max-w-[520px] self-center overflow-hidden rounded-[28px] border border-white/80 bg-white p-7 shadow-[0_26px_80px_rgba(75,135,180,.18)] sm:p-10">
          <h1 className="font-display text-[26px] font-extrabold tracking-[-.05em] text-slate-950 sm:text-[30px]">
            {title}
          </h1>
          <p className="mt-3 text-[14px] leading-6 text-slate-500 sm:text-[13px]">
            {description}
          </p>

          <div className="mt-7">{children}</div>

          {footer ? (
            <div className="mt-6 border-t border-slate-100 pt-5 text-[13px] leading-5 text-slate-500 sm:text-[11px]">
              {footer}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

export function AuthField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold text-slate-600 sm:text-[12px]">
        {label}
      </span>
      {children}
    </label>
  );
}

/**
 * Formun içinde, kullanıcı düzeltene kadar duran hata kutusu (Y5). Köşede
 * kaybolan bildirim telefonda gözden kaçıyordu; `role="alert"` ekran okuyucuya
 * da okutur.
 */
export function AuthAlert({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[13px] leading-5 text-rose-800 sm:text-[12px]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      <div className="min-w-0">
        <p className="font-bold text-rose-900">{title}</p>
        {children ? <div className="mt-0.5">{children}</div> : null}
      </div>
    </div>
  );
}

/** Alanın altındaki kısa biçim uyarısı. */
export function AuthFieldError({
  id,
  message,
}: {
  id: string;
  message: string;
}) {
  return (
    <span
      id={id}
      className="mt-1.5 block text-[12px] font-semibold leading-4 text-rose-700"
    >
      {message}
    </span>
  );
}

// Alan ve düğmede yazı boyu sınıfı YOK: `index.css`'teki katmansız
// `button, input { font: inherit; }` Tailwind'in boy sınıflarını ezer; alan
// sayfanın 16 px'ini alır. Bu yüzden iPhone alana dokununca yakınlaşmaz —
// 16 px'in altına inen bir kural eklenmeden önce bu bilinmeli (Y5'te ölçüldü).
export const authInputClassName =
  "h-12 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 aria-[invalid=true]:border-rose-400 aria-[invalid=true]:ring-4 aria-[invalid=true]:ring-rose-50";

export const authButtonClassName =
  "mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-extrabold text-white shadow-[0_10px_18px_rgba(15,23,42,.12)] transition hover:bg-slate-800 disabled:opacity-70";
