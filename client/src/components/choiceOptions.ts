import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

/** Seçim kutusundaki bir satır (telefondaki alttan açılan liste için). */
export type ChoiceOption = {
  value: string;
  label: string;
  disabled: boolean;
  /** `<optgroup label>` içindeyse grubun adı. */
  group: string | null;
};

type OptionProps = {
  value?: string | number | readonly string[];
  disabled?: boolean;
  children?: ReactNode;
  label?: string;
};

/** Bir düğümün düz metni: `<option>{ad} ({sayı})</option>` gibi parçalı içerik dahil. */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean")
    return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return textOf(node.props.children);
  return "";
}

/**
 * `<select>` çocuklarından seçenek listesi çıkarır (2026-12-23). Tarayıcının
 * kuralına uyar: `value` verilmemiş seçeneğin değeri metnidir. `<option>`,
 * `<optgroup>`, parça (`<>…</>`) ve `map` dizileri tanınır; başka bir şey
 * atlanır (seçim kutusunda zaten görünmez).
 */
export function collectChoiceOptions(
  children: ReactNode,
  group: string | null = null
): ChoiceOption[] {
  const result: ChoiceOption[] = [];
  Children.forEach(children, child => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<OptionProps>;
    if (element.type === Fragment) {
      result.push(...collectChoiceOptions(element.props.children, group));
      return;
    }
    if (element.type === "optgroup") {
      result.push(
        ...collectChoiceOptions(
          element.props.children,
          element.props.label ?? null
        )
      );
      return;
    }
    if (element.type !== "option") return;
    const label = textOf(element.props.children).trim();
    const raw = element.props.value;
    result.push({
      value: raw === undefined ? label : String(raw),
      label,
      disabled: Boolean(element.props.disabled),
      group,
    });
  });
  return result;
}

/** Aramada Türkçe büyük/küçük harf ve "İ/ı" farkı gözetilmez. */
export function matchesChoiceSearch(option: ChoiceOption, query: string) {
  const needle = query.trim().toLocaleLowerCase("tr");
  if (!needle) return true;
  return option.label.toLocaleLowerCase("tr").includes(needle);
}
