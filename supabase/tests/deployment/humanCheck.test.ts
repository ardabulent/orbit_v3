import { describe, expect, it } from "vitest";
import {
  checkHuman,
  humanCheckFailure,
  TURNSTILE_VERIFY_URL,
} from "../../functions/_shared/humanCheck";

/** Robot doğrulaması, sunucu tarafı (A4a, 2026-12-05). */

function yanit(govde: unknown, durum = 200): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(govde), {
      status: durum,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
}

const temel = {
  secret: "test-gizli",
  token: "jeton",
  action: "sifre-sifirlama",
};

describe("checkHuman", () => {
  it("gizli anahtar yoksa doğrulama kapalıdır ve Cloudflare'e gidilmez", async () => {
    let cagrildi = false;
    const sonuc = await checkHuman({
      ...temel,
      secret: "  ",
      fetchImpl: (async () => {
        cagrildi = true;
        return new Response("{}");
      }) as typeof fetch,
    });
    expect(sonuc).toBe("kapali");
    expect(cagrildi).toBe(false);
  });

  it("anahtar varken jeton yoksa reddedilir", async () => {
    expect(
      await checkHuman({
        ...temel,
        token: undefined,
        fetchImpl: yanit({ success: true }),
      })
    ).toBe("reddedildi");
    expect(
      await checkHuman({
        ...temel,
        token: "x".repeat(2049),
        fetchImpl: yanit({ success: true }),
      })
    ).toBe("reddedildi");
  });

  it("Cloudflare onaylar ve işlem adı tutarsa geçer; istek doğru adrese gider", async () => {
    let adres = "";
    let govde: FormData | null = null;
    const sonuc = await checkHuman({
      ...temel,
      remoteIp: "203.0.113.5",
      fetchImpl: (async (url: string, init: RequestInit) => {
        adres = url;
        govde = init.body as FormData;
        return new Response(
          JSON.stringify({ success: true, action: "sifre-sifirlama" })
        );
      }) as unknown as typeof fetch,
    });
    expect(sonuc).toBe("gecti");
    expect(adres).toBe(TURNSTILE_VERIFY_URL);
    expect(govde!.get("secret")).toBe("test-gizli");
    expect(govde!.get("response")).toBe("jeton");
    expect(govde!.get("remoteip")).toBe("203.0.113.5");
  });

  it("başka bir form için üretilmiş jeton geçmez", async () => {
    expect(
      await checkHuman({
        ...temel,
        fetchImpl: yanit({ success: true, action: "kurtarma-eposta" }),
      })
    ).toBe("reddedildi");
  });

  it("Cloudflare'in test anahtarı yanıtı işlem adı taşımaz ve geçer", async () => {
    // Ham yanıt 2026-12-05'te Cloudflare'den alındı (1x… test gizli anahtarı).
    expect(
      await checkHuman({
        ...temel,
        fetchImpl: yanit({
          success: true,
          "error-codes": [],
          hostname: "example.com",
          metadata: { result_with_testing_key: true },
        }),
      })
    ).toBe("gecti");
    // İşaret yoksa işlem adı zorunlu.
    expect(
      await checkHuman({
        ...temel,
        fetchImpl: yanit({ success: true, hostname: "example.com" }),
      })
    ).toBe("reddedildi");
  });

  it("Cloudflare reddederse reddedilir", async () => {
    expect(
      await checkHuman({
        ...temel,
        fetchImpl: yanit({
          success: false,
          "error-codes": ["invalid-input-response"],
        }),
      })
    ).toBe("reddedildi");
  });

  it("Cloudflare hata dönerse ya da ulaşılamazsa kilitli tarafta kalınır", async () => {
    expect(await checkHuman({ ...temel, fetchImpl: yanit({}, 500) })).toBe(
      "ulasilamadi"
    );
    expect(await checkHuman({ ...temel, fetchImpl: yanit(null) })).toBe(
      "ulasilamadi"
    );
    expect(
      await checkHuman({
        ...temel,
        fetchImpl: (async () => {
          throw new TypeError("ağ hatası");
        }) as typeof fetch,
      })
    ).toBe("ulasilamadi");
  });
});

describe("humanCheckFailure", () => {
  it("sonuçları istemciye dönen hata koduna çevirir", () => {
    expect(humanCheckFailure("gecti")).toBeNull();
    expect(humanCheckFailure("kapali")).toBeNull();
    expect(humanCheckFailure("reddedildi")).toEqual({
      error: "human_check_failed",
      status: 403,
    });
    expect(humanCheckFailure("ulasilamadi")).toEqual({
      error: "human_check_unavailable",
      status: 503,
    });
  });
});
