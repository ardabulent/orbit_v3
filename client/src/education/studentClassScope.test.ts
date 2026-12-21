import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentClassScope } from "./studentClassScope";

const fromMock = vi.fn();

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    from: (table: string) => fromMock(table),
  },
}));

/** PostgREST zincirini taklit eder; çağrıları kaydeder, sonucu verir. */
function chain(result: { data: unknown; error: unknown }) {
  const calls: [string, unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const name of ["select", "eq", "is"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, args]);
      return builder;
    };
  }
  builder.maybeSingle = () => Promise.resolve(result);
  builder.then = (resolve: (value: unknown) => unknown) => resolve(result);
  return { builder, calls };
}

// T3 son test (2026-12-19): sınav ve ödev görünümü sınıfları ve şubeyi tek
// istekte, öğrenci satırına gömülü kayıtlardan okur.
describe("loadStudentClassScope", () => {
  beforeEach(() => vi.clearAllMocks());

  it("tek istek: şube + yalnız aktif sınıflar, tekrarsız", async () => {
    const { builder, calls } = chain({
      data: {
        branch_id: "sube",
        class_enrollments: [
          { class_id: "a", archived_at: null },
          { class_id: "b", archived_at: "2026-11-01T00:00:00Z" },
          { class_id: "a", archived_at: null },
          { class_id: "c", archived_at: null },
        ],
      },
      error: null,
    });
    fromMock.mockReturnValue(builder);

    const scope = await loadStudentClassScope("org", "ogr");

    expect(fromMock).toHaveBeenCalledTimes(1);
    expect(fromMock).toHaveBeenCalledWith("students");
    expect(calls).toContainEqual([
      "select",
      ["branch_id, class_enrollments(class_id, archived_at)"],
    ]);
    expect(calls).toContainEqual(["eq", ["organization_id", "org"]]);
    expect(calls).toContainEqual(["eq", ["id", "ogr"]]);
    expect(scope).toEqual({ classIds: ["a", "c"], branchId: "sube" });
  });

  it("öğrenci satırı görünmezse sınıflar kayıt tablosundan, şube bilinmez", async () => {
    const satir = chain({ data: null, error: null });
    const kayit = chain({
      data: [{ class_id: "x" }, { class_id: "x" }, { class_id: "y" }],
      error: null,
    });
    fromMock
      .mockReturnValueOnce(satir.builder)
      .mockReturnValueOnce(kayit.builder);

    const scope = await loadStudentClassScope("org", "ogr");

    expect(fromMock).toHaveBeenNthCalledWith(2, "class_enrollments");
    expect(kayit.calls).toContainEqual(["eq", ["student_id", "ogr"]]);
    expect(kayit.calls).toContainEqual(["is", ["archived_at", null]]);
    expect(scope).toEqual({ classIds: ["x", "y"], branchId: null });
  });

  it("hata yutulmaz, sınıfsız sonuç uydurulmaz", async () => {
    const hata = { message: "permission denied", code: "42501" };
    fromMock.mockReturnValue(chain({ data: null, error: hata }).builder);
    await expect(loadStudentClassScope("org", "ogr")).rejects.toBe(hata);
    expect(fromMock).toHaveBeenCalledTimes(1);
  });
});
