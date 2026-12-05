import { describe, expect, it } from "vitest";
import { isAllowedOnlineUrl } from "./onlineLessonService";

describe("çevrim içi ders bağlantısı (U1)", () => {
  it("Zoom, Meet ve Teams bağlantılarını kabul eder", () => {
    expect(isAllowedOnlineUrl("https://zoom.us/j/123456789")).toBe(true);
    expect(isAllowedOnlineUrl(" https://us02web.zoom.us/j/1?pwd=abc ")).toBe(
      true
    );
    expect(isAllowedOnlineUrl("https://meet.google.com/abc-defg-hij")).toBe(
      true
    );
    expect(
      isAllowedOnlineUrl("https://teams.microsoft.com/l/meetup-join/abc")
    ).toBe(true);
  });

  it("başka siteyi, https olmayanı ve hileli adresi reddeder", () => {
    expect(isAllowedOnlineUrl("http://zoom.us/j/1")).toBe(false);
    expect(isAllowedOnlineUrl("https://zoom.us.kotu-site.com/j/1")).toBe(false);
    expect(isAllowedOnlineUrl("https://kotuzoom.us/j/1")).toBe(false);
    expect(isAllowedOnlineUrl("https://meet.google.com@kotu-site.com/x")).toBe(
      false
    );
    expect(isAllowedOnlineUrl("https://zoom.us:8443/j/1")).toBe(false);
    expect(isAllowedOnlineUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedOnlineUrl("")).toBe(false);
    expect(isAllowedOnlineUrl("https://zoom.us/j/1 2")).toBe(false);
  });
});
