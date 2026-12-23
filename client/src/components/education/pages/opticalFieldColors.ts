import type { ColumnField } from "@/education/opticalDat";

/**
 * Optik satır önizlemesinin ve sihirbazın ortak renkleri: her alan (numara,
 * ad, kitapçık, ders) kendi rengini taşır.
 */

export const SECTION_COLORS = [
  "bg-emerald-100 text-emerald-900",
  "bg-violet-100 text-violet-900",
  "bg-sky-100 text-sky-900",
  "bg-rose-100 text-rose-900",
];

export const FIELD_LEGEND: {
  kind: ColumnField["kind"];
  label: string;
  className: string;
}[] = [
  { kind: "name", label: "Ad", className: "bg-slate-200 text-slate-900" },
  { kind: "number", label: "Numara", className: "bg-blue-200 text-blue-900" },
  {
    kind: "booklet",
    label: "Kitapçık",
    className: "bg-amber-200 text-amber-900",
  },
];

export function fieldClass(field: ColumnField | null): string {
  if (!field) return "text-slate-400";
  if (field.kind === "section")
    return SECTION_COLORS[field.index % SECTION_COLORS.length];
  return FIELD_LEGEND.find(item => item.kind === field.kind)?.className ?? "";
}
