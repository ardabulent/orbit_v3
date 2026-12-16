import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, rpc } = vi.hoisted(() => ({ invoke: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { functions: { invoke }, rpc },
}));

import {
  openTeacherAccounts,
  stageTeachers,
  TEACHER_ACCOUNT_BATCH,
} from "./teacherImport";

/**
 * Öğretmen toplu hesap, istemci tarafı (2026-12-17): bekleyen kayıtlar 10'arlı
 * partilerle `create-teachers-bulk`'a gider; sınır/yetki hatasında durulur,
 * kalanlar bekleyen kalır.
 */

const pending = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `id-${i}`,
    fullName: `Öğretmen ${i}`,
  }));

const created = (ids: string[]) => ({
  data: {
    data: {
      items: ids.map((id, i) => ({
        pendingTeacherId: id,
        fullName: "",
        status: "created",
        login_number: `8201${1000 + i}`,
      })),
    },
  },
  error: null,
});

describe("openTeacherAccounts", () => {
  beforeEach(() => {
    invoke.mockReset();
    rpc.mockReset();
  });

  it("splits 23 teachers into batches of ten, each with its own key", async () => {
    invoke.mockImplementation((_name, options) =>
      Promise.resolve(created(options.body.pendingTeacherIds))
    );
    const progress: string[] = [];
    const { outcomes, stopped } = await openTeacherAccounts(
      pending(23),
      (d, t) => progress.push(`${d}/${t}`)
    );
    expect(TEACHER_ACCOUNT_BATCH).toBe(10);
    expect(invoke).toHaveBeenCalledTimes(3);
    expect(
      invoke.mock.calls.map(c => c[1].body.pendingTeacherIds.length)
    ).toEqual([10, 10, 3]);
    expect(invoke.mock.calls.every(c => c[0] === "create-teachers-bulk")).toBe(
      true
    );
    const keys = invoke.mock.calls.map(c => c[1].headers["Idempotency-Key"]);
    expect(new Set(keys).size).toBe(3);
    expect(stopped).toBeNull();
    expect(outcomes).toHaveLength(23);
    // Ad yanıtta boşsa bekleyen kayıttaki ad kullanılır.
    expect(outcomes[0]).toEqual({
      fullName: "Öğretmen 0",
      loginNumber: "82011000",
      error: null,
    });
    expect(progress).toEqual(["0/23", "10/23", "20/23", "23/23"]);
  });

  it("stops at a rate limit and leaves the rest pending", async () => {
    invoke
      .mockImplementationOnce((_n, o) =>
        Promise.resolve(created(o.body.pendingTeacherIds))
      )
      .mockResolvedValueOnce({
        data: null,
        error: {
          context: new Response(JSON.stringify({ error: "rate_limited" }), {
            status: 429,
          }),
        },
      });
    const { outcomes, stopped } = await openTeacherAccounts(pending(25));
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(outcomes).toHaveLength(10);
    expect(stopped).toBeTruthy();
  });

  it("reports not_found and failed items without stopping", async () => {
    invoke.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            {
              pendingTeacherId: "id-0",
              fullName: "Öğretmen 0",
              status: "not_found",
            },
            {
              pendingTeacherId: "id-1",
              fullName: "Öğretmen 1",
              status: "failed",
            },
          ],
        },
      },
      error: null,
    });
    const { outcomes, stopped } = await openTeacherAccounts(pending(2));
    expect(stopped).toBeNull();
    expect(outcomes.map(o => o.loginNumber)).toEqual([null, null]);
    expect(outcomes[0].error).toMatch(/bulunamadı/);
  });
});

describe("stageTeachers", () => {
  beforeEach(() => rpc.mockReset());

  it("sends names and subject ids and maps the answer in file order", async () => {
    rpc.mockResolvedValueOnce({
      data: [
        { row: 1, id: "p1", full_name: "Ayşe" },
        { row: 2, id: "p2", full_name: "Mehmet" },
      ],
      error: null,
    });
    const staged = await stageTeachers("org", [
      { fullName: "Ayşe", subjectIds: ["s1"] },
      { fullName: "Mehmet", subjectIds: [] },
    ]);
    expect(rpc).toHaveBeenCalledWith("stage_teacher_import", {
      p_organization_id: "org",
      p_rows: [
        { full_name: "Ayşe", subject_ids: ["s1"] },
        { full_name: "Mehmet", subject_ids: [] },
      ],
    });
    expect(staged).toEqual([
      { row: 1, id: "p1", fullName: "Ayşe" },
      { row: 2, id: "p2", fullName: "Mehmet" },
    ]);
  });

  it("shows the server's row message for a rejected file", async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "22023",
        message: "2. satır: Ad soyad 1 ile 120 karakter arasında olmalı.",
      },
    });
    await expect(
      stageTeachers("org", [{ fullName: "x", subjectIds: [] }])
    ).rejects.toThrow("2. satır");
  });
});
