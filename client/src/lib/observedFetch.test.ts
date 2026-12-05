import { afterEach, describe, expect, it, vi } from "vitest";
import type { ServerFailure } from "@/errorReporting/serverFailure";
import {
  createObservedFetch,
  setRequestTimingListener,
  setServerFailureListener,
  timingKey,
} from "./observedFetch";
import { RequestTimeoutError } from "./requestTimeout";

const URL_RPC = "https://abc.supabase.co/rest/v1/rpc/save_homework";

function dinle() {
  const gelenler: ServerFailure[] = [];
  setServerFailureListener(f => gelenler.push(f));
  return gelenler;
}

afterEach(() => {
  setServerFailureListener(null);
  setRequestTimingListener(null);
});

describe("sunucu kapısındaki gözcü (A3c-3)", () => {
  it("başarılı yanıtta sessiz kalır, yanıtı aynen döndürür", async () => {
    const gelenler = dinle();
    const yanit = new Response("[]", { status: 200 });
    const sonuc = await createObservedFetch(async () => yanit)(URL_RPC);
    expect(sonuc).toBe(yanit);
    expect(gelenler).toEqual([]);
  });

  it("başarısız yanıtı kodu ile bildirir; gövde çağırana sağlam kalır", async () => {
    const gelenler = dinle();
    const sonuc = await createObservedFetch(
      async () =>
        new Response(JSON.stringify({ code: "42501", message: "x" }), {
          status: 403,
        })
    )(URL_RPC, { method: "post" });
    expect(await sonuc.json()).toEqual({ code: "42501", message: "x" });
    await vi.waitFor(() => expect(gelenler).toHaveLength(1));
    expect(gelenler[0]).toEqual({
      operation: "rpc/save_homework",
      method: "POST",
      status: 403,
      code: "42501",
      transport: null,
    });
  });

  it("süre aşımını bildirir ve hatayı aynen fırlatır", async () => {
    const gelenler = dinle();
    const hata = new RequestTimeoutError(15_000);
    await expect(
      createObservedFetch(async () => {
        throw hata;
      })(URL_RPC)
    ).rejects.toBe(hata);
    expect(gelenler[0]?.transport).toBe("sure");
  });

  it("iptal edilen isteği ve çevrimdışıyken düşeni bildirmez", async () => {
    const gelenler = dinle();
    const iptal = new Error("iptal");
    iptal.name = "AbortError";
    await expect(
      createObservedFetch(async () => {
        throw iptal;
      })(URL_RPC)
    ).rejects.toBe(iptal);
    await expect(
      createObservedFetch(
        async () => {
          throw new TypeError("Failed to fetch");
        },
        () => false
      )(URL_RPC)
    ).rejects.toThrow("Failed to fetch");
    expect(gelenler).toEqual([]);
  });

  it("çevrimiçiyken bağlantı hatasını bildirir", async () => {
    const gelenler = dinle();
    await expect(
      createObservedFetch(
        async () => {
          throw new TypeError("Failed to fetch");
        },
        () => true
      )(URL_RPC)
    ).rejects.toThrow();
    expect(gelenler[0]?.transport).toBe("ag");
  });

  it("dinleyici yoksa hiçbir şey yapmaz", async () => {
    const yanit = new Response("", { status: 500 });
    expect(await createObservedFetch(async () => yanit)(URL_RPC)).toBe(yanit);
  });
});

describe("süre ölçümü (A3d)", () => {
  it("tamamlanan isteğin süresini anahtarıyla verir", async () => {
    const sureler: [string, number][] = [];
    setRequestTimingListener((k, ms) => sureler.push([k, ms]));
    await createObservedFetch(async () => new Response("[]"))(
      "https://abc.supabase.co/rest/v1/students?select=*"
    );
    expect(sureler).toHaveLength(1);
    expect(sureler[0][0]).toBe("tablo/students (GET)");
    expect(sureler[0][1]).toBeGreaterThanOrEqual(0);
  });

  it("ölçümün kendi isteklerini ve tanınmayan adresi ölçmez", () => {
    expect(timingKey("rpc/report_request_latency", "POST")).toBeNull();
    expect(timingKey("rpc/report_client_error", "POST")).toBeNull();
    expect(timingKey("diğer", "GET")).toBeNull();
    expect(timingKey("rpc/save_homework", "POST")).toBe("rpc/save_homework");
    expect(timingKey("depo/defter", "POST")).toBe("depo/defter (POST)");
  });

  it("iptal edilen isteği ölçmez", async () => {
    const sureler: string[] = [];
    setRequestTimingListener(k => sureler.push(k));
    const iptal = new Error("iptal");
    iptal.name = "AbortError";
    await expect(
      createObservedFetch(async () => {
        throw iptal;
      })("https://abc.supabase.co/rest/v1/rpc/a")
    ).rejects.toBe(iptal);
    expect(sureler).toEqual([]);
  });
});
