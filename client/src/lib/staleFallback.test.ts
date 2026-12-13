import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { serviceHealthFor } from "./serviceHealth";
import { fallbackRegistryFor, installStaleFallback } from "./staleFallback";

const networkError = { message: "TypeError: Failed to fetch", code: "" };
const deniedError = { code: "42501", message: "izin yok" };

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const registry = installStaleFallback(client);
  return { client, registry };
}

describe("kesintide son veri (R1b-1)", () => {
  const key = ["education", "students", { organizationId: "k" }];

  it("sunucuya ulaşılamazsa eldeki veri döner ve saati işaretlenir", async () => {
    const { client, registry } = setup();
    client.setQueryData(key, ["eski"], { updatedAt: 1000 });

    const data = await client.fetchQuery({
      queryKey: key,
      queryFn: () => Promise.reject(networkError),
    });
    expect(data).toEqual(["eski"]);
    expect(registry.oldestSince()).toBe(1000);
    // Veri yeniden okunmuş sayılmaz: saat ilerlemez.
    expect(client.getQueryState(key)?.dataUpdatedAt).toBeGreaterThan(0);
  });

  it("sunucu dönünce işaret kalkar", async () => {
    const { client, registry } = setup();
    client.setQueryData(key, ["eski"], { updatedAt: 1000 });
    await client.fetchQuery({
      queryKey: key,
      queryFn: () => Promise.reject(networkError),
    });
    await client.fetchQuery({
      queryKey: key,
      queryFn: () => Promise.resolve(["yeni"]),
    });
    expect(client.getQueryData(key)).toEqual(["yeni"]);
    expect(registry.oldestSince()).toBeNull();
  });

  it("yetki hatası eldeki veriyle örtülmez", async () => {
    const { client, registry } = setup();
    client.setQueryData(key, ["eski"]);
    await expect(
      client.fetchQuery({
        queryKey: key,
        queryFn: () => Promise.reject(deniedError),
      })
    ).rejects.toEqual(deniedError);
    expect(registry.oldestSince()).toBeNull();
  });

  it("eldeki veri yoksa hata olduğu gibi kalır", async () => {
    const { client } = setup();
    await expect(
      client.fetchQuery({
        queryKey: key,
        queryFn: () => Promise.reject(networkError),
      })
    ).rejects.toEqual(networkError);
  });

  it("sayfa sayfa yüklenen sorgular sarılmaz", async () => {
    const { client, registry } = setup();
    const pagedKey = ["audit", "events"];
    client.setQueryData(pagedKey, { pages: [[1]], pageParams: [null] });
    await expect(
      client.fetchInfiniteQuery({
        queryKey: pagedKey,
        initialPageParam: null,
        getNextPageParam: () => null,
        queryFn: () => Promise.reject(networkError),
      })
    ).rejects.toEqual(networkError);
    expect(registry.oldestSince()).toBeNull();
  });

  it("önbellekten silinen sorgunun işareti kalmaz (çıkış)", async () => {
    const { client, registry } = setup();
    client.setQueryData(key, ["eski"], { updatedAt: 1000 });
    await client.fetchQuery({
      queryKey: key,
      queryFn: () => Promise.reject(networkError),
    });
    client.clear();
    expect(registry.oldestSince()).toBeNull();
  });

  it("eski veriyle dönen sorgu sağlık izleyicisinde başarı sayılmaz", async () => {
    const { client } = setup();
    const health = serviceHealthFor(client);
    client.setQueryData(key, ["eski"], { updatedAt: 1000 });
    for (let i = 0; i < 3; i++) {
      await client.fetchQuery({
        queryKey: key,
        queryFn: () => Promise.reject(networkError),
        staleTime: 0,
      });
    }
    expect(health.isDown()).toBe(true);
    health.stop();
  });

  it("birleşmiş seçenek yeniden birleştirilince iki kez sarılmaz", async () => {
    const { client, registry } = setup();
    client.setQueryData(key, ["eski"], { updatedAt: 1000 });
    const once = client.defaultQueryOptions({
      queryKey: key,
      queryFn: () => Promise.reject(networkError),
    });
    const twice = client.defaultQueryOptions(once);
    expect(twice.queryFn).toBe(once.queryFn);
    await client.fetchQuery(twice);
    expect(registry.oldestSince()).toBe(1000);
  });

  it("kurulmamış istemci için boş kayıt döner", () => {
    expect(fallbackRegistryFor(new QueryClient()).oldestSince()).toBeNull();
  });
});
