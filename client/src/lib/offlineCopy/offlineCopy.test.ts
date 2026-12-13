import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthIdentity } from "@/auth/types";
import { createOfflineCopy, createOfflinePersister } from "./offlineCopy";
import {
  OFFLINE_COPY_MAX_AGE_MS,
  assuranceLevelOf,
  canUseStoredIdentity,
  isIdentityKept,
  isQueryKeyKept,
  offlineCopyKey,
  offlineIdentityKey,
} from "./policy";
import { createMemoryStore } from "./store";
import { installStaleFallback } from "@/lib/staleFallback";

const HOUR = 60 * 60 * 1000;

function identity(overrides: Partial<AuthIdentity> = {}): AuthIdentity {
  return {
    userId: "kisi-a",
    displayName: "Deneme Kişi",
    demo: false,
    passwordLock: "clear",
    passwordExpiresAt: null,
    recoveryChannel: "configured",
    recoveryEmail: null,
    membership: {
      membershipId: "uyelik-1",
      role: "teacher",
      organizationId: "kurum-1",
      organizationName: "Deneme Kurumu",
      organizationCode: 1234,
      branchId: null,
      branchName: null,
      orgWide: true,
    },
    platformOperator: null,
    ...overrides,
  };
}

/** `aal` alanı taşıyan imzasız deneme jetonu. */
function token(aal: "aal1" | "aal2"): string {
  const body = btoa(JSON.stringify({ sub: "kisi-a", aal }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `x.${body}.y`;
}

const studentsKey = ["education", "students", { organizationId: "kurum-1" }];

describe("kopya kuralları (policy)", () => {
  it("yalnız listedeki eğitim sorguları kopyaya girer", () => {
    expect(isQueryKeyKept(studentsKey)).toBe(true);
    expect(isQueryKeyKept(["education", "schedule", {}])).toBe(true);
    // süreli dosya bağlantısı, yapay zekâ, personel notu, mesaj, ayar
    expect(isQueryKeyKept(["education", "mistakeEntries", {}])).toBe(false);
    expect(isQueryKeyKept(["education", "homeworkAttachments", {}])).toBe(
      false
    );
    expect(isQueryKeyKept(["education", "studentAiInsight", {}])).toBe(false);
    expect(isQueryKeyKept(["education", "followupNotes", {}])).toBe(false);
    expect(isQueryKeyKept(["communication", "messages"])).toBe(false);
    expect(isQueryKeyKept(["settings", "x"])).toBe(false);
  });

  it("kilitli hesap, okunamayan kilit, operatör ve demo için kopya yok", () => {
    expect(isIdentityKept(identity())).toBe(true);
    expect(isIdentityKept(identity({ passwordLock: "required" }))).toBe(false);
    expect(isIdentityKept(identity({ passwordLock: "unresolved" }))).toBe(
      false
    );
    expect(
      isIdentityKept(identity({ platformOperator: { role: "operator" } }))
    ).toBe(false);
    expect(isIdentityKept(identity({ membership: null }))).toBe(false);
    expect(isIdentityKept(identity({ demo: true }))).toBe(false);
  });

  it("jetondaki doğrulama seviyesi okunur; okunamazsa en düşük sayılır", () => {
    expect(assuranceLevelOf(token("aal2"))).toBe("aal2");
    expect(assuranceLevelOf(token("aal1"))).toBe("aal1");
    expect(assuranceLevelOf("bozuk")).toBe("aal1");
    expect(assuranceLevelOf("a.%%%.b")).toBe("aal1");
  });

  it("kimlik kopyası: aynı kişi, 12 saat, iki adımlıysa ikinci kod", () => {
    const now = 1_000 * HOUR;
    const stored = {
      savedAt: now - HOUR,
      assurance: "aal1" as const,
      identity: identity(),
    };
    const base = { stored, userId: "kisi-a", accessToken: token("aal1"), now };
    expect(canUseStoredIdentity(base)).toBe(true);
    expect(canUseStoredIdentity({ ...base, userId: "kisi-b" })).toBe(false);
    expect(
      canUseStoredIdentity({
        ...base,
        stored: { ...stored, savedAt: now - OFFLINE_COPY_MAX_AGE_MS - 1 },
      })
    ).toBe(false);
    const twoFactor = { ...stored, assurance: "aal2" as const };
    expect(canUseStoredIdentity({ ...base, stored: twoFactor })).toBe(false);
    expect(
      canUseStoredIdentity({
        ...base,
        stored: twoFactor,
        accessToken: token("aal2"),
      })
    ).toBe(true);
  });
});

describe("tarayıcı kopyası (R1b-1)", () => {
  let now: number;
  const clock = () => now;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 1_000 * HOUR;
    vi.setSystemTime(now);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle() {
    await vi.advanceTimersByTimeAsync(5_000);
  }

  it("listede olan veri yazılır, olmayan yazılmaz; geri yüklenir", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const first = new QueryClient();
    await copy.begin(first, identity(), token("aal1"));
    first.setQueryData(studentsKey, [{ id: "o1" }]);
    first.setQueryData(["education", "mistakeEntries", {}], ["foto"]);
    await settle();

    const saved = store.data.get(offlineCopyKey("kisi-a")) ?? "";
    expect(saved).toContain("o1");
    expect(saved).not.toContain("foto");

    // Aynı kişi sayfayı yeniden açtı.
    const copyAgain = createOfflineCopy({ store, buster: "s1", now: clock });
    const second = new QueryClient();
    await copyAgain.begin(second, identity(), token("aal1"));
    expect(second.getQueryData(studentsKey)).toEqual([{ id: "o1" }]);
  });

  it("Map ve Set kopyadan aynı türle geri gelir (JSON düz nesneye çevirmesin)", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const first = new QueryClient();
    await copy.begin(first, identity(), token("aal1"));
    const data = {
      installments: new Map([["plan-1", [{ id: "t1", amount: 100 }]]]),
      ids: new Set(["o1", "o2"]),
    };
    first.setQueryData(studentsKey, data);
    await settle();

    const copyAgain = createOfflineCopy({ store, buster: "s1", now: clock });
    const second = new QueryClient();
    await copyAgain.begin(second, identity(), token("aal1"));
    const back = second.getQueryData<typeof data>(studentsKey);
    expect(back?.installments).toBeInstanceOf(Map);
    expect(back?.installments.get("plan-1")).toEqual([
      { id: "t1", amount: 100 },
    ]);
    expect(back?.ids).toBeInstanceOf(Set);
    expect(back?.ids.has("o2")).toBe(true);
  });

  it("başka kişi girince öncekinin kopyası silinir ve ona gösterilmez", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const client = new QueryClient();
    await copy.begin(client, identity(), token("aal1"));
    client.setQueryData(studentsKey, [{ id: "o1" }]);
    await settle();

    const other = new QueryClient();
    await copy.begin(other, identity({ userId: "kisi-b" }), token("aal1"));
    expect(other.getQueryData(studentsKey)).toBeUndefined();
    expect(store.data.has(offlineCopyKey("kisi-a"))).toBe(false);
    expect(store.data.has(offlineIdentityKey("kisi-a"))).toBe(false);
  });

  it("çıkışta bütün kopyalar silinir; bekleyen yazım geri yazmaz", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const client = new QueryClient();
    await copy.begin(client, identity(), token("aal1"));
    client.setQueryData(studentsKey, [{ id: "o1" }]);
    // Yazım iki saniyelik bekleme süresinde; çıkış araya giriyor.
    await copy.end();
    await settle();
    expect([...store.data.keys()]).toEqual([]);
  });

  it("açılış sürerken gelen çıkış kopyayı geri bırakmaz", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const pending = copy.begin(new QueryClient(), identity(), token("aal1"));
    await copy.end();
    await pending;
    await settle();
    expect([...store.data.keys()]).toEqual([]);
  });

  it("şifre kilidindeki hesap için kopya tutulmaz, eskisi silinir", async () => {
    const store = createMemoryStore();
    store.data.set(offlineCopyKey("kisi-a"), "{}");
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    await copy.begin(
      new QueryClient(),
      identity({ passwordLock: "required" }),
      token("aal1")
    );
    expect([...store.data.keys()]).toEqual([]);
  });

  it("12 saatten eski veri geri yüklenmez; sürüm değişince kopya atılır", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const client = new QueryClient();
    await copy.begin(client, identity(), token("aal1"));
    client.setQueryData(studentsKey, [{ id: "o1" }]);
    await settle();

    now += OFFLINE_COPY_MAX_AGE_MS + HOUR;
    vi.setSystemTime(now);
    const late = new QueryClient();
    await createOfflineCopy({ store, buster: "s1", now: clock }).begin(
      late,
      identity(),
      token("aal1")
    );
    expect(late.getQueryData(studentsKey)).toBeUndefined();
  });

  it("yeni sürümde eski kopya kullanılmaz", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    const client = new QueryClient();
    await copy.begin(client, identity(), token("aal1"));
    client.setQueryData(studentsKey, [{ id: "o1" }]);
    await settle();

    const next = new QueryClient();
    await createOfflineCopy({ store, buster: "s2", now: clock }).begin(
      next,
      identity(),
      token("aal1")
    );
    expect(next.getQueryData(studentsKey)).toBeUndefined();
  });

  it("kopyadan açılan oturum kimlik kopyasının süresini uzatmaz", async () => {
    const store = createMemoryStore();
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    await copy.begin(new QueryClient(), identity(), token("aal1"));
    const savedAt = (
      JSON.parse(store.data.get(offlineIdentityKey("kisi-a")) ?? "{}") as {
        savedAt: number;
      }
    ).savedAt;

    now += 6 * HOUR;
    vi.setSystemTime(now);
    const reopened = createOfflineCopy({ store, buster: "s1", now: clock });
    const fromCopy = await reopened.storedIdentity({
      userId: "kisi-a",
      accessToken: token("aal1"),
    });
    expect(fromCopy?.userId).toBe("kisi-a");
    await reopened.begin(new QueryClient(), fromCopy!, token("aal1"), {
      fromCopy: true,
    });
    const after = (
      JSON.parse(store.data.get(offlineIdentityKey("kisi-a")) ?? "{}") as {
        savedAt: number;
      }
    ).savedAt;
    expect(after).toBe(savedAt);
  });

  it("5 MB'ı geçen kopya yazılmaz ve eskisi de silinir", async () => {
    const store = createMemoryStore();
    store.data.set(offlineCopyKey("kisi-a"), "eski");
    const persister = createOfflinePersister({
      store,
      userId: "kisi-a",
      maxBytes: 50,
    });
    persister.persistClient({
      timestamp: now,
      buster: "s1",
      clientState: {
        mutations: [],
        queries: [
          {
            queryKey: studentsKey,
            queryHash: "h",
            dehydratedAt: now,
            state: {
              data: "x".repeat(100),
              dataUpdateCount: 1,
              dataUpdatedAt: now,
              error: null,
              errorUpdateCount: 0,
              errorUpdatedAt: 0,
              fetchFailureCount: 0,
              fetchFailureReason: null,
              fetchMeta: null,
              isInvalidated: false,
              status: "success",
              fetchStatus: "idle",
            },
          },
        ],
      },
    });
    await persister.flush();
    expect(store.data.has(offlineCopyKey("kisi-a"))).toBe(false);
  });

  it("kesintide eski veriyle dönen sorgu gerçek okunma saatiyle yazılır", async () => {
    const store = createMemoryStore();
    const client = new QueryClient();
    const registry = installStaleFallback(client);
    const copy = createOfflineCopy({ store, buster: "s1", now: clock });
    await copy.begin(client, identity(), token("aal1"));
    const readAt = now - 11 * HOUR;
    client.setQueryData(studentsKey, [{ id: "o1" }], { updatedAt: readAt });
    await client.fetchQuery({
      queryKey: studentsKey,
      queryFn: () => Promise.reject({ message: "TypeError: Failed to fetch" }),
      retry: false,
    });
    expect(
      registry.has(
        client.getQueryCache().find({ queryKey: studentsKey })!.queryHash
      )
    ).toBe(true);
    await settle();
    const saved = JSON.parse(
      store.data.get(offlineCopyKey("kisi-a")) ?? "{}"
    ) as {
      clientState: { queries: { state: { dataUpdatedAt: number } }[] };
    };
    expect(saved.clientState.queries[0]?.state.dataUpdatedAt).toBe(readAt);
  });

  it("depo yoksa (IndexedDB'siz tarayıcı) hiçbir şey yapmaz", async () => {
    const copy = createOfflineCopy({ store: null, buster: "s1" });
    await expect(
      copy.begin(new QueryClient(), identity(), token("aal1"))
    ).resolves.toBeUndefined();
    await expect(
      copy.storedIdentity({ userId: "kisi-a", accessToken: token("aal1") })
    ).resolves.toBeNull();
  });
});
