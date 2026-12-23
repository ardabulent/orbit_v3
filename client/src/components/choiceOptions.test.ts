import { createElement as h, Fragment } from "react";
import { describe, expect, it } from "vitest";
import { collectChoiceOptions, matchesChoiceSearch } from "./choiceOptions";

describe("seçim kutusu seçenekleri (2026-12-23)", () => {
  it("option, optgroup, parça ve map dizileri okunur; değersiz seçenekte değer metindir", () => {
    const children = [
      h("option", { key: "bos", value: "" }, "Seçin"),
      h(
        "optgroup",
        { key: "g", label: "Sayısal" },
        ["Matematik", "Fizik"].map(ad =>
          h("option", { key: ad, value: ad.toLowerCase() }, ad, " (", 3, ")")
        )
      ),
      h(Fragment, { key: "p" }, h("option", { disabled: true }, "Kapalı")),
      "metin atlanır",
    ];
    expect(collectChoiceOptions(children)).toEqual([
      { value: "", label: "Seçin", disabled: false, group: null },
      {
        value: "matematik",
        label: "Matematik (3)",
        disabled: false,
        group: "Sayısal",
      },
      { value: "fizik", label: "Fizik (3)", disabled: false, group: "Sayısal" },
      { value: "Kapalı", label: "Kapalı", disabled: true, group: null },
    ]);
  });

  it("arama Türkçe harf farkı gözetmez", () => {
    const secenek = {
      value: "1",
      label: "İngilizce",
      disabled: false,
      group: null,
    };
    expect(matchesChoiceSearch(secenek, "ingiliz")).toBe(true);
    expect(matchesChoiceSearch(secenek, "  ")).toBe(true);
    expect(matchesChoiceSearch(secenek, "fizik")).toBe(false);
  });
});
