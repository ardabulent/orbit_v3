import { describe, expect, it } from "vitest";
import { PHOTO_MAX_EDGE, photoProblem, scaledSize } from "./mistakePhoto";

describe("defter fotoğrafının küçültülmesi (4.21 B)", () => {
  it("uzun kenar sınıra iner, oran korunur; küçük fotoğraf büyütülmez", () => {
    expect(scaledSize(4000, 3000, PHOTO_MAX_EDGE)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(scaledSize(3000, 4000, PHOTO_MAX_EDGE)).toEqual({
      width: 1200,
      height: 1600,
    });
    expect(scaledSize(800, 600, PHOTO_MAX_EDGE)).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("yalnız görüntü dosyası; boş ve aşırı büyük reddedilir", () => {
    expect(photoProblem({ type: "image/heic", size: 3_000_000 })).toBeNull();
    expect(photoProblem({ type: "application/pdf", size: 1000 })).toMatch(
      /fotoğraf/
    );
    expect(photoProblem({ type: "image/jpeg", size: 0 })).toMatch(/boş/);
    expect(
      photoProblem({ type: "image/jpeg", size: 30 * 1024 * 1024 })
    ).toMatch(/25 MB/);
  });
});
