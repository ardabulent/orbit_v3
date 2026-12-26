import { describe, expect, it, vi } from "vitest";
import {
  type AiRequest,
  AiUnavailableError,
  callGemini,
  chooseProvider,
  DEFAULT_GEMINI_MODEL,
  geminiRequestBody,
  parseGeminiResponse,
  stripJsonFence,
} from "../../functions/_shared/aiProvider";

/**
 * Yapay zekâ sağlayıcı katmanı (2026-12-24). Gemini ücretsiz katmanı yalnız
 * sahte veriyle kullanılır: `ORBIT_ORTAM` yerel, demo ya da prova değilse — ayar
 * hiç yoksa da — Gemini reddedilir (canlı kilidi).
 */

function env(values: Record<string, string>) {
  return (name: string) => values[name];
}

const request: AiRequest = {
  system: "talimat",
  user: "veri",
  schema: { type: "object" },
  maxOutputTokens: 4000,
  effort: "low",
  timeoutMs: 45_000,
  claudeModel: "claude-haiku-5-5",
};

describe("chooseProvider", () => {
  it("varsayılan Claude; anahtar yoksa yer tutucu", () => {
    expect(chooseProvider(env({}))).toEqual({ kind: "placeholder" });
    expect(chooseProvider(env({ ANTHROPIC_API_KEY: "k" }))).toEqual({
      kind: "claude",
      apiKey: "k",
    });
    expect(
      chooseProvider(env({ AI_PROVIDER: " Claude ", ANTHROPIC_API_KEY: " " }))
    ).toEqual({ kind: "placeholder" });
  });

  it("Gemini yalnız yerel, demo ve provada çalışır", () => {
    for (const ortam of ["yerel", "demo", " DEMO ", "prova"]) {
      expect(
        chooseProvider(
          env({
            AI_PROVIDER: "gemini",
            ORBIT_ORTAM: ortam,
            GEMINI_API_KEY: "g",
          })
        )
      ).toEqual({ kind: "gemini", apiKey: "g", model: DEFAULT_GEMINI_MODEL });
    }
  });

  it("canlı kilidi: ortam yoksa ya da başka bir değerse Gemini reddedilir", () => {
    for (const ortam of [undefined, "", "canli", "production", "prova-canli"]) {
      const values: Record<string, string> = {
        AI_PROVIDER: "gemini",
        GEMINI_API_KEY: "g",
        ANTHROPIC_API_KEY: "k",
      };
      if (ortam !== undefined) values.ORBIT_ORTAM = ortam;
      expect(chooseProvider(env(values))).toEqual({
        kind: "blocked",
        reason: "gemini_not_allowed",
      });
    }
  });

  it("Gemini anahtarı yoksa yer tutucu; model ayarla değişir", () => {
    expect(
      chooseProvider(env({ AI_PROVIDER: "gemini", ORBIT_ORTAM: "demo" }))
    ).toEqual({ kind: "placeholder" });
    expect(
      chooseProvider(
        env({
          AI_PROVIDER: "gemini",
          ORBIT_ORTAM: "yerel",
          GEMINI_API_KEY: "g",
          GEMINI_MODEL: "gemini-3.6-flash",
        })
      )
    ).toEqual({ kind: "gemini", apiKey: "g", model: "gemini-3.6-flash" });
  });

  it("bilinmeyen sağlayıcı reddedilir", () => {
    expect(chooseProvider(env({ AI_PROVIDER: "openai" }))).toEqual({
      kind: "blocked",
      reason: "unknown_provider",
    });
  });
});

describe("Gemini isteği", () => {
  it("talimat ayrı alanda, JSON şemalı, düşünme en az", () => {
    const body = geminiRequestBody(request) as Record<string, any>;
    expect(body.systemInstruction).toEqual({ parts: [{ text: "talimat" }] });
    expect(body.contents).toEqual([
      { role: "user", parts: [{ text: "veri" }] },
    ]);
    expect(body.generationConfig).toEqual({
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object" },
      maxOutputTokens: 4000,
      thinkingConfig: { thinkingLevel: "MINIMAL" },
    });
  });

  it("fotoğraf metinden önce gider; soru üretiminde düşünme düşük", () => {
    const body = geminiRequestBody({
      ...request,
      effort: "medium",
      photo: { mediaType: "image/png", data: "QUJD" },
    }) as Record<string, any>;
    expect(body.contents[0].parts).toEqual([
      { inlineData: { mimeType: "image/png", data: "QUJD" } },
      { text: "veri" },
    ]);
    expect(body.generationConfig.thinkingConfig).toEqual({
      thinkingLevel: "LOW",
    });
  });
});

