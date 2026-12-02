import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportCard } from "./shared";
import { MetricCard } from "./weekly/WeeklyParts";

(globalThis as unknown as { React: typeof React }).React = React;

const card = (values: (number | undefined)[], extra = {}) =>
  renderToStaticMarkup(
    createElement(ReportCard, {
      title: "Devam görünümü",
      subtitle: "Son 4 hafta",
      values,
      labels: values.map((_, i) => `${i + 1}. hf`),
      color: "bg-emerald-500",
      ...extra,
    })
  );

describe("Raporlar kartında yön satırı (2026-12-02)", () => {
  it("son ölçüm ve önceki ölçüm, Haftalık Rapor'daki okla gösterilir", () => {
    const html = card([92, 90, 86, undefined]);
    expect(html).toContain("Son: %86");
    expect(html).toContain("Önceki hafta %90");
    // Düşüş kırmızı
    expect(html).toContain("text-rose-600");
  });

  it("artış yeşil; deneme kartında etiket 'Önceki deneme' ve birim net", () => {
    const html = card([60.2, 61.4], {
      unit: "net",
      previousLabel: "Önceki deneme",
      scaleMax: 70,
    });
    expect(html).toContain("Son: 61,4 net");
    expect(html).toContain("Önceki deneme 60,2 net");
    expect(html).toContain("text-emerald-700");
  });

  it("tek ölçümde yön satırı yok, yalnız son değer", () => {
    const html = card([undefined, 84]);
    expect(html).toContain("Son: %84");
    expect(html).not.toContain("Önceki hafta");
  });

  it("Haftalık Rapor'daki ölçü kartı aynı ok satırını kullanır", () => {
    const html = renderToStaticMarkup(
      createElement(MetricCard, {
        label: "Devam",
        value: 86,
        previous: 91,
        unit: "%",
      })
    );
    expect(html).toContain("Önceki hafta %91");
    expect(html).toContain("text-rose-600");
  });
});
