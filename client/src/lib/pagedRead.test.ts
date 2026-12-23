import { describe, expect, it, vi } from "vitest";
import {
  ID_CHUNK_SIZE,
  IN_URL_CHUNK_SIZE,
  PagedReadError,
  READ_PAGE_SIZE,
  readAllPages,
  readInIdChunks,
} from "./pagedRead";

const source = (n: number) => Array.from({ length: n }, (_, i) => i);

const pager = (rows: number[]) =>
  vi.fn((from: number, to: number) =>
    Promise.resolve({ data: rows.slice(from, to + 1), error: null })
  );

describe("sayfalı okuma (2026-10-05)", () => {
  it("sayfa boyu sunucu tavanının (1000) altında", () => {
    expect(READ_PAGE_SIZE).toBeLessThan(1000);
  });

  it("bütün satırları sayfa sayfa toplar, son yarım sayfada durur", async () => {
    const fetchPage = pager(source(1234));
    const result = await readAllPages<number>(fetchPage, 5000);
    expect(result.rows).toHaveLength(1234);
    expect(result.truncated).toBe(false);
    expect(fetchPage.mock.calls).toEqual([
      [0, 499],
      [500, 999],
      [1000, 1499],
    ]);
  });

  it("tam sayfa bitince bir boş sayfa daha sorar (kesilmeyi sezmek için)", async () => {
    const fetchPage = pager(source(1000));
    const result = await readAllPages<number>(fetchPage, 5000);
    expect(result.rows).toHaveLength(1000);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it("toplam tavana ulaşınca durur ve kesildiğini söyler", async () => {
    const result = await readAllPages<number>(pager(source(800)), 600);
    expect(result.rows).toHaveLength(600);
    expect(result.truncated).toBe(true);
  });

  it("hata özgün hatayı taşıyarak fırlatılır", async () => {
    const boom = { code: "42501" };
    await expect(
      readAllPages(() => Promise.resolve({ data: null, error: boom }), 100)
    ).rejects.toMatchObject({ cause: boom });
    await expect(
      readAllPages(() => Promise.resolve({ data: null, error: boom }), 100)
    ).rejects.toBeInstanceOf(PagedReadError);
  });
});

describe("kimlik parçalı okuma (F1, 2026-12-16)", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `k${i}`);

  it("parça boyları sunucu tavanının ve adres sınırının altında", () => {
    expect(ID_CHUNK_SIZE).toBeLessThan(1000);
    // 150 kimlik × 37 karakter ≈ 5,5 KB: 8 KB adres sınırının altında.
    expect(IN_URL_CHUNK_SIZE * 37).toBeLessThan(8000);
  });

  it("1.620 kimliği 500'lük parçalarla sorar, satırları birleştirir", async () => {
    const fetchChunk = vi.fn((chunk: string[]) =>
      Promise.resolve({ data: chunk.map(id => ({ id })), error: null })
    );
    const rows = await readInIdChunks<{ id: string }>(ids(1620), fetchChunk);
    expect(rows).toHaveLength(1620);
    expect(fetchChunk.mock.calls.map(([c]) => c.length)).toEqual([
      500, 500, 500, 120,
    ]);
  });

  it("boş listede hiç sormaz", async () => {
    const fetchChunk = vi.fn();
    expect(await readInIdChunks([], fetchChunk)).toEqual([]);
    expect(fetchChunk).not.toHaveBeenCalled();
  });

  it("bir parça hata verirse yarım liste döndürmez", async () => {
    let n = 0;
    const fetchChunk = vi.fn(() =>
      Promise.resolve(
        n++ === 1
          ? { data: null, error: new Error("x") }
          : { data: [{}], error: null }
      )
    );
    await expect(readInIdChunks(ids(1200), fetchChunk)).rejects.toBeInstanceOf(
      PagedReadError
    );
  });
});
