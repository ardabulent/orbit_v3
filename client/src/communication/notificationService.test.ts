import { beforeEach, describe, expect, it, vi } from "vitest";

const fromMock = vi.fn();
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { from: (table: string) => fromMock(table) },
}));
vi.mock("@/auth/runtime", () => ({ isDemoSite: false, isDemoMode: false }));

const { loadNotifications, loadUnreadNotifications } =
  await import("./notificationService");

function chain(result: { data: unknown; error: unknown; count?: number }) {
  const calls: [string, unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const name of ["select", "order", "limit", "is", "or", "lt", "not"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, args]);
      return builder;
    };
  }
  builder.then = (resolve: (value: unknown) => unknown) => resolve(result);
  return { builder, calls };
}

const satir = {
  id: "n1",
  kind: "announcement",
  title: "Duyuru",
  body: null,
  section: null,
  entity_id: null,
  created_at: "2026-12-19T08:00:00Z",
  read_at: null,
};

// T3 son test (2026-12-19): zil okunmamışları ayrıca saymaz; sayı "Gelişmeler"
// okumasından gelir. Girişte bildirim istekleri üçten ikiye indi.
describe("bildirim okumaları", () => {
  beforeEach(() => vi.clearAllMocks());

  it("zil listesi tek istek, sayım isteği yok", async () => {
    const { builder, calls } = chain({ data: [satir], error: null });
    fromMock.mockReturnValue(builder);
    const sonuc = await loadNotifications();
    expect(fromMock).toHaveBeenCalledTimes(1);
    expect(
      calls.some(([, args]) => JSON.stringify(args).includes("head"))
    ).toBe(false);
    expect(sonuc.rows.map(r => r.id)).toEqual(["n1"]);
    expect(sonuc).not.toHaveProperty("unreadCount");
  });

  it("okunmamış sayısı Gelişmeler okumasının tam sayımından", async () => {
    const { builder, calls } = chain({
      data: [satir],
      error: null,
      count: 240,
    });
    fromMock.mockReturnValue(builder);
    const sonuc = await loadUnreadNotifications();
    expect(calls).toContainEqual(["is", ["read_at", null]]);
    expect(sonuc.unreadCount).toBe(240);
  });
});
