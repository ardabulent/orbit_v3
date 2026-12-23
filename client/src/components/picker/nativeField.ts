/**
 * Telefondaki seçicinin gizli gerçek alanla konuşması (2026-12-23).
 *
 * Değer tarayıcının kendi `value` ayarlayıcısıyla yazılır ve gerçek bir olay
 * atılır: React'in `onChange`'i, `event.target.value` yeni değerken çağrılır.
 * Böylece çağıran tarafın kodu bilgisayardakiyle aynı kalır.
 */
export function writeNativeValue(
  element: HTMLInputElement | HTMLSelectElement,
  value: string
) {
  const prototype =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(
    element,
    value
  );
  // `<input>` için React `input` olayını, `<select>` için `change`'i dinler.
  if (element instanceof HTMLInputElement) {
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Pencerenin başlığı için alanın etiketi: `for` ile bağlı ya da alanı saran
 * `<label>`. Saran etiketin içindeki düğme ve alan metni çıkarılır.
 */
export function labelTextOf(trigger: HTMLButtonElement): string | undefined {
  const label = trigger.labels?.[0];
  if (!label) return undefined;
  const copy = label.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll("button, select, input, textarea")
    .forEach(node => node.remove());
  return copy.textContent?.replace(/\s+/g, " ").trim() || undefined;
}
