import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLASS_STAFF_NAMES_TTL_MS,
  forgetClassStaffNames,
  loadClassStaffNames,
} from "./classStaffNames";

const fromMock = vi.fn();
const rpcMock = vi.fn();

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    from: (table: string) => fromMock(table),
    rpc: (fn: string, args: unknown) => rpcMock(fn, args),
  },
}));

// 2026-10-12: sınıf, ödev ve ders programı servislerindeki üç ayrı test
// bloğu, kopyaları tek modüle toplanınca buraya taşındı.
describe("loadClassStaffNames (class_staff_names RPC, #228/#231)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    forgetClassStaffNames();
  });

  it("boş listede veritabanına gitmeden boş harita döner", async () => {
    const result = await loadClassStaffNames([]);
    expect(result.size).toBe(0);
    expect(rpcMock).not.toHaveBeenCalled();
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("RPC'yi tek seferde, tekilleştirilmiş kimliklerle çağırır (N+1 yok)", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          class_id: "cls-1",
          membership_id: "mem-1",
          display_name: "Bahar Aydın",
        },
        {
          class_id: "cls-2",
          membership_id: "mem-2",
          display_name: "Kemal Demir",
        },
        {
          class_id: "cls-1",
          membership_id: "mem-3",
          display_name: "Mehmet Demir (Vekil)",
        },
      ],
      error: null,
    });

    const names = await loadClassStaffNames(["cls-1", "cls-2", "cls-1", ""]);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith("class_staff_names", {
      target_class_ids: ["cls-1", "cls-2"],
    });
    expect(names.get("mem-1")).toBe("Bahar Aydın");
    expect(names.get("mem-2")).toBe("Kemal Demir");
    expect(names.get("mem-3")).toBe("Mehmet Demir (Vekil)");
  });

  it("⛔ profiles veya organization_memberships tablolarına doğrudan sorgu gitmez (#228)", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          class_id: "cls-1",
          membership_id: "mem-1",
          display_name: "Bahar Aydın",
        },
      ],
      error: null,
    });

    await loadClassStaffNames(["cls-1"]);

    expect(fromMock).not.toHaveBeenCalledWith("profiles");
    expect(fromMock).not.toHaveBeenCalledWith("organization_memberships");
  });

  it("RPC hatasında uydurulmuş ad dönmez, harita boş kalır (K-22)", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "timeout" } });

    const names = await loadClassStaffNames(["cls-1"]);

    expect(names.size).toBe(0);
    expect(names.get("mem-unresolved")).toBeUndefined();
  });
});

const row = (classId: string, membershipId: string, name: string) => ({
  class_id: classId,
  membership_id: membershipId,
  display_name: name,
});

// T3 sorgu turu 1b (2026-12-17): adlar sınıf başına 5 dakika saklanır.
describe("loadClassStaffNames önbelleği (5 dk, yazmada silinir)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    forgetClassStaffNames();
  });

  it("süre dolmadan aynı sınıflar yeniden sorulmaz; yalnız eksik sınıf sorulur", async () => {
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-1", "mem-1", "Bahar Aydın")],
      error: null,
    });
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-2", "mem-2", "Kemal Demir")],
      error: null,
    });

    await loadClassStaffNames(["cls-1"]);
    const names = await loadClassStaffNames(["cls-1", "cls-2"]);

    expect(rpcMock).toHaveBeenCalledTimes(2);
    expect(rpcMock).toHaveBeenLastCalledWith("class_staff_names", {
      target_class_ids: ["cls-2"],
    });
    expect(names.get("mem-1")).toBe("Bahar Aydın");
    expect(names.get("mem-2")).toBe("Kemal Demir");
  });

  it("adı olmayan sınıf da saklanır, boşu boşuna yeniden sorulmaz", async () => {
    rpcMock.mockResolvedValue({ data: [], error: null });

    await loadClassStaffNames(["cls-empty"]);
    await loadClassStaffNames(["cls-empty"]);

    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("5 dakika dolunca yeniden sorar", async () => {
    vi.useFakeTimers();
    rpcMock.mockResolvedValue({
      data: [row("cls-1", "mem-1", "Bahar Aydın")],
      error: null,
    });

    await loadClassStaffNames(["cls-1"]);
    vi.advanceTimersByTime(CLASS_STAFF_NAMES_TTL_MS - 1);
    await loadClassStaffNames(["cls-1"]);
    expect(rpcMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2);
    await loadClassStaffNames(["cls-1"]);
    expect(rpcMock).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("forgetClassStaffNames sonrası yeni ad okunur (atama değişti)", async () => {
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-1", "mem-1", "Bahar Aydın")],
      error: null,
    });
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-1", "mem-9", "Yeni Öğretmen")],
      error: null,
    });

    await loadClassStaffNames(["cls-1"]);
    forgetClassStaffNames();
    const names = await loadClassStaffNames(["cls-1"]);

    expect(rpcMock).toHaveBeenCalledTimes(2);
    expect(names.get("mem-9")).toBe("Yeni Öğretmen");
    expect(names.get("mem-1")).toBeUndefined();
  });

  it("aynı anda gelen aynı istek tek çağrıya iner", async () => {
    rpcMock.mockResolvedValue({
      data: [row("cls-1", "mem-1", "Bahar Aydın")],
      error: null,
    });

    const [a, b] = await Promise.all([
      loadClassStaffNames(["cls-1", "cls-2"]),
      loadClassStaffNames(["cls-2", "cls-1"]),
    ]);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(a.get("mem-1")).toBe("Bahar Aydın");
    expect(b.get("mem-1")).toBe("Bahar Aydın");
  });

  it("hata saklanmaz: bir sonraki çağrı yeniden dener (K-22)", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-1", "mem-1", "Bahar Aydın")],
      error: null,
    });

    expect((await loadClassStaffNames(["cls-1"])).size).toBe(0);
    const names = await loadClassStaffNames(["cls-1"]);

    expect(rpcMock).toHaveBeenCalledTimes(2);
    expect(names.get("mem-1")).toBe("Bahar Aydın");
  });

  it("okuma sürerken yazma olursa sonuç kullanılır ama saklanmaz", async () => {
    let resolve: (value: unknown) => void = () => {};
    rpcMock.mockReturnValueOnce(new Promise(r => (resolve = r)));
    rpcMock.mockResolvedValueOnce({
      data: [row("cls-1", "mem-9", "Yeni Öğretmen")],
      error: null,
    });

    const pending = loadClassStaffNames(["cls-1"]);
    forgetClassStaffNames();
    resolve({ data: [row("cls-1", "mem-1", "Bahar Aydın")], error: null });

    expect((await pending).get("mem-1")).toBe("Bahar Aydın");
    const names = await loadClassStaffNames(["cls-1"]);
    expect(rpcMock).toHaveBeenCalledTimes(2);
    expect(names.get("mem-9")).toBe("Yeni Öğretmen");
  });
});
