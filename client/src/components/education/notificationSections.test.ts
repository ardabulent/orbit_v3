import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  notificationSection,
  paymentNotificationChildId,
} from "./notificationSections";

describe("bildirimden açılan sekme", () => {
  it("haftalık rapor ve ödeme bildirimleri kendi sekmesini açar", () => {
    expect(notificationSection("Haftalık Rapor")).toBe("Haftalık Rapor");
    expect(notificationSection("Kayıt ve Ödemeler")).toBe("Kayıt ve Ödemeler");
    expect(notificationSection("Ödevler")).toBe("Ödevler");
  });

  it("bilinmeyen ya da boş bölüm hiçbir yere götürmez", () => {
    expect(notificationSection(null)).toBeNull();
    expect(notificationSection("Olmayan")).toBeNull();
  });

  it("veritabanının yazdığı her bölüm adı listede", () => {
    // Bildirimi yazan göçlerdeki `section` değerleri: listede olmayan bir ad
    // tıklanınca sessizce hiçbir yere götürmez (2026-12-06'da Haftalık Rapor
    // böyle kaldı).
    const goc = (ad: string) =>
      readFileSync(
        path.resolve(
          import.meta.dirname,
          "../../../../supabase/migrations",
          ad
        ),
        "utf-8"
      );
    expect(
      goc("20261203000000_the_weekly_report_is_announced_on_monday.sql")
    ).toContain("'Haftalık Rapor'");
    expect(
      goc("20261219000000_a_guardian_is_reminded_of_an_installment.sql")
    ).toContain("'Kayıt ve Ödemeler'");
  });

  it("ödeme hatırlatması velinin çocuk seçicisini o çocuğa geçirir", () => {
    const cocuklar = [
      { id: "efe", name: "Efe Karaca" },
      { id: "esra", name: "Esra Karaca" },
    ];
    const govde = "Esra Karaca · 4. taksit 10.000 ₺, vade 06.12.2026";
    expect(paymentNotificationChildId("payment", govde, cocuklar)).toBe("esra");
    expect(paymentNotificationChildId("homework", govde, cocuklar)).toBeNull();
    expect(
      paymentNotificationChildId("payment", "Başka Çocuk · 1. taksit", cocuklar)
    ).toBeNull();
    expect(paymentNotificationChildId("payment", null, cocuklar)).toBeNull();
  });
});
