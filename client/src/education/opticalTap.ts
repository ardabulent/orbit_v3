import type { OpticalTemplate } from "./opticalDat";

/**
 * Optik sihirbazda "dokunarak düzeltme" (2026-12-23). Kullanıcı sütun
 * numarası yazmaz: düzelteceği alanı seçer ve satırın üstünde ilgili
 * karaktere dokunur. Saf mantık burada; ekran `OpticalTapLine`.
 */

export type FixField =
  | { kind: "number" }
  | { kind: "name" }
  | { kind: "booklet" }
  | { kind: "section"; index: number };

/** Aralık alanında ilk dokunuş başı, ikincisi sonu işaretler. */
export type TapState = { pendingStart: number | null };

export function needsTwoTaps(field: FixField): boolean {
  return field.kind === "number" || field.kind === "name";
}

/** Ekranda gösterilen yönerge. */
export function tapHint(
  field: FixField,
  template: OpticalTemplate,
  pendingStart: number | null
): string {
  switch (field.kind) {
    case "number":
      return pendingStart === null
        ? "Satırda öğrenci numarasının ilk rakamına dokunun."
        : "Şimdi numaranın son rakamına dokunun.";
    case "name":
      return pendingStart === null
        ? "Satırda adın ilk harfine dokunun."
        : "Şimdi ad alanının son karakterine dokunun (soyadın son harfi ya da alanın bittiği yer).";
    case "booklet":
      return "Satırda kitapçık harfine (A ya da B) dokunun.";
    case "section": {
      const section = template.sections[field.index];
      return `${section?.name ?? "Bu ders"}: 1. sorunun cevabına dokunun. Ders ${section?.questionCount ?? 0} soru; gerisi kendiliğinden işaretlenir.`;
    }
  }
}

/**
 * Bir dokunuşu şablona uygular. `column` 1'den başlar. Aralık alanında ilk
 * dokunuş yalnız `pendingStart`'ı değiştirir; şablon ikinci dokunuşta
 * güncellenir (uçlar ters verilirse yer değiştirir).
 */
export function applyTap(
  template: OpticalTemplate,
  field: FixField,
  column: number,
  state: TapState
): { template: OpticalTemplate; state: TapState; done: boolean } {
  if (needsTwoTaps(field)) {
    if (state.pendingStart === null)
      return { template, state: { pendingStart: column }, done: false };
    const range = {
      start: Math.min(state.pendingStart, column),
      end: Math.max(state.pendingStart, column),
    };
    return {
      template:
        field.kind === "number"
          ? { ...template, number: range }
          : { ...template, name: range },
      state: { pendingStart: null },
      done: true,
    };
  }
  if (field.kind === "booklet")
    return {
      template: { ...template, booklet: { start: column, end: column } },
      state: { pendingStart: null },
      done: true,
    };
  if (field.kind === "section") {
    // Sonraki dersler aynı uzaklıkta kayar: okuyucular dersleri çoğunlukla
    // art arda dizer; bir dersin başı düzelince ardındakiler de düzelir.
    const old = template.sections[field.index];
    if (!old) return { template, state, done: false };
    const shift = column - old.start;
    return {
      template: {
        ...template,
        sections: template.sections.map((s, i) =>
          i >= field.index ? { ...s, start: s.start + shift } : s
        ),
      },
      state: { pendingStart: null },
      done: true,
    };
  }
  return { template, state, done: false };
}
