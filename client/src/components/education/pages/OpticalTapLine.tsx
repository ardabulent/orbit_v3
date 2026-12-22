import { columnField, type OpticalTemplate } from "@/education/opticalDat";
import { fieldClass } from "./opticalFieldColors";

/**
 * Optik sihirbazda dokunulabilir satır (2026-12-23). Her karakter bir
 * düğmedir ve şablonda düştüğü alanın rengini taşır; kullanıcı sütun numarası
 * yazmadan alanın başına ve sonuna dokunur. Telefonda yatay kayar.
 */
export function OpticalTapLine({
  cells,
  template,
  pendingStart,
  onTap,
  label,
}: {
  cells: string[];
  template: OpticalTemplate;
  /** Aralık seçerken işaretlenen ilk sütun (1'den). */
  pendingStart: number | null;
  onTap: ((column: number) => void) | null;
  label: string;
}) {
  return (
    <div
      className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2"
      role="group"
      aria-label={label}
    >
      <div className="flex w-max font-mono text-[15px] leading-none">
        {cells.map((cell, i) => {
          const column = i + 1;
          const field = columnField(template, column);
          const pending = pendingStart === column;
          const shown = cell === " " || cell === "" ? "\u00a0" : cell;
          const className = `flex h-9 w-[1.35rem] shrink-0 items-center justify-center rounded-[3px] ${fieldClass(field)} ${pending ? "ring-2 ring-blue-600 ring-offset-1" : ""}`;
          return onTap ? (
            <button
              key={i}
              type="button"
              className={`${className} hover:outline hover:outline-1 hover:outline-slate-400`}
              aria-label={`${column}. karakter: ${cell.trim() || "boşluk"}`}
              onClick={() => onTap(column)}
            >
              {shown}
            </button>
          ) : (
            <span key={i} className={className} aria-hidden>
              {shown}
            </span>
          );
        })}
      </div>
    </div>
  );
}
