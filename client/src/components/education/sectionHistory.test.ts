import { describe, expect, it } from "vitest";
import {
  historyStateWith,
  pushSection,
  sectionFromHistoryState,
} from "./sectionHistory";
import type { Section } from "./types";

class FakeHistory {
  entries: unknown[] = [null];
  index = 0;
  get state() {
    return this.entries[this.index];
  }
  pushState(state: unknown) {
    this.entries = [...this.entries.slice(0, this.index + 1), state];
    this.index += 1;
  }
  replaceState(state: unknown) {
    this.entries[this.index] = state;
  }
  back() {
    this.index = Math.max(0, this.index - 1);
    return this.state;
  }
}

const allowed: Section[] = ["Genel Bakış", "Sınavlar", "Öğrenciler"];

describe("Sekme geçmişi (4.14, 2026-12-01)", () => {
  it("geri tuşu bir önceki sekmeye döner, uygulamadan çıkmaz", () => {
    const history = new FakeHistory();
    history.replaceState(historyStateWith(history.state, "Genel Bakış"));
    pushSection(history as unknown as History, "Sınavlar");
    pushSection(history as unknown as History, "Öğrenciler");
    expect(sectionFromHistoryState(history.back(), allowed)).toBe("Sınavlar");
    expect(sectionFromHistoryState(history.back(), allowed)).toBe(
      "Genel Bakış"
    );
  });

  it("aynı sekmeye tekrar basmak geçmişe kayıt eklemez", () => {
    const history = new FakeHistory();
    pushSection(history as unknown as History, "Sınavlar");
    pushSection(history as unknown as History, "Sınavlar");
    expect(history.entries).toHaveLength(2);
  });

  it("rolün menüsünde olmayan ya da sekmesiz kayıt yok sayılır", () => {
    expect(sectionFromHistoryState({ orbitSection: "Ödemeler" }, allowed)).toBe(
      null
    );
    expect(sectionFromHistoryState(null, allowed)).toBe(null);
    expect(sectionFromHistoryState({ key: "x" }, allowed)).toBe(null);
  });

  it("geçerli kayıttaki başka alanlar korunur", () => {
    expect(historyStateWith({ key: "wouter" }, "Sınavlar")).toEqual({
      key: "wouter",
      orbitSection: "Sınavlar",
    });
  });
});
