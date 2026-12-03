import { describe, expect, it } from "vitest";
import { groupMyTeaching } from "./myTeachingService";

describe("groupMyTeaching (profil kartı, Y2)", () => {
  it("aynı sınıftaki dersleri tek satırda toplar, rehberliği işaretler", () => {
    const rows = groupMyTeaching(
      [
        {
          class_id: "c1",
          classes: { name: "12-A", archived_at: null },
          subjects: { name: "Matematik" },
        },
        {
          class_id: "c1",
          classes: { name: "12-A", archived_at: null },
          subjects: { name: "Geometri" },
        },
        {
          class_id: "c2",
          classes: { name: "11-B", archived_at: null },
          subjects: { name: "Matematik" },
        },
      ],
      [{ id: "c1", name: "12-A" }]
    );
    expect(rows).toEqual([
      {
        classId: "c2",
        className: "11-B",
        subjects: ["Matematik"],
        mentor: false,
      },
      {
        classId: "c1",
        className: "12-A",
        subjects: ["Geometri", "Matematik"],
        mentor: true,
      },
    ]);
  });

  it("yalnız rehberi olunan sınıf da listelenir; arşivdeki sınıf düşer", () => {
    const rows = groupMyTeaching(
      [
        {
          class_id: "old",
          classes: { name: "Eski", archived_at: "2026-01-01T00:00:00Z" },
          subjects: { name: "Fizik" },
        },
      ],
      [{ id: "c9", name: "9-C" }]
    );
    expect(rows).toEqual([
      { classId: "c9", className: "9-C", subjects: [], mentor: true },
    ]);
  });

  it("sınıf adlarını sayıya duyarlı sıralar (9 önce, 10 sonra)", () => {
    const rows = groupMyTeaching(
      [],
      [
        { id: "a", name: "10-A" },
        { id: "b", name: "9-A" },
      ]
    );
    expect(rows.map(r => r.className)).toEqual(["9-A", "10-A"]);
  });
});
