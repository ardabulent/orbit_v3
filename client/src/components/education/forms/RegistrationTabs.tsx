import { useState, type ReactNode } from "react";
import { FormsTab } from "./FormsTab";

/**
 * Kayıt ve Ödemeler: yöneticiye "Ödemeler | Formlar" seçimi (U5a). Ödemeler
 * sayfasının kendisi değişmez; Formlar ayrı bileşende.
 */
export function RegistrationTabs({ payments }: { payments: ReactNode }) {
  const [tab, setTab] = useState<"payments" | "forms">("payments");
  return (
    <>
      <div
        role="tablist"
        aria-label="Kayıt ve ödemeler"
        className="mb-4 flex gap-1 border-b border-slate-200"
      >
        {(
          [
            ["payments", "Ödemeler"],
            ["forms", "Formlar"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`border-b-2 px-4 py-2.5 text-xs font-bold transition ${
              tab === value
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "payments" ? payments : <FormsTab />}
    </>
  );
}