describe("Gemini cevabı", () => {
  const ok = (text: string, extra: Record<string, unknown> = {}) => ({
    candidates: [
      {
        content: { parts: [{ text, thought: false }] },
        finishReason: "STOP",
      },
    ],
    usageMetadata: {
      promptTokenCount: 120,
      candidatesTokenCount: 40,
      thoughtsTokenCount: 10,
    },
    ...extra,
  });

  it("JSON'u ayrıştırır; düşünme tokenları çıktıya sayılır; ücretsiz", () => {
    expect(parseGeminiResponse("m", ok('{"ozet":"x"}'))).toEqual({
      model: "m",
      json: { ozet: "x" },
      inputTokens: 120,
      outputTokens: 50,
      free: true,
    });
  });

  it("``` sarmalını atar, düşünce parçalarını almaz", () => {
    expect(stripJsonFence('```json\n{"a":1}\n```')).toBe('{"a":1}');
    const body = ok('```json\n{"a":1}\n```');
    body.candidates[0].content.parts.unshift({
      text: "gizli düşünce",
      thought: true,
    });
    expect(parseGeminiResponse("m", body).json).toEqual({ a: 1 });
  });

  it("engellenen istem, yarım cevap ve bozuk JSON kaydedilmez", () => {
    expect(
      parseGeminiResponse(
        "m",
        ok("{}", { promptFeedback: { blockReason: "SAFETY" } })
      ).json
    ).toBeNull();
    const cut = ok('{"ozet":"x"}');
    cut.candidates[0].finishReason = "MAX_TOKENS";
    expect(parseGeminiResponse("m", cut).json).toBeNull();
    expect(parseGeminiResponse("m", ok("{bozuk")).json).toBeNull();
    expect(parseGeminiResponse("m", {}).json).toBeNull();
  });
});

describe("callGemini", () => {
  it("anahtar başlıkta gider, adreste değil", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: "{}" }] }, finishReason: "STOP" },
            ],
          }),
          { status: 200 }
        )
    );
    await callGemini(
      { apiKey: "gizli", model: "gemini-x" },
      request,
      fetchImpl
    );
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent"
    );
    expect(url).not.toContain("gizli");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "gizli"
    );
  });

  const noWait = async () => {};
  const okBody = () =>
    new Response(
      JSON.stringify({
        candidates: [
          { content: { parts: [{ text: '{"a":1}' }] }, finishReason: "STOP" },
        ],
      }),
      { status: 200 }
    );

  it("503'te yeniden dener; ikincisi başarılıysa sonuç döner", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(okBody());
    const result = await callGemini(
      { apiKey: "g", model: "m" },
      request,
      fetchImpl as unknown as typeof fetch,
      noWait
    );
    expect(result.json).toEqual({ a: 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("503 iki kez, üçüncüsü başarılı → sonuç döner (2026-12-26)", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(okBody());
    const result = await callGemini(
      { apiKey: "g", model: "m" },
      request,
      fetchImpl as unknown as typeof fetch,
      noWait
    );
    expect(result.json).toEqual({ a: 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("503 üç kez → yoğun; 429 yeniden denenmez → yoğun", async () => {
    const thrice = vi.fn(async () => new Response("", { status: 503 }));
    await expect(
      callGemini({ apiKey: "g", model: "m" }, request, thrice, noWait)
    ).rejects.toMatchObject({ busy: true, status: 503 });
    expect(thrice).toHaveBeenCalledTimes(3);
    const quota = vi.fn(async () => new Response("", { status: 429 }));
    await expect(
      callGemini({ apiKey: "g", model: "m" }, request, quota, noWait)
    ).rejects.toMatchObject({ busy: true, status: 429 });
    expect(quota).toHaveBeenCalledTimes(1);
  });

  it("diğer hatalar ve ağ hatası → ulaşılamıyor", async () => {
    await expect(
      callGemini(
        { apiKey: "g", model: "m" },
        request,
        async () => new Response("hata metni", { status: 500 }),
        noWait
      )
    ).rejects.toMatchObject({ busy: false, status: 500 });
    await expect(
      callGemini(
        { apiKey: "g", model: "m" },
        request,
        async () => {
          throw new TypeError("ağ");
        },
        noWait
      )
    ).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
