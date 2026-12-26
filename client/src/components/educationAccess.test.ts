import { describe, expect, it } from "vitest";
import {
  availableEducationSections,
  canAccessEducationSection,
} from "./educationAccess";

describe("education role access", () => {
  it("gives the administrator access to the full Faz 1 MVP navigation", () => {
    // Otomasyon sekmesi kaldırıldı (v1.5-10, karar 2026-09-16).
    expect(availableEducationSections("admin")).not.toContain(
      "Otomasyonlar" as never
    );
    expect(availableEducationSections("admin")).toContain("Kayıt ve Ödemeler");
    // v1.2-12'de "Denetim Kaydı" eklendi: 13 -> 14.
    // 2026-09-29: "Otomasyonlar" kaldırıldı (v1.5-10, karar 2026-09-16): 14 -> 13.
    // 2026-12-02: "Haftalık Rapor" eklendi (ana plan 4.18), bütün roller: 13 -> 14.
    // 2026-12-23: "Yapay Zekâ" eklendi, bütün roller (menüde yalnız açıkken): 14 -> 15.
    // 2026-12-24: "Soru Havuzu" eklendi, yalnız yönetici: 15 -> 16.
    // 2026-12-26: "Kaynaklar" (16 -> 17) ve yalnız yöneticiye "Öğretmenler" (17 -> 18).
    expect(availableEducationSections("admin")).toHaveLength(18);
    expect(canAccessEducationSection("admin", "Öğretmenler")).toBe(true);
    expect(canAccessEducationSection("teacher", "Öğretmenler")).toBe(false);
    expect(canAccessEducationSection("admin", "Kaynaklar")).toBe(true);
    expect(canAccessEducationSection("teacher", "Kaynaklar")).toBe(true);
    expect(availableEducationSections("admin")).toContain("Soru Havuzu");
    expect(availableEducationSections("teacher")).not.toContain("Soru Havuzu");
    expect(availableEducationSections("admin")).toContain("Yapay Zekâ");
    expect(availableEducationSections("admin")).toContain("Haftalık Rapor");
  });

  it("gives the day-plan workspace to admin and teacher only", () => {
    expect(canAccessEducationSection("admin", "Gün Planı")).toBe(true);
    expect(canAccessEducationSection("teacher", "Gün Planı")).toBe(true);
    expect(canAccessEducationSection("student", "Gün Planı")).toBe(false);
    expect(canAccessEducationSection("parent", "Gün Planı")).toBe(false);
  });

  it("keeps the teacher inside academic and classroom operations", () => {
    expect(canAccessEducationSection("teacher", "Yoklama")).toBe(true);
    expect(canAccessEducationSection("teacher", "Öğrenciler")).toBe(true);
    expect(canAccessEducationSection("teacher", "Kayıt ve Ödemeler")).toBe(
      false
    );
  });

  it("limits student and parent views to their own operational context", () => {
    expect(availableEducationSections("student")).toEqual([
      "Genel Bakış",
      "Haftalık Rapor",
      "Ders Programı",
      "Sınavlar",
      "Ödevler",
      "Yanlış Defteri",
      "Yapay Zekâ",
      "Kaynaklar",
      "İletişim",
      "Ayarlar",
    ]);
    // U4a: sınıf kaynakları yalnız öğrencide; veli görmez (kurum sahibi).
    expect(canAccessEducationSection("parent", "Kaynaklar")).toBe(false);
    expect(canAccessEducationSection("parent", "Kayıt ve Ödemeler")).toBe(true);
    // Yanlış defteri (4.21): öğrenci yazar, veli okur; personel öğrenci
    // detayından okur, menüde yok.
    expect(canAccessEducationSection("parent", "Yanlış Defteri")).toBe(true);
    expect(canAccessEducationSection("teacher", "Yanlış Defteri")).toBe(false);
    expect(canAccessEducationSection("parent", "Öğrenciler")).toBe(false);
  });

  it("gives every role access to Ödevler, with capability handled inside the page", () => {
    expect(canAccessEducationSection("admin", "Ödevler")).toBe(true);
    expect(canAccessEducationSection("teacher", "Ödevler")).toBe(true);
    expect(canAccessEducationSection("student", "Ödevler")).toBe(true);
    expect(canAccessEducationSection("parent", "Ödevler")).toBe(true);
  });

  // v1.2-12. Denetim kaydı YALNIZCA kurum yöneticisine açıktır ve bunun iki
  // ayrı kapısı var: bu erişim listesi ve `audit_events_select_admin`
  // politikası. İkisi de gerekli — istemci kapısı deneyim, RLS güvenliktir.
  //
  // Bu test istemci kapısını sabitliyor. Sunucu kapısı
  // `password_lock_boundary.test.sql` ve `tenant_rls.test.sql`'de.
  it("keeps the audit log visible to the institution admin only", () => {
    expect(canAccessEducationSection("admin", "Denetim Kaydı")).toBe(true);
    expect(canAccessEducationSection("teacher", "Denetim Kaydı")).toBe(false);
    expect(canAccessEducationSection("student", "Denetim Kaydı")).toBe(false);
    expect(canAccessEducationSection("parent", "Denetim Kaydı")).toBe(false);
  });

  it("gives every role access to Ayarlar, with category visibility handled inside the settings page", () => {
    expect(canAccessEducationSection("admin", "Ayarlar")).toBe(true);
    expect(canAccessEducationSection("teacher", "Ayarlar")).toBe(true);
    expect(canAccessEducationSection("student", "Ayarlar")).toBe(true);
    expect(canAccessEducationSection("parent", "Ayarlar")).toBe(true);
  });
});

describe("görevle açılan sekmeler (Y1)", () => {
  const view = [{ duty: "payments_view" }];
  it("ödeme görevli öğretmene Kayıt ve Ödemeler açılır, Raporlar'dan önce", () => {
    const sections = availableEducationSections("teacher", view);
    expect(sections).toContain("Kayıt ve Ödemeler");
    expect(sections.indexOf("Kayıt ve Ödemeler")).toBe(
      sections.indexOf("Raporlar") - 1
    );
    expect(
      canAccessEducationSection("teacher", "Kayıt ve Ödemeler", view)
    ).toBe(true);
  });
  it("görevsiz öğretmende yok; başka görev açmaz; yöneticinin listesi değişmez", () => {
    expect(canAccessEducationSection("teacher", "Kayıt ve Ödemeler")).toBe(
      false
    );
    expect(
      canAccessEducationSection("teacher", "Kayıt ve Ödemeler", [
        { duty: "all_classes" },
      ])
    ).toBe(false);
    expect(availableEducationSections("admin", view)).toHaveLength(18);
  });
});
