import {
  columnField,
  type ColumnField,
  type OpticalTemplate,
} from "@/education/opticalDat";

/**
 * Optik .dat satırlarının renkli önizlemesi (4.20). Her karakter, şablonda
 * düştüğü alanın rengini alır; kurum sütunları buna bakarak düzeltir.
 * Araştırmada görülen kalıp (optik-sinav, Delta): sayılar + canlı renk.
 *
 * Ham dosya yalnız bu tarayıcıda okunur; sunucuya gitmez.
 */

const SECTION_COLORS = [
  "bg-emerald-100 text-emerald-900",
  "bg-violet-100 text-violet-900",
  "bg-sky-100 text-sky-900",
  "bg-rose-100 text-rose-900",
];

const FIELD_LEGEND: {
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

function classOf(field: ColumnField | null): string {
  if (!field) return "text-slate-400";
  if (field.kind === "section")
    return SECTION_COLORS[field.index % SECTION_COLORS.length];
  return FIELD_LEGEND.find(item => item.kind === field.kind)?.className ?? "";
}

const sameField = (a: ColumnField | null, b: ColumnField | null) =>
  a?.kind === b?.kind &&
  (a?.kind !== "section" || (b?.kind === "section" && a.index === b.index));

/** Satırı aynı alana düşen ardışık parçalara böler. */
function segments(line: string, template: OpticalTemplate, width: number) {
  const padded = line.padEnd(width, " ");
  const parts: { text: string; field: ColumnField | null }[] = [];
  for (let i = 0; i < padded.length; i++) {
    const field = columnField(template, i + 1);
    const last = parts[parts.length - 1];
    if (last && sameField(last.field, field)) last.text += padded[i];
    else parts.push({ text: padded[i], field });
  }
  return parts;
}

function ruler(width: number): string {
  let text = "";
  for (let column = 1; column <= width; column++) {
    text +=
      column % 10 === 0
        ? String((column / 10) % 10)
        : column % 5 === 0
          ? "·"
          : " ";
  }
  return text;
}

export function OpticalLinePreview({
  lines,
  template,
}: {
  lines: string[];
  template: OpticalTemplate;
}) {
  const width = Math.max(
    ...lines.map(line => line.length),
    ...template.sections.map(s => s.start + s.questionCount - 1),
    template.number.end
  );
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
        {FIELD_LEGEND.map(item => (
          <span
            key={item.kind}
            className={`rounded px-1.5 py-0.5 ${item.className}`}
          >
            {item.label}
          </span>
        ))}
        {template.sections.map((section, index) => (
          <span
            key={`${section.name}-${index}`}
            className={`rounded px-1.5 py-0.5 ${SECTION_COLORS[index % SECTION_COLORS.length]}`}
          >
            {section.name || `${index + 1}. ders`}
          </span>
        ))}
      </div>
      <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-3">
        <pre className="font-mono text-[12px] leading-5">
          <span className="block select-none text-slate-400">
            {ruler(width)}
          </span>
          {lines.map((line, row) => (
            <span key={row} className="block whitespace-pre">
              {segments(line, template, width).map((part, index) => (
                <span key={index} className={classOf(part.field)}>
                  {part.text}
                </span>
              ))}
            </span>
          ))}
        </pre>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        Üstteki cetvel sütun numarasını gösterir: her 10. sütunda onlar
        basamağı, her 5. sütunda nokta.
      </p>
    </div>
  );
}
