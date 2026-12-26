import { describe, expect, it } from "vitest";
import { joinTextItems, pagesText } from "./pdfText";

/** PDF'ten metin (PR D): sayfa aralığı ve pdf.js parçalarının birleşmesi. */

describe("pagesText", () => {
  const pages = ["bir", "iki", "üç", "dört"];

  it("joins the chosen pages", () => {
    expect(pagesText(pages, 2, 3)).toBe("iki\n\nüç");
  });

  it("clamps the range into the document", () => {
    expect(pagesText(pages, 0, 99)).toBe("bir\n\niki\n\nüç\n\ndört");
    expect(pagesText(pages, 4, 2)).toBe("dört");
    expect(pagesText([], 1, 2)).toBe("");
  });
});

describe("joinTextItems", () => {
  it("keeps line ends and adds spaces between parts", () => {
    expect(
      joinTextItems([
        { str: "1. Ünite", hasEOL: true },
        { str: "Sayılar" },
        { str: "ve " },
        { str: "işlemler", hasEOL: true },
        {},
      ])
    ).toBe("1. Ünite\nSayılar ve işlemler");
  });
});
