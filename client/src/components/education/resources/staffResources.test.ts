import { describe, expect, it } from "vitest";
import type { StaffClassResource } from "@/education/classResourceService";
import {
  addToClasses,
  describeMultiAdd,
  filterStaffResources,
} from "./staffResources";

function row(patch: Partial<StaffClassResource>): StaffClassResource {
  return {
    id: crypto.randomUUID(),
    title: "Kaynak",
    kind: "youtube",
    classId: "a",
    className: "12-A",
    subjectId: null,
    subjectName: null,
    addedBy: null,
    createdAt: "2026-12-26T09:00:00Z",
    canEdit: true,
    ...patch,
  };
}

const rows = [
  row({
    title: "Türev tekrarı",
    classId: "a",
    subjectId: "mat",
    subjectName: "Matematik",
  }),
  row({
    title: "Türev tekrarı",
    classId: "b",
    className: "12-B",
    subjectId: "mat",
    subjectName: "Matematik",
  }),
  row({
    title: "Optik özeti",
    classId: "b",
    className: "12-B",
    subjectId: "fiz",
    subjectName: "Fizik",
    addedBy: "Gül Çelik",
  }),
];

describe("personel kaynak süzgeci", () => {
  it("sınıf, ders ve aramayla süzer", () => {
    expect(
      filterStaffResources(rows, { classId: "b", subjectId: "", query: "" })
        .length
    ).toBe(2);
    expect(
      filterStaffResources(rows, { classId: "", subjectId: "mat", query: "" })
        .length
    ).toBe(2);
    expect(
      filterStaffResources(rows, { classId: "", subjectId: "", query: "turev" })
        .length
    ).toBe(2);
    expect(
      filterStaffResources(rows, {
        classId: "",
        subjectId: "",
        query: "gul",
      }).map(r => r.title)
    ).toEqual(["Optik özeti"]);
    expect(
      filterStaffResources(rows, { classId: "a", subjectId: "fiz", query: "" })
    ).toEqual([]);
  });
});

describe("birden çok sınıfa ekleme", () => {
  it("bir sınıf başarısız olsa da diğerlerine ekler", async () => {
    const result = await addToClasses(["a", "b", "c"], async id => {
      if (id === "b") throw new Error("Bu sınıfa kaynak ekleyemezsiniz.");
    });
    expect(result.added).toEqual(["a", "c"]);
    expect(result.failed).toEqual([
      { classId: "b", message: "Bu sınıfa kaynak ekleyemezsiniz." },
    ]);
    expect(describeMultiAdd(result)).toBe(
      "2 sınıfa eklendi, 1 sınıfa eklenemedi"
    );
  });
});
