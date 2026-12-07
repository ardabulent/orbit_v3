import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));

import {
  MAX_CLASS_FILE_BYTES,
  validateClassFile,
} from "./classResourceService";

describe("U4b: yüklenecek belge", () => {
  it("PDF ve görseli kabul eder", () => {
    expect(
      validateClassFile({ name: "a.pdf", type: "application/pdf", size: 1024 })
    ).toBeNull();
    expect(
      validateClassFile({ name: "a.webp", type: "image/webp", size: 1024 })
    ).toBeNull();
  });

  it("başka türü, boş ve 10 MB'tan büyük dosyayı reddeder", () => {
    expect(
      validateClassFile({ name: "a.mp4", type: "video/mp4", size: 1024 })
    ).toMatch(/desteklenmiyor/);
    expect(
      validateClassFile({ name: "a.pdf", type: "application/pdf", size: 0 })
    ).toMatch(/boş/);
    expect(
      validateClassFile({
        name: "a.pdf",
        type: "application/pdf",
        size: MAX_CLASS_FILE_BYTES + 1,
      })
    ).toMatch(/10 MB/);
  });
});
