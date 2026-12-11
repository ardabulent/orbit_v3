import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

(globalThis as unknown as { React: typeof React }).React = React;

vi.mock("@/auth/runtime", () => ({ isDemoMode: false }));
// U1: çevrim içi ders sorgusu bu testin konusu değil; sağlayıcısız çizilir.
vi.mock("@/components/education/online/useOnlineLessons", () => ({
  useOnlineLessons: () => ({ data: undefined }),
}));
// U2: uygunluk sorgusu ve oturum bu testin konusu değil; sağlayıcısız çizilir.
vi.mock("@/components/education/availability/useTeacherUnavailability", () => ({
  useTeacherUnavailability: () => ({ data: undefined }),
}));
vi.mock("@/auth/useAuth", () => ({ useAuth: () => ({ identity: null }) }));

import type { ScheduleItem } from "../types";
import { SchedulePage } from "./SchedulePage";

const rows: ScheduleItem[] = [
  {
    id: "e1",
    day: "Pazartesi",
    time: "09:00",
    title: "Matematik",
    group: "12-A Sayısal",
    teacher: "Murat Kaya",
    classId: "c1",
    membershipId: "m1",
  },
  {
    id: "e2",
    day: "Salı",
    time: "11:00",
    title: "Fizik",
    group: "12-B",
    teacher: null,
    classId: "c2",
    membershipId: null,
  },
];

const render = (role: "admin" | "teacher") =>
  renderToStaticMarkup(
    createElement(SchedulePage, {
      role,
      schedule: rows,
      organizationId: "org-1",
      classes: [
        { id: "c1", name: "12-A Sayısal" },
        { id: "c2", name: "12-B" },
      ],
      covers: new Map([
        ["m1", { substitute: "Ayşe Demir", endsOn: "2026-10-20" }],
      ]),
    })
  );

describe("SchedulePage — haftalık tablo (2026-09-28)", () => {
  it("Y3b: program görevli öğretmen yalnız kapsamındaki sınıfın dersini düzenler; şablonları atar ama yazamaz", () => {
    const html = renderToStaticMarkup(
      createElement(SchedulePage, {
        role: "teacher",
        schedule: rows,
        organizationId: "org-1",
        classes: [
          { id: "c1", name: "12-A Sayısal" },
          { id: "c2", name: "12-B" },
        ],
        scheduleScope: new Set(["c1"]),
      })
    );
    // c1 dersi kaldırılabilir, c2 dersi kaldırılamaz
    expect(html).toContain("Matematik dersini programdan kaldır");
    expect(html).not.toContain("Fizik dersini programdan kaldır");
    // Ders ekle, öğretmen süzgeci ve Şablonlar sekmesi var; yönetici sekmeleri yok
    expect(html).toContain("Ders ekle");
    expect(html).toContain(">Öğretmen<");
    expect(html).toContain("Şablonlar");
    expect(html).not.toContain("Vekiller");
    expect(html).not.toContain("Oluşturucu");
    expect(html).not.toContain(">Dersler<");
  });

  it("Y3c: bütün kurum program görevlisinde Oluşturucu sekmesi var; şube görevlisinde yok", () => {
    const draw = (canGenerate: boolean) =>
      renderToStaticMarkup(
        createElement(SchedulePage, {
          role: "teacher",
          schedule: rows,
          organizationId: "org-1",
          classes: [{ id: "c1", name: "12-A Sayısal" }],
          scheduleScope: new Set(["c1"]),
          canGenerate,
        })
      );
    expect(draw(true)).toContain("Oluşturucu");
    expect(draw(false)).not.toContain("Oluşturucu");
  });

  it("Y3b: görevsiz öğretmende düzenleme yok", () => {
    const html = render("teacher");
    expect(html).not.toContain("dersini programdan kaldır");
    expect(html).not.toContain("Şablonlar");
  });

  it("yöneticide sınıf ve öğretmen süzgeci, öğretmensiz ders sayısı çizilir", () => {
    const html = render("admin");
    expect(html).toContain(">Sınıf<");
    expect(html).toContain(">Öğretmen<");
    expect(html).toContain("1 ders öğretmensiz");
    // Tablo: gün başlıkları ve saat satırları
    expect(html).toContain("<table");
    expect(html).toContain(">09:00<");
    expect(html).toContain(">11:00<");
    // Boş hücreden ekleme yalnız yöneticide
    expect(html).toContain("için ders ekle");
  });

  it("öğretmende öğretmen süzgeci, öğretmensiz sayacı ve yazma eylemi yok", () => {
    const html = render("teacher");
    expect(html).toContain(">Sınıf<");
    expect(html).not.toContain(">Öğretmen<");
    expect(html).not.toContain("ders öğretmensiz");
    expect(html).not.toContain("için ders ekle");
    expect(html).not.toContain("programdan kaldır");
  });

  it("vekiller alt sekmesi yalnız yöneticide; izinli öğretmenin dersinde vekil yazılır", () => {
    const admin = render("admin");
    expect(admin).toContain(">Vekiller</span>");
    expect(admin).toContain("Vekil: Ayşe Demir · bitiş 20 Eki");

    expect(render("teacher")).not.toContain(">Vekiller</span>");
  });

  it("4.15 (2026-12-01): Dersler sekmesi Sınıflar'dan buraya taşındı, yalnız yöneticide", () => {
    const admin = render("admin");
    expect(admin).toContain(">Dersler</span>");
    // Varsayılan sekme Program; ekleme düğmesi o sekmenin düğmesi.
    expect(admin).toContain("Ders ekle");
    expect(admin).not.toContain("Yeni ders");

    expect(render("teacher")).not.toContain(">Dersler</span>");
  });
});
