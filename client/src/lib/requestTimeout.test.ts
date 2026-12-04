import { describe, expect, it } from "vitest";
import { createTimeoutFetch, RequestTimeoutError } from "./requestTimeout";
import { TIMEOUT_ERROR_TEXT, userFacingErrorText } from "./userFacingError";

/** Sinyal iptal edilene kadar hiç cevap vermeyen sunucu. */
function hangingFetch(
  _input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      const error = new Error("The operation was aborted.");
      error.name = "AbortError";
      reject(error);
    });
  });
}

describe("createTimeoutFetch (R1)", () => {
  it("süre dolunca isteği iptal eder ve RequestTimeoutError fırlatır", async () => {
    const timed = createTimeoutFetch(hangingFetch, 30);
    await expect(timed("https://x.test")).rejects.toBeInstanceOf(
      RequestTimeoutError
    );
  });

  it("zamanında gelen cevap olduğu gibi döner", async () => {
    const timed = createTimeoutFetch(
      async () => new Response("tamam", { status: 200 }),
      1000
    );
    const response = await timed("https://x.test");
    expect(await response.text()).toBe("tamam");
  });

  it("çağıranın iptali zaman aşımı sayılmaz (AbortError olarak döner)", async () => {
    const timed = createTimeoutFetch(hangingFetch, 1000);
    const controller = new AbortController();
    const pending = timed("https://x.test", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("çağıran baştan iptal ettiyse istek hiç beklemez", async () => {
    const timed = createTimeoutFetch(hangingFetch, 1000);
    const controller = new AbortController();
    controller.abort();
    await expect(
      timed("https://x.test", { signal: controller.signal })
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("ağ hatası olduğu gibi geçer", async () => {
    const timed = createTimeoutFetch(async () => {
      throw new TypeError("Failed to fetch");
    }, 1000);
    await expect(timed("https://x.test")).rejects.toBeInstanceOf(TypeError);
  });
});

describe("zaman aşımının kullanıcıya metni", () => {
  it("'internetinizi kontrol edin' değil, 'sunucu zamanında yanıt vermedi' der", () => {
    expect(userFacingErrorText(new RequestTimeoutError(15_000))).toBe(
      TIMEOUT_ERROR_TEXT
    );
    // PostgREST istemcisinin sardığı biçim
    expect(
      userFacingErrorText({
        message: "RequestTimeoutError: Sunucu 15 saniyede yanıt vermedi.",
      })
    ).toBe(TIMEOUT_ERROR_TEXT);
  });
});
