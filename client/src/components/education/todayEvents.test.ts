import { describe, expect, it } from "vitest";
import { buildTodayStrip, examAttention } from "./todayEvents";

const TODAY = "2026-12-02";

describe("Dikkat isteyenler: sınav sayıları (4.17)", () => {
  it("bugünkü sınavı ve son 30 günde sonucu girilmemiş geçmiş sınavı sayar", () => {
    const counts = examAttention(
      [
        { examDate: TODAY, resultCount: null },
        { examDate: "2026-11-30", resultCount: null },
        { examDate: "2026-11-28", resultCount: 0 },
        { examDate: "2026-11-25", resultCount: 24 },
        // 30 günden eski: artık dikkat istemez
        { examDate: "2026-10-01", resultCount: null },
        // ileri tarihli: sonucu henüz beklenmez
        { examDate: "2026-12-09", resultCount: null },
      ],
      TODAY
    );
    expect(counts).toEqual({ today: 1, missingResults: 2 });
  });
});

describe("Gün Planı 'Bugün' şeridi (4.17)", () => {
  const input = {
    today: TODAY,
    exams: [
      { id: "e1", name: "TYT Deneme 8", examDate: TODAY, className: "12-A" },
      { id: "e2", name: "Eski", examDate: "2026-11-01", className: "12-A" },
    ],
    homework: [
      {
        id: "h1",
        title: "Türev seti",
        rawDueDate: TODAY,
        classGroup: "12-A",
        subject: "Matematik",
      },
      {
        id: "h2",
        title: "Yarınki",
        rawDueDate: "2026-12-03",
        classGroup: "12-A",
        subject: null,
      },
    ],
    notices: [
      {
        id: "n1",
        title: "Veli toplantısı",
        kind: "meeting" as const,
        eventDate: TODAY,
        className: null,
      },
      {
        id: "n2",
        title: "Deneme günü",
        kind: "exam" as const,
        eventDate: TODAY,
        className: "12-A",
      },
    ],
    events: [
      {
        id: "c1",
        title: "Görüşme",
        subtitle: "Ahmet Bey",
        startsAt: "2026-12-02T11:30:00+03:00",
        archivedAt: null,
      },
      {
        id: "c2",
        title: "Sabah",
        subtitle: null,
        startsAt: "2026-12-02T08:00:00+03:00",
        archivedAt: null,
      },
      {
        id: "c3",
        title: "Arşivli",
        subtitle: null,
        startsAt: "2026-12-02T09:00:00+03:00",
        archivedAt: "2026-12-01T10:00:00Z",
      },
    ],
  };

  it("öğretmen: bugünkü sınav, ödev, duyuru ve etkinlik; saatliler önce ve sıralı", () => {
    const items = buildTodayStrip({ role: "teacher", ...input });
    expect(items.map(i => i.id)).toEqual([
      "event-c2",
      "event-c1",
      "exam-e1",
      "hw-h1",
      "notice-n1",
      "notice-n2",
    ]);
    expect(items[0].time).toBe("08:00");
    expect(items.find(i => i.id === "hw-h1")?.detail).toBe("12-A · Matematik");
  });

  it("yönetici: sınav, ödev ve sınav duyurusu yok; toplantı ve etkinlik var", () => {
    const items = buildTodayStrip({ role: "admin", ...input });
    expect(items.map(i => i.id)).toEqual(["event-c2", "event-c1", "notice-n1"]);
  });

  it("bugün bir şey yoksa boş liste döner", () => {
    expect(buildTodayStrip({ role: "teacher", today: "2027-01-01" })).toEqual(
      []
    );
  });
});
