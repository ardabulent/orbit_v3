import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FALLBACK_GRACE_MS,
  FALLBACK_INTERVAL_MS,
  HIDDEN_RELEASE_MS,
  startFallbackPolling,
  watchHiddenRelease,
} from "./liveConnectionPolicy";

function fakeDocument(initial: DocumentVisibilityState = "visible") {
  const listeners = new Set<() => void>();
  const doc = {
    visibilityState: initial,
    addEventListener: (_: "visibilitychange", fn: () => void) =>
      listeners.add(fn),
    removeEventListener: (_: "visibilitychange", fn: () => void) =>
      listeners.delete(fn),
    set(state: DocumentVisibilityState) {
      doc.visibilityState = state;
      for (const fn of listeners) fn();
    },
    listenerCount: () => listeners.size,
  };
  return doc;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("gizli sekme hattı bırakır (R1)", () => {
  it("5 dk gizli kalınca bırakır, görünür olunca geri açar", () => {
    const doc = fakeDocument();
    const onRelease = vi.fn();
    const onResume = vi.fn();
    watchHiddenRelease({ source: doc, onRelease, onResume });

    doc.set("hidden");
    vi.advanceTimersByTime(HIDDEN_RELEASE_MS - 1);
    expect(onRelease).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onRelease).toHaveBeenCalledTimes(1);

    doc.set("visible");
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it("kısa sekme geçişinde hat kapanmaz, dönüşte tazeleme de olmaz", () => {
    const doc = fakeDocument();
    const onRelease = vi.fn();
    const onResume = vi.fn();
    watchHiddenRelease({ source: doc, onRelease, onResume });

    doc.set("hidden");
    vi.advanceTimersByTime(4 * 60_000);
    doc.set("visible");
    vi.advanceTimersByTime(HIDDEN_RELEASE_MS * 2);
    expect(onRelease).not.toHaveBeenCalled();
    expect(onResume).not.toHaveBeenCalled();
  });

  it("gizli açılan sekmede sayaç hemen başlar", () => {
    const doc = fakeDocument("hidden");
    const onRelease = vi.fn();
    watchHiddenRelease({ source: doc, onRelease, onResume: vi.fn() });
    vi.advanceTimersByTime(HIDDEN_RELEASE_MS);
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it("söküm dinlemeyi ve sayacı bırakır", () => {
    const doc = fakeDocument();
    const onRelease = vi.fn();
    const stop = watchHiddenRelease({
      source: doc,
      onRelease,
      onResume: vi.fn(),
    });
    doc.set("hidden");
    stop();
    vi.advanceTimersByTime(HIDDEN_RELEASE_MS);
    expect(onRelease).not.toHaveBeenCalled();
    expect(doc.listenerCount()).toBe(0);
  });
});

describe("hat açılamazsa yedek kontrol (R1)", () => {
  it("ilk kontrol 30 sn + 2 dk sonra, sonra ~2 dk'da bir", () => {
    const poll = vi.fn();
    startFallbackPolling({ poll, isVisible: () => true, random: () => 0 });

    vi.advanceTimersByTime(FALLBACK_GRACE_MS + FALLBACK_INTERVAL_MS - 1);
    expect(poll).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(poll).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(FALLBACK_INTERVAL_MS);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it("aralık rastgele uzar (en çok 30 sn)", () => {
    const poll = vi.fn();
    startFallbackPolling({ poll, isVisible: () => true, random: () => 1 });
    vi.advanceTimersByTime(FALLBACK_GRACE_MS + FALLBACK_INTERVAL_MS);
    expect(poll).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(poll).toHaveBeenCalledTimes(1);
  });

  it("sekme gizliyken kontrol atlanır ama sayaç sürer", () => {
    const poll = vi.fn();
    let visible = false;
    startFallbackPolling({
      poll,
      isVisible: () => visible,
      random: () => 0,
    });
    vi.advanceTimersByTime(FALLBACK_GRACE_MS + FALLBACK_INTERVAL_MS);
    expect(poll).not.toHaveBeenCalled();
    visible = true;
    vi.advanceTimersByTime(FALLBACK_INTERVAL_MS);
    expect(poll).toHaveBeenCalledTimes(1);
  });

  it("hat dönünce (durdurma) kontrol biter", () => {
    const poll = vi.fn();
    const stop = startFallbackPolling({
      poll,
      isVisible: () => true,
      random: () => 0,
    });
    stop();
    vi.advanceTimersByTime(FALLBACK_INTERVAL_MS * 10);
    expect(poll).not.toHaveBeenCalled();
  });
});
