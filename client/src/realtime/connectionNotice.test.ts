import { describe, expect, it } from "vitest";
import { connectionNotice, formatClock } from "./connectionNotice";

describe("connectionNotice (v1.5-12)", () => {
  it("internet yoksa kanal durumundan bağımsız olarak söyler", () => {
    for (const channelStatus of [
      "SUBSCRIBED",
      "CONNECTING",
      "CLOSED",
    ] as const) {
      expect(connectionNotice({ online: false, channelStatus })?.kind).toBe(
        "offline"
      );
    }
  });

  it("canlı kanal düştüyse söyler", () => {
    for (const channelStatus of [
      "TIMED_OUT",
      "CLOSED",
      "CHANNEL_ERROR",
    ] as const) {
      expect(connectionNotice({ online: true, channelStatus })?.kind).toBe(
        "live-paused"
      );
    }
  });

  it("sunucu yanıt vermiyorsa söyler; internet yokluğu önce gelir (R1)", () => {
    expect(
      connectionNotice({
        online: true,
        channelStatus: "CHANNEL_ERROR",
        serviceDown: true,
      })?.kind
    ).toBe("service-down");
    expect(
      connectionNotice({
        online: false,
        channelStatus: "SUBSCRIBED",
        serviceDown: true,
      })?.kind
    ).toBe("offline");
  });

  it("bağlıyken, bağlanırken ya da kanal kapalıyken (demo) susar", () => {
    for (const channelStatus of ["SUBSCRIBED", "CONNECTING", "IDLE"] as const) {
      expect(connectionNotice({ online: true, channelStatus })).toBeNull();
    }
  });

  it("eski veri gösteriliyorsa saatini yazar (R1b-1)", () => {
    const at = new Date(2026, 11, 13, 14, 32).getTime();
    const notice = connectionNotice({
      online: true,
      channelStatus: "CHANNEL_ERROR",
      serviceDown: true,
      staleSince: at,
    });
    expect(notice?.detail).toContain(
      `Gösterilen bilgiler ${formatClock(at)} itibarıyla; şu an güncellenemiyor.`
    );
    expect(
      connectionNotice({
        online: true,
        channelStatus: "SUBSCRIBED",
        serviceDown: true,
      })?.detail
    ).not.toContain("itibarıyla");
  });

  it("saat bugünse yalnız saat, değilse gün de yazılır", () => {
    const now = new Date(2026, 11, 13, 16, 0).getTime();
    expect(formatClock(new Date(2026, 11, 13, 9, 5).getTime(), now)).toBe(
      "09:05"
    );
    expect(formatClock(new Date(2026, 11, 12, 22, 40).getTime(), now)).toBe(
      "12.12 22:40"
    );
  });
});
